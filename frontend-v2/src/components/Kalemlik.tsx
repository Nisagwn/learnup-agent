import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ALETLER, ciz, doluMu, dokunmaMi, type Alet, type Cizgi } from '../lib/cizim'
import { cn } from '../lib/cn'
import './kalemlik.css'

/*
 * KALEMLİK: sorunun üstüne çizim. Kutu alt satırdadır (KalemKutusu), tuval sorunun üstündedir (CizimAlani).
 * Çizimler soru soru durur, set boyunca kaybolmaz; sunucuya gitmez.
 */
export function useKalemlik() {
  const [acik, setAcik] = useState(false)
  const [alet, setAlet] = useState<Alet>('kursun')
  const cizimler = useRef(new Map<string, Cizgi[]>())
  const [surum, setSurum] = useState(0)
  /** Son çizilen soru: ödevde sorular alt alta olduğundan geri al ve temizle ona uygulanır. */
  const son = useRef<string | null>(null)
  const oku = (soru: string) => cizimler.current.get(soru) ?? []
  const yaz = (soru: string, liste: Cizgi[]) => { cizimler.current.set(soru, liste); son.current = soru; setSurum((n) => n + 1) }
  return { acik, setAcik, alet, setAlet, surum, oku, yaz, son }
}
type K = ReturnType<typeof useKalemlik>

export function CizimAlani({ k, soru }: { k: K; soru: string }) {
  const tuval = useRef<HTMLCanvasElement>(null)
  const guncel = useRef(k)
  guncel.current = k
  const suren = useRef<Cizgi | null>(null)

  const boya = () => {
    const t = tuval.current, c = t?.getContext('2d')
    if (!t || !c) return
    const liste = [...guncel.current.oku(soru), ...(suren.current ? [suren.current] : [])]
    const w = t.clientWidth, h = t.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1)
    // boş tuval bellek tutmasın (ödevde her sorunun kendi tuvali var)
    const [en, boy] = liste.length ? [Math.round(w * dpr), Math.round(h * dpr)] : [1, 1]
    if (t.width !== en || t.height !== boy) { t.width = en; t.height = boy }
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    ciz(c, w / 2, liste, getComputedStyle(t).color, document.documentElement.classList.contains('dark'))
  }
  useEffect(boya, [k.surum, soru]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = tuval.current!
    const izle = new ResizeObserver(boya)
    izle.observe(t)
    const parmaklar = new Map<number, number>()
    let cizen: number | null = null, basladi = 0, kare = 0, kalemVar = false, kaydirY: number | null = null
    const nokta = (e: PointerEvent) => { const r = t.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top] }
    const iste = () => { kare ||= requestAnimationFrame(() => { kare = 0; boya() }) }
    const orta = () => [...parmaklar.values()].reduce((a, b) => a + b, 0) / parmaklar.size
    const kaydiran = () => {
      for (let e: HTMLElement | null = t; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight) return e
      return document.scrollingElement!
    }
    const bas = (e: PointerEvent) => {
      if (e.button !== 0) return
      e.preventDefault()
      t.setPointerCapture(e.pointerId)
      if (e.pointerType === 'pen') kalemVar = true
      if (e.pointerType === 'touch') {
        parmaklar.set(e.pointerId, e.clientY)
        // İki parmak sayfayı kaydırır. Dokunmatik kalem kullanılıyorsa tek parmak ya da avuç içi de çizmez.
        if (parmaklar.size > 1 || kalemVar) { suren.current = null; cizen = null; kaydirY = orta(); iste(); return }
      }
      cizen = e.pointerId; basladi = performance.now()
      suren.current = { alet: guncel.current.alet, n: nokta(e) }
      iste()
    }
    const git = (e: PointerEvent) => {
      if (parmaklar.has(e.pointerId)) parmaklar.set(e.pointerId, e.clientY)
      if (kaydirY != null) { const y = orta(); kaydiran().scrollTop += kaydirY - y; kaydirY = y; return }
      if (e.pointerId !== cizen || !suren.current) return
      for (const a of e.getCoalescedEvents?.() ?? [e]) suren.current.n.push(...nokta(a))
      iste()
    }
    const birak = (e: PointerEvent) => {
      parmaklar.delete(e.pointerId)
      if (kaydirY != null) { kaydirY = parmaklar.size ? orta() : null; return }
      if (e.pointerId !== cizen || !suren.current) return
      const c = suren.current
      suren.current = null; cizen = null
      if (e.type !== 'pointercancel') {
        if (dokunmaMi(c.n, performance.now() - basladi)) {
          t.style.pointerEvents = 'none'
          const alttaki = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')
          t.style.pointerEvents = ''
          if (alttaki) { iste(); if (!alttaki.disabled) alttaki.click(); return }
        }
        guncel.current.yaz(soru, [...guncel.current.oku(soru), c])
      }
      iste()
    }
    t.addEventListener('pointerdown', bas)
    t.addEventListener('pointermove', git)
    t.addEventListener('pointerup', birak)
    t.addEventListener('pointercancel', birak)
    return () => { izle.disconnect(); cancelAnimationFrame(kare); t.removeEventListener('pointerdown', bas); t.removeEventListener('pointermove', git); t.removeEventListener('pointerup', birak); t.removeEventListener('pointercancel', birak) }
  }, [soru]) // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={tuval} aria-hidden className={cn('kl-tuval', k.acik && 'acik', k.alet === 'silgi' && 'silgi')} />
}

