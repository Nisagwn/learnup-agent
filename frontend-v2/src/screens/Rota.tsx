import { useCallback, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAsync, useVeri } from '../lib/useAsync'
import { PLAN, TEKRAR } from '../lib/veriler'
import { apiGet, apiPost } from '../lib/api.js'
import { blokOturumu } from '../lib/plan'
import { cn } from '../lib/cn'
import { hedefTarih, hedefTarihYaz, hedefEtiket, hedefIso, kalanGun } from '../lib/hedefTarih'
import { NAV_H } from '../lib/layout'
import type { RoadmapYaniti, ReviewYaniti, PlanBlok, PlanGunu } from '../lib/types'
import { TANISMA_YOLU } from '../lib/yon'
import { PlanKur, type Durak } from './PlanKur'
import './plan.css'

/* ═══════════════════════════════════════════════════════════════════════════
   PLAN — bahçedeki yol tabelası. Her tahta seçili günün bir konusu, basınca sorular
   açılır; altta günler. Arka plan oyundan bulanık bir kare, başka süs yok.
   Tek ana düğme: günün sıradaki konusu. Veri: GET /agents/roadmap + /practice/review.
   Konu çözünce ya da öğrenci "çalıştım" deyince biter. Plan kurma: ./PlanKur (?kur=).
   Planlayıcı YALNIZ öğrenci isteyince koşar.
   ═══════════════════════════════════════════════════════════════════════════ */

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

/** Konunun neden planda olduğu, öğrencinin diliyle. */
const NEDEN: Record<string, string> = {
  remediation: 'aynı hatan tekrar ediyor', zayif: 'zorlandığın konu', tekrar: 'pekiştirme', yeni: 'yeni konu', ikinci: 'pekiştirme', srs: 'tekrar zamanı geldi',
}

/** 'YYYY-MM-DD' → yerel Date (öğlen çıpası: saat dilimi kaymasına karşı). */
const isoTarih = (iso: string): Date | null => {
  const d = new Date(iso.slice(0, 10) + 'T12:00:00')
  return Number.isNaN(d.getTime()) ? null : d
}

