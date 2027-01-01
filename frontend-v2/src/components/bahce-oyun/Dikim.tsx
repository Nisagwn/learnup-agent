import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { StaticCollider } from 'bvhecctrl'
import { evreHesapla, useBahce } from './durum'
import { BUYUME_SURESI, buyumeEgrisi, TOPLANMA } from './hareket'
import { kamera, onizleme, oyuncuKonum, yuruyus } from './kamera'
import { golgeTazele, lambertle } from './hafif'
import { malzemeDuzelt, SOLGUN, solgunYapraklar, yaprakTonla } from './malzeme'
import { patlat } from './Parcacik'
import { buyumeSesi, dikimSesi, efekt } from './sesler'
import { dalgaAc, savur } from './tanecik'
import { useAdaKit } from './Adaciklar'
import { cukurlar, yatakYonu } from './cukur'
import { cerceveKur, FIDANLIK, toprakKur } from './fidanlik'
import { dikilenleriIsle, izgaraAl, tabanSerbest, zemineIsin } from './yol'
import { agacOlcegi, icinde, SUS_AYAR, TUR_AYAR, varlik, yukseklik, type Dikili, type Evre, type Harita } from './veri'

/*
 * DİKİM VE YERLEŞTİRME
 * · Dikilen ağaçlar ve yerleştirilen süsler (kit: public/bahce-oyun/agac-kit.glb, CC0).
 * · Yerleştirme modunda yarı saydam önizleme: uygunsa yeşil, değilse kırmızı ve nedeni.
 *   Fare ile önizleme imleci izler; dokunmatikte dokunulan yere gider.
 * · Kurallar (BAHCE-KURALLARI): ünite tohumu kendi dersinin adacığına; süs yol ve meydana.
 */

const AGAC_R = 0.35, SUS_R = 0.25
const FILIZ_BOY = 0.35
const AZ_HAREKET = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

interface Kalip { nesne: THREE.Object3D; boy: number }

/** Kit modellerini hazırlar: malzeme düzeltme, tür tonu, boy ölçümü. Tür başına bir kalıp. */
function kaliplariKur(kit: THREE.Object3D, anizotropi: number): Record<string, Kalip> {
  const k: Record<string, Kalip> = {}
  const al = (ad: string, ton?: string, parla?: number): Kalip | null => {
    const kaynak = kit.getObjectByName(ad)
    if (!kaynak) return null
    const n = kaynak.clone(true)
    n.position.set(0, 0, 0)
    n.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      let mat = (m.material as THREE.Material).clone()
      mat.userData = {}
      mat = malzemeDuzelt(mat, { anizotropi, alfaKapsama: true, sabitRenk: true })
      if (ton && /Leaves|Mushroom/i.test(mat.name)) yaprakTonla(mat as THREE.MeshStandardMaterial, ton, parla ?? 0)
      m.material = mat
    })
    const kutu = new THREE.Box3().setFromObject(n)
    return { nesne: n, boy: Math.max(0.01, kutu.max.y - kutu.min.y) }
  }
  for (const [tur, a] of Object.entries(TUR_AYAR)) { const x = al(a.model, a.ton, a.parla); if (x) k['agac:' + tur] = x }
  for (const [id, a] of Object.entries(SUS_AYAR)) { const x = al(a.model, a.ton); if (x) k['sus:' + id] = x }
  const filiz = al('S_filiz')
  if (filiz) k.filiz = filiz
  return k
}

