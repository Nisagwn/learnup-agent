import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { cn } from '../lib/cn'
import { useTheme } from '../lib/theme'
import { gunlukHedef, useAuth } from '../lib/auth'
import { useAsync, useVeri } from '../lib/useAsync'
import { GUNLUK, LIG, YOK } from '../lib/veriler'
import { apiGet, apiPost } from '../lib/api.js'
import { supabase } from '../lib/supabase.js'
import { sayi } from '../lib/format'
import { sesAcikMi, sesToggle } from '../lib/ses'
import { ROZETLER } from '../lib/rozetler'
import { TIER_TR, type LigYaniti } from '../lib/types'
import { rolBul, ROL_ADI } from '../lib/rol'
import { NAV_H } from '../lib/layout'
import { OturumlarKarti } from '../components/oturumlar'
import { SinifKodu } from '../components/SinifKatil'
import { useBahce } from '../components/bahce-oyun/durum'
import { KARAKTERLER, type KarakterId } from '../components/bahce-oyun/veri'
import './profil.css'

/* ═══════════════════════════════════════════════════════════════════════════
   PROFİL — bahçedeki karakterin, rozet rafın, serin ve ligin. Rafta kazandıkların ve
   sıradaki rozetler durur, hepsi istenince açılır. Ayarlar, sınıf ve cihazlar sonda sessizce durur.
   Yüz: menüdeki ve Koç'taki karakterin aynısı (bahce-oyun/durum · kayitli). `profiles.avatar`
   artık burada okunmaz ve yazılmaz; sunucudaki değer olduğu gibi kalır.
   Görseller public/dunya/raf (üretim: docs/design/rozet-uretimi.py).
   Veri: /gamification/daily · /gamification/league · /sinif · profil satırı.
   Öğretmende oyunlaştırma verisi yoktur; ona yalnız adı ve ayarları çizilir.
   ═══════════════════════════════════════════════════════════════════════════ */

// Seviye eşikleri = backend levelFromCorrect aynası (correctAnswers üzerinden).
const ESIK = [0, 5, 15, 30, 60, 100, 150, 200]

function seviyeHesap(correct: number) {
  let lvl = 1
  for (let i = 0; i < ESIK.length; i++) if (correct >= ESIK[i]) lvl = i + 1
  const cur = ESIK[lvl - 1]
  const next = ESIK[lvl] ?? cur
  const oran = next > cur ? (correct - cur) / (next - cur) : 1
  return { lvl, oran, kalan: Math.max(0, next - correct) }
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/**
 * Bugünün ISO gün anahtarı — ÖĞRENCİ GÜNÜ (Europe/Istanbul).
 *
 * ⚠️ Eskiden TARAYICI YERELİ kullanılıyordu ve sunucu `todayISO()` ile karşılaştırılıyordu.
 * Sunucu tarafı UTC olduğu için gece 00:00–03:00 arasında iki taraf farklı gün üretiyordu:
 * "bugün tamamlandı ✓" rozeti çıkmıyor, yerine "Bugünü dondur" butonu beliriyor ve öğrenci
 * basarsa sunucunun "dünü" için bir dondurma hakkını BOŞA harcıyordu (o gün zaten aktifti).
 * Sunucu artık Europe/Istanbul kullanıyor (lib/gamification.ts); istemci de aynı sınırda
 * olmalı — yurt dışındaki bir kullanıcının tarayıcı saati bu kararı değiştirmemeli.
 */
const bugunIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })

/** Serinin beş durağı: gün eşiği, adı ve o günün adası. */
const DURAKLAR = [
  { gun: 1, ad: 'Tohum', ada: 'u00' }, { gun: 3, ad: 'Filiz', ada: 'u01' }, { gun: 7, ad: 'Fidan', ada: 'u02' },
  { gun: 30, ad: 'Genç ağaç', ada: 'u03' }, { gun: 100, ad: 'Ulu ağaç', ada: 'u13' },
]

