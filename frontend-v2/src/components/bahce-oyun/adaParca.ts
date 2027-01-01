import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CIT_DIS, noktaAl, type CitTuru, type Cizgi, type Takim } from './adacik'
import { lambertle } from './hafif'
import { malzemeDuzelt } from './malzeme'
import { yukseklik, type Harita } from './veri'

/* ADACIK PARÇALARI — ada-kit.glb modellerini yerine işler ve malzemesine göre birleştirir. */

export interface Birlesik { g: THREE.BufferGeometry; m: THREE.Material }
const AD = ['position', 'normal', 'uv', 'color']

/** Paketin dokuları bu bahçeye göre koyudur: her malzeme sahnenin ahşap ve taş tonuna açılır. */
const AC: Record<string, [number, number, number]> = { AK_mobilya: [2.5, 2.25, 2], AK_metal: [1.35, 1.3, 1.22], AK_esya: [3.4, 3, 2.7], AK_duz: [1.35, 1.3, 1.25] }

/** Kit malzemeleri bir kez hazırlanır; köşe renkleri (şişe, kitap, küre) korunur. */
export function kitHazirla(kit: THREE.Object3D, anizotropi: number) {
  if (kit.userData.ada) return
  kit.userData.ada = true
  lambertle(kit)
  kit.updateMatrixWorld(true)
  kit.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const mat = malzemeDuzelt(m.material as THREE.Material, { anizotropi, alfaKapsama: false })
    if (mat.name !== 'fener_isik') { mat.vertexColors = true; (mat as THREE.MeshLambertMaterial).color.setRGB(...(AC[mat.name] ?? [1, 1, 1])); mat.needsUpdate = true }
  })
}

/** Modelin parçaları: sıkıştırılmış veriden açılmış, `lm` ile yerine oturtulmuş kopyalar. */
function parcaAl(kit: THREE.Object3D, ad: string, lm: THREE.Matrix4): Birlesik[] {
  const kok = kit.getObjectByName(ad), l: Birlesik[] = []
  kok?.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const g = new THREE.BufferGeometry()
    for (const a of AD) {
      const s = m.geometry.attributes[a] as THREE.BufferAttribute | undefined, n = a === 'uv' ? 2 : 3, adet = m.geometry.attributes.position.count, d = new Float32Array(adet * n).fill(a === 'color' ? 1 : 0)
      if (s) for (let i = 0; i < adet; i++) for (let k = 0; k < n; k++) d[i * n + k] = s.getComponent(i, k)
      g.setAttribute(a, new THREE.BufferAttribute(d, n))
    }
    g.setIndex(Array.from(m.geometry.index!.array))
    g.applyMatrix4(lm.clone().multiply(m.matrixWorld))
    l.push({ g, m: m.material as THREE.Material })
  })
  return l
}

export function birlestir(l: Birlesik[]): Birlesik[] {
  const kova = new Map<THREE.Material, THREE.BufferGeometry[]>()
  for (const x of l) kova.set(x.m, [...(kova.get(x.m) ?? []), x.g])
  return [...kova].map(([m, gs]) => { const g = mergeGeometries(gs, false)!; gs.forEach((x) => x.dispose()); g.computeBoundingSphere(); return { g, m } })
}

const Y = new THREE.Vector3(0, 1, 0)
const yer = (x: number, y: number, z: number, yon: number, o: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, yon), new THREE.Vector3(o, o, o))

/** Bir modeli verilen yerlere koyup tek parça yapar (asma kilitler: ada sayısı kadar değil, tek çizim çağrısı). */
export function yerlereKur(model: THREE.Object3D, yerler: { x: number; y: number; z: number; yon: number }[]): Birlesik[] {
  model.updateMatrixWorld(true)
  return birlestir(yerler.flatMap((v) => parcaAl(model, model.name, yer(v.x, v.y, v.z, v.yon, 1))))
}

/** Süs takımlarını zemine oturtur. */
export function takimlariKur(kit: THREE.Object3D, har: Harita, takimlar: Takim[], olcek = 1): Birlesik[] {
  return birlestir(takimlar.flatMap((t) => {
    const ana = yer(t.x, 0, t.z, t.yon, olcek)
    return t.p.flatMap(([ad, x, y, z, yon = 0, o = 1]) => {
      // yerde duran parça kendi altındaki zemine, üst üste duran takımın zeminine oturur
      const p = new THREE.Vector3(x, 0, z).applyMatrix4(ana), h = y > 0 ? yukseklik(har.yukseklik, t.x, t.z) : yukseklik(har.yukseklik, p.x, p.z)
      return parcaAl(kit, ad, new THREE.Matrix4().makeTranslation(0, h - 0.02, 0).multiply(ana).multiply(yer(x, y, z, yon, o)))
    })
  }))
}