function nesneKur(kaliplar: Record<string, Kalip>, d: Pick<Dikili, 'itemId' | 'tur' | 'agac'>): THREE.Object3D | null {
  if (d.tur === 'sus') {
    const k = kaliplar['sus:' + d.itemId]
    if (!k) return null
    const o = k.nesne.clone(true)
    o.scale.setScalar(SUS_AYAR[d.itemId].boy / k.boy)
    return o
  }
  const tur = d.itemId.replace(/_seed$/, '')
  const olcek = d.agac ? agacOlcegi(d.agac.evre, d.agac.ustalik) : 0
  if (olcek === 0) {
    // tohum evresi: ahşap çerçeveli toprak + filiz
    const g = new THREE.Group()
    if (kaliplar.fidanlik) g.add(kaliplar.fidanlik.nesne.clone(true))
    const f = kaliplar.filiz
    if (f) { const o = f.nesne.clone(true); o.scale.setScalar(FILIZ_BOY / f.boy); o.position.y = FIDANLIK.toprak + 0.07; g.add(o) }
    return g
  }
  const k = kaliplar['agac:' + tur]
  if (!k) return null
  const o = k.nesne.clone(true)
  o.scale.setScalar((TUR_AYAR[tur].boy * olcek) / k.boy)
  // susamış ağaç: yaprakları solgun (kendi malzeme kopyası; aynı türdeki diğer ağaçlar etkilenmez)
  if (d.agac?.evre === 'susuz') {
    const liste: { m: THREE.MeshStandardMaterial; asil: THREE.Color }[] = []
    solgunYapraklar.set(d.agac, liste)
    o.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh || !/Leaves/i.test((m.material as THREE.Material).name)) return
      const kopya = (m.material as THREE.MeshStandardMaterial).clone()
      kopya.onBeforeCompile = (m.material as THREE.Material).onBeforeCompile
      kopya.customProgramCacheKey = (m.material as THREE.Material).customProgramCacheKey
      liste.push({ m: kopya, asil: kopya.color.clone() })
      kopya.color.copy(SOLGUN)
      m.material = kopya
    })
  }
  return o
}

/* ---------------- dikili tek nesne ---------------- */
/** Çizilen boy (m) — evre ya da ustalık değişince büyüme bu boydan yenisine akar. */
function boyHesapla(d: Pick<Dikili, 'itemId' | 'tur'>, evre: Evre | undefined, ustalik: number): number {
  if (d.tur === 'sus') return SUS_AYAR[d.itemId]?.boy ?? 1
  const o = agacOlcegi(evre ?? 'tohum', ustalik)
  return o === 0 ? FILIZ_BOY : (TUR_AYAR[d.itemId.replace(/_seed$/, '')]?.boy ?? 3) * o
}

