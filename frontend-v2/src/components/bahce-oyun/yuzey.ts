import * as THREE from 'three'

/*
 * ÇİZİLEN YÜZEY — bir noktada ekranda görünen arazinin yüksekliği.
 * Yürünen yükseklik tablosu (veri.ts) yalnız bahçeyi kapsar; dışarıdaki ağaçlar tepelerin üstündedir ve
 * yükseklikleri başka bir dosyadan gelirse havada kalabilir. Burada ağın kendi üçgenleri okunur.
 */
export type Yuzey = (x: number, z: number) => number | null

const HUCRE = 2, YARI = 132, EN = (YARI * 2) / HUCRE
const hucre = (v: number) => Math.max(0, Math.min(EN - 1, Math.floor((v + YARI) / HUCRE)))

/** `atla`: o ağın çizilmeyen yeri (yakın tepenin gölün üstüne binen parçası). */
export function yuzeyKur(aglar: { ag: THREE.Mesh; atla?: (x: number, z: number) => boolean }[]): Yuzey {
  const kova: number[][] = Array.from({ length: EN * EN }, () => []), ucgen: number[] = [], sahip: number[] = [], v = new THREE.Vector3()
  aglar.forEach(({ ag }, n) => {
    const p = ag.geometry.attributes.position, ix = ag.geometry.index, k = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(ag.matrixWorld).toArray(k, i * 3)
    for (let i = 0, son = ix?.count ?? p.count; i < son; i += 3) {
      const [a, b, c] = [0, 1, 2].map((j) => (ix ? ix.getX(i + j) : i + j) * 3), no = sahip.length
      ucgen.push(k[a], k[a + 1], k[a + 2], k[b], k[b + 1], k[b + 2], k[c], k[c + 1], k[c + 2])
      sahip.push(n)
      const x1 = hucre(Math.max(k[a], k[b], k[c])), z1 = hucre(Math.max(k[a + 2], k[b + 2], k[c + 2]))
      for (let x = hucre(Math.min(k[a], k[b], k[c])); x <= x1; x++) for (let z = hucre(Math.min(k[a + 2], k[b + 2], k[c + 2])); z <= z1; z++) kova[z * EN + x].push(no)
    }
  })
  return (x, z) => {
    if (Math.abs(x) > YARI || Math.abs(z) > YARI) return null
    let en: number | null = null
    for (const no of kova[hucre(z) * EN + hucre(x)]) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = ucgen.slice(no * 9, no * 9 + 9), d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      if (!d) continue
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d
      if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6 || aglar[sahip[no]].atla?.(x, z)) continue
      const y = u * ay + w * by + (1 - u - w) * cy
      if (en === null || y > en) en = y
    }
    return en
  }
}

/** Ayak izinin en alçak noktası: eğimde gövdenin aşağı bakan yanı da toprağa değsin. Arazinin dışına taşan yer null. */
export function ayakYuzeyi(yuzey: Yuzey, x: number, z: number, r: number): number | null {
  let en = Infinity
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = yuzey(x + a * r, z + b * r); if (y === null) return null; en = Math.min(en, y) }
  return en
}

/** Gövdenin dibi: pivotu dipte olmayan ya da sadeleşirken dibi kısalmış model için pay, ve kök genişliği. */
export interface Dip { y: number; r: number }
export function dipBul(parcalar: { g: THREE.BufferGeometry; m: THREE.Material; lm: THREE.Matrix4 }[]): Dip {
  const govde = parcalar.filter((p) => /^Bark/.test(p.m.name)), l: THREE.Vector3[] = []
  for (const { g, lm } of govde.length ? govde : parcalar) for (let i = 0; i < g.attributes.position.count; i++) l.push(new THREE.Vector3().fromBufferAttribute(g.attributes.position, i).applyMatrix4(lm))
  const y = Math.min(...l.map((v) => v.y)), ust = Math.max(...l.map((v) => v.y))
  return { y, r: Math.max(0, ...l.filter((v) => v.y < y + (ust - y) * 0.04).map((v) => Math.hypot(v.x, v.z))) }
}
/** Gövdenin toprağa gömülen payı; ağacın ölçeğiyle çarpılır. */
export const GOMME = 0.28

/** Nesnenin dibini altındaki yüzeye değdirir; yalnız indirir, gömülü olanı kaldırmaz. */
export function oturt(o: THREE.Object3D, yuzey: Yuzey) {
  o.updateWorldMatrix(true, true)
  const kutu = new THREE.Box3().setFromObject(o), esik = kutu.min.y + Math.max(0.02, (kutu.max.y - kutu.min.y) * 0.03), v = new THREE.Vector3()
  let acik = -Infinity
  o.traverse((n) => {
    const p = (n as THREE.Mesh).isMesh ? (n as THREE.Mesh).geometry.attributes.position : null
    for (let i = 0; p && i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld)
      const y = v.y <= esik ? yuzey(v.x, v.z) : null
      if (y !== null) acik = Math.max(acik, v.y - y)
    }
  })
  if (acik > 0) { o.position.y -= acik + 0.02; o.updateWorldMatrix(false, true) }
}
