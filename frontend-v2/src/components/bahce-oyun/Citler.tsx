import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useBahce } from './durum'
import { patlat } from './Parcacik'
import { citCizgisi, VARLIK, yukseklik, type Adacik, type Harita } from './veri'

/*
 * ÇİTLER VE KİLİTLER — veriye göre kurulur (eskiden Blender sahnesinde üç adacığa gömülüydü).
 * · Kilitli adacıkların bütün çitleri tek InstancedMesh.
 * · Kilidi yeni açılan adacık kendi örneğiyle durur ve "an" oynayınca kapıdan başlayarak iner.
 * Çarpışma ve yol bulma aynı çizgiyi harita.engel.cit'ten okur (durum.ts → gercekYukle).
 */

const DIREK_ARA = 0.85
const RENK = '#a8784c'

interface Parca { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; uzak: number }

/** Çit çizgisi boyunca eşit aralıklı direkler ve aralarında ikişer korkuluk. */
function citParcalari(har: Harita, a: Adacik): { parcalar: Parca[]; kapi: { x: number; z: number; yon: number } } {
  const n = har.engel.cit.find((c) => c.ad === a.id)?.n ?? citCizgisi(a)
  const uz = n.map((p, i) => { const q = n[(i + 1) % n.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) })
  const toplam = uz.reduce((x, y) => x + y, 0), adet = Math.max(6, Math.round(toplam / DIREK_ARA))
  const nokta: [number, number][] = []
  for (let k = 0, i = 0, gecen = 0; k < adet; k++) {
    const h = (k / adet) * toplam
    while (gecen + uz[i] < h) gecen += uz[i++]
    const t = (h - gecen) / (uz[i] || 1), p = n[i], q = n[(i + 1) % n.length]
    nokta.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
  }
  let kapiI = 0
  const kapiUzak = (x: number, z: number) => Math.hypot(x - a.kapi[0], z - a.kapi[1])
  nokta.forEach((_, i) => {
    const q = nokta[(i + 1) % adet], b = nokta[kapiI], bq = nokta[(kapiI + 1) % adet], p = nokta[i]
    if (kapiUzak((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < kapiUzak((b[0] + bq[0]) / 2, (b[1] + bq[1]) / 2)) kapiI = i
  })
  const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0)
  const parcalar: Parca[] = []
  nokta.forEach(([x, z], i) => {
    const [x2, z2] = nokta[(i + 1) % adet]
    const y = yukseklik(har.yukseklik, x, z), y2 = yukseklik(har.yukseklik, x2, z2)
    const oyn = Math.sin(i * 12.9898) * 0.04 // elle çakılmış gibi küçük farklar
    parcalar.push({ p: new THREE.Vector3(x, y + 0.36 + oyn, z), q: new THREE.Quaternion().setFromAxisAngle(Y, i * 1.7), s: new THREE.Vector3(0.1, 0.92, 0.1), uzak: kapiUzak(x, z) })
    const yon = new THREE.Vector3(x2 - x, y2 - y, z2 - z), L = yon.length()
    const q = new THREE.Quaternion().setFromUnitVectors(X, yon.normalize())
    for (const h of [0.3, 0.6]) parcalar.push({ p: new THREE.Vector3((x + x2) / 2, (y + y2) / 2 + h, (z + z2) / 2), q, s: new THREE.Vector3(L + 0.06, 0.09, 0.05), uzak: kapiUzak((x + x2) / 2, (z + z2) / 2) })
  })
  const p = nokta[kapiI], q = nokta[(kapiI + 1) % adet]
  const kx = (p[0] + q[0]) / 2, kz = (p[1] + q[1]) / 2
  let nx = q[1] - p[1], nz = -(q[0] - p[0])
  if ((kx - a.merkez[0]) * nx + (kz - a.merkez[1]) * nz < 0) { nx = -nx; nz = -nz }
  const nl = Math.hypot(nx, nz) || 1
  return { parcalar, kapi: { x: kx + (nx / nl) * 0.09, z: kz + (nz / nl) * 0.09, yon: Math.atan2(nx, nz) } }
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3()

function useCitMesh(parcalar: Parca[]) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: RENK, roughness: 0.85 }), Math.max(1, parcalar.length))
    m.count = parcalar.length
    parcalar.forEach((x, i) => m.setMatrixAt(i, _m.compose(x.p, x.q, x.s)))
    m.castShadow = m.receiveShadow = true
    m.computeBoundingSphere()
    return m
  }, [parcalar])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose() }, [mesh])
  return mesh
}

