import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAsync } from '../lib/useAsync'
import { apiGet } from '../lib/api.js'
import { dersAnahtar, gunEtiketi } from '../lib/format'
import { bagla, bol, bulunma, kademe, serp, yaziyla, type Kutu, type Nokta } from '../lib/gokyuzu'
import type { RontgenNode, RontgenYanit, TrendGunu } from '../lib/types'
import { cn } from '../lib/cn'
import { NAV_H } from '../lib/layout'
import { gunlukHedef } from './Bugun'
import './analizler.css'

/* ═══════════════════════════════════════════════════════════════════════════
   ANALİZLER — gece gökyüzü. Her konu bir yıldız, her ders bir takımyıldız:
   sönük yıldız = zayıf konu, seçilince solda adı ve "çöz" düğmesi çıkar.
   Derse dokununca o takımyıldız büyür (?ders=, paylaşılabilir). Ufkun altında:
   günlerin (?donem=), tuzaklar, süre ve müfredatın ne kadarına bakıldığı.
   Veri: GET /mastery/rontgen + /questions/ai/topics. Veri yoksa bölüm çizilmez (null ≠ 0).
   Teşhis dili öğrenciye SIZMAZ (ürün kuralı).
   ═══════════════════════════════════════════════════════════════════════════ */

const GUN_MS = 86_400_000
/**
 * Tarih-YALNIZ dizgiler için gün farkı. BUGÜN = 0.
 * ⚠️ Çıpa 12:00 (UTC kaymasına karşı) olduğundan öğleden önce bugünün farkı -1 çıkar ve
 * bugün hiçbir kovaya girmezdi; bu yüzden sonuç sıfıra TABANLANIR.
 */
const gunF = (gun: string): number => Math.max(0, Math.floor((Date.now() - +new Date(gun + 'T12:00:00')) / GUN_MS))

/** Backend trend penceresi 84 gündür; "12 hafta" bu tavana oturur. */
const DONEMLER = [['7', '7 gün', 7], ['30', '30 gün', 30], ['tumu', '12 hafta', 84]] as const

const KADEME_AD = { zayif: 'zayıf', gelisiyor: 'gelişiyor', saglam: 'sağlam' } as const

interface Konu { kazanimId: number; title: string; subject: string; count: number }
interface Ders { key: string; ad: string; nodes: RontgenNode[]; ort: number; zayif: number }

export function Harita() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const rontgen = useAsync<RontgenYanit>(() => apiGet('/mastery/rontgen'), [])
  const konular = useAsync<{ subjects: Array<{ subject: string; topics: Konu[] }> }>(() => apiGet('/questions/ai/topics'), [])

  const filtre = (k: string, v: string | null): void => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }

  const nodes = useMemo(() => rontgen.data?.nodes ?? [], [rontgen.data])
  const dersler = useMemo<Ders[]>(() => {
    const m = new Map<string, Ders>()
    for (const n of nodes) {
      const key = dersAnahtar(n.subject)
      const d = m.get(key) ?? { key, ad: n.subject, nodes: [], ort: 0, zayif: 0 }
      d.nodes.push(n); d.ort += n.mastery; d.zayif += kademe(n.mastery) === 'zayif' ? 1 : 0
      m.set(key, d)
    }
    return [...m.values()].map((d) => ({ ...d, ort: d.ort / d.nodes.length })).sort((a, b) => b.nodes.length - a.nodes.length)
  }, [nodes])
  const havuz = useMemo(
    () => new Map((konular.data?.subjects ?? []).flatMap((s) => s.topics).map((k) => [k.kazanimId, k])),
    [konular.data],
  )

  const calis = (n: { kazanimId: number; subject: string; title: string }): void => {
    nav('/coz', { state: { source: 'ai', kazanimId: n.kazanimId, subject: n.subject, title: n.title } })
  }

  if (rontgen.loading) return <Bosluk><p role="status">Yıldızların yükleniyor…</p></Bosluk>
  if (rontgen.error) return (
    <Bosluk>
      <h1>Gökyüzün açılmadı.</h1>
      <p>Analizlerin sunucudan gelmedi. Bağlantını kontrol edip yeniden dene.</p>
      <button type="button" className="an-dugme" onClick={() => rontgen.reload()}>Yeniden dene</button>
    </Bosluk>
  )
  if (!nodes.length) return (
    <Bosluk>
      <h1>Gökyüzün henüz karanlık.</h1>
      <p>Çözdüğün her konu burada bir yıldız olur; iyi bildiklerin parlak yanar. On soruluk tanışma sınavı ilk yıldızlarını çıkarır.</p>
      <button type="button" className="an-dugme" onClick={() => nav('/coz', { state: { source: 'tanisma', title: 'Tanışma Sınavı' } })}>Tanışma sınavına başla</button>
    </Bosluk>
  )

  // Bilinmeyen ?ders= (eski bağlantı) bütün gökyüzüne düşer.
  const ders = dersler.find((d) => d.key === params.get('ders')) ?? null
  const donem = DONEMLER.find(([k]) => k === params.get('donem')) ?? DONEMLER[1]

  return (
    <div className="an" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <Gokyuzu dersler={dersler} ders={ders} havuz={havuz} havuzHazir={!konular.loading} onDers={(k) => filtre('ders', k)} onCalis={calis} />
      <div className="an-yer">
        <Gunler trend={rontgen.data?.trend ?? []} donem={donem} onDonem={(k) => filtre('donem', k === '30' ? null : k)} zorluk={rontgen.data?.zorluk} />
        <Ayrinti nodes={nodes} traps={rontgen.data?.traps ?? []} onCalis={calis} />
        <Mufredat dersler={dersler} mufredat={rontgen.data?.curriculum ?? []} havuz={havuz} onCalis={calis} />
      </div>
    </div>
  )
}