function DikiliNesne({ har, d, kaliplar }: { har: Harita; d: Dikili; kaliplar: Record<string, Kalip> }) {
  const surum = useBahce((s) => s.surum)
  // anı bekleyen ağaç eski haliyle durur; an oynayınca yeni haline büyür
  const eski = useBahce((s) => s.eskiUstalik[d.id])
  const agac = d.agac
  const nesne = useMemo(
    () => nesneKur(kaliplar, agac && eski !== undefined ? { ...d, agac: { ...agac, ustalik: eski, evre: evreHesapla(eski) } } : d),
    [kaliplar, d, agac, agac?.evre, agac?.ustalik, eski, surum], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const boy = boyHesapla(d, agac ? (eski !== undefined ? evreHesapla(eski) : agac.evre) : undefined, eski ?? agac?.ustalik ?? 0)
  const grup = useRef<THREE.Group>(null)
  const buyume = useRef({ t: 9, bas: 0, topla: 0, boy: 0, patladi: true })
  const y = yukseklik(har.yukseklik, d.x, d.z)
  // ilk çizimde "pıt" diye çıkar; sonradan büyürse eski boyundan yenisine, hafif taşarak uzar
  useLayoutEffect(() => {
    const b = buyume.current, g = grup.current
    if (!g || Math.abs(b.boy - boy) < 0.01) return
    const buyudu = b.boy > 0 && boy > b.boy
    b.bas = b.boy / boy
    b.topla = buyudu && !AZ_HAREKET ? TOPLANMA : 0
    b.t = AZ_HAREKET ? 9 : 0
    b.boy = boy
    b.patladi = !buyudu
    g.scale.setScalar(AZ_HAREKET ? 1 : Math.max(0.001, b.bas))
    if (!buyudu) return
    buyumeSesi(boy > 2.4, b.topla)
    // toplanma: dipten tepeye sarılan ışık
    savur({ tur: 'sarmal', x: d.x, y: y + 0.05, z: d.z, adet: 60, yaricap: 0.7 + boy * 0.2, yukari: Math.max(1.3, boy * 0.95), renkler: ['#ffd65e', '#fff3c4', '#d8f59a'], boy: 0.4, omur: 1.5, yayil: 0.95 })
  }, [boy, d.x, d.z, y])
  useFrame((_, dt) => {
    const g = grup.current, b = buyume.current
    if (!g || b.t > b.topla + BUYUME_SURESI) return
    golgeTazele(0.4)
    b.t += Math.min(0.05, dt)
    const bitti = b.t > b.topla + BUYUME_SURESI, e = buyumeEgrisi(b.t, b.topla), k = bitti ? 1 : Math.max(0.001, b.bas + (1 - b.bas) * e.boy), ez = bitti ? 0 : e.ez
    // uzarken incelir, toplanırken basılır; kalkarken yarım dönüş yapıp oturur
    g.scale.set(k * (1 + ez), k * (1 - ez), k * (1 + ez))
    g.rotation.set(0, d.yon - (bitti ? 0 : (1 - e.boy) * 0.45 * (b.topla ? 1 : 0)), Math.sin(b.t * 46) * 0.028 * e.titre)
    if (!b.patladi && b.t > b.topla + 0.12) {
      b.patladi = true
      const r = 0.3 + boy * 0.26, tac = y + Math.max(0.5, boy * 0.68), ton = d.tur === 'agac' ? TUR_AYAR[d.itemId.replace(/_seed$/, '')]?.ton : undefined
      dalgaAc({ x: d.x, z: d.z, yaricap: 1.8 + boy * 0.75, renk: '#ffe7a0', sure: 1.25 })
      savur({ tur: 'toz', x: d.x, y: y + 0.1, z: d.z, adet: 14, yaricap: 0.3, renkler: ['#e2c8a0', '#d3b484'], boy: 0.55, omur: 1, disari: 2.1, yukari: 0.5 })
      savur({ tur: 'isilti', x: d.x, y: tac, z: d.z, adet: 70, yaricap: r, renkler: ['#ffd65e', '#fff6d2', '#ffc53d', '#d8f59a'], boy: 0.46, omur: 2.1, disari: 2.4, yukari: 2.6, agirlik: 1.5 })
      patlat({ x: d.x, y: tac, z: d.z, adet: 60, yaricap: r, guc: 1.9, renkler: [ton ?? '#7cc35a', '#b5e08c', '#f3d270'] })
    }
  })
  if (!nesne) return null
  const r = d.tur === 'agac' ? AGAC_R : SUS_R
  return (
    <>
      <group ref={grup} position={[d.x, y, d.z]} rotation={[0, d.yon, 0]} scale={0.001}>
        <primitive object={nesne} />
      </group>
      <StaticCollider key={`${d.id}:${d.x}:${d.z}`}>
        <mesh position={[d.x, y + 0.8, d.z]}>
          <cylinderGeometry args={[r, r, 2.4, 10]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </StaticCollider>
    </>
  )
}

/* ---------------- uygunluk ---------------- */
function uygunluk(har: Harita, x: number, z: number): { tamam: boolean; neden: string } {
  const { yerlestirme: y, dikili } = useBahce.getState()
  if (!y) return { tamam: false, neden: '' }
  const iz = izgaraAl(har)
  const digerleri = dikili.filter((d) => d.id !== y.tasiId)
  const tasinanAgac = digerleri.length !== dikili.length ? dikili.find((d) => d.id === y.tasiId)?.agac : undefined
  const agaclar = har.agac.filter((a) => a !== tasinanAgac)
  if (y.tur === 'agac') {
    const ada = har.adacik.find((a) => a.ad === y.ders)
    if (!ada || !icinde(x, z, ada.sinir)) return { tamam: false, neden: `Bu tohum ${y.ders} adacığına dikilir.` }
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (!icinde(x + dx, z + dz, ada.sinir)) return { tamam: false, neden: 'Adacığın kenarına çok yakın.' }
    if (!tabanSerbest(iz, x, z)) return { tamam: false, neden: 'Burada bir engel var.' }
    if (agaclar.some((a) => Math.hypot(a.p[0] - x, a.p[1] - z) < 1.5)) return { tamam: false, neden: 'Başka bir ağaca çok yakın.' }
    if (digerleri.some((d) => d.tur === 'sus' && Math.hypot(d.x - x, d.z - z) < 0.9)) return { tamam: false, neden: 'Bir süse çok yakın.' }
    return { tamam: true, neden: 'Burası uygun.' }
  }
  if (har.adacik.some((a) => icinde(x, z, a.sinir))) return { tamam: false, neden: 'Süsler yollara ve meydana konur.' }
  if (Math.hypot(x, z) > har.sinir_r - 1.5) return { tamam: false, neden: 'Bahçenin sınırına çok yakın.' }
  if (har.yer.some((p) => Math.hypot(p.p[0] - x, p.p[1] - z) < p.r * 0.75)) return { tamam: false, neden: 'Bir yapının önünü kapatır.' }
  if (!tabanSerbest(iz, x, z)) return { tamam: false, neden: 'Burada bir engel var.' }
  if (agaclar.some((a) => Math.hypot(a.p[0] - x, a.p[1] - z) < 1.1)) return { tamam: false, neden: 'Bir ağaca çok yakın.' }
  if (digerleri.some((d) => Math.hypot(d.x - x, d.z - z) < 0.8)) return { tamam: false, neden: 'Başka bir süse çok yakın.' }
  return { tamam: true, neden: 'Burası uygun.' }
}

/* ---------------- önizleme ---------------- */
const YESIL = new THREE.Color('#7fd18b'), KIRMIZI = new THREE.Color('#e0705a')

function Onizleme({ har, kaliplar }: { har: Harita; kaliplar: Record<string, Kalip> }) {
  const y = useBahce((s) => s.yerlestirme)
  const { gl, camera } = useThree()
  const hayalet = useMemo(() => {
    if (!y) return null
    const tur = y.tur
    const tasinan = y.tasiId ? useBahce.getState().dikili.find((d) => d.id === y.tasiId) : undefined
    const n = nesneKur(kaliplar, { itemId: y.itemId, tur, agac: tasinan?.agac })
    if (!n) return null
    const mat = new THREE.MeshStandardMaterial({ color: YESIL, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.6 })
    n.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = mat; m.castShadow = false } })
    const halka = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: YESIL, transparent: true, opacity: 0.85, depthWrite: false }))
    halka.position.y = 0.04
    const g = new THREE.Group()
    g.add(n, halka)
    g.userData = { mat, halka: halka.material }
    return g
  }, [y, kaliplar])

  // başlangıç konumu: taşınıyorsa kendi yeri, tohumsa adacığın içi, süsse oyuncunun önü
  useEffect(() => {
    if (!y) return
    const tasinan = y.tasiId ? useBahce.getState().dikili.find((d) => d.id === y.tasiId) : undefined
    if (tasinan) { onizleme.x = tasinan.x; onizleme.z = tasinan.z; onizleme.yon = tasinan.yon; return }
    onizleme.yon = 0
    if (y.yer) { [onizleme.x, onizleme.z] = y.yer; onizleme.yon = yatakYonu(onizleme); return }
    const ileri = 1.6
    onizleme.x = oyuncuKonum.x + Math.sin(oyuncuKonum.yon) * ileri
    onizleme.z = oyuncuKonum.z + Math.cos(oyuncuKonum.yon) * ileri
    if (y.tur === 'agac') {
      const ada = har.adacik.find((a) => a.ad === y.ders)
      if (ada && !icinde(onizleme.x, onizleme.z, ada.sinir)) { onizleme.x = ada.merkez[0]; onizleme.z = ada.merkez[1] }
    }
  }, [y, har])

  // fare önizlemeyi taşır; dokunuş (kısa) önizlemeyi oraya koyar
  useEffect(() => {
    if (!y) return
    const el = gl.domElement
    let bas: { x: number; y: number; t: number } | null = null
    const konumla = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const p = zemineIsin(har, camera, new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1))
      if (p) { onizleme.x = p.x; onizleme.z = p.z }
    }
    const down = (e: PointerEvent) => { bas = { x: e.clientX, y: e.clientY, t: performance.now() } }
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' && !e.buttons) konumla(e) }
    const up = (e: PointerEvent) => {
      if (bas && Math.hypot(e.clientX - bas.x, e.clientY - bas.y) < 8 && performance.now() - bas.t < 400) konumla(e)
      bas = null
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up) }
  }, [y, gl, camera, har])

  // çukuru uzaktaysa kamera önden oraya gider; dikilince yeni ağaç görülsün diye biraz kalır
  useEffect(() => {
    if (!y?.yer || Math.hypot(y.yer[0] - oyuncuKonum.x, y.yer[1] - oyuncuKonum.z) < 5) return
    const odak = { x: y.yer[0], z: y.yer[1] }
    kamera.odak = odak
    return () => { window.setTimeout(() => { if (kamera.odak === odak) kamera.odak = null }, 2600) }
  }, [y])

  const sayac = useRef(0)
  useFrame(() => {
    if (!hayalet) return
    hayalet.position.set(onizleme.x, yukseklik(har.yukseklik, onizleme.x, onizleme.z), onizleme.z)
    hayalet.rotation.y = onizleme.yon
    if (sayac.current++ % 4) return
    const u = uygunluk(har, onizleme.x, onizleme.z)
    useBahce.getState().setUygun(u.tamam, u.neden)
    const renk = u.tamam ? YESIL : KIRMIZI
    ;(hayalet.userData.mat as THREE.MeshStandardMaterial).color.copy(renk)
    ;(hayalet.userData.halka as THREE.MeshBasicMaterial).color.copy(renk)
  })

  return hayalet ? <primitive object={hayalet} /> : null
}

