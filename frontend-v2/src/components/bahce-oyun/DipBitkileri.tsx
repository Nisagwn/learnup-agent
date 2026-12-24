import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useBahce } from './durum'
import { lambertle } from './hafif'
import { malzemeDuzelt, salla } from './malzeme'
import { patlat } from './Parcacik'
import { varlik, yukseklik, type Harita } from './veri'

/*
 * AĞACIN DİBİ — üst üste yanlış yapılan her konu bir devedikeni, çözülen her takılma bir çiçek.
 * Bütün bahçedekiler birlikte çizilir: diken tek çağrı, çiçek modelin parça sayısı kadar.
 */
const EN_COK_OT = 3, EN_COK_CICEK = 6

/** Devedikeni: dişli dip yaprakları, üç sap, mor püsküllü başlar. */
function dikenGeometrisi() {
  const parcalar: THREE.BufferGeometry[] = []
  const ekle = (g: THREE.BufferGeometry, renk: string, uc = renk) => {
    const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, a = new THREE.Color(renk), b = new THREE.Color(uc), c = new THREE.Color()
    n.computeBoundingBox()
    const { min, max } = n.boundingBox!, renkler = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, (p.getY(i) - min.y) / Math.max(0.001, max.y - min.y)).toArray(renkler, i * 3)
    n.setAttribute('color', new THREE.BufferAttribute(renkler, 3))
    n.deleteAttribute('uv')
    parcalar.push(n)
  }
  // yaprak: ortası bükük, kenarı testere dişli
  for (let k = 0; k < 8; k++) {
    const s = new THREE.Shape(), L = 0.26 + (k % 3) * 0.05
    s.moveTo(0, 0)
    for (let i = 1; i <= 5; i++) { const t = i / 6, w = 0.052 * Math.sin(Math.PI * (0.18 + t * 0.78)); s.lineTo(w * 1.5, t * L); s.lineTo(w * 0.65, (t + 0.05) * L) }
    s.lineTo(0, L)
    for (let i = 5; i >= 1; i--) { const t = i / 6, w = 0.052 * Math.sin(Math.PI * (0.18 + t * 0.78)); s.lineTo(-w * 0.65, (t + 0.05) * L); s.lineTo(-w * 1.5, t * L) }
    const g = new THREE.ShapeGeometry(s), p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.5 - Math.pow(p.getY(i) / L, 2) * 0.09)
    g.rotateX(0.95 - (k % 2) * 0.35)
    g.rotateY((k / 8) * Math.PI * 2 + (k % 3) * 0.2)
    g.computeVertexNormals()
    ekle(g, '#5d7440', '#a3b46c')
  }
  for (const [x, z, h, b] of [[0.01, 0, 0.5, 1], [0.12, 0.05, 0.36, 0.8], [-0.09, 0.08, 0.3, 0.7]] as const) {
    const sap = new THREE.CylinderGeometry(0.008, 0.014, h, 5)
    sap.translate(0, h / 2, 0)
    sap.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, x / h, 0, z / h, 0))
    ekle(sap, '#4d5f35', '#7b8a52')
    const top = new THREE.SphereGeometry(0.042 * b, 7, 6); top.scale(1, 1.15, 1); top.translate(x, h, z)
    ekle(top, '#56683a', '#8b9a63')
    const puskul = new THREE.ConeGeometry(0.056 * b, 0.075 * b, 9, 1, true); puskul.rotateX(Math.PI); puskul.translate(x, h + 0.066 * b, z)
    ekle(puskul, '#7c3f9c', '#c77fd8')
    const ic = new THREE.CircleGeometry(0.055 * b, 9); ic.rotateX(-Math.PI / 2); ic.translate(x, h + 0.098 * b, z)
    ekle(ic, '#c98bdc')
  }
  return mergeGeometries(parcalar, false)!
}

const kesir = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x) }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3(), _s = new THREE.Vector3()

type Yer = [x: number, z: number, olcek: number, aci: number]