export function Rota() {
  const nav = useNavigate()
  const plan = useVeri(PLAN)
  const tekrar = useVeri(TEKRAR)
  const [kuruluyor, setKuruluyor] = useState(false)
  const [secim, setSecim] = useState<string | null>(null)
  const [hedef, setHedef] = useState(() => hedefTarih()) // TEK kaynak: lib/hedefTarih.ts (Bugün de oradan okur)
  const [taslak, setTaslak] = useState<string | null>(null)
  const [tarihHata, setTarihHata] = useState(false)

  const bugun = new Date().toLocaleDateString('en-CA')
  const gunler = useMemo<PlanGunu[]>(() => plan.data?.steps?.days ?? [], [plan.data])
  const bugunku = gunler.find((g) => g.day.slice(0, 10) === bugun)
  const kalan = kalanGun(hedef)
  // Planlayıcı hiç soru çözmemiş öğrenciye bloksuz tek gün yazar; bu "dinlenme günü" değil, plansızlıktır.
  const plansiz = !gunler.some((g) => g.blocks.length)
  const tarif = plan.data?.steps?.inputs?.tarif
  const tumu = gunler.flatMap((g) => g.blocks)
  const eskidi = !plansiz && gunler.every((g) => g.day.slice(0, 10) < bugun)
  const cozdu = useAsync<{ total: number } | null>(() => (plan.data && plansiz ? apiGet('/mastery') : Promise.resolve(null)), [plan.data, plansiz])
  const gun = gunler.find((g) => g.day.slice(0, 10) === secim) ?? bugunku ?? gunler.find((g) => g.day.slice(0, 10) > bugun) ?? gunler[gunler.length - 1]
  const iso = gun?.day.slice(0, 10) ?? bugun
  const [isaret, setIsaret] = useState<Record<string, boolean>>({}) // sunucu yanıtını beklemeden çizilir
  const bitti = (b: PlanBlok) => (b.anahtar ? isaret[b.anahtar] : undefined) ?? !!b.bitti
  const siradaki = gun?.blocks.find((b) => !bitti(b))
  const planBitti = !!tarif && !plansiz && tumu.every(bitti)
  const kacan = tarif ? gunler.filter((g) => g.day.slice(0, 10) < bugun).flatMap((g) => g.blocks).filter((b) => !bitti(b)).length : 0
  const gunBitti = !!gun?.blocks.length && !siradaki
  const ad = (i: string) => { const t = isoTarih(i); return i === bugun ? 'Bugün' : t ? GUN[t.getDay()] : i }
  const uzun = gunler.length > 7 // aynı gün adı iki kez geçer, tarih de yazılır

  const tarihKaydet = () => {
    if (!taslak || !hedefTarihYaz(taslak)) return setTarihHata(true)
    setHedef(hedefTarih()); setTaslak(null); setTarihHata(false)
    if (!plansiz) void kur() // sınav günü, yeni konu açılıp açılmayacağını belirler
  }

  const [params, setParams] = useSearchParams()
  const durak = (['yol', 'konu', 'sure'] as const).find((d) => d === params.get('kur')) ?? null
  const git = (d: Durak | null) => { setParams(d ? { kur: d } : {}); window.scrollTo(0, 0) }
  const yenile = () => { setSecim(null); setIsaret({}); plan.reload() }
  const isaretle = async (b: PlanBlok) => {
    const anahtar = b.anahtar!, yeni = !bitti(b)
    setIsaret((s) => ({ ...s, [anahtar]: yeni }))
    try { await apiPost('/agents/isaret', { anahtar, bitti: yeni }); plan.reload() }
    catch { setIsaret((s) => ({ ...s, [anahtar]: !yeni })); toast.error('İşaretlenemedi', { description: 'Bağlantını kontrol edip yeniden dene.' }) }
  }

  /** İyimser güncelleme YOK: eski plan görünür kalır, yanıt gelince yeniden okunur. */
  const kur = async () => {
    if (kuruluyor) return
    setKuruluyor(true)
    try {
      await apiPost('/agents/plan', { tur: 'kalan', sinavTarihi: hedefIso() })
      yenile()
    } catch {
      toast.error('Plan kurulamadı', { description: 'Biraz sonra yeniden dene.' })
    } finally { setKuruluyor(false) }
  }

  /** Burada sorusu olmayan konu kitaptan çalışılır: basmak onu işaretler. */
  const basla = (b: PlanBlok) => (b.count ? nav('/coz', { state: blokOturumu(b, tekrar.data) }) : void isaretle(b))

  const kurDugmesi = (ad: string, ana = false) => (
    <button type="button" className={ana ? 'pl-dugme' : 'pl-yazi'} disabled={kuruluyor} onClick={kur}>{kuruluyor ? 'Planın kuruluyor…' : ad}</button>
  )
  // Çözüp çözmediği bilinmeden "ilk adımını at" denmez.
  const hata = plan.error || (plansiz && cozdu.error)
  const bekliyor = !plan.data || (plansiz && !cozdu.data)

  const tarihSatiri = taslak == null ? (
    <p className="pl-sinav">{kalan > 0 ? `Sınava ${kalan} gün var.` : 'Sınav günü geldi.'} <button type="button" className="pl-yazi" title={hedefEtiket(hedef)} onClick={() => setTaslak(hedefIso(hedef))}>Tarihi değiştir</button></p>
  ) : (
    <form className="pl-tarih" onSubmit={(e) => { e.preventDefault(); tarihKaydet() }}>
      <input type="date" value={taslak} min={bugun} aria-label="Sınav tarihi" aria-invalid={tarihHata} onChange={(e) => { setTaslak(e.target.value); setTarihHata(false) }} />
      <button type="submit" className="pl-yazi">Kaydet</button>
      <button type="button" className="pl-yazi" onClick={() => { setTaslak(null); setTarihHata(false) }}>Vazgeç</button>
      {tarihHata && <p role="alert">Bugünden sonraki bir gün seç.</p>}
    </form>
  )
  // Telefonda günler yana kayar: seçili gün ortaya gelir.
  const hafta = useCallback((el: HTMLOListElement | null) => {
    const s = el?.querySelector<HTMLElement>('[aria-pressed=true]')?.parentElement
    if (el && s) el.scrollLeft = s.offsetLeft - (el.clientWidth - s.clientWidth) / 2
  }, [])
  const yarin = gunler.find((g) => g.day.slice(0, 10) > iso && g.blocks.length)
  const n = gun?.blocks.length ?? 0

  if (durak) return (
    <div className={cn('pl', durak === 'konu' && 'secim')} style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <PlanKur durak={durak} git={git} cozdu={!plansiz || !!cozdu.data?.total} varMi={!plansiz && !eskidi} onKuruldu={() => { yenile(); setParams({}, { replace: true }) }} />
    </div>
  )

  return (
    <div className={cn('pl', (plansiz || hata || bekliyor) && 'bos')} style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <div className="pl-ust">
        <div className="pl-soz">
          {hata ? (
            <>
              <h1>Planın gelmedi.</h1>
              <p>Bağlantını kontrol edip yeniden dene.</p>
              <button type="button" className="pl-dugme" onClick={() => { plan.reload(); cozdu.reload() }}>Yeniden dene</button>
            </>
          ) : bekliyor ? <p role="status">Haftan yükleniyor…</p>
          : plansiz ? (
            <>
              <h1>{cozdu.data?.total ? 'Yolun çizilmeye hazır.' : 'Yolun ilk adımını sen at.'}</h1>
              <p>{cozdu.data?.total
                ? 'Çözdüklerine göre biz kuralım ya da konularını ve süreni sen söyle.'
                : 'On soruluk tanışma sınavını çöz. Hangi konularda zorlandığını görünce haftanı ona göre kurarız.'}</p>
              {cozdu.data?.total ? <button type="button" className="pl-dugme" onClick={() => git('yol')}>Planımı kur</button>
                : <><button type="button" className="pl-dugme" onClick={() => nav(...TANISMA_YOLU)}>Tanışma sınavına başla</button><p>Ne çalışacağın belliyse <button type="button" className="pl-yazi" onClick={() => git('konu')}>konularını kendin seç</button>.</p></>}
            </>
          ) : (
            <>
              <h1>{planBitti ? 'Planını bitirdin.' : eskidi ? 'Yeni planını kuralım.' : !n ? `${ad(iso)} dinlen.` : gunBitti ? `${ad(iso)} planın bitti.` : `${ad(iso)} ${iso === bugun ? '' : 'günü '}${n}\u00a0konu\u00a0${iso < bugun ? 'vardı' : 'var'}.`}</h1>
              {planBitti ? <p>{tarif!.ad}: bütün çalışmalar tamam. Sıradaki yolu seç.</p>
                : eskidi ? <p>{tarif ? `${tarif.ad} süresi doldu, ${tumu.filter((b) => !bitti(b)).length} çalışma kaldı.` : 'Bu plan geçen haftadan kaldı.'}</p>
                : kacan > 0 ? <p>Geçen günlerden {kacan} çalışma kaldı. {kurDugmesi('Önümdeki günlere dağıt')}</p>
                : iso !== bugun ? <p>{iso < bugun ? 'Kaçırdıklarını yine de çözebilirsin.' : 'İstersen beklemeden başlayabilirsin.'}</p>
                : gunBitti && yarin ? <p>Sıradaki gün {ad(yarin.day.slice(0, 10))}, {yarin.blocks.length} konu.</p> : null}
              {eskidi || planBitti ? <button type="button" className="pl-dugme" onClick={() => git('yol')}>Yeni plan seç</button>
                : siradaki ? <button type="button" className="pl-dugme" onClick={() => basla(siradaki)}>Başla: {siradaki.title}</button>
                : gunBitti && yarin && <button type="button" className="pl-dugme" onClick={() => setSecim(yarin.day.slice(0, 10))}>Sıradaki güne bak</button>}
            </>
          )}
          {!hata && !bekliyor && tarihSatiri}
        </div>

        {!hata && !bekliyor && !plansiz && gun && (
          <div className="pl-direk" key={iso}>
            {n ? (
              <ol>
                {gun.blocks.map((b, i) => {
                  const tamam = bitti(b), coz = b.cozulen ?? 0
                  return (
                    <li key={b.anahtar ?? i} className={cn(tamam ? 'bitti' : b === siradaki && !eskidi && 'sirada')}>
                      <button type="button" className="tahta" onClick={() => basla(b)}>
                        <strong>{b.title}</strong>
                        <span>{tamam ? 'Bitti' : b.count ? `${coz > 0 ? `${coz}/` : ''}${b.count} soru, ${NEDEN[b.kind] ?? 'çalışma'}` : 'Kitabından çalış, bitince işaretle'}</span>
                      </button>
                      {b.anahtar && <button type="button" className="pl-tik" aria-pressed={tamam} aria-label={`${b.title}: çalıştım`} title={tamam ? 'İşareti kaldır' : 'Çalıştım'} disabled={!!b.bitti && b.count > 0 && coz >= b.count} onClick={() => void isaretle(b)}><svg viewBox="0 0 24 24" aria-hidden><path d="M5 12.500l4.500 4.500L19 7.500" /></svg></button>}
                    </li>
                  )
                })}
              </ol>
            ) : <ol><li><div className="dinlen"><strong>Dinlenme günü</strong></div></li></ol>}
          </div>
        )}
      </div>

      {!hata && !bekliyor && !plansiz && (
        <div className="pl-yer">
          <ol className={cn('pl-hafta', uzun && 'uzun')} ref={hafta}>
            {gunler.map((g) => {
              const i = g.day.slice(0, 10), b = g.blocks.filter(bitti).length
              return (
                <li key={i} className={cn(i < bugun && 'gecti')}>
                  <button type="button" className={cn(i === iso && 'secili')} aria-pressed={i === iso} aria-current={i === bugun ? 'date' : undefined} onClick={() => setSecim(i)}>
                    <strong>{uzun && i !== bugun ? gunAdi(i) : ad(i)}</strong>
                    <span>{!g.blocks.length ? 'Dinlen' : b ? `${b}/${g.blocks.length} bitti` : `${g.blocks.length} konu`}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="pl-dip">
            {tarif ? <span>{tumu.length} çalışmadan {tumu.filter(bitti).length} bitti.</span> : null}
            {!eskidi && !planBitti && <>{!tarif && kurDugmesi('Planı yenile')}<button type="button" className="pl-yazi" onClick={() => git('yol')}>Başka plan seç</button></>}
          </p>
        </div>
      )}
    </div>
  )
}

const gunAdi = (iso: string) => isoTarih(iso)?.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) ?? iso
