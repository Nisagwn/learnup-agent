import * as THREE from 'three'
import { icinde, yukseklik, type Harita } from './veri'
import type { Yuzey } from './yuzey'

/*
 * ZEMİN HARİTALARI — çim örtüsünün ve zeminin ortak okuduğu iki küçük doku (bahçenin 48 m'lik karesi).
 * · yer: çizilen zeminin yüksekliği, çim–toprak payı ve parlaklığı (bir kez hesaplanır)
 * · temas: zemine değen nesnelerin gölgesi (R) ve çimin bitebildiği yer (G); ağaç dikilince tazelenir
 */
export const ALAN = 48
const YER_N = 256, TEMAS_N = 512, ADIM = ALAN / TEMAS_N
/** Zemine bu kadar yakın parçalar temas gölgesi bırakır (m). */
const YAKIN = 0.32

const bosDoku = (r: number, g: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, 0, 255]), 1, 1); t.needsUpdate = true; return t }
export const ZEMIN_YER: { value: THREE.Texture } = { value: bosDoku(0, 255) }
export const ZEMIN_TEMAS: { value: THREE.Texture } = { value: bosDoku(0, 0) }

/** Zemin ağının köşe renkleri noktalara dağıtılır, arası üçgenlerden doldurulur. */
export function yerHaritasi(zemin: THREE.Mesh, yuzey: Yuzey): THREE.DataTexture {
  const N = YER_N, d = new Float32Array(N * N * 4), p = zemin.geometry.attributes.position, c = zemin.geometry.attributes.color, ix = zemin.geometry.index!
  const no = (v: number) => ((v + ALAN / 2) / ALAN) * N - 0.5
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N - 0.5) * ALAN, z = ((j + 0.5) / N - 0.5) * ALAN
    // ağın dışı tepedir: tümüyle çim
    d.set([yuzey(x, z) ?? 0, 0.6, 1, 1], (j * N + i) * 4)
  }
  for (let t = 0; t < ix.count; t += 3) {
    const k = [0, 1, 2].map((a) => ix.getX(t + a)), X = k.map((v) => no(p.getX(v))), Z = k.map((v) => no(p.getZ(v)))
    const D = (Z[1] - Z[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Z[0] - Z[2])
    if (!D) continue
    for (let j = Math.max(0, Math.ceil(Math.min(...Z))); j <= Math.min(N - 1, Math.floor(Math.max(...Z))); j++) for (let i = Math.max(0, Math.ceil(Math.min(...X))); i <= Math.min(N - 1, Math.floor(Math.max(...X))); i++) {
      const u = ((Z[1] - Z[2]) * (i - X[2]) + (X[2] - X[1]) * (j - Z[2])) / D, w = ((Z[2] - Z[0]) * (i - X[2]) + (X[0] - X[2]) * (j - Z[2])) / D, q = 1 - u - w
      if (u < -1e-4 || w < -1e-4 || q < -1e-4) continue
      const r = u * c.getX(k[0]) + w * c.getX(k[1]) + q * c.getX(k[2]), g = u * c.getY(k[0]) + w * c.getY(k[1]) + q * c.getY(k[2]), b = u * c.getZ(k[0]) + w * c.getZ(k[1]) + q * c.getZ(k[2])
      const y = (j * N + i) * 4
      d[y + 1] = (g - r) / (g + r + 0.001); d[y + 2] = Math.max(0.86, Math.min(1.26, (r * 0.3 + g * 0.59 + b * 0.11) * 7))
    }
  }
  const t = new THREE.DataTexture(Uint16Array.from(d, (v) => THREE.DataUtils.toHalfFloat(v)), N, N, THREE.RGBAFormat, THREE.HalfFloatType)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/* ---------------- temas ---------------- */
const TEMASLI = /^(Bark|Rocks|Leaves(?!_Pine)|kulube_|duz_renk|geyik|AK_)/
type Iz = { no: number[]; k: number[] }
/** Birleşik bahçe parçaları değişmez: izleri bir kez çıkarılır. */
const SABIT = new WeakMap<THREE.BufferGeometry, Iz>()

function izCikar(g: THREE.BufferGeometry, m: THREE.Matrix4, H: Harita['yukseklik']): Iz {
  const iz: Iz = { no: [], k: [] }, p = g.attributes.position, ix = g.index, v = new THREE.Vector3(), n = p.count
  const k = new Float32Array(n * 3), acik = new Float32Array(n)
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(k, i * 3); acik[i] = Math.abs(v.x) < ALAN / 2 && Math.abs(v.z) < ALAN / 2 ? v.y - yukseklik(H, v.x, v.z) : 9 }
  for (let t = 0, son = ix?.count ?? n; t < son; t += 3) {
    const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2
    if (Math.min(acik[a], acik[b], acik[c]) > YAKIN || Math.max(acik[a], acik[b], acik[c]) < -0.3) continue
    const boy = Math.max(Math.hypot(k[a * 3] - k[b * 3], k[a * 3 + 2] - k[b * 3 + 2]), Math.hypot(k[b * 3] - k[c * 3], k[b * 3 + 2] - k[c * 3 + 2]), Math.hypot(k[c * 3] - k[a * 3], k[c * 3 + 2] - k[a * 3 + 2]), Math.abs(k[a * 3 + 1] - k[b * 3 + 1]) * 0.5)
    const s = Math.min(40, Math.max(1, Math.ceil(boy / ADIM)))
    for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
      const u = i / s, w = j / s, q = 1 - u - w, h = u * acik[a] + w * acik[b] + q * acik[c]
      if (h > YAKIN || h < -0.3) continue
      const X = Math.floor((u * k[a * 3] + w * k[b * 3] + q * k[c * 3] + ALAN / 2) / ADIM), Z = Math.floor((u * k[a * 3 + 2] + w * k[b * 3 + 2] + q * k[c * 3 + 2] + ALAN / 2) / ADIM)
      if (X < 0 || Z < 0 || X >= TEMAS_N || Z >= TEMAS_N) continue
      iz.no.push(Z * TEMAS_N + X); iz.k.push(Math.min(1, 1.15 - Math.max(0, h) / YAKIN))
    }
  }
  return iz
}