export function Ben() {
  const { profile, user, signOut } = useAuth()
  const rol = rolBul(profile)
  const ogrenci = rol === 'student'
  const gami = useVeri(ogrenci ? GUNLUK : YOK)
  const lig = useVeri<LigYaniti | null>(ogrenci ? LIG : YOK)

  const G = gami.data?.gamification
  const ham: string = profile?.name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Öğrenci'
  const ad = ham.split(' ').map((k) => k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1)).join(' ')
  const sv = seviyeHesap(G?.correctAnswers ?? 0)
  const katildi = useMemo(() => {
    const d = profile?.created_at ? new Date(profile.created_at) : null
    return d && !Number.isNaN(d.getTime()) ? `${AYLAR[d.getMonth()]} ${d.getFullYear()}` : null
  }, [profile?.created_at])

  /**
   * "Tüm cihazlardan çık" — sunucudaki oturum defteri kapatılır, SONRA yerel çıkış.
   *
   * ⚠️ SIRA ÖNEMLİ: `signOut()` önce çağrılsaydı token silinir ve `/oturum/cikis-hepsi`
   * isteği kimliksiz gider (401) — diğer cihazlar açık kalırdı. Kullanıcı "her yerden
   * çıktım" sanırken kaybettiği telefonu hâlâ içeride olurdu.
   */
  const hepsindenCik = async (): Promise<void> => {
    await apiPost('/oturum/cikis-hepsi', {})
    await signOut()
  }

  return (
    <div className="pf ekran-ust" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      {ogrenci && <Link to="/" className="ekran-geri yazi-dugme">Bugün’e dön</Link>}
      <header className="pf-ust">
        <Kisi ad={ad} ogrenci={ogrenci}>
          <h1 className="b1">{ad}</h1>
          {!ogrenci ? <p>{ROL_ADI[rol]}{katildi && `, ${katildi} tarihinden beri burada`}</p> : G && (
            <p>
              Seviye {sv.lvl}. {sv.kalan > 0 ? `Seviye ${sv.lvl + 1} için ${sv.kalan} doğru daha.` : 'En yüksek seviyedesin.'}
              {' '}{sayi(G.totalSolved)} soru çözdün{katildi && `, ${katildi} tarihinden beri buradasın`}.
            </p>
          )}
        </Kisi>
      </header>

      {ogrenci && (
        <>
          <Raf rozetler={profile?.unlocked_badges} G={G} />
          {(gami.error || lig.error) && (
            <div className="pf-hata" role="alert">
              <p>{gami.error && lig.error ? 'Serin, görevlerin ve ligin' : gami.error ? 'Serin ve görevlerin' : 'Ligin'} şu an gelmedi.</p>
              <button type="button" className="yazi-dugme" onClick={() => { if (gami.error) gami.reload(); if (lig.error) lig.reload() }}>Yeniden dene</button>
            </div>
          )}
          {(G || lig.data) && (
            <div className="pf-iki">
              {G && (
                <div className="pf-yigin">
                  <Seri G={G} onDegisti={() => gami.reload()} />
                  {G.dailyQuests?.quests?.length > 0 && <Gorevler quests={G.dailyQuests.quests} onAlindi={() => gami.reload()} />}
                </div>
              )}
              {lig.data && <Lig lig={lig.data} />}
            </div>
          )}
        </>
      )}

      <div className="pf-iki pf-son">
        <Ayarlar ogrenci={ogrenci} />
        <div className="pf-yigin">
          {ogrenci && <Sinif />}
          <OturumlarKarti onHepsindenCik={hepsindenCik} />
          <Hesap />
        </div>
      </div>
    </div>
  )
}

/* ── Rozet rafı: kazandıkların ve sıradakiler; hepsi istenince açılır ─────── */
const RAF_BOY = 7