const AD: Record<Alet, string> = { kursun: 'Kurşun kalem', mavi: 'Mavi kalem', kirmizi: 'Kırmızı kalem', fosfor: 'Fosforlu kalem', silgi: 'Silgi' }

/** `soru` verilmezse (ödev) geri al ve temizle son çizilen soruya uygulanır. */
export function KalemKutusu({ k, soru }: { k: K; soru?: string }) {
  const hedef = soru ?? k.son.current
  const liste = hedef ? k.oku(hedef) : []
  const geriAl = () => { if (hedef && liste.length) k.yaz(hedef, liste.slice(0, -1)) }
  const geriAlRef = useRef(geriAl)
  geriAlRef.current = geriAl
  useEffect(() => {
    if (!k.acik) return
    const dinle = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); geriAlRef.current() } }
    window.addEventListener('keydown', dinle)
    return () => window.removeEventListener('keydown', dinle)
  }, [k.acik])
  // Fareyle basılan alet odağı tutmaz: sonraki Enter kaleme değil "Kontrol et"e gider.
  const birak = (e: React.MouseEvent<HTMLButtonElement>) => { if (e.detail) e.currentTarget.blur() }
  return (
    <div className={cn('kl', k.acik && 'acik')}>
      {k.acik && (
        <>
          <div className="kl-is">
            <button type="button" className="cz-yazi" disabled={!liste.length} onClick={(e) => { geriAl(); birak(e) }}>Geri al</button>
            <button type="button" className="cz-yazi" disabled={!doluMu(liste)} onClick={(e) => { if (hedef) k.yaz(hedef, [...liste, { alet: 'temizle', n: [] }]); birak(e) }}>Temizle</button>
          </div>
          <div className="kl-kalemler" role="group" aria-label="Kalemler">
            {ALETLER.map((a) => (
              <button key={a} type="button" className={cn('kl-alet', k.alet === a && 'secili')} aria-pressed={k.alet === a} aria-label={AD[a]} title={AD[a]} onClick={(e) => { k.setAlet(a); birak(e) }}>
                <svg viewBox="0 0 34 92" width="34" height="92" aria-hidden>{CIZIM[a]}</svg>
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" className="kl-canta" aria-expanded={k.acik} onClick={(e) => { k.setAcik(!k.acik); birak(e) }}>
        <svg viewBox="0 0 46 30" width="46" height="30" aria-hidden>
          <path d="M4 9.500C4 5 7 3 11 3h24c4 0 7 2 7 6.500V22c0 3.500-2.500 5-6 5H10c-3.500 0-6-1.500-6-5Z" fill="#2f7d6d" />
          <path d="M4 13v9c0 3.500 2.500 5 6 5h26c3.500 0 6-1.500 6-5v-9Z" fill="#23655a" />
          <path d="M4 12h38" stroke="#f2b93e" strokeWidth="2.600" strokeDasharray="2.400 1.500" />
          <path d="M36.500 12.500v6.500" stroke="#f2b93e" strokeWidth="2.600" strokeLinecap="round" />
        </svg>
        {k.acik ? 'Kapat' : 'Kalemlik'}
      </button>
    </div>
  )
}

const kalem = (acik: string, govde: string, koyu: string, uc: string): ReactNode => (
  <>
    <path d="M17 2 28 27H6Z" fill="#eecb98" /><path d="M17 2 21.500 12.200Q17 14.500 12.500 12.200Z" fill={uc} />
    <path d="M6 27q3.700-4.500 7.300 0 3.700-4.500 7.400 0 3.600-4.500 7.300 0V92H6Z" fill={govde} />
    <path d="M6 27q3.700-4.500 7.300 0V92H6Z" fill={acik} /><path d="M20.700 27q3.600-4.500 7.300 0V92h-7.300Z" fill={koyu} />
  </>
)
const CIZIM: Record<Alet, ReactNode> = {
  kursun: kalem('#ffd978', '#f2b93e', '#d99a1c', '#33302c'),
  mavi: kalem('#5e9bec', '#2f74d0', '#1f5aa9', '#1f5fbf'),
  kirmizi: kalem('#f07a66', '#d9452f', '#b0301d', '#c8321f'),
  fosfor: (
    <>
      <path d="M12 12 22 4v14H12Z" fill="#ffd21f" /><path d="M10 18h14l3 13H7Z" fill="#3b4a45" />
      <rect x="5" y="31" width="24" height="61" rx="3" fill="#ffe14d" /><rect x="5" y="31" width="7" height="61" rx="3" fill="#fff2a3" /><rect x="5" y="46" width="24" height="9" fill="#3b4a45" />
    </>
  ),
  silgi: (
    <>
      <path d="M5 22q0-9 9-9h7q8 0 8 9v20H5Z" fill="#fbe9e4" /><path d="M22 13.200q7 .8 7 8.800v20h-7Z" fill="#eccfc8" />
      <rect x="4" y="38" width="26" height="54" fill="#2f74d0" /><rect x="4" y="38" width="26" height="6" fill="#fff" /><rect x="22" y="44" width="8" height="48" fill="#1f5aa9" />
    </>
  ),
}