/** Asma kilit modeli sahneden (KL_Din) kopyalanır. */
function useKilit() {
  const { scene } = useGLTF(VARLIK + 'bahce.glb')
  return useMemo(() => {
    const k = (scene.getObjectByName('KL_Din') ?? new THREE.Group()).clone(true)
    k.position.set(0, 0, 0)
    k.rotation.set(0, 0, 0)
    k.traverse((o) => { o.visible = true; o.matrixAutoUpdate = true })
    return k
  }, [scene])
}

function KilitliCitler({ har, adaciklar, kilit }: { har: Harita; adaciklar: Adacik[]; kilit: THREE.Object3D }) {
  const { parcalar, kilitler } = useMemo(() => {
    const hepsi = adaciklar.map((a) => ({ a, ...citParcalari(har, a) }))
    return {
      parcalar: hepsi.flatMap((x) => x.parcalar),
      kilitler: hepsi.map((x) => {
        const n = kilit.clone(true)
        n.position.set(x.kapi.x, yukseklik(har.yukseklik, x.kapi.x, x.kapi.z) + 0.36, x.kapi.z)
        n.rotation.y = x.kapi.yon
        return { id: x.a.id, n }
      }),
    }
  }, [har, adaciklar, kilit])
  const mesh = useCitMesh(parcalar)
  return <>
    <primitive object={mesh} />
    {kilitler.map((k) => <primitive key={k.id} object={k.n} />)}
  </>
}

/** Açılan adacık: kilit titrer ve düşer, çit kapıdan iki yana doğru toprağa iner. */
function AcilanCit({ har, a, kilit }: { har: Harita; a: Adacik; kilit: THREE.Object3D }) {
  const { parcalar, kapi } = useMemo(() => citParcalari(har, a), [har, a])
  const mesh = useCitMesh(parcalar)
  const asma = useMemo(() => kilit.clone(true), [kilit])
  const enUzak = useMemo(() => Math.max(...parcalar.map((x) => x.uzak)), [parcalar])
  const oynuyor = useBahce((s) => s.anAsama === 'oynat' && s.anlar[0]?.tur === 'kilit' && s.anlar[0].adaId === a.id)
  const t = useRef(0)
  const patladi = useRef(false)
  const y0 = yukseklik(har.yukseklik, kapi.x, kapi.z) + 0.36
  useFrame((_, dt) => {
    if (oynuyor) t.current += Math.min(0.05, dt)
    const s = t.current
    const titre = s > 0 && s < 0.55 ? Math.sin(s * 55) * 0.22 * (s / 0.55) : 0
    const dus = Math.max(0, s - 0.55)
    asma.position.set(kapi.x + Math.sin(kapi.yon) * dus * 0.5, Math.max(y0 - 0.3, y0 + dus * 0.9 - 6 * dus * dus), kapi.z + Math.cos(kapi.yon) * dus * 0.5)
    asma.rotation.set(Math.min(1.5, dus * 4), kapi.yon, titre)
    asma.scale.setScalar(Math.max(0.001, 1 - Math.max(0, dus - 0.9) * 2))
    if (s > 0.55 && !patladi.current) {
      patladi.current = true
      patlat({ x: kapi.x, y: y0 + 0.3, z: kapi.z, adet: 36, yaricap: 0.25, guc: 1.8, renkler: ['#f3d270', '#D4A373', '#fff1c9'] })
    }
    if (s <= 0.6) return
    parcalar.forEach((x, i) => {
      const k = Math.min(1, Math.max(0, s - 0.7 - (x.uzak / enUzak) * 1.1) / 0.55)
      _p.copy(x.p)
      _p.y -= k * k * 1.25
      mesh.setMatrixAt(i, _m.compose(_p, x.q, x.s))
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <>
    <primitive object={mesh} />
    <primitive object={asma} />
  </>
}

export default function Citler({ har }: { har: Harita }) {
  const kilit = useKilit()
  const anlar = useBahce((s) => s.anlar)
  const kilitli = useMemo(() => har.adacik.filter((a) => a.kilitli), [har])
  return <>
    <KilitliCitler har={har} adaciklar={kilitli} kilit={kilit} />
    {anlar.map((an) => {
      const a = an.tur === 'kilit' ? har.adacik.find((x) => x.id === an.adaId) : undefined
      return a ? <AcilanCit key={a.id} har={har} a={a} kilit={kilit} /> : null
    })}
  </>
}