/* ═══ GÖKYÜZÜ ════════════════════════════════════════════════════════════════ */

interface Yildiz { n: RontgenNode; p: Nokta; r: number }
interface Takim { d: Ders; kutu: Kutu; yildizlar: Yildiz[]; cizgi: [number, number][] }
interface Etiket { id: number; x: number; y: number; ad: string; saga: boolean }

const kisalt = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

/** Takımyıldız çizgisi bu kutunun üstünden geçiyor mu (çizgi boyunca örneklenir). */
const ustundenGecer = (t: Takim, k: Kutu) => t.cizgi.some(([a, b]) => {
  const p = t.yildizlar[a].p, q = t.yildizlar[b].p
  return Array.from({ length: 25 }, (_, i) => i / 24).some((o) => {
    const x = p.x + (q.x - p.x) * o, y = p.y + (q.y - p.y) * o
    return x > k.x && x < k.x + k.w && y > k.y && y < k.y + k.h
  })
})

/** Yazıları yıldızlara ve birbirine çarptırmadan yerleştirir; sığmayan yazılmaz (yıldıza gelince görünür). */
function etiketle(takimlar: Takim[], hepsi: boolean, alan: Kutu): Etiket[] {
  const dolu: Kutu[] = takimlar.flatMap((t) => [
    { x: t.kutu.x, y: t.kutu.y, w: t.d.ad.length * 13 + 16, h: 34 },
    ...t.yildizlar.map(({ p, r }) => ({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 })),
  ])
  const carp = (a: Kutu) => dolu.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)
  const cikan: Etiket[] = []
  for (const t of takimlar) {
    const aday = [...t.yildizlar].sort((a, b) => a.n.mastery - b.n.mastery)
    let kalan = hepsi ? aday.length : 3
    for (const { n, p, r } of aday) {
      if (!kalan) break
      const ad = kisalt(n.title, hepsi ? 34 : 22), w = ad.length * 7.4 + 6
      // r + 13: seçilince çıkan halka (r + 9) yazıya binmesin
      const uygun = [
        { x: p.x + r + 13, y: p.y - 10, saga: true }, { x: p.x - r - 13 - w, y: p.y - 10, saga: false },
        { x: p.x - w / 2, y: p.y + r + 10, saga: true }, { x: p.x - w / 2, y: p.y - r - 30, saga: true },
      ].filter((y) => y.x >= alan.x && y.x + w <= alan.x + alan.w && !carp({ x: y.x, y: y.y, w, h: 20 }))
      const yer = uygun.find((y) => !ustundenGecer(t, { x: y.x, y: y.y, w, h: 20 })) ?? uygun[0]
      if (!yer) continue
      dolu.push({ x: yer.x, y: yer.y, w, h: 20 })
      cikan.push({ id: n.kazanimId, x: yer.saga ? yer.x : yer.x + w, y: yer.y, ad, saga: yer.saga })
      kalan--
    }
  }
  return cikan
}