/** Komşulara yumuşakça yayılır (iki geçiş, üçgen ağırlık). */
function yay(k: Float32Array, r: number): Float32Array {
  const N = TEMAS_N
  let a = k
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const b = new Float32Array(N * N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let t = 0, ag = 0
      for (let i = -r; i <= r; i++) { const X = x + i * dx, Y = y + i * dy, w = r + 1 - Math.abs(i); ag += w; if (X >= 0 && Y >= 0 && X < N && Y < N) t += a[Y * N + X] * w }
      b[y * N + x] = t / ag
    }
    a = b
  }
  return a
}

/** Çimin bitmediği yer: dönük dikdörtgen (fidanlık) ya da daire (taze toprak). */
export interface Bos { x: number; z: number; en: number; boy: number; yon: number }

export function temasHaritasi(sahne: THREE.Object3D, har: Harita, golde: (x: number, z: number) => number, bos: Bos[], eski: THREE.DataTexture | null): THREE.DataTexture {
  const N = TEMAS_N, k = new Float32Array(N * N), m4 = new THREE.Matrix4()
  const bas = (iz: Iz) => { for (let i = 0; i < iz.no.length; i++) if (iz.k[i] > k[iz.no[i]]) k[iz.no[i]] = iz.k[i] }
  sahne.updateMatrixWorld()
  sahne.traverseVisible((o) => {
    const m = o as THREE.InstancedMesh
    if (!m.isMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || Array.isArray(m.material) || !TEMASLI.test(m.material.name)) return
    if (m.isInstancedMesh) {
      if (!/^Bark/.test(m.material.name)) return
      for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); if (Math.hypot(m4.elements[12], m4.elements[14]) < ALAN / 2) bas(izCikar(m.geometry, m4, har.yukseklik)) }
      return
    }
    const durgun = !m.matrixAutoUpdate
    let iz = durgun ? SABIT.get(m.geometry) : undefined
    if (!iz) { iz = izCikar(m.geometry, m.matrixWorld, har.yukseklik); if (durgun) SABIT.set(m.geometry, iz) }
    bas(iz)
  })
  const golge = yay(k, 4), d = eski ? (eski.image.data as Uint8Array) : new Uint8Array(N * N * 4)
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const no = j * N + i, x = (i + 0.5) * ADIM - ALAN / 2, z = (j + 0.5) * ADIM - ALAN / 2
    d[no * 4] = 255 * Math.min(1, golge[no] * 1.7)
    d[no * 4 + 1] = golde(x, z) < 1.16 ? 0 : 255
    d[no * 4 + 3] = 255
  }
  const sil = (x0: number, x1: number, z0: number, z1: number, ic: (x: number, z: number) => boolean) => {
    const a = (v: number) => Math.max(0, Math.min(N - 1, Math.floor((v + ALAN / 2) / ADIM)))
    for (let j = a(z0); j <= a(z1); j++) for (let i = a(x0); i <= a(x1); i++) if (ic((i + 0.5) * ADIM - ALAN / 2, (j + 0.5) * ADIM - ALAN / 2)) d[(j * N + i) * 4 + 1] = 0
  }
  for (const c of har.engel.cokgen) { const X = c.n.map((n) => n[0]), Z = c.n.map((n) => n[1]); sil(Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z), (x, z) => icinde(x, z, c.n)) }
  for (const b of bos) {
    const r = Math.hypot(b.en, b.boy) / 2, c = Math.cos(b.yon), s = Math.sin(b.yon)
    sil(b.x - r, b.x + r, b.z - r, b.z + r, (x, z) => Math.abs((x - b.x) * c - (z - b.z) * s) < b.en / 2 && Math.abs((x - b.x) * s + (z - b.z) * c) < b.boy / 2)
  }
  const t = eski ?? new THREE.DataTexture(d, N, N)
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}