function Raf({ rozetler, G }: { rozetler: unknown; G: any }) {
  const { refreshProfile } = useAuth()
  const [hepsi, setHepsi] = useState(false)
  const acik = useMemo(() => (rozetler && typeof rozetler === 'object' ? new Set(Object.keys(rozetler)) : null), [rozetler])
  // Profil satırı gelmediyse kaç rozeti olduğu BİLİNMİYOR: "ilk rozetini bekliyor" denmez.
  if (!acik) return (
    <section role="alert">
      <h2 className="b2">Rozetlerin şu an gelmedi.</h2>
      <button type="button" className="yazi-dugme" onClick={() => void refreshProfile()}>Yeniden dene</button>
    </section>
  )

  const kazanilan = ROZETLER.filter((r) => acik.has(r.id))
  const kalan = ROZETLER.filter((r) => !acik.has(r.id))
  // Sıradaki: her türün (seri, soru, seviye…) ilk kazanılmamış rozeti
  const tur = (id: string) => id.split('_')[0]
  const siradaki = kalan.filter((r) => kalan.find((k) => tur(k.id) === tur(r.id)) === r)
  const sergi = kazanilan.slice(-Math.max(5, RAF_BOY - siradaki.length))
  const bekleyen = [...siradaki, ...kalan.filter((r) => !siradaki.includes(r))]
  const gorunen = hepsi ? ROZETLER : [...sergi, ...bekleyen.slice(0, RAF_BOY - sergi.length)]

  return (
    <section>
      <h2 className="b2">{kazanilan.length ? `Rafında ${kazanilan.length} rozet var.` : 'Rafın ilk rozetini bekliyor.'}</h2>
      <ul className={cn('pf-raf', hepsi && 'hepsi')}>
        {gorunen.map((r) => {
          const var_ = acik.has(r.id)
          return (
            <li key={r.id} className={var_ ? undefined : 'kapali'}>
              <img src={`/dunya/raf/${r.id}.webp?v=1`} alt="" loading="lazy" />
              <div><strong>{r.ad}</strong>{var_ ? 'kazandın' : ilerleme(r.id, G) ?? r.kosul}</div>
            </li>
          )
        })}
      </ul>
      <button type="button" className="yazi-dugme" aria-expanded={hepsi} onClick={() => setHepsi(!hepsi)}>{hepsi ? 'Rafı topla' : 'Bütün rozetleri göster'}</button>
    </section>
  )
}

/** Sayısı bilinen kapalı rozette nerede olduğunu yazar; bilinmeyende null (koşul yazılır). */
function ilerleme(id: string, G: any): string | null {
  if (!G) return null
  const [tur, n] = id.split('_')
  if (tur === 'solved') return `${sayi(Math.min(G.totalSolved, +n))}/${n} soru`
  if (tur === 'streak') return G.streak ? `${Math.min(G.streak.count ?? 0, +n)}/${n} gün` : null
  return null
}