function baslikYaz(dersler: Ders[], ders: Ders | null): string {
  const bak = ders ? [ders] : dersler
  const iyi = [...bak].filter((d) => d.ort >= 0.75).sort((a, b) => b.ort - a.ort)[0]
  const zor = [...bak].sort((a, b) => b.zayif - a.zayif)[0]
  const par = iyi ? `${iyi.ad} parlıyor.` : ''
  const son = zor.zayif ? `${bulunma(zor.ad)} ${yaziyla(zor.zayif)} yıldız sönük.` : ''
  return [par, son].filter(Boolean).join(' ') || (ders ? `${bulunma(ders.ad)} sönük yıldız yok.` : 'Sönük yıldızın yok.')
}

function Gokyuzu({ dersler, ders, havuz, havuzHazir, onDers, onCalis }: {
  dersler: Ders[]; ders: Ders | null; havuz: Map<number, Konu>; havuzHazir: boolean
  onDers: (k: string | null) => void; onCalis: (n: RontgenNode) => void
}) {
  const alanRef = useRef<HTMLDivElement>(null)
  const [olcu, setOlcu] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = alanRef.current
    if (!el) return
    const bak = () => setOlcu({ w: el.clientWidth, h: el.clientHeight })
    bak()
    const g = new ResizeObserver(bak); g.observe(el)
    return () => g.disconnect()
  }, [])
  const dar = olcu.w > 0 && olcu.w < 620

  // Sönükler: en zayıftan başlar. En az iki kez denenmiş ve sorusu hazır olanlar öne alınır.
  const sira = useMemo(() => (ders ? ders.nodes : dersler.flatMap((d) => d.nodes))
    .slice().sort((a, b) => +(b.attempts >= 2) - +(a.attempts >= 2) || +havuz.has(b.kazanimId) - +havuz.has(a.kazanimId) || a.mastery - b.mastery),
  [dersler, ders, havuz])
  const [secilen, setSecilen] = useState<number | null>(null)
  const [dokundu, setDokundu] = useState(false)
  useEffect(() => { setSecilen(null); setDokundu(false) }, [ders?.key])
  const s = sira.find((n) => n.kazanimId === secilen) ?? sira[0]
  const sonukler = sira.filter((n) => kademe(n.mastery) === 'zayif')
  const sonraki = sonukler.length > 1 ? sonukler[(sonukler.indexOf(s) + 1) % sonukler.length] : null

  const takimlar = useMemo<Takim[]>(() => {
    if (!olcu.w) return []
    const bak = ders ? [ders] : dersler
    const ust = 44, kutular = bol(bak.map((d) => d.nodes.length + 5), { x: 0, y: 0, w: olcu.w, h: olcu.h })
    return bak.map((d, i) => {
      const k = kutular[i], pay = dar ? 14 : 26
      // Az konulu ders küçük durur: iki yıldız koca gökte birbirinden kopmasın.
      const tavan = (ders ? 210 : 140) * Math.sqrt(d.nodes.length) + 40
      const ic = { x: k.x + pay, y: k.y + ust + 8, w: Math.min(tavan, Math.max(20, k.w - pay * 2 - (dar ? 0 : 30))), h: Math.min(tavan, Math.max(20, k.h - ust - 34)) }
      // Yıldız boyu, payına düşen boşluğa göre: kalabalık derste küçülür, üst üste binmez.
      const taban = Math.min(ders ? 21 : 17, Math.sqrt((ic.w * ic.h) / d.nodes.length) * 0.3)
      const nk = [...d.nodes].sort((a, b) => a.kazanimId - b.kazanimId)
      const p = serp(nk.length, ic, d.key)
      return { d, kutu: { ...k, x: k.x + pay - 8 }, cizgi: bagla(p), yildizlar: nk.map((n, j) => ({ n, p: p[j], r: Math.max(6, taban * (0.62 + n.mastery * 0.5)) })) }
    })
  }, [dersler, ders, olcu, dar])
  const etiketler = useMemo(
    () => (dar && !ders ? [] : etiketle(takimlar, !!ders, { x: 0, y: 0, w: olcu.w, h: olcu.h })),
    [takimlar, ders, dar, olcu],
  )
  const secYildiz = takimlar.flatMap((t) => t.yildizlar).find((y) => y.n.kazanimId === s.kazanimId)
  const konu = havuz.get(s.kazanimId)

  // Dar ekranda yıldıza dokununca bilgi yıldızların YANINA iner (yukarıdaki söz ekran dışında kalıyordu).
  const yakin = dokundu && dar && !!ders
  const panel = (
    <div className={cn('an-secili', yakin && 'yakin')} aria-live="polite">
      <h2>{s.title}</h2>
      <p>{s.subject}, {KADEME_AD[kademe(s.mastery)]}. {s.attempts} soruda {s.correct} doğru.</p>
      <div className="an-eylem">
        {konu
          ? <button type="button" className="an-dugme" onClick={() => onCalis(s)}>{kademe(s.mastery) === 'zayif' ? 'Bu yıldızı yak' : 'Parlatmaya devam et'}: {Math.min(10, konu.count)} soru</button>
          : havuzHazir && <p>Bu konunun soruları hazırlanıyor.</p>}
        {sonraki && <button type="button" className="an-yazi" onClick={() => setSecilen(sonraki.kazanimId)}>Başka bir sönük yıldız</button>}
      </div>
    </div>
  )

  return (
    <section className="an-gok" aria-label="Konu haritası">
      <Yildizlar />
      <Ufuk />
      <div className="an-soz">
        {ders && <button type="button" className="an-yazi" onClick={() => onDers(null)}>Bütün gökyüzüne dön</button>}
        <h1>{baslikYaz(dersler, ders)}</h1>
        {!yakin && panel}
      </div>

      <div className={cn('an-alan', dar && !ders && 'dar')} ref={alanRef}>
        <svg key={ders?.key ?? 'hepsi'} width={olcu.w} height={olcu.h} aria-hidden>
          {takimlar.map((t) => t.cizgi.map(([a, b]) => (
            <line key={`${t.d.key}${a}-${b}`} x1={t.yildizlar[a].p.x} y1={t.yildizlar[a].p.y} x2={t.yildizlar[b].p.x} y2={t.yildizlar[b].p.y} />
          )))}
        </svg>
        {takimlar.map((t) => (
          <button
            key={t.d.key} type="button" className="an-ders" disabled={!!ders}
            style={{ left: t.kutu.x, top: t.kutu.y, '--gw': `${t.kutu.w - 16}px`, '--gh': `${t.kutu.h}px` } as CSSProperties}
            aria-label={`${t.d.ad}: ${t.d.nodes.length} konu, ${t.d.zayif} zayıf. Yakından bak`}
            onClick={() => onDers(t.d.key)}
          >{t.d.ad}</button>
        ))}
        {takimlar.flatMap((t) => t.yildizlar).map(({ n, p, r }) => {
          const k = kademe(n.mastery)
          return (
            <button
              key={n.kazanimId} type="button" className={cn('an-yildiz', k, n === s && 'secili')}
              tabIndex={dar && !ders ? -1 : undefined} aria-pressed={n === s}
              aria-label={`${n.title}, ${n.subject}, ${KADEME_AD[k]}, ${n.attempts} soruda ${n.correct} doğru`}
              style={{ left: p.x, top: p.y, '--r': `${r}px` } as CSSProperties}
              onClick={() => { setSecilen(n.kazanimId); setDokundu(true) }}
            >
              <svg viewBox="-10 -10 20 20" aria-hidden>
                {k === 'zayif' ? <circle r="6" /> : <path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" />}
              </svg>
              <span aria-hidden>{n.title}</span>
            </button>
          )
        })}
        {etiketler.map((e) => (
          <span key={e.id} className={cn('an-etiket', !e.saga && 'sola', e.id === s.kazanimId && 'secili')} style={{ left: e.x, top: e.y }} aria-hidden>{e.ad}</span>
        ))}
        {dar && ders && <button type="button" className="an-yazi an-geri" onClick={() => onDers(null)}>Bütün gökyüzü</button>}
        {secYildiz && <i className="an-hedef" style={{ left: secYildiz.p.x, top: secYildiz.p.y, '--r': `${secYildiz.r + 9}px` } as CSSProperties} aria-hidden />}
      </div>

      {yakin && panel}
      <ul className="an-anahtar" aria-label="Yıldızların anlamı">
        <li className="zayif"><svg viewBox="-10 -10 20 20" aria-hidden><circle r="6" /></svg>zayıf</li>
        <li className="gelisiyor"><svg viewBox="-10 -10 20 20" aria-hidden><path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" /></svg>gelişiyor</li>
        <li className="saglam"><svg viewBox="-10 -10 20 20" aria-hidden><path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" /></svg>sağlam</li>
      </ul>
    </section>
  )
}

