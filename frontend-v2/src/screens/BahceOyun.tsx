import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { BVHEcctrlApi } from 'bvhecctrl'
import { useBahce } from '../components/bahce-oyun/durum'
import { dondur, gozDegis, yuruyus, zoomDegis } from '../components/bahce-oyun/kamera'
import { Kulube, KunyePenceresi, MiniHarita } from '../components/bahce-oyun/Arayuz'
import { DERS_RENK, EVRE_AD, KARAKTERLER, SU_FIYAT, VARLIK, YER_METIN, type Agac, type Harita } from '../components/bahce-oyun/veri'
import type { Ornekler } from '../components/bahce-oyun/Sahne'
import '../components/bahce-oyun/bahce-oyun.css'

// three + bvhecctrl yalnız bu sayfanın chunk'ında
const OyunTuvali = lazy(() => import('../components/bahce-oyun/OyunTuvali'))

/* ═══════════════════════════════════════════════════════════════════════════
   BAHÇE OYUNU — öğrenci kendi bahçesinde seçtiği karakterle dolaşır.
   Prototip: prototipler/bahce-3d (docs/design/BAHCE-KURALLARI.md).
   Bu sayfada soru çözülmez; susamış ağaç kuyudan coinle alınan suyla sulanır.
   Bahçe ve ağaç verisi şimdilik ÖRNEK (harita.json); coin bakiyesi örnek.
   ═══════════════════════════════════════════════════════════════════════════ */

function webglVarMi(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch { return false }
}

const dokunmatik = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
const azHareket = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Kart({ onEylem }: { onEylem: () => void }) {
  const secim = useBahce((s) => s.secim)
  const kova = useBahce((s) => s.kova)
  const surum = useBahce((s) => s.surum)
  void surum
  if (!secim) return <div className="bo-kart bo-cam" aria-hidden />
  let renk = '#84A98C', baslik = '', alt = '', bar: number | null = null, kucuk: [string, string] | null = null, dugme: string | null = null
  if (secim.tur === 'agac') {
    const a = secim.v
    renk = DERS_RENK[a.ders] ?? renk
    baslik = a.unite
    alt = `${a.ders} · ${EVRE_AD[a.evre]}`
    bar = a.ustalik
    kucuk = [`Ustalık %${Math.round(a.ustalik * 100)}`, a.evre === 'susuz' ? 'Susadı, su bekliyor' : a.evre === 'ulu' ? 'Tam büyüdü' : 'Büyüyor']
    dugme = a.evre === 'susuz' ? (kova ? 'Ağacı sula' : 'Kuyuya git') : 'Künyeyi aç'
  } else if (secim.tur === 'yer') {
    const t = YER_METIN[secim.v.id]
    renk = '#D4A373'
    baslik = t.baslik
    alt = t.alt
    if (secim.v.id === 'kulube') dugme = 'Kulübeye gir'
    if (secim.v.id === 'kuyu') {
      dugme = kova ? null : `Su al · ${SU_FIYAT} coin`
      alt = `Bir kova su ${SU_FIYAT} coin. Kovayı susamış ağacına götürüp sula.`
      if (kova) kucuk = ['Kovan dolu', 'Susamış ağaca götür']
    }
  } else {
    const a = secim.v
    renk = DERS_RENK[a.ad] ?? renk
    baslik = `${a.ad} adacığı`
    alt = a.kilitli ? 'Kilitli. Bu derste ilk doğru cevabını verince kapısı açılır.' : `${a.unite} ünite`
  }
  return (
    <div className="bo-kart bo-cam acik" role="region" aria-live="polite" aria-label={baslik}>
      <h3><i style={{ background: renk }} />{baslik}</h3>
      <p>{alt}</p>
      {bar !== null && <div className="bo-bar"><span style={{ width: `${Math.round(bar * 100)}%` }} /></div>}
      {kucuk && <div className="bo-kucuk"><span>{kucuk[0]}</span><span>{kucuk[1]}</span></div>}
      {dugme && (
        <button type="button" className="bo-ana" onClick={onEylem}>
          {dugme}{!dokunmatik && <kbd>Boşluk</kbd>}
        </button>
      )}
    </div>
  )
}