export default function DipBitkileri({ har, azHareket }: { har: Harita; azHareket: boolean }) {
  const kit = useGLTF(varlik('ornek-kit.glb'))
  const dikili = useBahce((s) => s.dikili)
  const eskiCicek = useBahce((s) => s.eskiCicek)
  const surum = useBahce((s) => s.surum)

  const { otlar, cicekler, acan } = useMemo(() => {
    const otlar: Yer[] = [], cicekler: Yer[][] = [[], []], acan: Record<string, number> = {}
    for (const d of dikili) {
      const a = d.agac
      if (!a) continue
      const tohum = d.x * 3.1 + d.z * 7.7, eski = eskiCicek[d.id]
      acan[d.id] = a.cicek ?? 0
      // anı bekleyen ağaçta çiçeğin yerinde hâlâ ot durur
      const bekleyen = eski === undefined ? 0 : (a.cicek ?? 0) - eski
      const ot = Math.min(EN_COK_OT, (a.otlar?.length ?? 0) + bekleyen), cicek = Math.min(EN_COK_CICEK, eski ?? a.cicek ?? 0)
      for (let i = 0; i < ot; i++) {
        const t = kesir(tohum + i * 5), aci = kesir(tohum) * 6.28 + i * 2.2 + t * 0.5, r = 0.62 + t * 0.2
        otlar.push([d.x + Math.cos(aci) * r, d.z + Math.sin(aci) * r, 1.35 + t * 0.4, t * 6.28])
      }
      for (let i = 0; i < cicek; i++) {
        const t = kesir(tohum + 40 + i * 3), aci = kesir(tohum) * 6.28 + 1.1 + i * 2.4, r = 0.55 + 0.32 * t + (i > 2 ? 0.2 : 0)
        cicekler[i % 2].push([d.x + Math.cos(aci) * r, d.z + Math.sin(aci) * r, 1 + t * 0.4, t * 6.28])
      }
    }
    return { otlar, cicekler, acan }
  }, [dikili, eskiCicek, surum]) // eslint-disable-line react-hooks/exhaustive-deps

  // çiçek anı oynayınca otun yerinden yaprak saçılır
  const onceki = useRef(eskiCicek)
  useEffect(() => {
    for (const id of Object.keys(onceki.current)) {
      if (id in eskiCicek || !acan[id]) continue
      const d = dikili.find((x) => x.id === id)
      if (d) patlat({ x: d.x, y: yukseklik(har.yukseklik, d.x, d.z) + 0.35, z: d.z, adet: 36, yaricap: 0.8, guc: 1.3, renkler: ['#f7c9dd', '#fff3c4', '#b5e08c'] })
    }
    onceki.current = eskiCicek
  }, [eskiCicek, acan, dikili, har])

  const diken = useMemo(() => ({ g: dikenGeometrisi(), m: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }) }), [])
  useEffect(() => () => { diken.g.dispose(); diken.m.dispose() }, [diken])
  const modeller = useMemo(() => (lambertle(kit.scene), ['P_Flower_3_Single', 'P_Flower_4_Single'].map((ad) => {
    const l: { g: THREE.BufferGeometry; m: THREE.Material; lm: THREE.Matrix4 }[] = [], kalip = kit.scene.getObjectByName(ad)
    kalip?.updateMatrixWorld(true)
    const ters = kalip ? kalip.matrixWorld.clone().invert() : new THREE.Matrix4()
    const kutu = kalip ? new THREE.Box3().setFromObject(kalip) : new THREE.Box3(), olcek = 0.42 / Math.max(0.01, kutu.max.y - kutu.min.y)
    kalip?.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mat = malzemeDuzelt(m.material as THREE.Material, { anizotropi: 4, alfaKapsama: true })
      l.push({ g: m.geometry, m: azHareket ? mat : salla(mat), lm: new THREE.Matrix4().makeScale(olcek, olcek, olcek).multiply(ters).multiply(m.matrixWorld) })
    })
    return l
  })), [kit, azHareket])

  return (
    <>
      <Ornekli har={har} yerler={otlar} g={diken.g} m={diken.m} />
      {modeller.flatMap((l, i) => l.map((p, k) => <Ornekli key={i + '-' + k} har={har} yerler={cicekler[i]} {...p} />))}
    </>
  )
}

function Ornekli({ har, yerler, g, m, lm }: { har: Harita; yerler: Yer[]; g: THREE.BufferGeometry; m: THREE.Material; lm?: THREE.Matrix4 }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const im = ref.current
    if (!im) return
    yerler.forEach(([x, z, o, aci], i) => {
      _m.compose(_p.set(x, yukseklik(har.yukseklik, x, z) - 0.01, z), _q.setFromAxisAngle(_y, aci), _s.setScalar(o))
      im.setMatrixAt(i, lm ? _m.multiply(lm) : _m)
    })
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
  }, [yerler, har, lm])
  if (!yerler.length) return null
  return <instancedMesh key={yerler.length} ref={ref} args={[g, m, yerler.length]} receiveShadow dispose={null} />
}