/** Uzaktaki yıldızlar: süs, veri değil (küçük ve soluk; adı yok, tıklanmaz). */
const UZAK = serp(150, { x: 0, y: 0, w: 100, h: 82 }, 'uzak')
const Yildizlar = () => (
  <svg className="an-uzak" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
    {UZAK.map((p, i) => <path key={i} d={`M${p.x} ${p.y}h0`} strokeWidth={1 + (i % 3) * 0.6} opacity={0.14 + (i % 5) * 0.08} />)}
  </svg>
)

const Ufuk = () => (
  <div className="an-ufuk" aria-hidden>
    <img src="/bahce-oyun/arayuz/agac_burgu.webp" alt="" style={{ right: '11%', height: 134, bottom: 50 }} />
    <img src="/bahce-oyun/arayuz/agac_mavi_cam.webp" alt="" style={{ right: '4%', height: 92, bottom: 64 }} />
    <img src="/bahce-oyun/arayuz/agac_egri_agac.webp" alt="" style={{ left: '3.5%', height: 108, bottom: 50 }} />
    <svg viewBox="0 0 1440 90" preserveAspectRatio="none"><path d="M0 34C260 -22 520 14 780 30S1240 2 1440 18V90H0Z" /></svg>
  </div>
)

function Bosluk({ children }: { children: ReactNode }) {
  return (
    <div className="an" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <section className="an-gok bos"><Yildizlar /><Ufuk /><div className="an-soz">{children}</div></section>
    </div>
  )
}

