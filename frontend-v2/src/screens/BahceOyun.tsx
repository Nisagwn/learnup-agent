import { NAV_H } from '../lib/layout'
import { TANISMA_YOLU } from '../lib/yon'
import { useMemo, lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { Camera, DoorOpen, Eye, RotateCcw, RotateCw, SlidersHorizontal, UsersRound } from 'lucide-react'
import type { BVHEcctrlApi } from 'bvhecctrl'
import { useBahce, type AcikUnite, type DikimSahne, type Yerlestirme } from '../components/bahce-oyun/durum'
import { agacGoruldu, anlariBul, gorulenAnahtari, gorulenOku, simdikiHaliKaydet, type An } from '../components/bahce-oyun/anlar'
import { dikIstegi, eskiBahceyiTasi, hataMetni, kaldirIstegi, kullaniciKimligi, oyunDurumu, ziyaretDurumu, sulaIstegi, suAlIstegi, surprizAlIstegi, turDegistirIstegi, tasiIstegi, yerlestirIstegi } from '../components/bahce-oyun/sunucu'
import { ekranKarti, webglVarMi } from '../lib/webgl'
import { bahceOzetiYenile } from '../lib/bahceOzet'
import { coinUcur } from '../components/bahce-oyun/coinUcus'
import { iyelik } from '../components/bahce-oyun/iyelik'
import { PaylasimPenceresi } from '../components/bahce-oyun/Paylasim'
import { KADEME, otomatikKademe, yavasladi } from '../components/bahce-oyun/kademe'
import { AyarPenceresi, FotoModu, IlkTur } from '../components/bahce-oyun/Ekler'
import { coinSesi, efekt, sesBaslat, sesBitir, sesDuraklat, sevincSesi, suSesi } from '../components/bahce-oyun/sesler'
import { dondur, gozDegis, kamera, onizleme, oyuncuKonum, yuruyus, zoomDegis } from '../components/bahce-oyun/kamera'
import { AnKarti, Bakiye, BuyumeDali, EkimHaberi, KunyePenceresi, MiniHarita, SurprizHaberi, SusuzBildirimi } from '../components/bahce-oyun/Arayuz'
import { SURPRIZ_METIN, type SurprizTuru } from '../components/bahce-oyun/surpriz'
import { cukurlar, uniteKimligi } from '../components/bahce-oyun/cukur'
import { Kulube } from '../components/bahce-oyun/Kulube'
import { agacTuru, DOKU, gorsel, kisiGorseli, turGorseli, urunAdi, urunGorsel } from '../components/bahce-oyun/gorsel'
import { yukseltileriIsle } from '../components/bahce-oyun/duzen'
import { adalariKur } from '../components/bahce-oyun/adacik'
import { DERS_RENK, EVRE_AD, KARAKTERLER, SU_FIYAT, varlik, YER_METIN, type Agac, type Evre, type Harita } from '../components/bahce-oyun/veri'
import type { Ornekler } from '../components/bahce-oyun/Sahne'
import '../components/bahce-oyun/bahce-oyun.css'

// three + bvhecctrl yalnız bu sayfanın chunk'ında
const tuvalYukle = () => import('../components/bahce-oyun/OyunTuvali')
const OyunTuvali = lazy(tuvalYukle)

/* ═══════════════════════════════════════════════════════════════════════════
   BAHÇE OYUNU — öğrenci kendi bahçesinde seçtiği karakterle dolaşır.
   Prototip: prototipler/bahce-3d (docs/design/BAHCE-KURALLARI.md).
   Bu sayfada soru çözülmez; susamış ağaç kuyudan coinle alınan suyla sulanır.
   Bahçe ve ağaç verisi şimdilik ÖRNEK (harita.json); coin bakiyesi örnek.
   ═══════════════════════════════════════════════════════════════════════════ */

const dokunmatik = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
const CIHAZ = { dokunmatik, cekirdek: navigator.hardwareConcurrency, bellek: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, get kart() { return ekranKarti() } }
const azHareket = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Basılı tutulan düğme: dolan kısmı işin ne kadarının bittiğini gösterir.
 * Ekran okuyucuda ve klavye odağında tek basış yeter (click, detail 0), iş kendiliğinden tamamlanır.
 */
function TutDugmesi({ onTut, kapali, children }: { onTut: (oto: boolean) => void; kapali?: boolean; children: ReactNode }) {
  const dolum = useBahce((s) => Math.round(100 * (s.sahne?.tur === 'dik' ? s.sahne.dolum : s.sulama && (s.secim?.tur !== 'agac' || s.secim.v === s.sulama.agac) ? s.sulama.dolum : 0)))
  const basili = useBahce((s) => s.tutus !== null)
  return (
    <button
      type="button" className={'bo-tahta tut' + (basili ? ' basili' : '')} disabled={kapali}
      onPointerDown={(e) => { if (e.button === 0) onTut(false) }}
      onMouseDown={(e) => e.preventDefault()} // odak düğmede kalırsa Boşluk basılı tutmayı bozar
      onClick={(e) => { if (e.detail === 0) onTut(true) }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <i className="dolum" style={{ transform: `scaleX(${dolum / 100})` }} aria-hidden />
      {children}{!dokunmatik && <kbd>Boşluk</kbd>}
    </button>
  )
}

const DIKIM_ADIM = {
  git: { ad: 'Yerine yürüyor', alt: 'Dikeceğin yere gidiyorsun.' },
  kaz: { ad: 'Basılı tut, kaz', alt: 'Tohuma yer aç.' },
  tohum: { ad: 'Tohumu bırak', alt: 'Çukur hazır. Tohumu içine bırak.' },
  ort: { ad: 'Basılı tut, ört', alt: 'Üstünü toprakla ört.' },
  bitti: { ad: 'Dikiliyor', alt: 'Tamam.' },
} as const

function DikimKarti({ onTut }: { onTut: (oto: boolean) => void }) {
  const adim = useBahce((s) => (s.sahne?.tur === 'dik' ? s.sahne.adim : null))
  const unite = useBahce((s) => (s.sahne?.tur === 'dik' ? s.sahne.y.unite : undefined))
  const hazir = useBahce((s) => s.sahne?.tur === 'dik' && s.sahne.hazir)
  const iptal = useBahce((s) => s.dikimIptal)
  if (!adim) return null
  const adimlar = (['kaz', 'tohum', 'ort'] as const).filter((a) => a !== 'kaz' || !hazir)
  const sira = adim === 'bitti' ? adimlar.length : adimlar.findIndex((a) => a === adim)
  const m = DIKIM_ADIM[adim]
  return (
    <div className="bo-kart acik bo-dikim" role="region" aria-label="Dikim">
      <div className="ic">
        <h3>{unite}</h3>
        <p aria-live="polite">{m.alt}</p>
        <ol className="bo-adimlar" aria-hidden>{adimlar.map((a, i) => <li key={a} className={i < sira ? 'gecti' : i === sira ? 'simdi' : ''} />)}</ol>
        <div className="sira">
          <TutDugmesi onTut={onTut} kapali={adim === 'git' || adim === 'bitti'}>{m.ad}</TutDugmesi>
          <button type="button" className="bo-tahta ham" disabled={adim === 'bitti'} onClick={iptal}>Vazgeç</button>
        </div>
      </div>
    </div>
  )
}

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

function Kart({ onEylem, onTut, onTasi, onKaldir }: { onEylem: () => void; onTut: (oto: boolean) => void; onTasi: () => void; onKaldir: () => void }) {
  const secim = useBahce((s) => s.secim)
  const kova = useBahce((s) => s.kova)
  const surum = useBahce((s) => s.surum)
  void surum
  const dikili = useBahce((s) => s.dikili)
  const ziyaret = useBahce((s) => s.mod === 'ziyaret')
  const dersler = useBahce((s) => s.dersler)
  const tohumVar = useBahce((s) => Object.entries(s.envanter).some(([id, n]) => n > 0 && id.endsWith('_seed')))
  const git = useNavigate()
  // haritadaki ağaçlardan biri susamış mı (kuyu boşuna su satmaz)
  const susuzVar = useBahce((s) => s.mod === 'ornek' || s.dikili.some((d) => d.agac?.evre === 'susuz'))
  if (!secim || (ziyaret && secim.tur === 'yer' && (secim.v.id === 'kulube' || secim.v.id === 'kuyu'))) return null
  let renk = '#84A98C', baslik: string, alt: string, bar: number | null = null, portre: string | null = null, dugme: string | null = null
  let ikincil: { ad: string; eylem: () => void }[] = []
  if (secim.tur === 'agac') {
    const a = secim.v
    renk = DERS_RENK[a.ders] ?? renk
    baslik = a.unite
    alt = `${a.ders}, ${EVRE_AD[a.evre].toLocaleLowerCase('tr')}`
    portre = a.evre === 'tohum' ? gorsel('filiz') : turGorseli(agacTuru(a, dikili))
    bar = a.ustalik
    dugme = a.evre === 'susuz' ? (kova ? 'Basılı tut, sula' : 'Kuyuya git') : 'Künyeyi aç'
    if (a.obj.startsWith('dikili-')) ikincil = [{ ad: 'Taşı', eylem: onTasi }]
    if (a.otlar?.length) alt += `. Dibinde ${a.otlar.length} yabani ot var.`
  } else if (secim.tur === 'cukur') {
    const u = secim.v.unite
    renk = DERS_RENK[u.ders] ?? renk
    baslik = u.unite
    alt = tohumVar ? 'Tohumu açıldı, yeri hazır.' : 'Yeri hazır. Tohumunu kulübeden alabilirsin.'
    portre = gorsel('filiz')
    dugme = tohumVar ? 'Buraya dik' : 'Kulübeye git'
  } else if (secim.tur === 'surpriz') {
    const m = SURPRIZ_METIN[secim.v.tur]
    baslik = m.baslik ?? m.haber
    alt = (secim.v.alinabilir ? m.alt : m.sonra) ?? ''
    dugme = secim.v.alinabilir ? m.dugme ?? null : null
    portre = secim.v.tur === 'tilki' ? gorsel('tilki') : secim.v.tur === 'mantar' ? gorsel('mantar_kirmizi') : null
  } else if (secim.tur === 'sus') {
    renk = '#D4A373'
    baslik = urunAdi(secim.v.itemId)
    alt = 'Bahçene yerleştirdiğin bir süs.'
    portre = urunGorsel(secim.v.itemId)?.src ?? null
    dugme = 'Taşı'
    ikincil = [{ ad: 'Çantaya kaldır', eylem: onKaldir }]
  } else if (secim.tur === 'yer') {
    const t = YER_METIN[secim.v.id]
    renk = '#D4A373'
    baslik = t.baslik
    alt = t.alt
    if (secim.v.id === 'kulube') { dugme = 'Kulübeye gir'; portre = gorsel('kese_akca_agac') }
    if (secim.v.id === 'kuyu') {
      dugme = kova ? null : `Su al, ${SU_FIYAT} coin`
      portre = gorsel(kova ? 'kova_dolu' : 'kova_bos')
      alt = `Bir kova su ${SU_FIYAT} coin. Kovayı susamış ağacına götürüp sula.`
      if (kova) alt = 'Kovan dolu. Susamış ağacına götürüp sula.'
      else if (!susuzVar) { dugme = null; alt = 'Şu an susamış ağacın yok. Gerektiğinde suyu buradan alırsın.' }
    }
  } else {
    const a = secim.v
    renk = DERS_RENK[a.ad] ?? renk
    baslik = `${a.ad} adacığı`
    alt = a.kilitli ? 'Kilitli. Bu derste ilk doğru cevabını verince kapısı açılır.' : `${dersler[a.ad]?.unite ?? a.unite} üniteden ${dikili.filter((x) => x.agac?.ders === a.ad).length} tanesi dikili.`
    const ders = dersler[a.ad]
    if (a.kilitli && !useBahce.getState().acikUniteler.length && !dikili.length) {
      alt = 'Kilitli. Bir derste ilk doğru cevabını verince o dersin kapısı açılır. Tanışma sınavı birkaçını birden açabilir.'
      ikincil = [{ ad: 'Tanışma sınavına başla', eylem: () => git(...TANISMA_YOLU) }]
    } else if (a.kilitli && ders) ikincil = [{ ad: 'Bu dersten soru çöz', eylem: () => git(`/konular?ders=${encodeURIComponent(ders.subject)}`) }]
  }
  if (ziyaret) {
    // arkadaşın bahçesi: tür ve evre görünür; ünite, ustalık ve düzenleme yok
    dugme = null; ikincil = []; bar = null
    if (secim.tur === 'agac') {
      const tur = dikili.find((x) => x.agac === secim.v)?.itemId
      baslik = tur ? urunAdi(tur).replace(/ Tohumu$/, '') : 'Ağaç'
    } else if (secim.tur === 'sus') alt = 'Bir süs.'
    else if (secim.tur === 'ada' && secim.v.kilitli) alt = 'Bu adacık henüz açılmamış.'
  }
  return (
    <div className="bo-kart acik" role="region" aria-live="polite" aria-label={baslik}>
      {portre && <img src={portre} alt="" className={'portre' + (secim.tur === 'agac' ? (secim.v.evre === 'susuz' ? ' susuz' : secim.v.evre === 'ulu' ? '' : ' kucuk') : ' kucuk')} />}
      <div className="ic">
        <h3>{baslik}</h3>
        <p>{(secim.tur === 'agac' || secim.tur === 'ada' || secim.tur === 'cukur') && <i style={{ background: renk }} aria-hidden />}{alt}</p>
        {bar !== null && <BuyumeDali ustalik={bar} />}
        {(dugme || ikincil.length > 0) && (
          <div className="sira">
            {dugme && secim.tur === 'agac' && secim.v.evre === 'susuz' && kova ? <TutDugmesi onTut={onTut}>{dugme}</TutDugmesi> : dugme && <button type="button" className="bo-tahta" onClick={onEylem}>{dugme}{!dokunmatik && <kbd>Boşluk</kbd>}</button>}
            {ikincil.map((d) => <button key={d.ad} type="button" className={'bo-tahta' + (dugme || secim.tur !== 'ada' ? ' ham' : '')} onClick={d.eylem}>{d.ad}</button>)}
          </div>
        )}
      </div>
    </div>
  )
}

function YerlestirmeCubugu({ onOnayla }: { onOnayla: () => void }) {
  const y = useBahce((s) => s.yerlestirme)
  const uygun = useBahce((s) => s.uygun)
  const iptal = useBahce((s) => s.yerlestirmeIptal)
  if (!y) return null
  const tohum = y.tur === 'agac'
  const baslik = y.tasiId ? `${tohum ? y.unite : urunAdi(y.itemId)} taşınıyor` : tohum ? `${y.unite} için ${urunAdi(y.itemId)}` : urunAdi(y.itemId)
  const ipucu = dokunmatik ? 'Koymak istediğin yere dokun.' : 'İmleçle yer seç.'
  return (
    <div className="bo-yerlestir" role="region" aria-label="Yerleştirme"><div className="ic">
      <h3>{baslik}</h3>
      <p className="durum" aria-live="polite">
        <i style={{ background: uygun.tamam ? '#2f7d3a' : '#b3341f' }} aria-hidden />
        {uygun.neden || ipucu}
      </p>
      <div className="sira">
        {!tohum && <button type="button" className="bo-tahta ham" onClick={() => onizleme.dondur()} aria-label="Döndür (R)">Döndür</button>}
        <button type="button" className="bo-tahta ham" onClick={iptal}>Vazgeç</button>
        <button type="button" className="bo-tahta" disabled={!uygun.tamam} onClick={onOnayla}>
          {y.tasiId ? 'Buraya taşı' : tohum ? 'Dik' : 'Yerleştir'}{!dokunmatik && <kbd>Enter</kbd>}
        </button>
      </div>
    </div></div>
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
      if ((e.code === 'Enter' && (e.target as HTMLElement)?.getAttribute('role') !== 'radio') || e.code === 'Escape') { kapat(); e.preventDefault() }
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  })
  return (
    <div className="bo-secim" role="dialog" aria-label="Karakter seçimi">
      <div className="bo-tabela" aria-live="polite">{k.ad}</div>
      <p className="not">{k.not}</p>
      <div className="bo-kisiler" role="radiogroup" aria-label="Karakterler">
        {KARAKTERLER.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === k.id} aria-label={x.ad} onClick={() => sec(x.id)}><img src={kisiGorseli(x.id)} alt="" draggable={false} /></button>
        ))}
      </div>
      <button ref={tamamRef} type="button" className="bo-tahta" onClick={kapat}>Bununla gez</button>
    </div>
  )
}

