import { useCallback, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAsync, useVeri } from '../lib/useAsync'
import { PLAN, TEKRAR } from '../lib/veriler'
import { apiGet, apiPost } from '../lib/api.js'
import { cn } from '../lib/cn'
import { hedefTarih, hedefTarihYaz, hedefEtiket, hedefIso, kalanGun } from '../lib/hedefTarih'
import { NAV_H } from '../lib/layout'
import type { RoadmapYaniti, ReviewYaniti, PlanBlok, PlanGunu } from '../lib/types'
import { TANISMA_YOLU } from '../lib/yon'
import './plan.css'

/* ═══════════════════════════════════════════════════════════════════════════
   PLAN — yol ayrımındaki tabela. Direkte seçili günün konuları (her tahta bir konu,
   basınca sorular açılır), yolun kıyısında haftanın günleri, ufukta sınav kapısı.
   Tek ana düğme: günün sıradaki konusu. Veri: GET /agents/roadmap + /practice/review.
   Biten konu yalnız ölçülünce işaretlenir (yapilan null ise hiçbir şey denmez).
   Planlayıcı YALNIZ öğrenci isteyince koşar.
   ═══════════════════════════════════════════════════════════════════════════ */

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

/** Konunun neden planda olduğu, öğrencinin diliyle. */
const NEDEN: Record<string, string> = {
  remediation: 'aynı hatan tekrar ediyor', zayif: 'zorlandığın konu', tekrar: 'pekiştirme', yeni: 'hiç çözmedin', srs: 'tekrar zamanı geldi',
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
  const gunler = useMemo<PlanGunu[]>(() => (plan.data?.steps?.days ?? []).slice(0, 7), [plan.data])
  const bugunku = gunler.find((g) => g.day.slice(0, 10) === bugun)
  const kalan = kalanGun(hedef)
  // Planlayıcı hiç soru çözmemiş öğrenciye bloksuz tek gün yazar; bu "dinlenme günü" değil, plansızlıktır.
  const plansiz = !gunler.some((g) => g.blocks.length)
  const eskidi = !plansiz && gunler.every((g) => g.day.slice(0, 10) < bugun)
  const cozdu = useAsync<{ total: number } | null>(() => (plan.data && plansiz ? apiGet('/mastery') : Promise.resolve(null)), [plan.data, plansiz])
  const gun = gunler.find((g) => g.day.slice(0, 10) === secim) ?? bugunku ?? gunler.find((g) => g.day.slice(0, 10) > bugun) ?? gunler[gunler.length - 1]
  const iso = gun?.day.slice(0, 10) ?? bugun
  const bitti = (g: PlanGunu, b: PlanBlok) => b.kazanim_id > 0 && (plan.data?.yapilan?.[g.day.slice(0, 10)]?.[b.kazanim_id] ?? 0) >= b.count
  const siradaki = gun?.blocks.find((b) => !bitti(gun, b))
  const gunBitti = !!gun?.blocks.length && !siradaki
  const ad = (i: string) => { const t = isoTarih(i); return i === bugun ? 'Bugün' : t ? GUN[t.getDay()] : i }

  const tarihKaydet = () => {
    if (!taslak || !hedefTarihYaz(taslak)) return setTarihHata(true)
    setHedef(hedefTarih()); setTaslak(null); setTarihHata(false)
    if (!plansiz) void kur() // sınav günü, yeni konu açılıp açılmayacağını belirler
  }

  /** İyimser güncelleme YOK: eski plan görünür kalır, yanıt gelince yeniden okunur. */
  const kur = async () => {
    if (kuruluyor) return
    setKuruluyor(true)
    try {
      await apiPost('/agents/pusula', { sinavTarihi: hedefIso() })
      setSecim(null)
      plan.reload()
    } catch {
      toast.error('Plan kurulamadı', { description: 'Biraz sonra yeniden dene.' })
    } finally { setKuruluyor(false) }
  }

  const tekrarBasla = () => nav('/coz', {
    state: { source: 'review', title: 'Tekrar', ...(tekrar.data?.questions?.length ? { questions: tekrar.data.questions } : {}) },
  })
  const basla = (b: PlanBlok) => (b.kazanim_id > 0
    ? nav('/coz', { state: { source: 'ai', kazanimId: b.kazanim_id, subject: b.subject, title: b.title, adet: b.count } })
    : tekrarBasla())

  const kurDugmesi = (ad: string, ana = false) => (
    <button type="button" className={ana ? 'pl-dugme' : 'pl-yazi'} disabled={kuruluyor} onClick={kur}>{kuruluyor ? 'Planın kuruluyor…' : ad}</button>
  )
  // Çözüp çözmediği bilinmeden "ilk adımını at" denmez.
  const hata = plan.error || (plansiz && cozdu.error)
  const bekliyor = !plan.data || (plansiz && !cozdu.data)

  const tarihSatiri = taslak == null ? (
    <p className="pl-sinav">{kalan > 0 ? `Sınava ${kalan} gün var` : 'Sınav günü geldi'}, {hedefEtiket(hedef)}. <button type="button" className="pl-yazi" onClick={() => setTaslak(hedefIso(hedef))}>Değiştir</button></p>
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

  return (
    <div className={cn('pl', (plansiz || hata || bekliyor) && 'bos')} style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <Manzara />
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
                ? 'Çözdüğün sorulara bakıp yedi gününü kurarız. Zorlandığın konular öne gelir, araya hiç çözmediklerin girer.'
                : 'On soruluk tanışma sınavını çöz. Hangi konularda zorlandığını görünce haftanı ona göre kurarız.'}</p>
              {cozdu.data?.total ? kurDugmesi('Haftamı planla', true) : <button type="button" className="pl-dugme" onClick={() => nav(...TANISMA_YOLU)}>Tanışma sınavına başla</button>}
            </>
          ) : (
            <>
              <h1>{eskidi ? 'Yeni haftanı kuralım.' : !n ? `${ad(iso)} dinlen.` : gunBitti ? `${ad(iso)} planın bitti.` : `${ad(iso)} ${iso === bugun ? '' : 'günü '}${n}\u00a0konu\u00a0${iso < bugun ? 'vardı' : 'var'}.`}</h1>
              {eskidi ? <p>Bu plan geçen haftadan kaldı. Yenisi son çözdüğün sorulara göre kurulur.</p>
                : iso !== bugun ? <p>{iso < bugun ? 'Kaçırdıklarını yine de çözebilirsin.' : 'İstersen beklemeden başlayabilirsin.'}</p>
                : gunBitti && yarin ? <p>Sıradaki gün {ad(yarin.day.slice(0, 10))}, {yarin.blocks.length} konu.</p> : null}
              {eskidi ? kurDugmesi('Yeni haftamı planla', true)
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
                  const tamam = bitti(gun, b), coz = plan.data?.yapilan?.[iso]?.[b.kazanim_id] ?? 0
                  return (
                    <li key={i} className={cn(tamam ? 'bitti' : b === siradaki && !eskidi && 'sirada')}>
                      <button type="button" onClick={() => basla(b)}>
                        <strong>{b.title}</strong>
                        <span>{tamam ? 'Bitti' : `${coz > 0 && b.kazanim_id > 0 ? `${coz}/` : ''}${b.count} soru, ${NEDEN[b.kind] ?? 'çalışma'}`}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            ) : <ol><li className="bitti dinlen"><strong>Dinlenme günü</strong></li></ol>}
          </div>
        )}
        <figure className="pl-kapi"><img src="/dunya/ada/sinav.webp?v=1" alt="" /><figcaption>YKS</figcaption></figure>
      </div>

      {!hata && !bekliyor && !plansiz && (
        <div className="pl-yer">
          <ol className="pl-hafta" ref={hafta}>
            {gunler.map((g) => {
              const i = g.day.slice(0, 10), b = g.blocks.filter((x) => bitti(g, x)).length
              return (
                <li key={i} className={cn(i < bugun && 'gecti')}>
                  <button type="button" className={cn(i === iso && 'secili')} aria-pressed={i === iso} aria-current={i === bugun ? 'date' : undefined} onClick={() => setSecim(i)}>
                    <strong>{ad(i)}</strong>
                    <span>{!g.blocks.length ? 'Dinlen' : b ? `${b}/${g.blocks.length} bitti` : `${g.blocks.length} konu`}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="pl-dip">
            Plan burada çözdüğün sorulara bakar, okulda ya da kitaptan çalıştığını göremez. {!eskidi && kurDugmesi('Planı yenile')}
          </p>
        </div>
      )}
    </div>
  )
}

const AGACLAR: [string, number, number, number][] = [['mavi_cam', 33, 30, 5], ['sogut', 38.5, 27, 7], ['akca_agac', 80, 29, 6], ['dev_agac', 92, 24, 8.5]]

/** Tepeler ve sınav kapısına çıkan patika. */
function Manzara() {
  return (
    <>
    <svg className="pl-manzara" viewBox="0 0 1600 420" preserveAspectRatio="none" aria-hidden>
      <path className="t1" d="M0 150C190 60 380 70 560 128S960 170 1150 92s320-60 450-14V420H0Z" />
      <path className="t2" d="M0 232C240 150 470 168 700 206s520 30 900-52V420H0Z" />
      <path className="yolu" d="M-20 420C120 330 420 356 700 318S1180 296 1290 232c60-36 74-70 62-96 4 28-30 54-96 86C1130 282 940 262 690 284S150 296-20 356Z" />
    </svg>
    {AGACLAR.map(([ad, x, y, g]) => <img key={ad} className="pl-agac" src={`/bahce-oyun/arayuz/agac_${ad}.webp`} alt="" style={{ left: `${x}%`, bottom: `${y}%`, '--g': `${g}vw` } as CSSProperties} />)}
    </>
  )
}
