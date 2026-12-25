import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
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
   PLAN — sınava giden yol. Haftanın her günü gökte bir ada; yol sağ yukarıdaki
   sınav kapısına çıkar. Tek ana düğme başlıktadır: bugünün ilk işi ya da yeni hafta.
   Veri: GET /agents/roadmap + /practice/review. Tamamlanma ve süre planda YOK,
   o yüzden geçmiş güne "yapıldı" denmez, yalnız solar (null ≠ 0).
   Planlayıcı YALNIZ öğrenci isteyince koşar.
   ═══════════════════════════════════════════════════════════════════════════ */

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

/** Planlayıcının blok türü → öğrencinin dili. */
const TUR: Record<string, string> = { remediation: 'zayıf konun', srs: 'tekrar', tekrar: 'pekiştirme', yeni: 'yeni konu' }

/** 'YYYY-MM-DD' → yerel Date (öğlen çıpası: saat dilimi kaymasına karşı). */
const isoTarih = (iso: string): Date | null => {
  const d = new Date(iso.slice(0, 10) + 'T12:00:00')
  return Number.isNaN(d.getTime()) ? null : d
}

/** Yolun kıvrımı: adaların dikey kayması (0 = en alt, 1 = en üst). Son gün kapıya en yakın olan. */
const KIVRIM = [0.12, 0, 0.3, 0.16, 0.5, 0.38, 0.78]

