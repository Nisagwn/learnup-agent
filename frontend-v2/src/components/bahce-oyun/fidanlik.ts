import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { takimlariKur, type Birlesik } from './adaParca'
import type { Harita } from './veri'

/*
 * FİDANLIK — dikilmeyi bekleyen ünitenin ve yeni dikilen tohumun ahşap çerçeveli, kabarık toprağı.
 * Çerçeve ada-kit.glb'deki bahçe kasasıdır; içine karıklı nemli toprak doldurulur.
 */
export const FIDANLIK = { en: 1.14, boy: 0.9, toprak: 0.15 }

const DUZ = { yukseklik: { x0: 0, z0: 0, adim: 1, n: 2, h: [[0.02, 0.02], [0.02, 0.02]] } } as unknown as Harita

/** Çerçeve (yalnız ahşabı; perçinler ayrı malzeme olduğu için alınmaz). */
export function cerceveKur(kit: THREE.Object3D): Birlesik {
  const l = takimlariKur(kit, DUZ, [{ x: 0, z: 0, yon: 0, r: 0, p: [['fidanlik', 0, 0, 0]] }]), b = l.find((x) => x.m.name === 'AK_mobilya') ?? l[0]
  b.g.computeBoundingBox()
  const k = b.g.boundingBox!, ek = [FIDANLIK.en / (k.max.x - k.min.x), FIDANLIK.boy / (k.max.z - k.min.z)]
  const p = b.g.attributes.position as THREE.BufferAttribute
  // enine ve boyuna açılırken tahta kalınlığı korunur: yalnız ortadan dışa kaydırılır
  const X = (k.max.x - k.min.x) / 2, Z = (k.max.z - k.min.z) / 2, cx = (k.max.x + k.min.x) / 2, cz = (k.max.z + k.min.z) / 2
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - cx, z = p.getZ(i) - cz, a = Math.max(-1, Math.min(1, x / (X * 0.7))), c = Math.max(-1, Math.min(1, z / (Z * 0.7)))
    p.setXYZ(i, x + a * X * (ek[0] - 1), p.getY(i) * 0.92 - 0.02, z + c * Z * (ek[1] - 1))
  }
  b.g.computeBoundingSphere()
  return b
}

/** Köşe renkli parça; `boya` 1 ise rengi örnek renginden (dersten) gelir. */
export function renkli(g0: THREE.BufferGeometry, renk: (x: number, y: number, z: number) => THREE.ColorRepresentation, boya = 0): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, r = new Float32Array(p.count * 3), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) c.set(renk(p.getX(i), p.getY(i), p.getZ(i))).toArray(r, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(r, 3)); g.setAttribute('boya', new THREE.BufferAttribute(new Float32Array(p.count).fill(boya), 1)); g.deleteAttribute('uv')
  return g
}

/** Kasanın içini dolduran, ortası kabarık, üç karıklı toprak. */
export function toprakKur(): THREE.BufferGeometry {
  const en = FIDANLIK.en - 0.1, boy = FIDANLIK.boy - 0.1, g = new THREE.PlaneGeometry(en, boy, 22, 14).rotateX(-Math.PI / 2), p = g.attributes.position
  const yuk = (x: number, z: number) => {
    const k = Math.max(0, 1 - (2 * x / en) ** 4) * Math.max(0, 1 - (2 * z / boy) ** 4)
    return FIDANLIK.toprak - 0.03 + k * (0.075 + 0.032 * Math.cos((z / boy) * Math.PI * 6) + 0.014 * Math.sin(x * 23 + z * 9) * Math.cos(z * 19 - x * 7))
  }
  for (let i = 0; i < p.count; i++) p.setY(i, yuk(p.getX(i), p.getZ(i)))
  const n = g.toNonIndexed()
  n.computeVertexNormals()
  const koyu = new THREE.Color('#4d3321'), acik = new THREE.Color('#8f6746'), c = new THREE.Color()
  return renkli(n, (_x, y) => c.copy(koyu).lerp(acik, Math.max(0, Math.min(1, (y - FIDANLIK.toprak - 0.005) / 0.085))).clone())
}

/** Toprağın ortasında bekleyen küçük işaret: ders renginde tabela ve sırası gelmiş tohum çukuru. */
export function fidanlikGeometrisi(): THREE.BufferGeometry {
  const kazik = new THREE.CylinderGeometry(0.02, 0.026, 0.62, 6).translate(0, 0.31, -FIDANLIK.boy / 2 + 0.06)
  const levha = new THREE.BoxGeometry(0.42, 0.21, 0.035).translate(0, 0.6, -FIDANLIK.boy / 2 + 0.09)
  const oyuk = new THREE.CircleGeometry(0.1, 12).rotateX(-Math.PI / 2).translate(0, FIDANLIK.toprak + 0.095, 0)
  return mergeGeometries([toprakKur(), renkli(oyuk, () => '#2f1d10'), renkli(kazik, () => '#8a5f3c'), renkli(levha, () => '#ffffff', 1)], false)!
}