/* ═══ UFKUN ALTI ═════════════════════════════════════════════════════════════ */

const topla = (gunler: TrendGunu[]) => gunler.reduce((t, g) => ({ s: t.s + g.solved, d: t.d + g.correct }), { s: 0, d: 0 })
const yuzde = (t: { s: number; d: number }) => (t.s ? Math.round((t.d / t.s) * 100) : null)

/** Günler: her gün bir ot. Boyu çözülen soru, parlak kısmı doğrular; boş gün boş toprak kalır. */
function Gunler({ trend, donem, onDonem, zorluk }: {
  trend: TrendGunu[]; donem: (typeof DONEMLER)[number]; onDonem: (k: string) => void; zorluk?: RontgenYanit['zorluk']
}) {
  const [, , gun] = donem
  const hedef = gunlukHedef()
  const gunler = useMemo(() => {
    const m = new Map(trend.map((g) => [g.date, g]))
    return Array.from({ length: gun }, (_, i) => {
      const date = new Date(Date.now() - (gun - 1 - i) * GUN_MS).toLocaleDateString('en-CA')
      return m.get(date) ?? { date, solved: 0, correct: 0, xp: 0 }
    })
  }, [trend, gun])
  if (!trend.some((g) => g.solved > 0)) return null

  const bu = topla(trend.filter((g) => gunF(g.date) < 7)), gecen = topla(trend.filter((g) => gunF(g.date) >= 7 && gunF(g.date) < 14))
  const fark = bu.s - gecen.s, y = yuzde(bu), yg = yuzde(gecen)
  const maks = Math.max(hedef, ...gunler.map((g) => g.solved))
  const z = zorluk && zorluk.kolay + zorluk.orta + zorluk.zor > 0 ? zorluk : null
  const calisilan = gunler.filter((g) => g.solved > 0).length

  return (
    <section>
      <div className="an-bas">
        <div>
          <h2>{bu.s ? `Son 7 günde ${bu.s} soru çözdün.` : 'Son 7 günde soru çözmedin.'}</h2>
          <p>
            {gecen.s > 0 && (fark === 0 ? 'Önceki 7 günle aynı. ' : `Önceki 7 günden ${Math.abs(fark)} ${fark > 0 ? 'fazla' : 'az'}. `)}
            {y != null && `Yüzde ${y} doğru${yg != null && yg !== y ? `, önceki hafta yüzde ${yg}` : ''}.`}
          </p>
        </div>
        <div className="an-donem" role="group" aria-label="Gösterilen süre">
          {DONEMLER.map(([k, ad]) => <button key={k} type="button" aria-pressed={k === donem[0]} onClick={() => onDonem(k)}>{ad}</button>)}
        </div>
      </div>
      <div className="an-cayir" role="img" aria-label={`Son ${gun} günün ${calisilan} gününde soru çözdün. Günlük hedefin ${hedef} soru.`}>
        <div className="an-hedefcizgi" style={{ bottom: `${(hedef / maks) * 100}%` }}><span>hedef {hedef}</span></div>
        {gunler.map((g) => (
          <div key={g.date} className="an-gun" title={`${gunEtiketi(g.date)}: ${g.solved ? `${g.solved} soru, ${g.correct} doğru` : 'çalışma yok'}`}>
            {g.solved > 0 && <i style={{ height: `${(g.solved / maks) * 100}%` }}><b style={{ height: `${(g.correct / g.solved) * 100}%` }} /></i>}
          </div>
        ))}
      </div>
      <div className="an-eksen"><span>{gunEtiketi(gunler[0].date)}</span><span className="an-renk"><i />doğru <i className="yanlis" />yanlış</span><span>bugün</span></div>
      {z && <p className="an-dip">Son 30 günde {z.kolay} kolay, {z.orta} orta, {z.zor} zor soru çözdün.</p>}
    </section>
  )
}

