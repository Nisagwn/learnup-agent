import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../lib/auth'
import { AgacSahnesi } from '../components/AgacSahnesi'
import './kapi.css'

/**
 * Giriş kapısı — Supabase Auth. Sahne: gökyüzündeki ağaç (kapi.css); form kutusuz, göğün üstünde.
 * Kayıt: Ad Soyad + e-posta + şifre + ROL SEÇİMİ (+ öğrencide OPSİYONEL sınıf kodu).
 * Sınıf DÜZEYİ sorulmaz (YKS'ye özel); okul alanı yok.
 *
 * ⚠️ AÇIK ÖĞRETMEN KAYDI (kullanıcı kararı 2026-07-24 — 2026-07-23'ün başvuru akışı KALKTI):
 * "Öğretmenim" seçen hesap ANINDA öğretmen açılır. Yönetici onayı, başvuru bayrağı ve
 * `POST /ogretmen-basvuru` çağrısı bu ekrandan tümden çıkarıldı. Rolü DB trigger'ı
 * `handle_new_user` (migration 0024) `raw_user_meta_data.role`dan okur; öğretmene aynı
 * anda çakışmasız `class_code` + `is_approved=true` verir.
 *
 * ⚠️ Buradaki `role` bir DİLEKTİR, sözleşme değil: alan istemci-yazılabilir ve garanti
 * DB'dedir. Beyaz liste student|teacher — 'admin' bu kapıdan GEÇMEZ (0024/0016 çizgisi).
 * Öğretmen kaydının herkese açık olması bilinçli üründür; gerekçe ve kalan sınırlar
 * migration 0024'ün başlığında yazılı.
 */

/**
 * Supabase hata mesajını (yaygın olarak İngilizce) samimi Türkçe cümleye çevirir.
 * Yaygın kodlar eşlenir; bilinmeyen → NÖTR fallback (ham İngilizce gösterilmez, kod/sınıf
 * varlığı sızdırılmaz). "message-önce" düzeni korunur: kaynak yine err.message, yalnız yerelleşir.
 */
function supabaseHataTR(err: unknown): string {
  const m = ((err as { message?: string })?.message ?? '').toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-posta ya da şifre hatalı. Kontrol edip tekrar dene.'
  if (m.includes('email not confirmed')) return 'E-postanı henüz onaylamadın. Gelen kutundaki bağlantıya tıkla.'
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already')) return 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.'
  if (m.includes('password should be at least') || m.includes('weak password')) return 'Şifre en az 6 karakter olmalı.'
  if (m.includes('different from the old')) return 'Yeni şifren eskisinden farklı olmalı.'
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('invalid email')) return 'E-posta adresi geçersiz görünüyor.'
  if (m.includes('for security purposes') || m.includes('rate limit') || m.includes('too many') || m.includes('email rate')) return 'Çok sık denedin. Birkaç saniye sonra tekrar dene.'
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed')) return 'Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.'
  return 'Bilgileri kontrol edip tekrar dene.'
}