/** Onay ve seçim penceresi: ana düğme güvenli olan, yıkıcı olan yazıyla durur. */
function Pencere({ ac, baslik, metin, acikMi, onAcik, children }: {
  ac: ReactNode; baslik: string; metin: string; acikMi?: boolean; onAcik?: (a: boolean) => void; children: ReactNode
}) {
  return (
    <Dialog.Root open={acikMi} onOpenChange={onAcik}>
      <Dialog.Trigger asChild>{ac}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="pf-perde" />
        <Dialog.Content className="kagit pf-pencere">
          <Dialog.Title asChild><h2 className="b2">{baslik}</h2></Dialog.Title>
          <Dialog.Description>{metin}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * Öğrencinin yüzü bahçede seçtiği karakterdir; seçmediyse (ve öğretmende) adının baş harfi.
 * Değiştirmek bahçedeki seçimle aynı yoldan geçer: menü, Koç ve bahçe birlikte değişir.
 */
function Kisi({ ad, ogrenci, children }: { ad: string; ogrenci: boolean; children: ReactNode }) {
  const kayitli = useBahce((s) => s.kayitli)
  const karakterSec = useBahce((s) => s.karakterSec)
  const kaydet = useBahce((s) => s.secimiKapat)
  const [acik, setAcik] = useState(false)
  const karakter = ogrenci ? kayitli : null
  const sec = (id: KarakterId) => { karakterSec(id); kaydet(); setAcik(false) }

  return (
    <>
      <div className="pf-kutuk" aria-hidden>{karakter ? <img src={`/bahce-oyun/arayuz/kisi_${karakter}.webp?v=1`} alt="" /> : <b>{ad.charAt(0)}</b>}</div>
      <div>
        {children}
        {ogrenci && (
          <Pencere acikMi={acik} onAcik={setAcik} baslik="Hangisi sensin?" metin="Bahçende ve Koç’un yanında bu karakter görünür."
            ac={<button type="button" className="yazi-dugme">{karakter ? 'Karakterini değiştir' : 'Karakterini seç'}</button>}>
            <div className="pf-kisiler">
              {KARAKTERLER.map((k) => (
                <button key={k.id} type="button" aria-pressed={karakter === k.id} onClick={() => sec(k.id)}><img src={`/bahce-oyun/arayuz/kisi_${k.id}.webp?v=1`} alt="" />{k.ad}</button>
              ))}
            </div>
          </Pencere>
        )}
      </div>
    </>
  )
}

/* ── Seri ─────────────────────────────────────────────────────────────────── */
function Seri({ G, onDegisti }: { G: any; onDegisti: () => void }) {
  const [busy, setBusy] = useState(false)
  const seri = G?.streak?.count ?? 0
  const enUzun = G?.streak?.longest ?? 0
  const hak = Number(G?.streak?.freezesAvailable) || 0
  const bugun = bugunIso()
  const bugunDondu = Array.isArray(G?.streak?.freezeUsedDates) && G.streak.freezeUsedDates.includes(bugun)
  const bugunTamam = !bugunDondu && G?.streak?.lastActiveDate === bugun
  const sonraki = DURAKLAR.find((d) => seri < d.gun)
  const simdiki = DURAKLAR.filter((d) => seri >= d.gun).pop() ?? DURAKLAR[0]

  const dondur = async () => {
    setBusy(true)
    try {
      await apiPost('/gamification/streak/freeze', { consume: true })
      toast.success('Bugün donduruldu', { description: 'Seri bugün çözmesen de yaşar. Yarın görüşürüz.' })
      onDegisti()
    } catch (e: any) {
      toast.error('Dondurma kullanılamadı', { description: e?.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="pf-seri">
      <img className={seri === 0 ? 'bekler' : undefined} src={`/dunya/ada/${simdiki.ada}.webp?v=3`} alt="" loading="lazy" />
      <div>
        <h2 className="b2">{seri > 0 ? `${seri} gündür aralıksız çalışıyorsun.` : 'Serin bugün başlayabilir.'}</h2>
        <p>
          {seri === 0 ? 'Bugün soru çözersen ilk tohumun toprağa düşer.' : sonraki ? `${sonraki.gun}. günde ${sonraki.ad.toLocaleLowerCase('tr-TR')} olur.` : 'Ağacın en büyük boyunda.'}
          {enUzun > seri && ` En uzun serin ${enUzun} gündü.`}
          {bugunTamam && ' Bugünkü çalışman tamam.'}
          {bugunDondu && ' Bugünü dondurdun, serin bozulmaz.'}
        </p>
        {hak > 0 && seri > 0 && !bugunTamam && !bugunDondu && (
          <button type="button" className="yazi-dugme" disabled={busy} onClick={dondur}>{busy ? 'Donduruluyor…' : `Çalışamayacaksan bugünü dondur, ${hak} hakkın var`}</button>
        )}
      </div>
    </section>
  )
}

/* ── Günün görevleri ──────────────────────────────────────────────────────── */
function Gorevler({ quests, onAlindi }: { quests: any[]; onAlindi: () => void }) {
  const [busy, setBusy] = useState('')
  const al = async (q: any) => {
    setBusy(q.id)
    try {
      const r = await apiPost('/gamification/quests/claim', { questId: q.id })
      toast.success(`${r?.rewardXP ?? q.rewardXP} XP kazandın`)
      onAlindi()
    } catch (e: any) {
      toast.error('Ödül alınamadı', { description: e?.message })
    } finally { setBusy('') }
  }
  return (
    <section>
      <h2 className="b2">Bugünün görevleri</h2>
      <ul className="pf-gorev">
        {quests.map((q) => {
          const tamam = q.progress >= q.target
          return (
            <li key={q.id} className={q.claimed ? 'alindi' : undefined}>
              <div>
                <strong>{q.title}</strong>
                {q.claimed ? `${q.rewardXP} XP aldın` : `${Math.min(q.progress, q.target)}/${q.target}, ödülü ${q.rewardXP} XP`}
                <i aria-hidden><b style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }} /></i>
              </div>
              {tamam && !q.claimed && <button type="button" className="dugme az" disabled={busy === q.id} onClick={() => al(q)}>Ödülü al</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ── Lig: çubuğun boyu haftalık XP ────────────────────────────────────────── */
function Lig({ lig }: { lig: LigYaniti }) {
  const ad = `${TIER_TR[lig.tier] ?? lig.tier} ligi`
  const kosan = lig.top.filter((s) => s.weeklyXP > 0) // hiç XP'si olmayan sıralanmaz: 0 XP ile "1. sıradasın" denmez
  const sirada = kosan.some((s) => s.ben) || (!!lig.benimSira && !lig.top.some((s) => s.ben))
  // İlk beş; daha aşağıdaysan kendi satırın da eklenir
  const gorunen = kosan.filter((s, i) => i < 5 || s.ben)
  const maks = Math.max(1, ...gorunen.map((s) => s.weeklyXP))
  return (
    <section>
      <h2 className="b2">{sirada && lig.benimSira ? `${ad}, ${lig.benimSira}. sıradasın` : ad}</h2>
      {!sirada && <p>{lig.katilimci >= 50 ? 'Bu hafta ilk 50’nin dışındasın.' : 'Bu hafta XP kazanınca sıralamaya girersin.'}</p>}
      {gorunen.length > 0 && (
        <ol className="pf-lig">
          {gorunen.map((s) => (
            <li key={s.rank} className={s.ben ? 'ben' : undefined}>
              <b>{s.rank}</b>
              <div><span>{s.name}{s.ben && ' (sen)'}</span><span>{sayi(s.weeklyXP)} XP</span><i aria-hidden style={{ width: `${(s.weeklyXP / maks) * 100}%` }} /></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* ── Sınıf — /sinif akışı; ayrılma YIKICI → Radix Dialog.
      Katılım hatasında sunucunun TEK NÖTR mesajı olduğu gibi gösterilir
      ("kod yanlış" / "sınıf yok" ayrımı bilinçli yapılmaz — numaralandırma yüzeyi). ── */
type SinifDurumu = {
  kayitli: boolean
  ogretmen: { id: string; name: string | null; school: string | null; classCode: string | null } | null
}

function Sinif() {
  const durum = useAsync<SinifDurumu>(() => apiGet('/sinif'), [])
  const { refreshProfile } = useAuth()
  const [mesgul, setMesgul] = useState(false)
  const [onayAcik, setOnayAcik] = useState(false)

  // Profil de tazelenir: menüdeki "Ödevler" sekmesi profile.teacher_id'ye bakar.
  const ayril = async () => {
    setMesgul(true)
    try {
      await apiPost('/sinif/ayril', {})
      toast.success('Sınıftan ayrıldın')
      setOnayAcik(false)
      durum.reload()
      await refreshProfile()
    } catch (e: any) {
      toast.error('Sınıftan ayrılamadın', { description: e?.message })
    } finally {
      setMesgul(false)
    }
  }

  const o = durum.data?.kayitli ? durum.data.ogretmen : null
  if (durum.loading && !durum.data) return null
  if (durum.error) return (
    <section>
      <h2 className="b3">Sınıfın</h2>
      <p role="alert">Bir sınıfta olup olmadığın şu an okunamadı.</p>
      <button type="button" className="yazi-dugme" onClick={durum.reload}>Yeniden dene</button>
    </section>
  )
  return (
    <section>
      <h2 className="b3">Sınıfın</h2>
      {o ? (
        <>
          <p><strong>{o.name ?? 'Öğretmenin'}</strong>{o.school && `, ${o.school}`}</p>
          <Pencere acikMi={onayAcik} onAcik={setOnayAcik} baslik="Sınıftan ayrılıyorsun"
            metin="Öğretmenin ilerlemeni göremez ve sana ödev gönderemez. Sınıf koduyla yeniden katılabilirsin."
            ac={<button type="button" className="yazi-dugme">Sınıftan ayrıl</button>}>
            <div className="pf-secim">
              <Dialog.Close asChild><button type="button" className="dugme az">Kalıyorum</button></Dialog.Close>
              <button type="button" className="yazi-dugme" disabled={mesgul} onClick={ayril}>{mesgul ? 'Ayrılıyor…' : 'Ayrıl'}</button>
            </div>
          </Pencere>
        </>
      ) : (
        <>
          <p>LearnUp’ı tek başına kullanabilirsin. Öğretmenin sana bir kod verdiyse ve katılmak istiyorsan buraya yaz.</p>
          <SinifKodu onKatildi={durum.reload} />
        </>
      )}
    </section>
  )
}

/* ── Ayarlar ──────────────────────────────────────────────────────────────── */
function Ayarlar({ ogrenci }: { ogrenci: boolean }) {
  const { theme, setTheme } = useTheme()
  const { profile, user, refreshProfile } = useAuth()
  const [sesli, setSesli] = useState(sesAcikMi)
  const [bilBusy, setBilBusy] = useState(false)

  const bildirimAcik = (profile?.notifications_enabled ?? true) as boolean

  const bildirimDegistir = async () => {
    if (!user?.id || bilBusy) return
    setBilBusy(true)
    const { error } = await supabase
      .from('profiles')
      .update({ notifications_enabled: !bildirimAcik })
      .eq('id', user.id)
    if (error) toast.error('Bildirim ayarı kaydedilemedi', { description: error.message })
    else await refreshProfile()
    setBilBusy(false)
  }

  return (
    <section>
      <h2 className="b3">Ayarlar</h2>
      <dl className="pf-ayar">
        <div><dt>E-posta</dt><dd className="uzun">{user?.email ?? 'okunamadı'}</dd></div>
        <div>
          <dt>Görünüm</dt>
          <dd role="group" aria-label="Görünüm">
            {(['light', 'dark'] as const).map((t) => <button key={t} type="button" className="pf-sec" aria-pressed={theme === t} onClick={() => setTheme(t)}>{t === 'light' ? 'Gündüz' : 'Gece'}</button>)}
          </dd>
        </div>
        <div><dt>Sesler</dt><dd><button type="button" role="switch" aria-checked={sesli} aria-label="Sesler" className="pf-anahtar" onClick={() => setSesli(sesToggle())} /></dd></div>
        <div><dt>Bildirimler</dt><dd><button type="button" role="switch" aria-checked={bildirimAcik} aria-label="Bildirimler" className="pf-anahtar" disabled={bilBusy} onClick={bildirimDegistir} /></dd></div>
        {ogrenci && <GunlukHedef />}
      </dl>
    </section>
  )
}

/* ── Hesap: çıkış belirgin, silme en sonda ────────────────────────────────── */
function Hesap() {
  const { signOut } = useAuth()
  const [cikisBusy, setCikisBusy] = useState(false)

  /**
   * Çıkış artık SUNUCUYA DA söyleniyor: `/oturum/cikis` bu cihazın oturumunu deftere
   * kapalı yazar ve Supabase refresh token'ını öldürür.
   *
   * ⚠️ Bu olmadan "çıkış", token'ı yalnız tarayıcıdan silmekti — sunucu tarafında hiçbir
   * şey değişmez, aynı token başka bir yerden çalışmaya devam ederdi.
   *
   * ⚠️ SUNUCU HATASI ÇIKIŞI ENGELLEMEZ: istek başarısız olsa da yerel çıkış yapılır.
   * Aksi hâlde Redis arızası kullanıcıyı kendi hesabından çıkamaz hâle getirirdi.
   */
  const cikisYap = async (): Promise<void> => {
    if (cikisBusy) return
    setCikisBusy(true)
    try {
      await apiPost('/oturum/cikis', {})
    } catch {
      /* yut — yerel çıkış her hâlükârda yapılır */
    }
    await signOut()
    setCikisBusy(false)
  }

  return (
    <section className="pf-hesap">
      <button type="button" className="dugme az" disabled={cikisBusy} onClick={cikisYap}>{cikisBusy ? 'Çıkılıyor…' : 'Çıkış yap'}</button>
      <Link to="/gizlilik" className="yazi-dugme">Bilgilerini nasıl kullanıyoruz?</Link>
      <HesapSil onSil={async () => { await apiPost('/account/delete', {}); await signOut() }} />
    </section>
  )
}

/* ── Günlük hedef: hesapta durur (profiles.daily_goal), Bugün ve Analizler de oradan okur ── */
function GunlukHedef() {
  const { profile, user, refreshProfile } = useAuth()
  const [busy, setBusy] = useState(false)
  const [hedef, setHedef] = useState(() => gunlukHedef(profile))

  const kaydet = async (yeni: number) => {
    const y = Math.max(5, Math.min(100, yeni))
    if (y === hedef || !user?.id || busy) return
    setBusy(true)
    const eski = hedef
    setHedef(y)
    const { error } = await supabase.from('profiles').update({ daily_goal: y }).eq('id', user.id)
    if (error) {
      setHedef(eski)
      toast.error('Günlük hedef kaydedilemedi', { description: error.message })
    } else {
      await refreshProfile()
    }
    setBusy(false)
  }

  return (
    <div>
      <dt>Günlük hedef</dt>
      <dd>
        <button type="button" className="pf-sayi" aria-label="Hedefi azalt" disabled={busy || hedef <= 5} onClick={() => kaydet(hedef - 5)}>−</button>
        <output>{hedef} soru</output>
        <button type="button" className="pf-sayi" aria-label="Hedefi artır" disabled={busy || hedef >= 100} onClick={() => kaydet(hedef + 5)}>+</button>
      </dd>
    </div>
  )
}

/** Hesap silme (KVKK): geri alınamaz, onaysız çalışmaz. */
function HesapSil({ onSil }: { onSil: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <Pencere baslik="Hesabın kalıcı olarak silinecek" metin="Çözdüğün sorular, serin, rozetlerin ve bahçen dahil bütün verilerin silinir. Bu geri alınamaz."
      ac={<button type="button" className="yazi-dugme">Hesabımı sil</button>}>
      <div className="pf-secim">
        <Dialog.Close asChild><button type="button" className="dugme az">Vazgeç</button></Dialog.Close>
        <button type="button" className="yazi-dugme" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await onSil() } catch (e: any) {
            toast.error('Hesap silinemedi', { description: e?.message })
            setBusy(false)
          }
        }}>{busy ? 'Siliniyor…' : 'Kalıcı olarak sil'}</button>
      </div>
    </Pencere>
  )
}