/* ---------------- çit ---------------- */
/** Modelin bir kopyasının bahçedeki doğal boyu (m) ve çitin yüksekliği. */
const KOPYA: Record<CitTuru, [boy: number, yukseklik: number]> = { cit_kazik: [2.7, 0.74], cit_ray: [2.4, 0.72], cit_izgara: [2.2, 0.72], cit_demir: [1.5, 0.84] }

export interface Serit { tur: CitTuru; renk: string; c: Cizgi; s0: number; s1: number; dis?: boolean; merkez: [number, number] }
/** Çit modeli çizgi boyunca bükülür: adacığın yuvarlak kenarını köşesiz izler. `uzak`: her köşenin kapıya uzaklığı. */
export function citKur(kit: THREE.Object3D, har: Harita, seritler: Serit[]): THREE.BufferGeometry | null {
  const gs: THREE.BufferGeometry[] = [], renk = new THREE.Color()
  for (const s of seritler) {
    const ham = parcaAl(kit, s.tur, new THREE.Matrix4())[0]
    if (!ham) continue
    const [boy, yuk] = KOPYA[s.tur], adet = Math.max(1, Math.round((s.s1 - s.s0) / boy)), L = (s.s1 - s.s0) / adet
    const kose = ham.g.attributes.position.count, R = ham.g.attributes.color as THREE.BufferAttribute
    let enAcik = 0.001
    const par = (i: number) => R.getX(i) * 0.3 + R.getY(i) * 0.59 + R.getZ(i) * 0.11
    for (let i = 0; i < kose; i++) enAcik = Math.max(enAcik, par(i))
    renk.set(s.renk)
    for (let k = 0; k < adet; k++) {
      const g = ham.g.clone(), P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, C = g.attributes.color as THREE.BufferAttribute, uzak = new Float32Array(kose)
      // dışa bakan yön (çizginin dönüş yönü adacıktan adacığa değişebilir)
      const o = s.s0 + (k + 0.5) * L, [ax, az] = noktaAl(s.c, o - 0.22), [bx, bz] = noktaAl(s.c, o + 0.22)
      const yan = (ax - s.merkez[0]) * (bz - az) - (az - s.merkez[1]) * (bx - ax) > 0 ? 1 : -1
      for (let i = 0; i < kose; i++) {
        const u = s.s0 + (k + 0.5 + P.getX(i)) * L, h = P.getY(i), z = P.getZ(i)
        const [x0, z0] = noktaAl(s.c, u - 0.22), [x1, z1] = noktaAl(s.c, u + 0.22), [x, zz] = noktaAl(s.c, u)
        const d = Math.hypot(x1 - x0, z1 - z0) || 1, tx = (x1 - x0) / d, tz = (z1 - z0) / d
        const nx = tz * yan, nz = -tx * yan
        const X = x + nx * (z + (s.dis ? CIT_DIS : 0)), Z = zz + nz * (z + (s.dis ? CIT_DIS : 0))
        // elle çakılmış gibi: boyu yer yer birkaç santim oynar
        P.setXYZ(i, X, yukseklik(har.yukseklik, X, Z) - 0.05 + h * (yuk + 0.05 + 0.03 * Math.sin(u * 5.3 + s.merkez[0])), Z)
        const a = N.getX(i), b = N.getY(i), e = N.getZ(i)
        N.setXYZ(i, tx * a + nx * e, b, tz * a + nz * e)
        // modelin açık–koyu farkı kalır, rengi derse göre boyanır, toprağa değen yanı koyulaşır
        const ton = (0.35 + 0.65 * par(i) / enAcik) * (0.66 + 0.34 * Math.min(1, h * 2.2))
        C.setXYZ(i, renk.r * ton, renk.g * ton, renk.b * ton)
        uzak[i] = Math.min(Math.abs(u), s.c.toplam - Math.abs(u))
      }
      g.setAttribute('uzak', new THREE.BufferAttribute(uzak, 1))
      // aynalanan kopyada üçgenlerin yönü de çevrilir
      if (yan > 0) { const ix = g.index!.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t } }
      gs.push(g)
    }
    ham.g.dispose()
  }
  if (!gs.length) return null
  const g = mergeGeometries(gs, false)!
  gs.forEach((x) => x.dispose())
  g.computeBoundingSphere()
  return g
}
