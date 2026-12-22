import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { BVHEcctrlApi } from 'bvhecctrl'
import { useBahce, type AcikUnite } from '../components/bahce-oyun/durum'
import { agacGoruldu, anlariBul, gorulenAnahtari, gorulenOku, simdikiHaliKaydet, type An } from '../components/bahce-oyun/anlar'
import { dikIstegi, hataMetni, kaldirIstegi, kullaniciKimligi, oyunDurumu, sulaIstegi, suAlIstegi, tasiIstegi, yerlestirIstegi } from '../components/bahce-oyun/sunucu'
import { itemAdi } from '../lib/katalog'
import { dondur, gozDegis, kamera, onizleme, yuruyus, zoomDegis } from '../components/bahce-oyun/kamera'
import { AnKarti, Kulube, KunyePenceresi, MiniHarita, SusuzBildirimi } from '../components/bahce-oyun/Arayuz'
import { DERS_RENK, EVRE_AD, KARAKTERLER, SU_FIYAT, VARLIK, YER_METIN, type Agac, type Evre, type Harita } from '../components/bahce-oyun/veri'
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

/** Örnek bahçede `?anlar` ile kilit açılma ve evre geçişi anlarını gösterir (tanıtım ve deneme için). */
function ornekAnlar(har: Harita) {
  const ada = har.adacik.find((a) => a.kilitli)
  if (!ada) return
  ada.kilitli = false
  har.engel.cit = har.engel.cit.filter((c) => c.ad !== ada.id)
  const [x, z] = ada.merkez
  const agac: Agac = { obj: 'dikili-ornek', ders: ada.ad, unite: 'Örnek ünite', evre: 'ulu', ustalik: 0.84, p: [x, z] }
  useBahce.setState({ dikili: [{ id: 'ornek', itemId: 'akca_agac_seed', tur: 'agac', x, z, yon: 0, agac }] })
  const evre = (onceki: number, yeni: number): An => ({ tur: 'evre', id: 'ornek', unite: agac.unite, onceki, yeni, x, z })
  useBahce.getState().anlariBaslat([{ tur: 'kilit', adaId: ada.id, ad: ada.ad, x, z }, evre(0.45, 0.84)])
}

function Kart({ onEylem, onTasi, onKaldir }: { onEylem: () => void; onTasi: () => void; onKaldir: () => void }) {
  const secim = useBahce((s) => s.secim)
  const kova = useBahce((s) => s.kova)
  const surum = useBahce((s) => s.surum)
  void surum
  if (!secim) return <div className="bo-kart bo-cam" aria-hidden />
  let renk = '#84A98C', baslik = '', alt = '', bar: number | null = null, kucuk: [string, string] | null = null, dugme: string | null = null
  let ikincil: { ad: string; eylem: () => void }[] = []
  if (secim.tur === 'agac') {
    const a = secim.v
    renk = DERS_RENK[a.ders] ?? renk
    baslik = a.unite
    alt = `${a.ders} · ${EVRE_AD[a.evre]}`
    bar = a.ustalik
    kucuk = [`Ustalık %${Math.round(a.ustalik * 100)}`, a.evre === 'susuz' ? 'Susadı, su bekliyor' : a.evre === 'ulu' ? 'Tam büyüdü' : 'Büyüyor']
    dugme = a.evre === 'susuz' ? (kova ? 'Ağacı sula' : 'Kuyuya git') : 'Künyeyi aç'
    if (a.obj.startsWith('dikili-')) ikincil = [{ ad: 'Taşı', eylem: onTasi }]
  } else if (secim.tur === 'sus') {
    renk = '#D4A373'
    baslik = itemAdi(secim.v.itemId)
    alt = 'Bahçene yerleştirdiğin bir süs.'
    dugme = 'Taşı'
    ikincil = [{ ad: 'Çantaya kaldır', eylem: onKaldir }]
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
        <div className="sira">
          <button type="button" className="bo-ana" onClick={onEylem}>
            {dugme}{!dokunmatik && <kbd>Boşluk</kbd>}
          </button>
          {ikincil.map((d) => <button key={d.ad} type="button" className="bo-ikincil" onClick={d.eylem}>{d.ad}</button>)}
        </div>
      )}
    </div>
  )
}