/* ---------------- dikim adımları ---------------- */
const TOPRAK_RENK = ['#6e5036', '#4e3624', '#8a6747'], TOZ_RENK = ['#b99468', '#a07a52']

/** Kazılan çukur, düşen tohum ve örtülen toprak. Adımları durum.ts ilerletir, burası gösterir. */
function DikimAdimlari({ har }: { har: Harita }) {
  const { grup, cukur, tohum, tumsek } = useMemo(() => {
    const mat = (color: string) => new THREE.MeshLambertMaterial({ color })
    const halka = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 7, 20).rotateX(Math.PI / 2).scale(1, 0.72, 1), mat('#6e5036'))
    const dip = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18).rotateX(-Math.PI / 2).translate(0, 0.025, 0), mat('#33220f'))
    const cukur = new THREE.Group()
    cukur.add(halka, dip)
    const tohum = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8).scale(0.75, 1.15, 0.75), mat('#d9a441'))
    const tumsek = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5a3d27'))
    const grup = new THREE.Group()
    grup.add(cukur, tohum, tumsek)
    grup.visible = false
    return { grup, cukur, tohum, tumsek }
  }, [])
  useEffect(() => () => grup.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } }), [grup])
  const son = useRef({ adim: '', savur: 0 })
  // dikerken kamera yana geçip yaklaşır: karakterin sırtı kazılan yeri kapatmasın
  const onceki = useRef<{ zoom: number; odak: { x: number; z: number } } | null>(null)
  const kameraBirak = () => {
    const o = onceki.current
    if (!o) return
    onceki.current = null
    if (kamera.odak === o.odak) kamera.odak = null
    kamera.zoomH = o.zoom
  }
  useEffect(() => kameraBirak, [])
  useFrame((_, dtHam) => {
    const d = useBahce.getState(), s = d.sahne?.tur === 'dik' ? d.sahne : null
    if (!s) { grup.visible = false; son.current.adim = ''; kameraBirak(); return }
    // fidanlıkta dikiliyorsa kazılan yer kasanın kabarık toprağındadır
    const yatak = cukurlar.liste.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 0.3)
    const y = yukseklik(har.yukseklik, s.x, s.z) + (yatak ? FIDANLIK.toprak : 0)
    grup.scale.setScalar(yatak ? 0.62 : 1)
    if (s.adim === 'git') {
      // yerine vardı ya da yol tıkandı: iş başlar
      const uzak = Math.hypot(oyuncuKonum.x - s.x, oyuncuKonum.z - s.z)
      if (uzak < 1.35 || (s.t > 0.6 && !yuruyus.suruyor) || s.t > 9) { yuruyus.dur = true; d.dikimVardi() }
      return
    }
    const ilk = son.current.adim !== s.adim
    if (!onceki.current && !AZ_HAREKET) {
      const a = Math.atan2(oyuncuKonum.x - s.x, oyuncuKonum.z - s.z), f = Math.atan2(Math.sin(kamera.yawH - a), Math.cos(kamera.yawH - a))
      onceki.current = { zoom: kamera.zoomH, odak: { x: (s.x * 2 + oyuncuKonum.x) / 3, z: (s.z * 2 + oyuncuKonum.z) / 3 } }
      kamera.odak = onceki.current.odak
      kamera.yawH = a + (f < 0 ? -1.25 : 1.25)
      kamera.zoomH = -0.44
    }
    if (ilk) {
      son.current = { adim: s.adim, savur: 0 }
      golgeTazele(0.5)
      if (s.adim === 'ort') { // tohum dibe değdi
        efekt('koy')
        savur({ tur: 'toz', x: s.x, y: y + 0.1, z: s.z, adet: 7, yaricap: 0.08, renkler: TOZ_RENK, boy: 0.24, omur: 0.55, disari: 0.55, yukari: 0.5 })
      }
      if (s.adim === 'bitti') { // toprak örtüldü, filiz az sonra çıkar
        dikimSesi()
        dalgaAc({ x: s.x, z: s.z, yaricap: 1.5, renk: '#d8f59a', sure: 1, gec: 0.2 })
        savur({ tur: 'toz', x: s.x, y: y + 0.15, z: s.z, adet: 10, yaricap: 0.25, renkler: TOZ_RENK, boy: 0.34, omur: 0.7, disari: 0.9, yukari: 0.6 })
        savur({ tur: 'sarmal', x: s.x, y: y + 0.1, z: s.z, adet: 30, yaricap: 0.7, yukari: 1.5, renkler: ['#ffd65e', '#d8f59a', '#fff3c4'], boy: 0.27, omur: 1.3, gec: 0.2, yayil: 0.4 })
      }
    }
    grup.visible = true
    grup.position.set(s.x, y, s.z)
    cukur.visible = !s.hazir
    cukur.scale.setScalar(s.adim === 'kaz' ? Math.max(0.001, s.dolum) : 1)
    tohum.visible = (s.adim === 'tohum' && s.dolum > 0) || s.adim === 'ort'
    tohum.position.y = s.adim === 'tohum' ? 0.09 + 1.05 * (1 - s.dolum * s.dolum) : 0.09
    tohum.rotation.z = s.adim === 'tohum' ? s.dolum * 5 : 0.9
    const ort = s.adim === 'ort' ? s.dolum : s.adim === 'bitti' ? 1 : 0
    tumsek.visible = ort > 0
    tumsek.scale.set(0.55 + 0.45 * ort, 0.36 * ort + 0.001, 0.55 + 0.45 * ort)
    // toprak savrulur: kazarken ve örterken, yalnız basılı tutuldukça
    if (d.tutus && (s.adim === 'kaz' || s.adim === 'ort')) {
      son.current.savur -= Math.min(0.05, dtHam)
      if (son.current.savur <= 0) {
        son.current.savur = 0.32
        efekt('toprak')
        patlat({ x: s.x, y: y + 0.12, z: s.z, adet: 8, yaricap: 0.22, guc: s.adim === 'kaz' ? 1.25 : 0.6, renkler: TOPRAK_RENK })
        savur({ tur: 'toz', x: s.x, y: y + 0.12, z: s.z, adet: 4, yaricap: 0.2, renkler: TOZ_RENK, boy: 0.3, omur: 0.65, disari: 0.5, yukari: 0.45 })
      }
    }
  })
  return <primitive object={grup} />
}

