import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { StaticCollider } from 'bvhecctrl'
import { useBahce } from './durum'
import { onizleme, oyuncuKonum } from './kamera'
import { malzemeDuzelt, yaprakTonla } from './malzeme'
import { dikilenleriIsle, izgaraAl, tabanSerbest, zemineIsin } from './yol'
import { agacOlcegi, icinde, SUS_AYAR, TUR_AYAR, VARLIK, yukseklik, type Dikili, type Harita } from './veri'

/*
 * DİKİM VE YERLEŞTİRME
 * · Dikilen ağaçlar ve yerleştirilen süsler (kit: public/bahce-oyun/agac-kit.glb, CC0).
 * · Yerleştirme modunda yarı saydam önizleme: uygunsa yeşil, değilse kırmızı ve nedeni.
 *   Fare ile önizleme imleci izler; dokunmatikte dokunulan yere gider.
 * · Kurallar (BAHCE-KURALLARI): ünite tohumu kendi dersinin adacığına; süs yol ve meydana.
 */

const AGAC_R = 0.35, SUS_R = 0.25
const FILIZ_BOY = 0.35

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
      mat = malzemeDuzelt(mat, { anizotropi, alfaKapsama: true })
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
    // tohum evresi: toprak tümseği + filiz
    const g = new THREE.Group()
    const tumsek = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a3d27', roughness: 1 }))
    tumsek.scale.y = 0.35
    tumsek.receiveShadow = true
    g.add(tumsek)
    const f = kaliplar.filiz
    if (f) { const o = f.nesne.clone(true); o.scale.setScalar(FILIZ_BOY / f.boy); g.add(o) }
    return g
  }
  const k = kaliplar['agac:' + tur]
  if (!k) return null
  const o = k.nesne.clone(true)
  o.scale.setScalar((TUR_AYAR[tur].boy * olcek) / k.boy)
  // susamış ağaç: yaprakları solgun (kendi malzeme kopyası; aynı türdeki diğer ağaçlar etkilenmez)
  if (d.agac?.evre === 'susuz') {
    o.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh || !/Leaves/i.test((m.material as THREE.Material).name)) return
      const kopya = (m.material as THREE.MeshStandardMaterial).clone()
      kopya.onBeforeCompile = (m.material as THREE.Material).onBeforeCompile
      kopya.customProgramCacheKey = (m.material as THREE.Material).customProgramCacheKey
      kopya.color.set('#b8955a')
      m.material = kopya
    })
  }
  return o
}

/* ---------------- dikili tek nesne ---------------- */
function DikiliNesne({ har, d, kaliplar }: { har: Harita; d: Dikili; kaliplar: Record<string, Kalip> }) {
  const surum = useBahce((s) => s.surum)
  const nesne = useMemo(() => nesneKur(kaliplar, d), [kaliplar, d, d.agac?.evre, surum]) // eslint-disable-line react-hooks/exhaustive-deps
  const grup = useRef<THREE.Group>(null)
  const t = useRef(0)
  const y = yukseklik(har.yukseklik, d.x, d.z)
  // dikilince "pıt" diye büyüme (aşırı salınımlı)
  useFrame((_, dt) => {
    const g = grup.current
    if (!g || t.current >= 1) return
    t.current = Math.min(1, t.current + dt / 0.6)
    const x = t.current, s = 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2)
    g.scale.setScalar(Math.max(0.001, s))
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

/* ---------------- dikim katmanı ---------------- */
export default function Dikim({ har }: { har: Harita }) {
  const { gl } = useThree()
  const kit = useGLTF(VARLIK + 'agac-kit.glb')
  const kaliplar = useMemo(() => kaliplariKur(kit.scene, Math.min(8, gl.capabilities.getMaxAnisotropy())), [kit, gl])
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
    </>
  )
}

useGLTF.preload(VARLIK + 'agac-kit.glb')