export function Rota() {
  const nav = useNavigate()
  const plan = useVeri(PLAN)
  const tekrar = useVeri(TEKRAR)
  const [kuruluyor, setKuruluyor] = useState(false)
  // Gerekçe yalnız planlayıcı bu oturumda koştuysa bilinir (GET ucu taşımaz).
  const [gerekce, setGerekce] = useState<string | null>(null)
  const [hedef, setHedef] = useState(() => hedefTarih()) // TEK kaynak: lib/hedefTarih.ts (Bugün de oradan okur)
  const [taslak, setTaslak] = useState<string | null>(null)
  const [tarihHata, setTarihHata] = useState(false)

  const bugun = new Date().toLocaleDateString('en-CA')
  const gunler = useMemo<PlanGunu[]>(() => (plan.data?.steps?.days ?? []).slice(0, 7), [plan.data])
  const bugunku = gunler.find((g) => g.day.slice(0, 10) === bugun)
  const eskidi = gunler.length > 0 && gunler.every((g) => g.day.slice(0, 10) < bugun)
  const kalan = kalanGun(hedef)
  // Planlayıcı hiç soru çözmemiş öğrenciye bloksuz tek gün yazar; bu "dinlenme günü" değil, plansızlıktır.
  const plansiz = !gunler.some((g) => g.blocks.length)
  const cozdu = useAsync<{ total: number } | null>(() => (plan.data && plansiz ? apiGet('/mastery') : Promise.resolve(null)), [plan.data, plansiz])
  const ilkIs = bugunku?.blocks[0]

  const tarihKaydet = () => {
    if (!taslak || !hedefTarihYaz(taslak)) return setTarihHata(true)
    setHedef(hedefTarih()); setTaslak(null); setTarihHata(false)
  }

  /** İyimser güncelleme YOK: eski plan görünür kalır, yanıt gelince yeniden okunur. */
  const kur = async () => {
    if (kuruluyor) return
    setKuruluyor(true)
    try {
      const r = await apiPost('/agents/pusula', {})
      if (r?.summary) setGerekce(String(r.summary))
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

  return (
    <div className="pl" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <header className="pl-ust">
        <div className="pl-soz">
          <h1>{kalan > 0 ? `Sınava ${kalan} gün var.` : 'Sınav günü geldi.'}</h1>
          {taslak == null ? (
            <p>Hedefin {hedefEtiket(hedef)}. <button type="button" className="pl-yazi" onClick={() => setTaslak(hedefIso(hedef))}>Tarihi değiştir</button></p>
          ) : (
            <form className="pl-tarih" onSubmit={(e) => { e.preventDefault(); tarihKaydet() }}>
              <input type="date" value={taslak} min={bugun} aria-label="Sınav tarihi" aria-invalid={tarihHata} onChange={(e) => { setTaslak(e.target.value); setTarihHata(false) }} />
              <button type="submit" className="pl-yazi">Kaydet</button>
              <button type="button" className="pl-yazi" onClick={() => { setTaslak(null); setTarihHata(false) }}>Vazgeç</button>
              {tarihHata && <p role="alert">Bugünden sonraki bir gün seç.</p>}
            </form>
          )}
          {/* Sayı servis edilebilen setten gelir (soru sayısı); 0 ölçülmüş sıfırdır, sessiz kalınır. */}
          {(tekrar.data?.count ?? 0) > 0 && (
            <p className="pl-tekrar">Bugün tekrar zamanı gelen {tekrar.data!.count} soru var. <button type="button" className="pl-yazi" onClick={tekrarBasla}>Tekrar et</button></p>
          )}
          {eskidi && <p role="status">Bu plan geçen haftadan kaldı.</p>}
          {eskidi ? kurDugmesi('Yeni haftamı planla', true)
            : ilkIs && <button type="button" className="pl-dugme" onClick={() => basla(ilkIs)}>Başla: {ilkIs.title}</button>}
        </div>
        <figure className="pl-kapi">
          <img src="/dunya/ada/sinav.webp?v=1" alt="" />
          <figcaption>YKS</figcaption>
        </figure>
      </header>

      {hata ? (
          <Orta>
            <h2>Planın gelmedi.</h2>
            <p>Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.</p>
            <button type="button" className="pl-dugme" onClick={() => { plan.reload(); cozdu.reload() }}>Yeniden dene</button>
          </Orta>
        ) : bekliyor ? <Orta><p role="status">Haftan yükleniyor…</p></Orta>
        : plansiz ? (
          <Orta>
            <h2>{cozdu.data?.total ? 'Yolun çizilmeye hazır.' : 'Yolun ilk adımını sen at.'}</h2>
            <p>{cozdu.data?.total
              ? 'Çözdüğün sorulara bakıp yedi günlük bir plan kurarız. Zayıf konuların öne gelir.'
              : 'Plan, nerede olduğunu bilince kurulur. On soruluk tanışma sınavını çöz, haftan buna göre çizilsin.'}</p>
            {cozdu.data?.total ? kurDugmesi('Haftamı planla', true) : <button type="button" className="pl-dugme" onClick={() => nav(...TANISMA_YOLU)}>Tanışma sınavına başla</button>}
          </Orta>
        ) : (
          <>
            <ol className="pl-yol">
              <Iz n={gunler.length} />
              {gunler.map((g, i) => {
                const iso = g.day.slice(0, 10), t = isoTarih(iso)
                const durum = iso === bugun ? 'bugun' : iso < bugun ? 'gecti' : 'sonra'
                return (
                  <li key={g.day} className={durum} style={{ '--yuk': KIVRIM[i + 7 - gunler.length] } as CSSProperties} aria-current={durum === 'bugun' ? 'date' : undefined}>
                    <img src={`/dunya/ada/g${durum === 'gecti' ? 0 : durum === 'bugun' ? 1 : 2}.webp?v=1`} alt="" />
                    <div>
                      <h2>{durum === 'bugun' ? 'Bugün' : t ? GUN[t.getDay()] : iso}</h2>
                      {g.blocks.length ? g.blocks.map((b, j) => (
                        <Fragment key={j}>
                          <p><strong>{b.title}</strong>{b.count} soru, {TUR[b.kind] ?? 'çalışma'}</p>
                          {durum === 'bugun' && <button type="button" className="pl-yazi" aria-label={`Başla: ${b.title}`} onClick={() => basla(b)}>Başla</button>}
                        </Fragment>
                      )) : <p>Dinlenme günü.</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
            <footer className="pl-dip">
              {gerekce && <p>{gerekce}</p>}
              {!eskidi && <p>{!bugunku && 'Planında bugün yok. '}Son çözdüklerin planı değiştirebilir. {kurDugmesi('Planı yenile')}</p>}
            </footer>
          </>
        )}
    </div>
  )
}

/** Adaları birleştiren taş izi (yalnız geniş ekran; telefonda günler alt alta). */
function Iz({ n }: { n: number }) {
  const p = KIVRIM.slice(7 - n).map((y, i) => [((i + 0.5) / n) * 100, (1 - y) * 100])
  const son = [87, -22]
  const d = [...p, son].reduce((s, [x, y], i, a) => {
    if (!i) return `M${x} ${y}`
    const [ox, oy] = a[i - 1], m = (ox + x) / 2
    return `${s}C${m} ${oy} ${m} ${y} ${x} ${y}`
  }, '')
  return <li className="pl-iz" aria-hidden><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d={d} /></svg></li>
}

const Orta = ({ children }: { children: ReactNode }) => <div className="pl-orta">{children}</div>
