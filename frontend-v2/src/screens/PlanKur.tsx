import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useVeri } from '../lib/useAsync'
import { KONULAR } from '../lib/veriler'
import { apiPost } from '../lib/api.js'
import { cn } from '../lib/cn'
import { hedefIso, kalanGun } from '../lib/hedefTarih'
import { EN_COK_GUN, GUNLUK_TAVAN, gunlukYuk, hazirPlanlar, yeterliGun, type HazirPlan } from '../lib/plan'
import { adaGorseli, kisaAd } from './Konular'
import './plan-kur.css'

/*
 * PLAN KURMA — üç durak: yolunu seç (hazır ya da kendin), konularını seç, süreni söyle.
 * Dağıtım sunucuda yapılır (learnup-brain/lib/secim-plan.ts); burada yalnız yük hesabı gösterilir.
 */
export type Durak = 'yol' | 'konu' | 'sure'
const HAFTA: [gun: number, ad: string, tam: string][] = [[1, 'Pzt', 'Pazartesi'], [2, 'Sal', 'Salı'], [3, 'Çar', 'Çarşamba'], [4, 'Per', 'Perşembe'], [5, 'Cum', 'Cuma'], [6, 'Cmt', 'Cumartesi'], [0, 'Paz', 'Pazar']]

export function PlanKur({ durak, git, cozdu, varMi, onKuruldu }: {
  durak: Durak; git: (d: Durak | null) => void
  /** Hiç soru çözmemiş öğrenciye çözümlere dayalı plan sunulmaz. */
  cozdu: boolean
  /** Süren bir plan var mı: yenisi onun yerine geçer, söylenir. */
  varMi: boolean
  onKuruldu: () => void
}) {
  const veri = useVeri(KONULAR)
  const dersler = useMemo(() => (veri.data?.dersler ?? []).map((d) => ({ ...d, uniteler: d.uniteler ?? [] })).filter((d) => d.konuSayisi), [veri.data])
  const [secili, setSecili] = useState<Set<number>>(() => new Set())
  const [ad, setAd] = useState('Kendi planın')
  const [ders, setDers] = useState<string | null>(null)
  const [gun, setGun] = useState(10)
  const [bos, setBos] = useState<number[]>([])
  const [kuruluyor, setKuruluyor] = useState(false)
  const kalan = kalanGun()
  const hazir = useMemo(() => hazirPlanlar(dersler, kalan), [dersler, kalan])
  const konular = useMemo(() => dersler.flatMap((d) => d.uniteler.flatMap((u) => u.konular)), [dersler])

  const kur = async (govde: object) => {
    if (kuruluyor) return
    setKuruluyor(true)
    try {
      await apiPost('/agents/plan', { ...govde, sinavTarihi: hedefIso() })
      onKuruldu()
    } catch (e: any) {
      toast.error('Plan kurulamadı', { description: e?.message ?? 'Biraz sonra yeniden dene.' })
    } finally { setKuruluyor(false) }
  }
  const sec = (idler: number[], evet: boolean) => {
    setAd('Kendi planın')
    setSecili((s) => { const y = new Set(s); idler.forEach((i) => (evet ? y.add(i) : y.delete(i))); return y })
  }
  const hazirAc = (p: HazirPlan) => { setSecili(new Set(p.konular)); setAd(p.ad); setGun(p.gun); git('sure') }

  // Sayfa yenilenince seçim gider: süre durağı konusuz açılmaz.
  const yer: Durak = durak === 'sure' && !secili.size ? 'konu' : durak

  if (yer !== 'yol' && !veri.data) return (
    <div className="pl-soz">
      {veri.error ? <><h1>Konular gelmedi.</h1><p>Bağlantını kontrol edip yeniden dene.</p><button type="button" className="pl-dugme" onClick={() => veri.reload()}>Yeniden dene</button></> : <p role="status">Konular yükleniyor…</p>}
    </div>
  )

  if (yer === 'yol') return (
    <div className="pl-ust">
      <div className="pl-soz">
        <h1>Hangi yoldan gidelim?</h1>
        <p>Hazır bir yol seç ya da konularını kendin belirle. Süreyi ve konuları sonra da değiştirebilirsin.</p>
        {varMi && <p>Yeni plan, şu anki planının yerine geçer. <button type="button" className="pl-yazi" onClick={() => git(null)}>Planıma dön</button></p>}
      </div>
      <div className="pl-direk secenek">
        <ol>
          {cozdu && <li className="sirada"><Tahta ad="Bana göre kur" alt="7 gün, zorlandıkların ve hiç çözmediklerin" kapali={kuruluyor} onClick={() => kur({ tur: 'otomatik' })} /></li>}
          {hazir.map((p) => <li key={p.ad}><Tahta ad={p.ad} alt={`${p.konular.length} konu, ${p.gun} gün`} onClick={() => hazirAc(p)} /></li>)}
          <li className={cn(!cozdu && 'sirada')}><Tahta ad="Konularımı seçeceğim" alt="Kaç günde bitireceğini de sen söyle" onClick={() => git('konu')} /></li>
        </ol>
      </div>
      <figure className="pl-kapi"><img src="/dunya/ada/sinav.webp?v=1" alt="" /><figcaption>YKS</figcaption></figure>
    </div>
  )

  if (yer === 'konu') {
    const d = dersler.find((x) => x.subject === ders) ?? dersler[0]
    return (
      <div className="pk">
        <header>
          <h1>Neleri bitirmek istiyorsun?</h1>
          <button type="button" className="pl-yazi" onClick={() => git('yol')}>Yollara dön</button>
        </header>
        <div className="pk-dersler" role="group" aria-label="Dersler">
          {dersler.map((x) => {
            const n = x.uniteler.reduce((t, u) => t + u.konular.filter((k) => secili.has(k.konuId)).length, 0)
            return (
              <button key={x.subject} type="button" className={cn(x === d && 'acik')} aria-pressed={x === d} title={x.subject} onClick={() => setDers(x.subject)}>
                <img src={adaGorseli(x.subject)} alt="" /><strong>{kisaAd(x.subject)}</strong><span>{n ? `${n} seçili` : `${x.konuSayisi} konu`}</span>
              </button>
            )
          })}
        </div>
        <div className="pk-uniteler" key={d?.subject}>
          {d?.uniteler.map((u) => {
            const hepsi = u.konular.every((k) => secili.has(k.konuId))
            return (
              <section key={`${u.sinav}${u.ad}`}>
                <h2>{u.ad}{d.tyt && d.ayt && <span> {u.sinav}</span>} <button type="button" className="pl-yazi" onClick={() => sec(u.konular.map((k) => k.konuId), !hepsi)}>{hepsi ? 'Hepsini çıkar' : 'Hepsini seç'}</button></h2>
                <div>
                  {u.konular.map((k) => (
                    <button key={k.konuId} type="button" className={cn('pk-konu', secili.has(k.konuId) && 'secili')} aria-pressed={secili.has(k.konuId)} onClick={() => sec([k.konuId], !secili.has(k.konuId))}>{k.ad}</button>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
        <footer className="pk-alt">
          <p aria-live="polite">{secili.size ? `${secili.size} konu seçtin.` : 'Bitirmek istediğin konulara dokun.'}</p>
          <button type="button" className="pl-dugme" disabled={!secili.size} onClick={() => { setGun((g) => Math.max(g, yeterliGun(secili.size, bos, 4) ?? EN_COK_GUN)); git('sure') }}>Süremi belirle</button>
        </footer>
      </div>
    )
  }

  const enAz = yeterliGun(secili.size, bos, GUNLUK_TAVAN)
  const rahat = yeterliGun(secili.size, bos, 3)
  const yuk = gunlukYuk(secili.size, gun, bos)
  const sigiyor = enAz != null && gun >= enAz && yuk <= GUNLUK_TAVAN
  const sonGun = new Date(Date.now() + (gun - 1) * 864e5)
  const ayar = (g: number) => setGun(Math.max(1, Math.min(EN_COK_GUN, Math.round(g) || 1)))
  const secilen = konular.filter((k) => secili.has(k.konuId))
  const sorusuz = secilen.filter((k) => !k.soruSayisi).length

  return (
    <div className="pl-ust">
      <div className="pl-soz pk-sure">
        <h1>Kaç günde bitsin?</h1>
        <div className="pk-gun">
          <button type="button" aria-label="Bir gün azalt" disabled={gun <= 1} onClick={() => ayar(gun - 1)}>−</button>
          <label><input type="number" inputMode="numeric" min={1} max={EN_COK_GUN} value={gun} onChange={(e) => ayar(Number(e.target.value))} aria-label="Gün sayısı" /> gün</label>
          <button type="button" aria-label="Bir gün artır" disabled={gun >= EN_COK_GUN} onClick={() => ayar(gun + 1)}>+</button>
        </div>
        <p role="status">
          {!sigiyor ? <>Bu kadar konu bu süreye sığmaz. {enAz ? <button type="button" className="pl-yazi" onClick={() => setGun(enAz)}>En az {enAz} gün yap</button> : 'Konu azalt ya da dinlenme gününü kaldır.'}</>
            : <>Günde yaklaşık {Math.max(1, Math.round(yuk))} çalışma, son gün {sonGun.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}. {gun > kalan ? 'Sınavdan sonraya kalıyor.' : yuk > 4 && rahat && rahat <= kalan ? <>Yoğun bir tempo. <button type="button" className="pl-yazi" onClick={() => setGun(rahat)}>{rahat} gün daha rahat</button></> : null}</>}
        </p>
        <fieldset className="pk-hafta">
          <legend>Çalışmayacağın günler</legend>
          {HAFTA.map(([g, k, tam]) => <button key={g} type="button" aria-label={tam} aria-pressed={bos.includes(g)} className={cn(bos.includes(g) && 'secili')} onClick={() => setBos((b) => (b.includes(g) ? b.filter((x) => x !== g) : b.length < 6 ? [...b, g] : b))}>{k}</button>)}
        </fieldset>
        <button type="button" className="pl-dugme" disabled={!sigiyor || kuruluyor} onClick={() => kur({ tur: 'secim', ad, konular: [...secili], gun, bosGunler: bos })}>{kuruluyor ? 'Planın kuruluyor…' : varMi ? 'Planımı bununla değiştir' : 'Planımı kur'}</button>
      </div>
      <div className="pl-direk ozet">
        <ol>
          {secilen.slice(0, secilen.length > 4 ? 3 : 4).map((k) => <li key={k.konuId}><div className="dinlen"><strong>{k.ad}</strong></div></li>)}
          {secilen.length > 4 && <li><div className="dinlen"><strong>{secilen.length - 3} konu daha</strong></div></li>}
          <li><Tahta ad="Konuları değiştir" onClick={() => git('konu')} /></li>
        </ol>
        <p>Her konu iki kez gelir: önce çalışırsın, birkaç gün sonra pekiştirirsin.{sorusuz > 0 && ` ${sorusuz} konunun burada henüz sorusu yok, onları kitabından çalışıp işaretlersin.`}</p>
      </div>
    </div>
  )
}

const Tahta = ({ ad, alt, onClick, kapali }: { ad: string; alt?: string; onClick: () => void; kapali?: boolean }) => (
  <button type="button" className="tahta" disabled={kapali} onClick={onClick}><strong>{ad}</strong>{alt && <span>{alt}</span>}</button>
)