function YerlestirmeCubugu({ onOnayla }: { onOnayla: () => void }) {
  const y = useBahce((s) => s.yerlestirme)
  const uygun = useBahce((s) => s.uygun)
  const iptal = useBahce((s) => s.yerlestirmeIptal)
  if (!y) return null
  const tohum = y.tur === 'agac'
  const baslik = y.tasiId ? `${tohum ? y.unite : itemAdi(y.itemId)} taşınıyor` : tohum ? `${itemAdi(y.itemId)} · ${y.unite}` : itemAdi(y.itemId)
  const ipucu = dokunmatik ? 'Koymak istediğin yere dokun.' : 'İmleçle yer seç.'
  return (
    <div className="bo-yerlestir bo-cam" role="region" aria-label="Yerleştirme">
      <h3>{baslik}</h3>
      <p className="durum" aria-live="polite">
        <i style={{ background: uygun.tamam ? '#4FA56F' : '#e0705a' }} aria-hidden />
        {uygun.neden || ipucu}
      </p>
      <div className="sira">
        {!tohum && <button type="button" className="bo-ikincil" onClick={() => onizleme.dondur()} aria-label="Döndür (R)">Döndür</button>}
        <button type="button" className="bo-ikincil" onClick={iptal}>Vazgeç</button>
        <button type="button" className="bo-ana" disabled={!uygun.tamam} onClick={onOnayla}>
          {y.tasiId ? 'Buraya taşı' : tohum ? 'Dik' : 'Yerleştir'}{!dokunmatik && <kbd>Enter</kbd>}
        </button>
      </div>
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
  const yerlestirmeVar = useBahce((s) => s.yerlestirme !== null)
  const mod = useBahce((s) => s.mod)
  const anVar = useBahce((s) => s.anlar.length > 0)
  const mesgul = useRef(false)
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
      // gerçek bahçe: sunucuya ulaşılamazsa (giriş yok, brain kapalı) örnek veriyle açılır
      oyunDurumu().catch(() => null),
      kullaniciKimligi(),
    ]).then(([har, meta, bin, durum, kullanici]) => {
      if (iptal) return
      if (durum) {
        const st = useBahce.getState()
        st.gercekYukle(durum, har)
        // son ziyaretten beri açılan adacıklar ve evre atlayan ağaçlar "an" olarak oynar
        gorulenAnahtari(kullanici)
        const dikili = useBahce.getState().dikili
        const anlar = anlariBul(gorulenOku(), har, dikili)
        simdikiHaliKaydet(har, dikili, anlar)
        st.anlariBaslat(anlar)
      } else if (new URLSearchParams(location.search).has('anlar')) ornekAnlar(har)
      setVeri({ har, ornekler: { turler: meta.turler, veri: bin } })
    })
      .catch(() => { if (!iptal) setHata('Bahçe yüklenemedi. Sayfayı yenilemeyi dene.') })
    return () => { iptal = true }
  }, [])

  const eylem = useCallback(() => {
    const d = useBahce.getState()
    if (d.sahne || d.secimAcik || d.anlar.length || !d.secim) return
    const s = d.secim
    if (s.tur === 'yer' && s.v.id === 'kulube') { setKulubeAcik(true); return }
    if (s.tur === 'sus') { d.yerlestirmeBaslat({ itemId: s.v.itemId, tur: 'sus', tasiId: s.v.id }); return }
    if (s.tur === 'agac' && s.v.evre !== 'susuz') { setKunye(s.v); return }
    if (s.tur === 'yer' && s.v.id === 'kuyu' && d.mod === 'gercek') {
      if (d.kova) { toast('Kovan zaten dolu. Susamış ağaca götür.'); return }
      if (mesgul.current) return
      mesgul.current = true
      suAlIstegi()
        .then((r) => {
          useBahce.setState({ coin: r.coins, kova: true, sahne: { tur: 'cek', t: 0 } })
          toast(`Kovan doldu (−${SU_FIYAT} coin). Mavi "Susadı" etiketli ağaca götür.`)
          const c = coinRef.current?.parentElement
          if (c) { c.classList.remove('azal'); void c.offsetWidth; c.classList.add('azal') }
        })
        .catch((e) => toast(hataMetni(e)))
        .finally(() => { mesgul.current = false })
      return
    }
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
      const basla = () => {
        useBahce.getState().sulamaBasla(s.v)
        window.setTimeout(() => toast(`${s.v.unite} yeniden yeşerdi.`), 4700)
      }
      if (d.mod !== 'gercek') { basla(); return }
      const dk = d.dikili.find((x) => x.agac === s.v)
      if (!dk || mesgul.current) return
      mesgul.current = true
      sulaIstegi(dk.id).then(basla).catch((e) => toast(hataMetni(e))).finally(() => { mesgul.current = false })
    }
  }, [])

  const tasi = useCallback(() => {
    const d = useBahce.getState(), s = d.secim
    if (s?.tur === 'agac') {
      const dk = d.dikili.find((x) => x.agac === s.v)
      if (dk) d.yerlestirmeBaslat({ itemId: dk.itemId, tur: 'agac', ders: s.v.ders, unite: s.v.unite, tasiId: dk.id })
    } else if (s?.tur === 'sus') d.yerlestirmeBaslat({ itemId: s.v.itemId, tur: 'sus', tasiId: s.v.id })
  }, [])
  const kaldir = useCallback(() => {
    const d = useBahce.getState(), s = d.secim
    if (s?.tur !== 'sus') return
    const once = { dikili: d.dikili, envanter: d.envanter }
    d.kaldir(s.v.id)
    toast(`${itemAdi(s.v.itemId)} çantana kaldırıldı.`)
    if (d.mod === 'gercek') kaldirIstegi(s.v.id).catch((e) => { useBahce.setState(once); toast(hataMetni(e)) })
  }, [])

  // çantadan bahçeye
  const yerlestirBaslat = useCallback((itemId: string, unite?: AcikUnite) => {
    setKulubeAcik(false)
    const d = useBahce.getState()
    if (unite) {
      d.yerlestirmeBaslat({ itemId, tur: 'agac', ders: unite.ders, unite: unite.unite, subject: unite.subject, sinav: unite.sinav })
      // karakter adacığın kapısına yürür, kamera oraya gelir
      const ada = veriRef.current?.har.adacik.find((a) => a.ad === unite.ders)
      if (ada) yuruyus.git(ada.kapi[0], ada.kapi[1], true)
    } else d.yerlestirmeBaslat({ itemId, tur: 'sus' })
    if (kamera.zoomH < 0) kamera.zoomH = 0.15
  }, [])

  const onayla = useCallback(() => {
    const d = useBahce.getState(), y = d.yerlestirme
    if (!y || !d.uygun.tamam) return
    const agac = y.tur === 'agac' && !y.tasiId && y.ders && y.unite
      ? { obj: 'dikili-' + Date.now().toString(36), ders: y.ders, unite: y.unite, evre: 'tohum' as Evre, ustalik: d.mod === 'gercek' ? 0 : 0.25, p: [onizleme.x, onizleme.z] as [number, number] }
      : undefined
    const har = veriRef.current?.har
    const once = { dikili: d.dikili, envanter: d.envanter, acikUniteler: d.acikUniteler, dikilenUniteler: d.dikilenUniteler }
    const eskiKonum = y.tasiId ? d.dikili.find((x) => x.id === y.tasiId) : undefined
    const eskiP = eskiKonum ? { x: eskiKonum.x, z: eskiKonum.z, yon: eskiKonum.yon } : null
    const sonuc = d.yerlestir(onizleme.x, onizleme.z, onizleme.yon, agac)
    if (!sonuc) return
    const basari = () => {
      if (y.tasiId) toast('Taşındı.')
      else if (agac) toast(`${agac.unite} tohumu ${agac.ders} adacığına dikildi. Bu ünitede öğrendikçe büyüyecek.`)
      else toast(`${itemAdi(y.itemId)} bahçene yerleşti.`)
    }
    // örnek modda hemen; gerçek modda sunucu onaylayınca (aşağıda)
    if (d.mod === 'gercek') {
      // iyimser: sahnede hemen görünür; sunucu reddederse geri alınır
      const geriAl = (e: unknown) => {
        if (sonuc.agac && har) { const i = har.agac.indexOf(sonuc.agac); if (i >= 0) har.agac.splice(i, 1) }
        if (eskiP && sonuc.agac) sonuc.agac.p = [eskiP.x, eskiP.z]
        useBahce.setState(once)
        toast(hataMetni(e))
      }
      const kimlikAta = (id: string) => useBahce.setState((st) => ({
        dikili: st.dikili.map((x) => (x.id === sonuc.id ? { ...x, id } : x)),
      }))
      if (y.tasiId) tasiIstegi({ nesneId: y.tasiId, x: sonuc.x, z: sonuc.z, yon: sonuc.yon }).then(basari).catch(geriAl)
      else if (agac && y.subject && y.sinav && y.unite) {
        dikIstegi({ itemId: y.itemId, subject: y.subject, sinav: y.sinav, unite: y.unite, x: sonuc.x, z: sonuc.z })
          .then((r) => {
            agac.obj = 'dikili-' + r.nesneId
            agac.ustalik = r.ustalik
            agac.evre = r.evre
            kimlikAta(r.nesneId)
            agacGoruldu(r.nesneId, r.ustalik)
            useBahce.setState((st) => ({ surum: st.surum + 1 }))
            basari()
          })
          .catch(geriAl)
      } else if (y.tur === 'sus') yerlestirIstegi({ itemId: y.itemId, x: sonuc.x, z: sonuc.z, yon: sonuc.yon }).then((r) => { kimlikAta(r.nesneId); basari() }).catch(geriAl)
    }
    if (d.mod !== 'gercek') basari()
  }, [])

  // yerleştirme tuşları: R döndür, Enter onayla, Esc vazgeç
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      const d = useBahce.getState()
      if (!d.yerlestirme || pencereAcik.current) return
      if (e.code === 'KeyR' && d.yerlestirme.tur === 'sus') { onizleme.dondur(); e.preventDefault() }
      if (e.code === 'Enter' && (e.target as HTMLElement)?.tagName !== 'BUTTON') { onayla(); e.preventDefault() }
      if (e.code === 'Escape') { d.yerlestirmeIptal(); e.preventDefault() }
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onayla])

  // klavye: boşluk/enter eylem, Q/E döndür, V göz
  useEffect(() => {
    const tus = (e: KeyboardEvent) => {
      if (useBahce.getState().secimAcik || pencereAcik.current) return
      if (useBahce.getState().yerlestirme && (e.code === 'Space' || e.code === 'Enter')) return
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
        {veri && <SusuzBildirimi har={veri.har} />}
        {mod === 'ornek' && <span className="bo-ornek" style={{ color: '#7C8F80' }}>Örnek bahçe</span>}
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
      {secimAcik ? <KarakterSecimi /> : anVar ? <AnKarti /> : yerlestirmeVar ? <YerlestirmeCubugu onOnayla={onayla} /> : <Kart onEylem={eylem} onTasi={tasi} onKaldir={kaldir} />}
      <KunyePenceresi agac={kunye} onKapat={() => setKunye(null)} />
      {veri && <Kulube acik={kulubeAcik} onKapat={() => setKulubeAcik(false)} har={veri.har} onYerlestir={yerlestirBaslat} />}
    </div>
  )
}
