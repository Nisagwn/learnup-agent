import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { cn } from '../lib/cn'
import { useTheme } from '../lib/theme'
import { useAuth } from '../lib/auth'
import { useAsync, useVeri } from '../lib/useAsync'
import { GUNLUK, LIG, YOK } from '../lib/veriler'
import { apiGet, apiPost } from '../lib/api.js'
import { supabase } from '../lib/supabase.js'
import { sayi } from '../lib/format'
import { sesAcikMi, sesToggle } from '../lib/ses'
import { AVATARS, getAvatarSrc } from '../lib/avatars'
import { ROZETLER } from '../lib/rozetler'
import { TIER_TR, type LigYaniti } from '../lib/types'
import { rolBul, ROL_ADI } from '../lib/rol'
import { NAV_H } from '../lib/layout'
import { OturumlarKarti } from '../components/oturumlar'
import './profil.css'

/* ═══════════════════════════════════════════════════════════════════════════
   PROFİL — duvarda ahşap raflar. Her rozet bir eşya: kazanılan ışıkta durur,
   kazanılmayanın gölgesi yerini bekler. Altında seri, günün görevleri, lig, ayarlar.
   Görseller public/dunya/raf (üretim: docs/design/rozet-uretimi.py).
   Veri: /gamification/daily · /gamification/league · /sinif · profil satırı.
   Öğretmen ve yöneticide oyunlaştırma verisi yoktur; onlara yalnız ayarlar çizilir.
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
  const { profile, user, signOut, refreshProfile } = useAuth()
  const rol = rolBul(profile)
  const ogrenci = rol === 'student'
  const gami = useVeri(ogrenci ? GUNLUK : YOK)
  const lig = useVeri<LigYaniti | null>(ogrenci ? LIG : YOK)

  const G = gami.data?.gamification
  const ham: string = profile?.name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Öğrenci'
  const ad = ham.split(' ').map((k) => k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1)).join(' ')
  const sv = seviyeHesap(G?.correctAnswers ?? 0)
  const acik = useMemo(() => new Set(Object.keys((profile?.unlocked_badges as Record<string, unknown>) ?? {})), [profile?.unlocked_badges])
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
    <div className="pf" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <header className="pf-ust">
        <Avatar ad={ad} src={getAvatarSrc(profile?.avatar)} mevcutId={profile?.avatar ?? null} onKaydet={refreshProfile} />
        <div>
          <h1>{ad}</h1>
          {!ogrenci ? <p>{ROL_ADI[rol]}{katildi && `, ${katildi} tarihinden beri burada`}</p> : G && (
            <p>
              Seviye {sv.lvl}. {sv.kalan > 0 ? `Seviye ${sv.lvl + 1} için ${sv.kalan} doğru daha.` : 'En yüksek seviyedesin.'}
              {' '}{sayi(G.totalSolved)} soru çözdün{katildi && `, ${katildi} tarihinden beri buradasın`}.
            </p>
          )}
        </div>
      </header>

      {(gami.error || lig.error) && (
        <p className="pf-hata" role="alert">Bilgilerinin bir kısmı gelmedi.{' '}
          <button type="button" className="pf-yazi" onClick={() => { gami.reload(); lig.reload() }}>Yeniden dene</button>
        </p>
      )}

      {ogrenci && (
        <>
          <section>
            <h2>{acik.size ? `Rafında ${ROZETLER.filter((r) => acik.has(r.id)).length} rozet var.` : 'Rafın ilk rozetini bekliyor.'}</h2>
            <ul className="pf-raf">
              {ROZETLER.map((r) => {
                const var_ = acik.has(r.id)
                return (
                  <li key={r.id} className={var_ ? undefined : 'kapali'}>
                    <img src={`/dunya/raf/${r.id}.webp?v=1`} alt="" loading="lazy" />
                    <div><strong>{r.ad}</strong>{var_ ? 'kazandın' : ilerleme(r.id, G) ?? r.kosul}</div>
                  </li>
                )
              })}
            </ul>
          </section>
          {G && <Seri G={G} onDegisti={() => gami.reload()} />}
          <div className="pf-iki">
            {G?.dailyQuests?.quests?.length > 0 && <Gorevler quests={G.dailyQuests.quests} onAlindi={() => gami.reload()} />}
            {lig.data && <Lig lig={lig.data} />}
          </div>
        </>
      )}

      <div className="pf-iki">
        <Ayarlar ogrenci={ogrenci} />
        <div className="pf-yigin">
          {ogrenci && <Sinif />}
          <OturumlarKarti onHepsindenCik={hepsindenCik} />
        </div>
      </div>
    </div>
  )
}

/** Sayısı bilinen kapalı rozette nerede olduğunu yazar; bilinmeyende null (koşul yazılır). */
function ilerleme(id: string, G: any): string | null {
  if (!G) return null
  const [tur, n] = id.split('_')
  if (tur === 'solved') return `${sayi(G.totalSolved)}/${n} soru`
  if (tur === 'streak') return `${G.streak?.count ?? 0}/${n} gün`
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
        <Dialog.Content className="pf-pencere">
          <Dialog.Title asChild><h2>{baslik}</h2></Dialog.Title>
          <Dialog.Description>{metin}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Avatar({ ad, src, mevcutId, onKaydet }: { ad: string; src: string | null; mevcutId: string | null; onKaydet: () => Promise<void> }) {
  const { user } = useAuth()
  const [acik, setAcik] = useState(false)
  const [kaydediliyor, setKaydediliyor] = useState<string | null>(null)

  const sec = async (id: string) => {
    if (!user?.id || kaydediliyor) return
    setKaydediliyor(id)
    const { error } = await supabase.from('profiles').update({ avatar: id }).eq('id', user.id)
    if (error) {
      toast.error('Avatar kaydedilemedi', { description: error.message })
    } else {
      await onKaydet()
      setAcik(false)
    }
    setKaydediliyor(null)
  }

  return (
    <Pencere acikMi={acik} onAcik={setAcik} baslik="Hangisi sensin?" metin="Lig sıralamasında bu yüzle görünürsün."
      ac={<button type="button" className="pf-avatar" aria-label="Avatarını değiştir">{src ? <img src={src} alt="" /> : ad.charAt(0).toLocaleUpperCase('tr-TR')}<span>Değiştir</span></button>}>
      <div className="pf-yuzler">
        {AVATARS.map((a) => (
          <button key={a.id} type="button" aria-pressed={mevcutId === a.id} disabled={kaydediliyor !== null} onClick={() => sec(a.id)}><img src={a.src} alt={a.label} /></button>
        ))}
      </div>
    </Pencere>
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
    <section>
      <h2>{seri > 0 ? `${seri} gündür aralıksız çalışıyorsun.` : 'Serin bugün başlayabilir.'}</h2>
      <p>
        {seri === 0 ? 'Bugün soru çözersen ilk tohumun toprağa düşer.' : sonraki ? `${sonraki.gun}. günde ${sonraki.ad.toLocaleLowerCase('tr-TR')} olur.` : 'Ağacın en büyük boyunda.'}
        {enUzun > seri && ` En uzun serin ${enUzun} gündü.`}
        {bugunTamam && ' Bugünkü çalışman tamam.'}
        {bugunDondu && ' Bugünü dondurdun, serin bozulmaz.'}
      </p>
      <ol className="pf-seri" style={{ '--dolu': `${(DURAKLAR.filter((d) => seri >= d.gun).length - 1) / 4 * 100}%` } as CSSProperties}>
        {DURAKLAR.map((d) => (
          <li key={d.gun} className={seri >= d.gun ? 'acik' : undefined}>
            <img src={`/dunya/ada/${d.ada}.webp?v=3`} alt="" loading="lazy" />
            <strong>{d.ad}</strong>{d.gun}. gün
          </li>
        ))}
      </ol>
      {hak > 0 && seri > 0 && !bugunTamam && !bugunDondu && (
        <p>Bugün çalışamayacaksan serini dondurabilirsin. {hak} hakkın var.{' '}
          <button type="button" className="pf-yazi" disabled={busy} onClick={dondur}>Bugünü dondur</button>
        </p>
      )}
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
      <h2>Bugünün görevleri</h2>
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
              {tamam && !q.claimed && <button type="button" className="pf-dugme" disabled={busy === q.id} onClick={() => al(q)}>Ödülü al</button>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/* ── Lig: çubuğun boyu haftalık XP ────────────────────────────────────────── */
function Lig({ lig }: { lig: LigYaniti }) {
  const maks = Math.max(1, ...lig.top.map((s) => s.weeklyXP))
  const ad = `${TIER_TR[lig.tier] ?? lig.tier} ligi`
  const kosan = lig.top.filter((s) => s.weeklyXP > 0) // hiç XP'si olmayan sıralanmaz: 0 XP ile "1. sıradasın" denmez
  const sirada = kosan.some((s) => s.ben) || (!!lig.benimSira && !lig.top.some((s) => s.ben))
  return (
    <section>
      <h2>{sirada && lig.benimSira ? `${ad}, ${lig.benimSira}. sıradasın` : ad}</h2>
      {!sirada && <p>{lig.katilimci >= 50 ? 'Bu hafta ilk 50’nin dışındasın.' : 'Bu hafta XP kazanınca sıralamaya girersin.'}</p>}
      {kosan.length > 0 && (
        <ol className="pf-lig">
          {kosan.map((s) => (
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
  const [kod, setKod] = useState('')
  const [mesgul, setMesgul] = useState(false)
  const [onayAcik, setOnayAcik] = useState(false)

  /**
   * ⚠️ PROFİL DE TAZELENİR — yalnız `durum.reload()` YETMEZ.
   *
   * `profile.teacher_id` istemci belleğinde eski değeriyle kalıyordu ve App.tsx "Ödevler"
   * sekmesini TAM OLARAK o alana bakarak ekliyor. Sonuç: öğrenci sınıf koduyla katılıyor,
   * "…sınıfına katıldın" toast'ını görüyor, ama Ödevler sekmesi belirmiyordu — öğretmeninin
   * gönderdiği ödevlere hiçbir yerden ulaşamıyordu; tek çare tam sayfa yenilemeydi.
   * Ters yönde de aynısı: ayrıldıktan sonra sekme duruyor ve boş liste açıyordu.
   * (OtomatikKatilim.tsx aynı durumda refreshProfile'ı zaten doğru çağırıyor.)
   */
  const katil = async () => {
    const temiz = kod.trim().toUpperCase()
    if (!temiz) return
    setMesgul(true)
    try {
      const y = await apiPost('/sinif/katil', { classCode: temiz })
      toast.success(y.degisti ? `${y.ogretmen?.name ?? 'Öğretmenin'} sınıfına katıldın` : 'Zaten bu sınıftasın')
      setKod('')
      durum.reload()
      await refreshProfile()
    } catch (e: any) {
      toast.error(e?.message ?? 'Sınıfa katılınamadı')
    } finally {
      setMesgul(false)
    }
  }

  const ayril = async () => {
    setMesgul(true)
    try {
      await apiPost('/sinif/ayril', {})
      toast.success('Sınıftan ayrıldın')
      setOnayAcik(false)
      durum.reload()
      await refreshProfile()
    } catch (e: any) {
      toast.error(e?.message ?? 'Ayrılma başarısız')
    } finally {
      setMesgul(false)
    }
  }

  const o = durum.data?.kayitli ? durum.data.ogretmen : null
  if (durum.loading) return null
  return (
    <section>
      <h2>Sınıfın</h2>
      {o ? (
        <>
          <p><strong>{o.name ?? 'Öğretmenin'}</strong>{o.school && `, ${o.school}`}</p>
          <Pencere acikMi={onayAcik} onAcik={setOnayAcik} baslik="Sınıftan ayrılıyorsun"
            metin="Öğretmenin ilerlemeni göremez ve sana ödev gönderemez. Sınıf koduyla yeniden katılabilirsin."
            ac={<button type="button" className="pf-yazi">Sınıftan ayrıl</button>}>
            <div className="pf-secim">
              <Dialog.Close asChild><button type="button" className="pf-dugme">Kalıyorum</button></Dialog.Close>
              <button type="button" className="pf-yazi" disabled={mesgul} onClick={ayril}>{mesgul ? 'Ayrılıyor…' : 'Ayrıl'}</button>
            </div>
          </Pencere>
        </>
      ) : (
        <>
          <p>LearnUp’ı tek başına kullanabilirsin. Öğretmenin sana bir sınıf kodu verdiyse ve katılmak istiyorsan buraya yaz.</p>
          <form className="pf-kod" onSubmit={(e) => { e.preventDefault(); void katil() }}>
            <input value={kod} onChange={(e) => setKod(e.target.value.toUpperCase())} aria-label="Sınıf kodu" placeholder="Sınıf kodu" maxLength={12} autoComplete="off" />
            <button type="submit" className="pf-dugme" disabled={mesgul || !kod.trim()}>{mesgul ? 'Katılıyor…' : 'Katıl'}</button>
          </form>
        </>
      )}
    </section>
  )
}

/* ── Ayarlar ──────────────────────────────────────────────────────────────── */
function Ayarlar({ ogrenci }: { ogrenci: boolean }) {
  const { theme, setTheme } = useTheme()
  const { profile, user, signOut, refreshProfile } = useAuth()
  const [sesli, setSesli] = useState(sesAcikMi)
  const [bilBusy, setBilBusy] = useState(false)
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
      <h2>Ayarlar</h2>
      <dl className="pf-ayar">
        <div><dt>E-posta</dt><dd className="uzun">{user?.email ?? 'yok'}</dd></div>
        <div>
          <dt>Görünüm</dt>
          <dd role="group" aria-label="Görünüm">
            {(['light', 'dark'] as const).map((t) => <button key={t} type="button" className="pf-sec" aria-pressed={theme === t} onClick={() => setTheme(t)}>{t === 'light' ? 'Gündüz' : 'Gece'}</button>)}
          </dd>
        </div>
        <div><dt id="pf-ses">Sesler</dt><dd><button type="button" role="switch" aria-checked={sesli} aria-labelledby="pf-ses" className="pf-anahtar" onClick={() => setSesli(sesToggle())} /></dd></div>
        <div><dt id="pf-bil">Bildirimler</dt><dd><button type="button" role="switch" aria-checked={bildirimAcik} aria-labelledby="pf-bil" className="pf-anahtar" disabled={bilBusy} onClick={bildirimDegistir} /></dd></div>
        {ogrenci && <GunlukHedef />}
      </dl>
      <div className="pf-secim">
        <button type="button" className="pf-dugme" disabled={cikisBusy} onClick={cikisYap}>{cikisBusy ? 'Çıkılıyor…' : 'Çıkış yap'}</button>
        <HesapSil onSil={async () => { await apiPost('/account/delete', {}); await signOut() }} />
      </div>
      <p><Link to="/gizlilik" className="pf-yazi pf-bag">Bilgilerini nasıl kullandığımızı oku</Link></p>
    </section>
  )
}

/* ── Günlük hedef — profiles.daily_goal (0019 beyaz listesi) + Bugün ekranının
      okuduğu localStorage aynası birlikte güncellenir (iki yüzey tek değer) ── */
function GunlukHedef() {
  const { profile, user, refreshProfile } = useAuth()
  const [busy, setBusy] = useState(false)
  const [hedef, setHedef] = useState<number>(() => {
    const p = Number(profile?.daily_goal)
    if (Number.isFinite(p) && p >= 1) return p
    try {
      const l = Number(localStorage.getItem('learnup.hedef'))
      if (Number.isFinite(l) && l >= 1) return l
    } catch { /* yut */ }
    return 10
  })

  const kaydet = async (yeni: number) => {
    const y = Math.max(5, Math.min(100, yeni))
    if (y === hedef || !user?.id || busy) return
    setBusy(true)
    const eski = hedef
    setHedef(y)
    try { localStorage.setItem('learnup.hedef', String(y)) } catch { /* yut */ }
    const { error } = await supabase.from('profiles').update({ daily_goal: y }).eq('id', user.id)
    if (error) {
      setHedef(eski)
      try { localStorage.setItem('learnup.hedef', String(eski)) } catch { /* yut */ }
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
      ac={<button type="button" className="pf-yazi">Hesabımı sil</button>}>
      <div className="pf-secim">
        <Dialog.Close asChild><button type="button" className="pf-dugme">Vazgeç</button></Dialog.Close>
        <button type="button" className="pf-yazi" disabled={busy} onClick={async () => {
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