/**
 * `kaynak`: 'bahcem' menüdeki Bahçem (yalnız gerçek veri) · 'ziyaret' arkadaşın bahçesi ·
 * 'deneme' /bahce-oyun (sunucuya ulaşılamazsa örnek bahçe açılır).
 */
export function BahceOyun({ kaynak = 'deneme', kod, onDon }: { kaynak?: 'bahcem' | 'ziyaret' | 'deneme'; kod?: string; onDon?: () => void }) {
  const sahip = useBahce((s) => s.sahip)
  const [paylasAcik, setPaylasAcik] = useState(false)
  const [veri, setVeri] = useState<{ har: Harita; ornekler: Ornekler } | null>(null)
  const veriRef = useRef(veri)
  veriRef.current = veri
  const [hata, setHata] = useState<string | null>(null)
  const [deneme, setDeneme] = useState(0)
  const [webgl] = useState(webglVarMi)
  const oyuncuRef = useRef<BVHEcctrlApi | null>(null)
  const etkilesimRef = useRef<(() => void) | null>(null)
  const coinRef = useRef<HTMLSpanElement>(null)
  const karakter = useBahce((s) => s.karakter)
  const secimAcik = useBahce((s) => s.secimAcik)
  const secimiAc = useBahce((s) => s.secimiAc)
  const yerlestirmeVar = useBahce((s) => s.yerlestirme !== null)
  const dikimVar = useBahce((s) => s.sahne?.tur === 'dik')
  const mod = useBahce((s) => s.mod)
  const anVar = useBahce((s) => s.anlar.length > 0)
  const mesgul = useRef(false)
  const fotoAcik = useBahce((s) => s.fotoAcik)
  const mesgulMu = useBahce((s) => s.secimAcik || s.anlar.length > 0 || s.sahne !== null || s.yerlestirme !== null)
  const [ayarAcik, setAyarAcik] = useState(false)
  // kademe değişince tuval yeniden kurulur; aynı nesne kaldıkça çimler baştan dizilmez
  const secilen = useBahce((s) => s.kademe)
  const kademe = useMemo(() => secilen ?? otomatikKademe(CIHAZ), [secilen])
  const ayar = useMemo(() => ({ dokunmatik, azHareket, kalite: KADEME[kademe] }), [kademe])
  // ses: ilk dokunuşta başlar, sekme arkaya geçince susar, sayfadan çıkınca kapanır
  useEffect(() => {
    const gizli = () => sesDuraklat(document.hidden)
    window.addEventListener('pointerdown', sesBaslat)
    window.addEventListener('keydown', sesBaslat)
    document.addEventListener('visibilitychange', gizli)
    return () => {
      window.removeEventListener('pointerdown', sesBaslat)
      window.removeEventListener('keydown', sesBaslat)
      document.removeEventListener('visibilitychange', gizli)
      sesBitir()
      useBahce.setState({ fotoAcik: false })
    }
  }, [])
  const [kunye, setKunye] = useState<Agac | null>(null)
  const [kulubeAcik, setKulubeAcik] = useState(false)
  const pencereAcik = useRef(false)
  pencereAcik.current = !!kunye || kulubeAcik || ayarAcik || fotoAcik || paylasAcik

  useEffect(() => {
    let iptal = false
    // motor ve modeller, bahçe verisi beklenirken paralel insin
    if (webgl) void tuvalYukle().catch(() => {})
    useBahce.getState().bosalt()
    // eski Bahçem'in bitkileri yayında ilk girişte çantaya geçer, sonra güncel çanta okunur
    const kendi = async () => {
      const d = await oyunDurumu()
      if (kaynak !== 'bahcem' || !d.eskiBitki) return d
      const { tasinan } = await eskiBahceyiTasi()
      if (tasinan) window.setTimeout(() => { if (!iptal) toast(`Eski bahçendeki ${tasinan} bitki çantana taşındı. Kulübede, Çantam bölümünde seni bekliyor.`, { duration: 9000 }) }, 2500)
      return oyunDurumu()
    }
    const ziyaret = kaynak === 'ziyaret' ? ziyaretDurumu(kod ?? '') : null
    Promise.all([
      fetch(varlik('harita.json')).then((r) => { if (!r.ok) throw new Error('harita'); return r.json() as Promise<Harita> }).then(yukseltileriIsle),
      fetch(varlik('ornekler.json')).then((r) => r.json() as Promise<{ turler: Ornekler['turler'] }>),
      fetch(varlik('ornekler.bin')).then((r) => r.arrayBuffer()),
      // gerçek bahçe: sunucuya ulaşılamazsa (giriş yok, brain kapalı) örnek veriyle açılır
      ziyaret ? null : kaynak === 'bahcem' ? kendi() : kendi().catch(() => null),
      kullaniciKimligi(),
      ziyaret,
    ]).then(([har, meta, bin, durum, kullanici, arkadas]) => {
      if (iptal) return
      if (arkadas) useBahce.getState().ziyaretYukle(arkadas, har)
      else if (durum) {
        const st = useBahce.getState()
        st.gercekYukle(durum, har)
        // son ziyaretten beri açılan adacıklar ve evre atlayan ağaçlar "an" olarak oynar
        gorulenAnahtari(kullanici)
        const dikili = useBahce.getState().dikili
        const anlar = anlariBul(gorulenOku(), har, dikili)
        simdikiHaliKaydet(har, dikili, anlar)
        st.anlariBaslat(anlar)
      } else {
        const q = new URLSearchParams(location.search), sp = q.get('surpriz')
        if (q.has('anlar')) ornekAnlar(har)
        if (sp && sp in SURPRIZ_METIN) useBahce.setState({ surpriz: { tur: sp as SurprizTuru, sayi: 3, alinabilir: !['yagmur', 'kelebek'].includes(sp) } })
      }
      adalariKur(har, useBahce.getState().dikili.filter((d) => d.tur === 'sus'))
      setVeri({ har, ornekler: { turler: meta.turler, veri: bin } })
    })
      .catch((e: Error) => {
        if (iptal) return
        setHata(kaynak === 'ziyaret' && /paylaşımda değil/.test(e?.message ?? '')
          ? 'Bu bahçe paylaşımda değil. Linki kapatılmış ya da yanlış yazılmış olabilir.'
          : 'Bahçe yüklenemedi. İnternetini kontrol edip yeniden dene.')
      })
    return () => { iptal = true }
  }, [kaynak, kod, deneme, webgl])

  // çantadan bahçeye
  const yerlestirBaslat = useCallback((itemId: string, unite?: AcikUnite) => {
    setKulubeAcik(false)
    const d = useBahce.getState()
    if (d.tur === 3) d.turGec(null)
    if (unite) {
      const cukur = cukurlar.liste.find((c) => uniteKimligi(c.unite) === uniteKimligi(unite))
      d.yerlestirmeBaslat({ itemId, tur: 'agac', ders: unite.ders, unite: unite.unite, subject: unite.subject, sinav: unite.sinav, yer: cukur && [cukur.x, cukur.z] })
      useBahce.setState({ hedef: null })
      // karakter adacığın kapısına yürür, kamera oraya gelir
      const ada = veriRef.current?.har.adacik.find((a) => a.ad === unite.ders)
      if (ada) yuruyus.git(ada.kapi[0], ada.kapi[1], true)
    } else d.yerlestirmeBaslat({ itemId, tur: 'sus' })
    if (kamera.zoomH < 0) kamera.zoomH = 0.15
  }, [])

  const eylem = useCallback(() => {
    const d = useBahce.getState()
    if (d.sahne || d.secimAcik || d.anlar.length || !d.secim || d.mod === 'ziyaret') return
    const s = d.secim
    if (s.tur === 'yer' && s.v.id === 'kulube') { setKulubeAcik(true); if (d.tur) d.turGec(3); return }
    if (s.tur === 'cukur') {
      const c = s.v, tohumlar = Object.entries(d.envanter).filter(([id, n]) => n > 0 && id.endsWith('_seed')).map(([id]) => id)
      if (tohumlar.length === 1) { yerlestirBaslat(tohumlar[0], c.unite); return }
      useBahce.setState({ hedef: c })
      if (tohumlar.length) { setKulubeAcik(true); return } // hangi tohum olacağını raftan seçer
      const k = veriRef.current?.har.yer.find((y) => y.id === 'kulube')
      if (k) { toast('Seni kulübeye götürüyorum.'); yuruyus.git(k.p[0], k.p[1]) }
      return
    }
    if (s.tur === 'surpriz') {
      const sp = s.v
      if (!sp.alinabilir || mesgul.current) return
      const al = (r: { itemId: string | null; coin: number; coins: number; yeniSayi: number }) => {
        etkilesimRef.current?.()
        if (r.coin) { coinSesi(); coinUcur(coinRef.current?.parentElement, 'kazan') } else efekt('kese')
        sevincSesi()
        useBahce.setState((st) => ({ coin: r.coins, surpriz: { ...sp, alinabilir: false }, secim: null, envanter: r.itemId ? { ...st.envanter, [r.itemId]: r.yeniSayi } : st.envanter }))
        toast(r.coin ? `Tilki sana ${r.coin} coin bıraktı.` : `${urunAdi(r.itemId!)} çantana girdi.`)
      }
      if (d.mod !== 'gercek') { const id = sp.tur === 'tilki' ? null : sp.tur === 'tohum' ? 'mavi_cam_seed' : 'decor_mushroom_red_sm'; al({ itemId: id, coin: id ? 0 : 10, coins: d.coin + (id ? 0 : 10), yeniSayi: id ? (d.envanter[id] ?? 0) + 1 : 0 }); return }
      mesgul.current = true
      surprizAlIstegi().then(al).catch((e) => toast(hataMetni(e))).finally(() => { mesgul.current = false })
      return
    }
    if (s.tur === 'sus') { d.yerlestirmeBaslat({ itemId: s.v.itemId, tur: 'sus', tasiId: s.v.id }); return }
    if (s.tur === 'agac' && s.v.evre !== 'susuz') { efekt('tahta'); setKunye(s.v); return }
    if (s.tur === 'yer' && s.v.id === 'kuyu' && d.mod === 'gercek') {
      if (d.kova) { toast('Kovan zaten dolu. Susamış ağaca götür.'); return }
      if (mesgul.current) return
      mesgul.current = true
      suAlIstegi()
        .then((r) => {
          useBahce.setState({ coin: r.coins, kova: true, sahne: { tur: 'cek', t: 0 } })
          coinSesi(); suSesi(1.2)
          toast(`Kovan doldu (−${SU_FIYAT} coin). Mavi "Susadı" etiketli ağaca götür.`)
          const c = coinRef.current?.parentElement
          coinUcur(c, 'harca')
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
        coinSesi(); suSesi(1.2)
        toast(`Kovan doldu (−${SU_FIYAT} coin). Mavi "Susadı" etiketli ağaca götür.`)
        const c = coinRef.current?.parentElement
        coinUcur(c, 'harca')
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
      d.suDok(s.v, false)
    }
  }, [yerlestirBaslat])

  /** Basılı tutma başladı: yanındaki susamış ağaca su ya da sıradaki dikim adımı. */
  const tut = useCallback((oto: boolean) => {
    const d = useBahce.getState(), s = d.secim
    if (d.sahne) { d.tutBasla(oto); return }
    if (s?.tur === 'agac' && s.v.evre === 'susuz' && d.kova && !d.secimAcik && !d.anlar.length && d.mod !== 'ziyaret') d.suDok(s.v, oto)
  }, [])

  // ağaç doydu: kova ancak şimdi harcanır. Yarıda bırakılan sulama sunucuya hiç gitmez.
  const sulamayiBitir = useCallback((agac: Agac) => {
    const d = useBahce.getState()
    const basla = (r?: { sulananlar?: string[] }) => {
      const digerleri = d.dikili.flatMap((x) => (x.agac && x.agac !== agac && r?.sulananlar?.includes(x.id) ? [x.agac] : []))
      useBahce.getState().sulamaBasla(agac, digerleri)
      window.setTimeout(() => toast(digerleri.length ? `${agac.ders} adacığındaki ${digerleri.length + 1} ağaç yeniden yeşerdi.` : `${agac.unite} yeniden yeşerdi.`), 2400)
      if (d.mod === 'gercek') bahceOzetiYenile() // menüdeki "ağaç susadı" sayısı
    }
    if (d.mod !== 'gercek') { basla(); return }
    const dk = d.dikili.find((x) => x.agac === agac)
    if (!dk) { d.sulamaGeriAl(); return }
    sulaIstegi(dk.id).then(basla).catch((e) => { useBahce.getState().sulamaGeriAl(); toast(hataMetni(e)) })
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
    toast(`${urunAdi(s.v.itemId)} çantana kaldırıldı.`)
    if (d.mod === 'gercek') kaldirIstegi(s.v.id).catch((e) => { useBahce.setState(once); toast(hataMetni(e)) })
  }, [])

  const turDegistir = useCallback((nesneId: string, itemId: string) => {
    if (mesgul.current) return
    mesgul.current = true
    turDegistirIstegi(nesneId, itemId)
      .then((r) => { efekt('toprak'); useBahce.getState().turDegistir(nesneId, r.itemId, r.kalan); setKunye(null); toast('Ağacının türü değişti.') })
      .catch((e) => { efekt('olmaz'); toast(hataMetni(e)) })
      .finally(() => { mesgul.current = false })
  }, [])

  const yerineKoy = useCallback((y: Yerlestirme, x: number, z: number, yon: number) => {
    const d = useBahce.getState()
    const acik = d.acikUniteler.find((u) => u.unite === y.unite && u.ders === y.ders && u.sinav === y.sinav)
    const agac = y.tur === 'agac' && !y.tasiId && y.ders && y.unite
      ? { obj: 'dikili-' + Date.now().toString(36), ders: y.ders, unite: y.unite, evre: 'tohum' as Evre, ustalik: d.mod === 'gercek' ? 0 : 0.25, p: [x, z] as [number, number], subject: y.subject, sinav: y.sinav, otlar: acik?.otlar, cicek: acik?.cicek }
      : undefined
    const har = veriRef.current?.har
    const once = { dikili: d.dikili, envanter: d.envanter, acikUniteler: d.acikUniteler, dikilenUniteler: d.dikilenUniteler }
    const eskiKonum = y.tasiId ? d.dikili.find((x) => x.id === y.tasiId) : undefined
    const eskiP = eskiKonum ? { x: eskiKonum.x, z: eskiKonum.z, yon: eskiKonum.yon } : null
    const sonuc = d.yerlestir(x, z, yon, agac, y)
    if (!sonuc) return
    efekt(y.tur === 'agac' && y.tasiId ? 'toprak' : 'koy')
    const basari = () => {
      if (y.tasiId) toast('Taşındı.')
      else if (agac) toast(`${agac.unite} tohumu ${agac.ders} adacığına dikildi. Bu ünitede öğrendikçe büyüyecek.`)
      else toast(`${urunAdi(y.itemId)} bahçene yerleşti.`)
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
            agacGoruldu(r.nesneId, r.ustalik, agac.cicek ?? 0)
            useBahce.setState((st) => ({ surum: st.surum + 1 }))
            basari()
          })
          .catch(geriAl)
      } else if (y.tur === 'sus') yerlestirIstegi({ itemId: y.itemId, x: sonuc.x, z: sonuc.z, yon: sonuc.yon }).then((r) => { kimlikAta(r.nesneId); basari() }).catch(geriAl)
    }
    if (d.mod !== 'gercek') basari()
  }, [])

  const onayla = useCallback(() => {
    const d = useBahce.getState(), y = d.yerlestirme, { x, z, yon } = onizleme
    if (!y || !d.uygun.tamam) return
    if (y.tur !== 'agac' || y.tasiId) { yerineKoy(y, x, z, yon); return }
    // yeni ağaç: karakter yerine gider, öğrenci adım adım diker
    const hazir = cukurlar.liste.some((c) => c.unite.unite === y.unite && c.unite.ders === y.ders && c.unite.sinav === y.sinav && Math.hypot(c.x - x, c.z - z) < 0.45)
    const uzak = Math.hypot(oyuncuKonum.x - x, oyuncuKonum.z - z) || 1
    d.dikimBasla(x, z, yon, hazir)
    if (uzak > 1.35) yuruyus.git(x + ((oyuncuKonum.x - x) / uzak) * 0.95, z + ((oyuncuKonum.z - z) / uzak) * 0.95, true)
    kamera.zoomH = -0.3
  }, [yerineKoy])

  // basılı tutulan iş bitince: su dolduysa sulama, toprak örtüldüyse dikim kesinleşir
  useEffect(() => useBahce.subscribe((a, b) => {
    const s = a.sahne
    if (s === b.sahne || !s) return
    if (s.tur === 'sula' && s.asama === 'bekle' && !(b.sahne?.tur === 'sula' && b.sahne.asama === 'bekle')) sulamayiBitir(s.agac)
    if (s.tur === 'dik' && s.adim === 'bitti' && !(b.sahne?.tur === 'dik' && b.sahne.adim === 'bitti')) {
      const dik: DikimSahne = s
      // kare bitsin, örtülen toprak görülsün; sonra ağaç çıkar
      window.setTimeout(() => {
        if (useBahce.getState().sahne?.tur !== 'dik') return
        useBahce.setState({ sahne: null })
        yerineKoy(dik.y, dik.x, dik.z, dik.yon)
      }, 250)
    }
  }), [sulamayiBitir, yerineKoy])

  // bırakma her yerden duyulur: parmak düğmenin dışına kaysa da, pencere odağını yitirse de su kesilir
  useEffect(() => {
    const birak = () => useBahce.getState().tutBirak()
    const tus = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter') birak() }
    window.addEventListener('pointerup', birak)
    window.addEventListener('pointercancel', birak)
    window.addEventListener('blur', birak)
    window.addEventListener('keyup', tus)
    return () => {
      window.removeEventListener('pointerup', birak)
      window.removeEventListener('pointercancel', birak)
      window.removeEventListener('blur', birak)
      window.removeEventListener('keyup', tus)
    }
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
      const sahne = useBahce.getState().sahne
      if (e.code === 'Escape' && sahne?.tur === 'dik') { useBahce.getState().dikimIptal(); e.preventDefault() }
      if (e.code === 'Space' || e.code === 'Enter') {
        if (hedef?.tagName !== 'BUTTON') {
          // basılı tutunca gelen tekrarlar yeni bir eylem değildir
          if (!e.repeat) { if (sahne?.tur === 'dik') tut(false); else eylem() }
          e.preventDefault()
        }
      }
      if (e.code === 'KeyQ') dondur(-1)
      if (e.code === 'KeyE') dondur(1)
      if (e.code === 'KeyV') gozDegis()
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [eylem, tut])

  if (!webgl) {
    return <div className="acik-zemin grid min-h-[50vh] place-items-center p-6 text-center" style={{ color: 'var(--metin2)' }}>Bahçe oyunu için tarayıcının WebGL desteği gerekiyor.</div>
  }

  return (
    <div
      className={(fotoAcik ? 'foto ' : '') + 'bo-kap'}
      style={{ ...DOKU, height: '100dvh', marginTop: -NAV_H, '--ust': `${NAV_H}px` } as CSSProperties}
      onWheel={(e) => zoomDegis(e.deltaY * 0.0012)}
    >
      {mod !== 'ziyaret' && <Bakiye coinRef={coinRef} />}
      {mod === 'ziyaret' && sahip && (
        <div className="bo-ziyaret">
          <div className="bo-tabela">{iyelik(sahip)} bahçesi</div>
          {onDon && <button type="button" className="bo-tahta ham" onClick={onDon}><DoorOpen size={19} strokeWidth={2.8} aria-hidden />Kendi bahçene dön</button>}
        </div>
      )}
      {veri && <div className="bo-haber"><SusuzBildirimi har={veri.har} />{mod !== 'ziyaret' && <><EkimHaberi /><SurprizHaberi /></>}</div>}
      {mod === 'ornek' && <span className="bo-ornek">Örnek bahçe</span>}
      <div className="bo-dugmeler">
        <button type="button" className="sol" aria-label="Kamerayı sola döndür (Q)" title="Sola döndür (Q)" onClick={() => dondur(-1)}><RotateCcw size={25} strokeWidth={3} /></button>
        <button type="button" aria-label="Kamerayı sağa döndür (E)" title="Sağa döndür (E)" onClick={() => dondur(1)}><RotateCw size={25} strokeWidth={3} /></button>
        <button type="button" className="genis" aria-label="Göz hizası (V)" title="Göz hizası (V)" onClick={gozDegis}><Eye size={27} strokeWidth={2.8} /></button>
        <button type="button" aria-label="Fotoğraf çek" title="Fotoğraf çek" onClick={() => { efekt('tahta'); yuruyus.istek = null; useBahce.setState({ fotoAcik: true, secim: null }) }} disabled={!veri || mesgulMu}><Camera size={25} strokeWidth={2.8} /></button>
        {mod === 'gercek' && <button type="button" aria-label="Bahçeni göster" title="Bahçeni göster" onClick={() => setPaylasAcik(true)}><UsersRound size={26} strokeWidth={2.8} /></button>}
        <button type="button" aria-label="Bahçe ayarları" title="Bahçe ayarları" onClick={() => setAyarAcik(true)}><SlidersHorizontal size={25} strokeWidth={2.8} /></button>
        <button type="button" className="kisi" aria-label="Karakter seç" title="Karakterini değiştir" onClick={secimiAc}><img src={kisiGorseli(karakter)} alt="" /></button>
      </div>

      {hata && (
        <div className="bo-yukle" role="alert"><div className="bo-yukle-ic">
          {hata}
          <button type="button" className="bo-tahta" onClick={() => { setHata(null); setDeneme((n) => n + 1) }}>Yeniden dene</button>
          {onDon && <button type="button" className="bo-tahta ham" onClick={onDon}>Kendi bahçene dön</button>}
        </div></div>
      )}
      {!veri && !hata && <div className="bo-yukle"><div className="bo-yukle-ic">Bahçe hazırlanıyor</div></div>}
      {veri && (
        <Suspense fallback={<div className="bo-yukle"><div className="bo-yukle-ic">Bahçe hazırlanıyor</div></div>}>
          <OyunTuvali har={veri.har} ornekler={veri.ornekler} key={kademe} ayar={ayar} onYavas={() => yavasladi(kademe)} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} durdur={kulubeAcik} />
        </Suspense>
      )}

      {veri && <MiniHarita har={veri.har} />}
      {veri && !fotoAcik && !mesgulMu && mod !== 'ziyaret' && <IlkTur har={veri.har} dokunmatik={dokunmatik} />}
      {fotoAcik ? <FotoModu /> : secimAcik ? <KarakterSecimi /> : anVar ? <AnKarti /> : yerlestirmeVar ? <YerlestirmeCubugu onOnayla={onayla} /> : dikimVar ? <DikimKarti onTut={tut} /> : !kunye && <Kart onEylem={eylem} onTut={tut} onTasi={tasi} onKaldir={kaldir} />}
      <PaylasimPenceresi acik={paylasAcik} onKapat={() => setPaylasAcik(false)} />
      <AyarPenceresi acik={ayarAcik} onKapat={() => setAyarAcik(false)} onKarakter={secimiAc} />
      <KunyePenceresi agac={kunye} onKapat={() => setKunye(null)} onTurDegistir={turDegistir} />
      {veri && <Kulube acik={kulubeAcik} onKapat={() => { setKulubeAcik(false); if (useBahce.getState().tur === 3) useBahce.getState().turGec(null) }} har={veri.har} onYerlestir={yerlestirBaslat} />}
    </div>
  )
}