function KarakterSecimi() {
  const karakter = useBahce((s) => s.karakter)
  const sec = useBahce((s) => s.karakterSec)
  const kapat = useBahce((s) => s.secimiKapat)
  const i = Math.max(0, KARAKTERLER.findIndex((k) => k.id === karakter))
  const k = KARAKTERLER[i]
  const degis = (d: number) => sec(KARAKTERLER[(i + d + KARAKTERLER.length) % KARAKTERLER.length].id)
  const tamamRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { tamamRef.current?.focus() }, [])
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { degis(-1); e.preventDefault() }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { degis(1); e.preventDefault() }
      if (e.code === 'Enter' || e.code === 'Escape') { kapat(); e.preventDefault() }
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  })
  return (
    <div className="bo-secim bo-cam" role="dialog" aria-label="Karakter seçimi">
      <p className="bas">Karakterini seç</p>
      <div className="sat">
        <button type="button" className="ok" aria-label="Önceki karakter" onClick={() => degis(-1)}>‹</button>
        <div className="orta">
          <div className="ad">{k.ad}</div>
          <div className="not">{k.not}</div>
          <div className="sira">{i + 1} / {KARAKTERLER.length}</div>
        </div>
        <button type="button" className="ok" aria-label="Sonraki karakter" onClick={() => degis(1)}>›</button>
      </div>
      <button ref={tamamRef} type="button" className="bo-ana" onClick={kapat}>Bununla gez</button>
      <div className="kaynak">Karakterler: KayKit Adventurers, Kay Lousberg (CC0)</div>
    </div>
  )
}

