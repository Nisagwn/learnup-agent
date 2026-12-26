import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../lib/auth'
import { AgacSahnesi } from '../components/AgacSahnesi'
import './kapi.css'

/**
 * Giriş kapısı — Supabase Auth. Sahne: bahçenin ortak zemini ve markanın ağacı (kapi.css); form kutusuz.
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

type AlanAdi = 'ad' | 'email' | 'sifre'
/** Alanın altında duran sözler; `genel` düğmenin üstünde durur (bağlantı, sunucu). */
type Hatalar = Partial<Record<AlanAdi | 'genel', string>>

/**
 * Supabase hata mesajını (yaygın olarak İngilizce) Türkçe cümleye çevirir ve ait olduğu alana koyar.
 * Bilinmeyen hata nötr kalır: ham İngilizce gösterilmez, hesap/kod varlığı sızdırılmaz.
 * Bağlantı kopması ve sunucu arızası ayrı söylenir: öğrenci doğru şifresini yanlış sanmasın.
 */
function supabaseHataTR(err: unknown): Hatalar {
  const { message, name, status = 0 } = (err ?? {}) as { message?: string; name?: string; status?: number }
  const m = (message ?? '').toLowerCase()
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed') || (name === 'AuthRetryableFetchError' && !status)) return { genel: 'Bağlantı kurulamadı, bilgilerin silinmedi. İnternetini kontrol edip yeniden dene.' }
  if (status >= 500) return { genel: 'Şu an yanıt alamadık, sorun sende değil. Biraz sonra yeniden dene.' }
  if (m.includes('invalid login credentials')) return { sifre: 'E-posta ya da şifre hatalı. Kontrol edip yeniden dene.' }
  if (m.includes('email not confirmed')) return { email: 'E-postanı henüz onaylamadın. Gelen kutundaki bağlantıya dokun.' }
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already')) return { email: 'Bu e-posta zaten kayıtlı. Giriş yapmayı dene.' }
  if (m.includes('password should be at least') || m.includes('weak password')) return { sifre: 'Şifre en az 6 karakter olmalı.' }
  if (m.includes('different from the old')) return { sifre: 'Yeni şifren eskisinden farklı olmalı.' }
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('invalid email')) return { email: 'E-posta adresi geçersiz görünüyor.' }
  if (m.includes('for security purposes') || m.includes('rate limit') || m.includes('too many') || m.includes('email rate')) return { genel: 'Çok sık denedin. Birkaç dakika sonra yeniden dene.' }
  if (m.includes('session')) return { genel: 'Bağlantının süresi dolmuş. Girişe dönüp yeni bir bağlantı iste.' }
  return { genel: 'Olmadı. Bilgileri kontrol edip yeniden dene.' }
}

const epostaMi = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

/** Hata gelince imleç ilk hatalı alana gider. */
function useHatalar() {
  const [hata, setHata] = useState<Hatalar>({})
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => { form.current?.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus() }, [hata])
  return { hata, setHata, form }
}