export default function Login() {
  const { signIn, signUp, sifreBaglantisi } = useAuth()
  // Tanıtım CTA'sı "Ücretsiz başla" → /giris?sekme=kayit KAYIT sekmesiyle açılır (GOREV-032).
  // Yalnız BAŞLANGIÇ modu: parametre yok/başka değer → mevcut davranış (giriş sekmesi);
  // sekme değiştirme ve auth mantığı değişmedi.
  const [params] = useSearchParams()
  const [mode, setMode] = useState<'in' | 'up' | 'unuttum'>(params.get('sekme') === 'kayit' ? 'up' : 'in')
  const [ad, setAd] = useState('')
  const [email, setEmail] = useState('')
  const [sifre, setSifre] = useState('')
  const [sinifKodu, setSinifKodu] = useState('')
  // Kayıt rolü — DB'ye dilek olarak gider; beyaz liste student|teacher (0024).
  const [rol, setRol] = useState<'student' | 'teacher'>('student')
  // YKS alanı — YALNIZ öğrencide anlamlı (0026). Ders listesini bu belirler: TYT dersleri
  // herkeste, AYT dersleri yalnız o alanda. Boş bırakılabilir; seçilmezse öğrenci yalnız
  // TYT derslerini görür ve alanını sonradan profilinden seçer.
  const [alan, setAlan] = useState<'sayisal' | 'sozel' | 'esit_agirlik' | ''>('')
  const [gizli, setGizli] = useState(true)
  const [busy, setBusy] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  /** Postaya bağlantı gitti: form kapanır, ne yapılacağı ekranda KALIR (bildirim 4 saniyede kayboluyordu). */
  const [posta, setPosta] = useState<'kayit' | 'sifre' | null>(null)

  const gonder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setHata(null)
    try {
      if (mode === 'unuttum') {
        const { error } = await sifreBaglantisi(email.trim())
        if (error) throw error
        setPosta('sifre')
      } else if (mode === 'in') {
        const { error } = await signIn(email.trim(), sifre)
        if (error) throw error
      } else {
        // auth.users.raw_user_meta_data → handle_new_user() (0024) profiles satırını kurar.
        // Rol buradan TAŞINIR: 'teacher' seçilirse hesap ANINDA öğretmen açılır (onay yok,
        // sınıf kodu trigger'da üretilir). Sınıf kodu alanı YALNIZ öğrencide anlamlı —
        // öğretmene kendi kodu verilir, birininkine katılmaz. Öğrenci katılımı ilk girişte
        // /sinif/katil'de yapılır (e-posta onayı öncesi yetkili çağrı atılamaz).
        const ek: Record<string, string> = { role: rol }
        if (rol === 'student' && sinifKodu.trim()) ek.class_code = sinifKodu.trim().toUpperCase()
        // Alan yalnız öğrencide taşınır; trigger (0026) öğretmen/yönetici satırında zaten NULL'lar.
        if (rol === 'student' && alan) ek.alan = alan

        const { error, data } = await signUp(email.trim(), sifre, ad.trim(), ek)
        if (error) throw error
        // E-posta onayı kapalıysa oturum hemen açılır, App kendisi içeri alır.
        if (!data?.session) setPosta('kayit')
      }
    } catch (err: unknown) {
      // Supabase mesajı → samimi Türkçe (yaygın kodlar eşlenir; bilinmeyen → nötr fallback,
      // ham İngilizce gösterilmez; kod/sınıf varlığı sızdırılmaz).
      setHata(supabaseHataTR(err))
    } finally {
      setBusy(false)
    }
  }

  const degis = (m: typeof mode) => { setMode(m); setHata(null); setPosta(null) }

  if (posta) return (
    <div className="kp kp-giris">
      <AgacSahnesi />
      <div className="kp-posta" role="status">
        <Link to="/" className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</Link>
        <h1>Postanı kontrol et.</h1>
        <p><strong>{email.trim()}</strong> adresine bir bağlantı gönderdik. {posta === 'kayit'
          ? 'Bağlantıya dokununca hesabın onaylanır ve LearnUp açılır.'
          : 'Bağlantıya dokununca yeni şifreni belirlersin.'}</p>
        {posta === 'kayit' && rol === 'student' && sinifKodu.trim() && <p>Sınıf kodun saklandı, ilk girişinde sınıfına katılırsın.</p>}
        <p>Birkaç dakika içinde gelmezse istenmeyen posta klasörüne bak. {posta === 'kayit' && 'Bu adresle daha önce hesap açtıysan doğrudan giriş yapabilirsin.'}</p>
        <button type="button" className="kp-dugme" onClick={() => degis('in')}>Girişe dön</button>
        <p><button type="button" className="kp-yazi" onClick={() => setPosta(null)}>Adresi yanlış yazdım</button></p>
      </div>
    </div>
  )

  return (
    <div className="kp kp-giris">
      <AgacSahnesi />
      <form onSubmit={gonder}>
        <Link to="/" className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</Link>
        <h1>{mode === 'in' ? 'Yeniden hoş geldin.' : mode === 'up' ? 'Yolun burada başlıyor.' : 'Şifreni yenileyelim.'}</h1>

        {mode === 'up' && (
          <>
            <Secim ad="Hesap türü" deger={rol} onSec={(v) => setRol(v as 'student' | 'teacher')} secenekler={[['student', 'Öğrenciyim'], ['teacher', 'Öğretmenim']]} />
            {rol === 'teacher' && <p>Öğretmen panelin hemen açılır, onay beklemezsin. Öğrencilerin sana özel sınıf koduyla katılır.</p>}
            <Alan ad="Adın soyadın" value={ad} onChange={setAd} autoComplete="name" />
          </>
        )}
        {mode === 'unuttum' && <p>Hesabının e-postasını yaz, yeni şifre belirleyeceğin bağlantıyı gönderelim.</p>}
        <Alan ad="E-posta" type="email" value={email} onChange={setEmail} autoComplete="email" />
        {mode !== 'unuttum' && (
          <Alan ad="Şifre" type={gizli ? 'password' : 'text'} value={sifre} onChange={setSifre}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            ek={<button type="button" onClick={() => setGizli((g) => !g)} aria-label={gizli ? 'Şifreyi göster' : 'Şifreyi gizle'}>{gizli ? 'Göster' : 'Gizle'}</button>}
          />
        )}
        {mode === 'in' && <button type="button" className="kp-yazi kp-unuttum" onClick={() => degis('unuttum')}>Şifremi unuttum</button>}

        {/* Alan ve sınıf kodu YALNIZ öğrencide ve ZORUNLU DEĞİL: alanına karar vermemiş öğrenci
            yanlış seçmeye zorlanmaz. Seçili alana yeniden basmak seçimi kaldırır. */}
        {mode === 'up' && rol === 'student' && (
          <>
            <Secim ad="Alanın (istersen sonra seç)" goster deger={alan} onSec={(v) => setAlan((a) => (a === v ? '' : v as typeof alan))}
              secenekler={[['sayisal', 'Sayısal'], ['esit_agirlik', 'Eşit ağırlık'], ['sozel', 'Sözel']]} />
            <Alan ad="Sınıf kodu (öğretmenin verdiyse)" value={sinifKodu} onChange={(v) => setSinifKodu(v.toUpperCase())} required={false} />
          </>
        )}

        {hata && <p className="kp-hata" role="alert">{hata}</p>}
        <button type="submit" className="kp-dugme" disabled={busy}>{busy ? 'Bekle…' : mode === 'in' ? 'Giriş yap' : mode === 'up' ? 'Hesabımı aç' : 'Bağlantı gönder'}</button>
        <p>
          {mode === 'in' ? 'Hesabın yok mu? ' : mode === 'up' ? 'Hesabın var mı? ' : 'Hatırladın mı? '}
          <button type="button" className="kp-yazi" onClick={() => degis(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Ücretsiz aç' : 'Giriş yap'}</button>
        </p>
        {/* Yeni sekme: okuyup dönen, yazdığı formu boşalmış bulmasın. */}
        {mode !== 'unuttum' && (
          <p className="kp-gizlilik">{mode === 'up' && 'Hangi bilgilerini neden sakladığımızı hesap açmadan önce oku: '}
            <a href="/gizlilik" target="_blank" rel="noopener">Gizlilik<span className="sr-only"> (yeni sekmede açılır)</span></a>
          </p>
        )}
      </form>
    </div>
  )
}

/** Sıfırlama bağlantısından gelen öğrenci yeni şifresini burada belirler, sonra Bugün açılır. */
export function YeniSifre() {
  const { sifreDegistir } = useAuth()
  const nav = useNavigate()
  const [sifre, setSifre] = useState('')
  const [busy, setBusy] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setHata(null)
    const { error } = await sifreDegistir(sifre)
    setBusy(false)
    if (error) return setHata(supabaseHataTR(error))
    toast.success('Yeni şifren kaydedildi')
    nav('/', { replace: true })
  }
  return (
    <div className="kp kp-giris">
      <AgacSahnesi />
      <form onSubmit={kaydet}>
        <span className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</span>
        <h1>Yeni şifreni belirle.</h1>
        <Alan ad="Yeni şifre (en az 6 karakter)" type="password" value={sifre} onChange={setSifre} autoComplete="new-password" />
        {hata && <p className="kp-hata" role="alert">{hata}</p>}
        <button type="submit" className="kp-dugme" disabled={busy || sifre.length < 6}>{busy ? 'Bekle…' : 'Kaydet ve devam et'}</button>
      </form>
    </div>
  )
}

function Secim({ ad, goster, deger, onSec, secenekler }: { ad: string; goster?: boolean; deger: string; onSec: (v: string) => void; secenekler: [string, string][] }) {
  return (
    <div className="kp-secim" role="group" aria-label={ad}>
      {goster && <span>{ad}</span>}
      {secenekler.map(([v, etiket]) => <button key={v} type="button" aria-pressed={deger === v} onClick={() => onSec(v)}>{etiket}</button>)}
    </div>
  )
}

/** ⚠️ `required` kapatılabilir OLMALI: koşulsuzken "sınıf kodu" alanı boş bırakılamıyor, kodsuz öğrenci kaydolamıyordu. */
function Alan({ ad, value, onChange, type = 'text', autoComplete, ek, required = true }: {
  ad: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; ek?: ReactNode; required?: boolean
}) {
  return (
    <div className="kp-alan">
      <label>{ad}<input type={type} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required={required} /></label>
      {ek}
    </div>
  )
}