export function BahceOyun() {
  const [veri, setVeri] = useState<{ har: Harita; ornekler: Ornekler } | null>(null)
  const veriRef = useRef(veri)
  veriRef.current = veri
  const [hata, setHata] = useState<string | null>(null)
  const [webgl] = useState(webglVarMi)
  const oyuncuRef = useRef<BVHEcctrlApi | null>(null)
  const etkilesimRef = useRef<(() => void) | null>(null)
  const coinRef = useRef<HTMLSpanElement>(null)
  const coin = useBahce((s) => s.coin)
  const secimAcik = useBahce((s) => s.secimAcik)
  const secimiAc = useBahce((s) => s.secimiAc)
  const [kunye, setKunye] = useState<Agac | null>(null)
  const [kulubeAcik, setKulubeAcik] = useState(false)
  const pencereAcik = useRef(false)
  pencereAcik.current = !!kunye || kulubeAcik

  useEffect(() => {
    let iptal = false
    Promise.all([
      fetch(VARLIK + 'harita.json').then((r) => { if (!r.ok) throw new Error('harita'); return r.json() as Promise<Harita> }),
      fetch(VARLIK + 'ornekler.json').then((r) => r.json() as Promise<{ turler: Ornekler['turler'] }>),
      fetch(VARLIK + 'ornekler.bin').then((r) => r.arrayBuffer()),
    ]).then(([har, meta, bin]) => { if (!iptal) setVeri({ har, ornekler: { turler: meta.turler, veri: bin } }) })
      .catch(() => { if (!iptal) setHata('Bahçe yüklenemedi. Sayfayı yenilemeyi dene.') })
    return () => { iptal = true }
  }, [])

  const eylem = useCallback(() => {
    const d = useBahce.getState()
    if (d.sahne || d.secimAcik || !d.secim) return
    const s = d.secim
    if (s.tur === 'yer' && s.v.id === 'kulube') { setKulubeAcik(true); return }
    if (s.tur === 'agac' && s.v.evre !== 'susuz') { setKunye(s.v); return }
    if (s.tur === 'yer' && s.v.id === 'kuyu') {
      const r = d.suAl()
      if (r === 'yetersiz') toast(`Su ${SU_FIYAT} coin, sende ${d.coin} coin var. Soru çözerek coin kazanabilirsin.`)
      else if (r === 'dolu') toast('Kovan zaten dolu. Susamış ağaca götür.')
      else {
        toast(`Kovan doldu (−${SU_FIYAT} coin). Mavi "Susadı" etiketli ağaca götür.`)
        const c = coinRef.current?.parentElement
        if (c) { c.classList.remove('azal'); void c.offsetWidth; c.classList.add('azal') }
      }
      return
    }
    if (s.tur === 'agac' && s.v.evre === 'susuz') {
      if (!d.kova) {
        const k = veriRef.current?.har.yer.find((y) => y.id === 'kuyu')
        if (k) { toast('Kovan boş. Seni kuyuya götürüyorum.'); yuruyus.git(k.p[0], k.p[1]) }
        return
      }
      d.sulamaBasla(s.v)
      window.setTimeout(() => toast(`${s.v.unite} yeniden yeşerdi.`), 4700)
    }
  }, [])

  // klavye: boşluk/enter eylem, Q/E döndür, V göz
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (useBahce.getState().secimAcik || pencereAcik.current) return
      const hedef = e.target as HTMLElement | null
      if (hedef && /INPUT|TEXTAREA|SELECT/.test(hedef.tagName)) return
      if (e.code === 'Space' || e.code === 'Enter') { if (hedef?.tagName !== 'BUTTON') { eylem(); e.preventDefault() } }
      if (e.code === 'KeyQ') dondur(-1)
      if (e.code === 'KeyE') dondur(1)
      if (e.code === 'KeyV') gozDegis()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [eylem])

  if (!webgl) {
    return <div className="grid min-h-[50vh] place-items-center p-6 text-center" style={{ color: 'var(--metin2)' }}>Bahçe oyunu için tarayıcının WebGL desteği gerekiyor.</div>
  }

  return (
    <div
      className="bo-kap h-[calc(100dvh-7rem)] min-h-[480px]"
      onWheel={(e) => zoomDegis(e.deltaY * 0.0012)}
    >
      <div className="bo-ust bo-cam">
        <b>Bahçem</b>
        <span className="bo-cip"><i /><span ref={coinRef}>{coin} coin</span></span>
        <span style={{ color: '#7C8F80' }}>Örnek bahçe</span>
      </div>
      <div className="bo-dugmeler bo-cam">
        <button type="button" aria-label="Kamerayı sola döndür (Q)" onClick={() => dondur(-1)}>⟲</button>
        <button type="button" aria-label="Kamerayı sağa döndür (E)" onClick={() => dondur(1)}>⟳</button>
        <button type="button" aria-label="Göz hizası (V)" onClick={gozDegis}>Göz</button>
        <button type="button" aria-label="Karakter seç" onClick={secimiAc}>Kişi</button>
      </div>

      {hata && <div className="bo-yukle" role="alert">{hata}</div>}
      {!veri && !hata && <div className="bo-yukle">Bahçe hazırlanıyor…</div>}
      {veri && (
        <Suspense fallback={<div className="bo-yukle">Bahçe hazırlanıyor…</div>}>
          <OyunTuvali har={veri.har} ornekler={veri.ornekler} ayar={{ dokunmatik, azHareket }} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} />
        </Suspense>
      )}

      {veri && <MiniHarita har={veri.har} />}
      {secimAcik ? <KarakterSecimi /> : <Kart onEylem={eylem} />}
      <KunyePenceresi agac={kunye} onKapat={() => setKunye(null)} />
      <Kulube acik={kulubeAcik} onKapat={() => setKulubeAcik(false)} /> 
    </div>
  )
}