function Ayrinti({ nodes, traps, onCalis }: {
  nodes: RontgenNode[]; traps: RontgenYanit['traps']; onCalis: (n: { kazanimId: number; subject: string; title: string }) => void
}) {
  const yavas = nodes.filter((n) => n.avgLatencyMs != null && n.attempts >= 3)
    .sort((a, b) => (b.avgLatencyMs ?? 0) - (a.avgLatencyMs ?? 0)).slice(0, 4)
  if (!traps.length && !yavas.length) return null
  const maks = Math.max(...yavas.map((n) => (n.avgLatencyMs ?? 0) / 1000))
  return (
    <section className="an-iki">
      {traps.length > 0 && (
        <div>
          <h2>Aynı şıkka takıldıkların</h2>
          <ul className="an-tuzak">
            {traps.slice(0, 4).map((t) => (
              <li key={`${t.kazanimId}${t.selectedOption}`}>
                <b aria-hidden>{t.selectedOption}</b>
                <span><strong>{t.title}</strong>Yanlışlarının {t.missCount} tanesinde {t.selectedOption} dedin.</span>
                <button type="button" className="an-yazi" onClick={() => onCalis(t)} aria-label={`${t.title} çalış`}>Çalış</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {yavas.length > 0 && (
        <div>
          <h2>En çok vaktini alanlar</h2>
          <ul className="an-hiz">
            {yavas.map((n) => {
              const sn = Math.round((n.avgLatencyMs ?? 0) / 1000)
              return (
                <li key={n.kazanimId}>
                  <span><strong>{n.title}</strong>{sn} sn</span>
                  <div style={{ width: `${(sn / maks) * 100}%` }} />
                </li>
              )
            })}
          </ul>
          <p className="an-dip">Soru başına ortalama süren. Kendi ortalamanın iki katından uzun süren doğru cevap, yıldızını daha yavaş parlatır.</p>
        </div>
      )}
    </section>
  )
}

/** Müfredat: her konu bir nokta; bakılanlar yanar. */
function Mufredat({ dersler, mufredat, havuz, onCalis }: {
  dersler: Ders[]; mufredat: RontgenYanit['curriculum']; havuz: Map<number, Konu>; onCalis: (k: Konu) => void
}) {
  const satir = useMemo(() => {
    const m = new Map<string, { ad: string; toplam: number }>()
    for (const c of mufredat) {
      const k = dersAnahtar(c.subject), e = m.get(k) ?? { ad: c.subject, toplam: 0 }
      e.toplam += c.total; m.set(k, e)
    }
    return [...m].map(([k, e]) => ({ key: k, ...e, bakilan: Math.min(e.toplam, dersler.find((d) => d.key === k)?.nodes.length ?? 0) }))
  }, [mufredat, dersler])
  const toplam = satir.reduce((s, d) => s + d.toplam, 0), bakilan = satir.reduce((s, d) => s + d.bakilan, 0)
  if (!toplam) return null
  const bilinen = new Set(dersler.flatMap((d) => d.nodes.map((n) => n.kazanimId)))
  const yeni = [...havuz.values()].find((k) => !bilinen.has(k.kazanimId))
  return (
    <section>
      <h2>{toplam} konunun {bakilan} tanesini gördün.</h2>
      <div className="an-mufredat">
        {satir.map((d) => (
          <div key={d.key}>
            <div className="an-noktalar" aria-hidden>{Array.from({ length: d.toplam }, (_, i) => <i key={i} className={i < d.bakilan ? 'yanik' : undefined} />)}</div>
            <strong>{d.ad}</strong> {d.bakilan}/{d.toplam}
          </div>
        ))}
      </div>
      {yeni && (
        <p className="an-yeni">Hiç bakmadığın bir konu: <strong>{yeni.title}</strong>
          <button type="button" className="an-yazi" onClick={() => onCalis(yeni)}>Başla</button>
        </p>
      )}
    </section>
  )
}