export default function Login() {
  const { signIn, signUp, sifreBaglantisi } = useAuth()
  // Tanıtım CTA'sı "Ücretsiz başla" → /giris?sekme=kayit KAYIT sekmesiyle açılır (GOREV-032).
  // Yalnız BAŞLANGIÇ modu: parametre yok/başka değer → mevcut davranış (giriş sekmesi);
  // sekme değiştirme ve auth mantığı değişmedi.
  const [params] = useSearchParams()
  // Şifre bağlantısı oturum açmadan /sifre'ye düştüyse süresi dolmuştur: giriş değil, yeni bağlantı formu açılır.
  const eskiBaglanti = /^\/sifre/.test(useLocation().pathname)
  const [mode, setMode] = useState<'in' | 'up' | 'unuttum'>(eskiBaglanti ? 'unuttum' : params.get('sekme') === 'kayit' ? 'up' : 'in')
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
  const { hata, setHata, form } = useHatalar()
  /** Postaya bağlantı gitti: form kapanır, ne yapılacağı ekranda KALIR (bildirim 4 saniyede kayboluyordu). */
  const [posta, setPosta] = useState<'kayit' | 'sifre' | null>(null)

  const gonder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const eksik: Hatalar = {}
    if (mode === 'up' && !ad.trim()) eksik.ad = 'Adını yaz.'
    if (!epostaMi(email.trim())) eksik.email = email.trim() ? 'E-posta adresi eksik görünüyor. Örnek: ad@ornek.com' : 'E-postanı yaz.'
    if (mode !== 'unuttum' && !sifre) eksik.sifre = 'Şifreni yaz.'
    else if (mode === 'up' && sifre.length < 6) eksik.sifre = 'Şifre en az 6 karakter olmalı.'
    setHata(eksik)
    if (Object.keys(eksik).length) return
    setBusy(true)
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
      setHata(supabaseHataTR(err))
    } finally {
      setBusy(false)
    }
  }

  const degis = (m: typeof mode) => { setMode(m); setHata({}); setPosta(null) }
  /** Yazmaya başlayınca o alanın uyarısı kalkar. */
  const yaz = (alan: AlanAdi, kur: (v: string) => void) => (v: string) => { kur(v); if (hata[alan]) setHata({ ...hata, [alan]: undefined }) }

  if (posta) return (
    <Kapi>
      <div className="kp-form">
        <OdakliBaslik>Postanı kontrol et.</OdakliBaslik>
        <p><strong>{email.trim()}</strong> adresine bir bağlantı gönderdik. {posta === 'kayit'
          ? 'Bağlantıya dokununca hesabın onaylanır ve LearnUp açılır.'
          : 'Bağlantıya dokununca yeni şifreni belirlersin.'}</p>
        {posta === 'kayit' && rol === 'student' && sinifKodu.trim() && <p>Sınıf kodun saklandı, ilk girişinde sınıfına katılırsın.</p>}
        <p>Birkaç dakika içinde gelmezse istenmeyen posta klasörüne bak. {posta === 'kayit' && 'Bu adresle daha önce hesap açtıysan doğrudan giriş yapabilirsin.'}</p>
        <button type="button" className="dugme" onClick={() => degis('in')}>Girişe dön</button>
        <button type="button" className="yazi-dugme" onClick={() => setPosta(null)}>Gelmedi ya da adresi yanlış yazdım</button>
      </div>
    </Kapi>
  )

  return (
    <Kapi>
      <form className="kp-form" ref={form} onSubmit={gonder} noValidate>
        <h1 className="b1">{mode === 'in' ? 'Yeniden hoş geldin.' : mode === 'up' ? 'Yolun burada başlıyor.' : 'Şifreni yenileyelim.'}</h1>

        {mode === 'up' && (
          <>
            <Secim ad="Hesap türü" deger={rol} onSec={(v) => setRol(v as 'student' | 'teacher')} secenekler={[['student', 'Öğrenciyim'], ['teacher', 'Öğretmenim']]} />
            {rol === 'teacher' && <p>Öğretmen panelin hemen açılır, onay beklemezsin. Öğrencilerin sana özel sınıf koduyla katılır.</p>}
            <Alan ad="Adın soyadın" value={ad} onChange={yaz('ad', setAd)} autoComplete="name" hata={hata.ad} />
          </>
        )}
        {mode === 'unuttum' && <p>{eskiBaglanti && 'Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. '}Hesabının e-postasını yaz, yeni şifre belirleyeceğin bağlantıyı gönderelim.</p>}
        <Alan ad="E-posta" type="email" value={email} onChange={yaz('email', setEmail)} autoComplete={mode === 'in' ? 'username' : 'email'} hata={hata.email} />
        {mode !== 'unuttum' && (
          <Alan ad={mode === 'up' ? 'Şifre (en az 6 karakter)' : 'Şifre'} type={gizli ? 'password' : 'text'} value={sifre} onChange={yaz('sifre', setSifre)}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'} hata={hata.sifre}
            ek={<button type="button" onClick={() => setGizli((g) => !g)} aria-label={gizli ? 'Şifreyi göster' : 'Şifreyi gizle'}>{gizli ? 'Göster' : 'Gizle'}</button>}
          />
        )}
        {mode === 'in' && <button type="button" className="yazi-dugme kp-unuttum" onClick={() => degis('unuttum')}>Şifremi unuttum</button>}

        {/* Alan ve sınıf kodu YALNIZ öğrencide ve ZORUNLU DEĞİL: alanına karar vermemiş öğrenci
            yanlış seçmeye zorlanmaz. Seçili alana yeniden basmak seçimi kaldırır. */}
        {mode === 'up' && rol === 'student' && (
          <>
            <Secim ad="Alanın (istersen sonra seç)" goster deger={alan} onSec={(v) => setAlan((a) => (a === v ? '' : v as typeof alan))}
              secenekler={[['sayisal', 'Sayısal'], ['esit_agirlik', 'Eşit ağırlık'], ['sozel', 'Sözel']]} />
            <Alan ad="Sınıf kodu (yoksa boş bırak)" value={sinifKodu} onChange={(v) => setSinifKodu(v.toUpperCase())} autoComplete="off" istege />
          </>
        )}

        {hata.genel && <p className="kp-hata" role="alert">{hata.genel}</p>}
        <button type="submit" className="dugme" disabled={busy}>
          {mode === 'in' ? (busy ? 'Giriş yapılıyor…' : 'Giriş yap') : mode === 'up' ? (busy ? 'Hesabın açılıyor…' : 'Hesabımı aç') : busy ? 'Gönderiliyor…' : 'Bağlantı gönder'}
        </button>
        <p className="kp-dip">
          <span>{mode === 'in' ? 'Hesabın yok mu? ' : mode === 'up' ? 'Hesabın var mı? ' : 'Hatırladın mı? '}
            <button type="button" className="yazi-dugme" onClick={() => degis(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Ücretsiz aç' : 'Giriş yap'}</button></span>
          {/* Yeni sekme: okuyup dönen, yazdığı formu boşalmış bulmasın. */}
          {mode !== 'unuttum' && (
            <span>{mode === 'up' && 'Hangi bilgilerini neden sakladığımızı hesap açmadan önce oku: '}
              <a className="yazi-dugme" href="/gizlilik" target="_blank" rel="noopener">Gizlilik<span className="sr-only"> (yeni sekmede açılır)</span></a></span>
          )}
        </p>
      </form>
    </Kapi>
  )
}

/** Sıfırlama bağlantısından gelen öğrenci yeni şifresini burada belirler, sonra Bugün açılır. */
export function YeniSifre() {
  const { sifreDegistir } = useAuth()
  const nav = useNavigate()
  const [sifre, setSifre] = useState('')
  const [gizli, setGizli] = useState(true)
  const [busy, setBusy] = useState(false)
  const { hata, setHata, form } = useHatalar()
  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (sifre.length < 6) return setHata({ sifre: 'Şifre en az 6 karakter olmalı.' })
    setBusy(true); setHata({})
    const { error } = await sifreDegistir(sifre).catch((error: unknown) => ({ error }))
    setBusy(false)
    if (error) return setHata(supabaseHataTR(error))
    toast.success('Yeni şifren kaydedildi')
    nav('/', { replace: true })
  }
  return (
    <Kapi>
      <form className="kp-form" ref={form} onSubmit={kaydet} noValidate>
        <h1 className="b1">Yeni şifreni belirle.</h1>
        <Alan ad="Yeni şifre (en az 6 karakter)" type={gizli ? 'password' : 'text'} value={sifre} onChange={(v) => { setSifre(v); setHata({}) }} autoComplete="new-password" hata={hata.sifre}
          ek={<button type="button" onClick={() => setGizli((g) => !g)} aria-label={gizli ? 'Şifreyi göster' : 'Şifreyi gizle'}>{gizli ? 'Göster' : 'Gizle'}</button>} />
        {hata.genel && <p className="kp-hata" role="alert">{hata.genel}</p>}
        <button type="submit" className="dugme" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet ve devam et'}</button>
        {/* Bilerek düz bağlantı: sayfa baştan açılınca "şifre yenileniyor" hâli kapanır, yoksa bu ekrandan çıkılamıyordu. */}
        <a className="yazi-dugme" href="/">Şimdi değil, eski şifrem kalsın</a>
      </form>
    </Kapi>
  )
}