/* ---------------- dikim katmanı ---------------- */
export default function Dikim({ har }: { har: Harita }) {
  const { gl } = useThree()
  const kit = useGLTF(varlik('agac-kit.glb'))
  const adaKit = useAdaKit()
  const kaliplar = useMemo(() => {
    lambertle(kit.scene)
    const k = kaliplariKur(kit.scene, Math.min(8, gl.capabilities.getMaxAnisotropy())), c = cerceveKur(adaKit), g = new THREE.Group()
    g.add(new THREE.Mesh(c.g, c.m), new THREE.Mesh(toprakKur(), new THREE.MeshLambertMaterial({ vertexColors: true })))
    g.traverse((o) => { o.castShadow = o.receiveShadow = true })
    k.fidanlik = { nesne: g, boy: 1 }
    return k
  }, [kit, gl, adaKit])
  const dikili = useBahce((s) => s.dikili)
  const yerlestirme = useBahce((s) => s.yerlestirme)

  // dikilen ağaçlar haritaya (kart, künye, sulama) ve yürüme ızgarasına işlenir
  useEffect(() => {
    for (const d of dikili) if (d.agac && !har.agac.includes(d.agac)) har.agac.push(d.agac)
    dikilenleriIsle(izgaraAl(har), dikili.map((d) => ({ x: d.x, z: d.z, r: d.tur === 'agac' ? AGAC_R : SUS_R })))
  }, [dikili, har])

  return (
    <>
      {dikili.filter((d) => d.id !== yerlestirme?.tasiId).map((d) => <DikiliNesne key={d.id + ':' + d.x + ':' + d.z} har={har} d={d} kaliplar={kaliplar} />)}
      <Onizleme har={har} kaliplar={kaliplar} />
      <DikimAdimlari har={har} />
    </>
  )
}

useGLTF.preload(varlik('agac-kit.glb'))