/** Kapının ortak sahnesi: marka tanıtımdakiyle aynı yerde, ağaç sağda. `ekran` sınıfı geçişte karışmasını sağlar. */
const Kapi = ({ children }: { children: ReactNode }) => (
  <div className="kp kp-giris ekran">
    <AgacSahnesi />
    <nav className="kp-ust" aria-label="Site"><Link to="/" className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp<span className="sr-only">, ana sayfa</span></Link></nav>
    <main>{children}</main>
  </div>
)

/** Form kapanıp yerine gelen söz: odak buraya geçer, ekran okuyucu okur. */
function OdakliBaslik({ children }: { children: ReactNode }) {
  const b = useRef<HTMLHeadingElement>(null)
  useEffect(() => { b.current?.focus() }, [])
  return <h1 className="b1" ref={b} tabIndex={-1}>{children}</h1>
}

function Secim({ ad, goster, deger, onSec, secenekler }: { ad: string; goster?: boolean; deger: string; onSec: (v: string) => void; secenekler: [string, string][] }) {
  return (
    <div className="kp-secim" role="group" aria-label={ad}>
      {goster && <span>{ad}</span>}
      {secenekler.map(([v, etiket]) => <button key={v} type="button" aria-pressed={deger === v} onClick={() => onSec(v)}>{etiket}</button>)}
    </div>
  )
}

/** `istege`: boş bırakılabilen alan (sınıf kodu). Hata sözü alanın altında durur ve alana bağlıdır. */
function Alan({ ad, value, onChange, type = 'text', autoComplete, ek, hata, istege }: {
  ad: string; value: string; onChange: (v: string) => void; type?: string; autoComplete?: string; ek?: ReactNode; hata?: string; istege?: boolean
}) {
  const id = useId()
  return (
    <div className="kp-alan">
      <label htmlFor={id}>{ad}</label>
      <div>
        <input id={id} type={type} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} aria-required={!istege}
          aria-invalid={hata ? true : undefined} aria-describedby={hata ? `${id}-h` : undefined} {...(type === 'email' || istege ? { autoCapitalize: 'none', spellCheck: false } : {})} />
        {ek}
      </div>
      {hata && <p id={`${id}-h`} className="kp-hata" role="alert">{hata}</p>}
    </div>
  )
}
