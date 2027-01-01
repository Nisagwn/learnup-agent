import * as THREE from 'three'
import { icinde, yukseklik, type Harita } from './veri'
import { oturt, type Yuzey } from './yuzey'

/*
 * BAHÇENİN YERLEŞİMİ — Blender sahnesinin üstüne işlenen zemin ve kompozisyon.
 * Ders adacıklarının yeri ve sınırı DEĞİŞMEZ: öğrencilerin ağaçları o koordinatlarda kayıtlıdır.
 * Değişen: zeminin hafif yükseltileri, kulübeye kıvrılan yol, çim/çiçek kümeleri ve taşların dağılımı.
 * Rastgelelik sabittir; bahçe her açılışta aynı görünür.
 */

/** Öğrenci bahçeye kulübeye ve kuyuya bakarak girer; dik ekrana ikisi sığmaz, kulübe ortalanır. */
const DIK = typeof innerWidth === 'number' && innerWidth < innerHeight
export const GIRIS = { x: 0.75, z: 13.5, yaw: Math.PI * (DIK ? 0.87 : -0.94) }

type Nokta = readonly [number, number]
/** Meydandan kulübe kapısına ve kuyuya kıvrılan iki yol. Uçları kapının ve bileziğin önünde biter. */
const YOLLAR: { n: Nokta[]; en: number }[] = [
  { n: egri([[0, 9.6], [0.35, 11.6], [0.3, 13.6], [-0.35, 15.3], [-1.5, 16.5], [-2.35, 17.9]]), en: 0.95 },
  { n: egri([[-0.2, 15], [0.75, 16], [1.9, 16.9], [3, 17.9]]), en: 0.68 },
]

/** Noktalardan geçen yumuşak eğri. */
function egri(n: Nokta[]): Nokta[] {
  return new THREE.CatmullRomCurve3(n.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(28).map((p) => [p.x, p.z] as const)
}

const yumusak = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 0–1 arası sabit rastgele sayı. */
export const rast = (i: number, t = 0) => { const s = Math.sin(i * 12.9898 + t * 78.233 + 4.1) * 43758.5453; return s - Math.floor(s) }
/** 0–1 arası yumuşak gürültü; `boy` lekelerin metre cinsinden büyüklüğü. */
export function dalga(x: number, z: number, boy: number, t = 0): number {
  const u = x / boy, v = z / boy, i = Math.floor(u), j = Math.floor(v), a = yumusak(0, 1, u - i), b = yumusak(0, 1, v - j)
  const r = (p: number, q: number) => rast(p * 57 + q * 131, t)
  return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b
}

/** Kapalı ya da açık çizgiye en yakın nokta. */
function cizgiye(x: number, z: number, n: readonly Nokta[], kapali: boolean): { d: number; x: number; z: number } {
  let en = { d: 1e9, x, z }
  for (let i = 0; i < n.length - (kapali ? 0 : 1); i++) {
    const a = n[i], b = n[(i + 1) % n.length], vx = b[0] - a[0], vz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)))
    const px = a[0] + vx * t, pz = a[1] + vz * t, d = Math.hypot(x - px, z - pz)
    if (d < en.d) en = { d, x: px, z: pz }
  }
  return en
}

/* ---------------- yükselti ---------------- */
/** Adacıkların ortası hafifçe kabarır, kenarı ve girişi yerinde kalır; çevre çayır dalgalanır. */
function kabartiHesap(har: Harita, x: number, z: number): number {
  let y = 0
  for (const a of har.adacik) if (icinde(x, z, a.sinir)) {
    const kapi = Math.hypot(x - a.kapi[0], z - a.kapi[1])
    y = 0.46 * yumusak(0.1, 2.9, cizgiye(x, z, a.sinir, true).d) * yumusak(1, 2.6, kapi)
  }
  const r = Math.hypot(x, z)
  if (r > 15.8) y += 0.5 * yumusak(0.35, 0.85, dalga(x, z, 4.5, 3)) * yumusak(15.8, 17.6, r) * (1 - yumusak(19, 20.6, r))
  // yapıların ve gölün çevresi düz kalır
  for (const c of har.engel.cokgen) y *= icinde(x, z, c.n) ? 0 : yumusak(0.5, 2, cizgiye(x, z, c.n, true).d)
  return y
}

/** Yükseltileri yürünen yüksekliğe işler. Harita yüklenir yüklenmez, başka her şeyden önce bir kez çağrılır. */
export function yukseltileriIsle(har: Harita): Harita {
  const H = har.yukseklik
  if (H.ham) return har
  H.ham = H.h
  H.h = H.ham.map((s, j) => s.map((y, i) => y + kabartiHesap(har, H.x0 + i * H.adim, H.z0 + j * H.adim)))
  return har
}
/** Bir noktanın Blender sahnesine göre ne kadar yükseldiği. */
export function kabarti(har: Harita, x: number, z: number): number {
  const H = har.yukseklik
  if (!H.ham || Math.hypot(x, z) > 21) return 0
  return yukseklik(H, x, z) - yukseklik({ ...H, h: H.ham }, x, z)
}

/* ---------------- zemin ---------------- */
const CIM = [0.085, 0.27, 0.04], TOPRAK = [0.22, 0.14, 0.06]

/** Zemin köşeleri: yükselti, kıvrılan yol ve çimle toprak arasında yumuşak geçiş. Konumlar dünya ölçüsündedir. */
export function zeminiIsle(g: THREE.BufferGeometry, har: Harita) {
  const p = g.attributes.position as THREE.BufferAttribute, c = g.attributes.color as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    p.setY(i, p.getY(i) + kabarti(har, x, z))
    // meydan yer yer çimlenir: yürünen iz açık renk kalır ve kulübeye götürdüğü okunur
    const iz = Math.min(...YOLLAR.map((y) => cizgiye(x, z, y.n, false).d / y.en))
    if (z > 11 && z < 17.6 && Math.abs(x) < 5 && iz > 1 && c.getX(i) > c.getY(i)) {
      const k = 0.5 * yumusak(1, 1.9, iz) * yumusak(0.25, 0.6, dalga(x, z, 1.7, 8)) * yumusak(5, 3.6, Math.abs(x))
      c.setXYZ(i, c.getX(i) + (CIM[0] - c.getX(i)) * k, c.getY(i) + (CIM[1] - c.getY(i)) * k, c.getZ(i) + (CIM[2] - c.getZ(i)) * k)
    } else if (z > 9.6 && iz < 1.1 && c.getX(i) > c.getY(i)) { const k = 1 + 0.3 * (1 - yumusak(0.4, 1.1, iz)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k) }
    // dümdüz inen eski yol çimlenir
    let hedef: number[] | null = null, k = 0
    if (Math.abs(x) < 1.25 && z > 16.2) { hedef = CIM; k = 1 }
    for (const y of YOLLAR) {
      const t = 1 - yumusak(y.en * 0.55, y.en * 1.25, cizgiye(x, z, y.n, false).d)
      if (z > 15 && t > 0) { hedef ??= TOPRAK; if (hedef === CIM) { k = 1; hedef = CIM.map((v, j) => v + (TOPRAK[j] - v) * t) } else k = Math.max(k, t) }
    }
    if (hedef) c.setXYZ(i, ...(hedef.map((v, j) => [c.getX(i), c.getY(i), c.getZ(i)][j] * (1 - k) + v * k) as [number, number, number]))
  }
  // sınırın iki yanına birer komşu yayılır: gölgelendirici çizgiyi bu geçişin içinde kırar
  const ix = g.index
  if (ix) for (let tur = 0; tur < 2; tur++) {
    const top = new Float32Array(p.count * 3), say = new Float32Array(p.count)
    for (let i = 0; i < ix.count; i += 3) for (let a = 0; a < 3; a++) {
      const v = ix.getX(i + a)
      for (let b = 1; b < 3; b++) { const u = ix.getX(i + ((a + b) % 3)); top[v * 3] += c.getX(u); top[v * 3 + 1] += c.getY(u); top[v * 3 + 2] += c.getZ(u); say[v]++ }
    }
    for (let v = 0; v < p.count; v++) if (say[v]) c.setXYZ(v, (c.getX(v) + top[v * 3] / say[v]) / 2, (c.getY(v) + top[v * 3 + 1] / say[v]) / 2, (c.getZ(v) + top[v * 3 + 2] / say[v]) / 2)
  }
  p.needsUpdate = c.needsUpdate = true
  g.computeVertexNormals()
}

/** Bahçenin dışındaki geniş yapraklı ağaç; `tur`: 0 söğüt, 1 dev ağaç modeli. Yüksekliği çizilirken yüzeyden okunur. */
export interface OrmanAgaci { x: number; z: number; o: number; yon: number; tur: number }

/** Kulübenin ve gölün arkasını dolduran ağaçlar: [x, z, ölçek, tür]. Öndekiler küçük, arkadakiler büyük. */
const ARKA: [number, number, number, number][] = [[-8.2, 24.4, 0.5, 1], [-5.6, 26.4, 0.82, 0], [-0.9, 24.4, 0.36, 1], [5.4, 25, 0.42, 0], [7.8, 24, 0.66, 1], [10.2, 26.4, 0.92, 0], [13, 22.2, 0.55, 1], [-12.2, 23.4, 0.9, 0], [-3.4, 34, 0.8, 1]]

/* ---------------- taşlar ---------------- */
/**
 * Sahnedeki ayrı parçalar (birleştirmeden önce): hepsi yükseltiye oturur; yol taşları kulübeye kıvrılan
 * yola dizilir, kenar taşlarının boyu ve gömülüşü değişir, aralarında çimin taştığı boşluklar kalır.
 */
export function parcalariDiz(kok: THREE.Object3D, har: Harita, yuzey: Yuzey): OrmanAgaci[] {
  const orman: OrmanAgaci[] = ARKA.map(([x, z, o, tur]) => ({ x, z, o, yon: x * 2.3, tur }))
  const v = new THREE.Vector3(), atilan: THREE.Object3D[] = []
  const yol = YOLLAR.flatMap(({ n, en }) => n.filter((_, i) => i % 3 === 1).map((p, i) => ({ p, en, i })))
  let tas = 0, kenar = 0
  // kazığından ayrı düşmüş künye etiketi kendi kazığına takılır
  for (const e of kok.children) {
    const k = /^U3_etiket/.test(e.name) ? kok.getObjectByName(e.name.replace('etiket', 'kazik')) : undefined
    if (k && Math.hypot(k.position.x - e.position.x, k.position.z - e.position.z) > 0.5) e.position.set(k.position.x, k.position.y + 0.235, k.position.z + 0.05)
  }
  for (const o of [...kok.children]) {
    if (/^(Zemin|Tepe|Daglar|GL_)/.test(o.name)) continue
    o.getWorldPosition(v)
    if (/^Pine_/.test(o.name) && rast(Math.round(v.x * 7 + v.z * 13), 2) < 0.45) {
      // çitin hemen dışındaki çamların bir kısmı geniş yapraklı olur (gövde engeli aynı yerde kalır)
      orman.push({ x: v.x, z: v.z, o: 0.6 + 0.35 * rast(Math.round(v.x * 5), 3), yon: v.x * 3, tur: rast(Math.round(v.z * 5), 4) < 0.5 ? 0 : 1 })
      atilan.push(o)
      continue
    }
    if (/^RockPath/.test(o.name)) {
      const i = tas++
      if (v.z > 9.4 && Math.abs(v.x) < 3.4 && !(v.z < 11.2 && Math.abs(v.x) > 1)) {
        // meydandaki sık döşeme yerine, yolda aralıklı basamak taşları
        const y = yol.shift()
        if (!y) { atilan.push(o); continue }
        const s = 1.25 + rast(i, 1) * 0.5, yan = (rast(i, 2) - 0.5) * y.en * 0.7
        v.set(y.p[0] + yan, 0, y.p[1] + (rast(i, 3) - 0.5) * 0.3)
        o.position.set(v.x, yukseklik(har.yukseklik, v.x, v.z) - 0.005, v.z)
        o.scale.multiplyScalar(s); o.rotation.y += rast(i, 4) * 6.28
        continue
      }
      if (dalga(v.x, v.z, 3.2, 5) < 0.5 || (v.z > 8 && Math.abs(v.x) < 2)) { atilan.push(o); continue }
      o.scale.multiplyScalar(0.8 + rast(i, 1) * 0.5)
      o.position.x += (rast(i, 2) - 0.5) * 0.5; o.position.z += (rast(i, 3) - 0.5) * 0.5; o.position.y -= 0.01
    } else if (/^AD_kenar/.test(o.name)) {
      const i = kenar++, k = dalga(v.x, v.z, 1.9, 7)
      if (k < 0.34) { atilan.push(o); continue }
      const s = 0.6 + k * 0.45 + rast(i, 1) * 0.35
      o.scale.set(o.scale.x * s * (0.85 + rast(i, 2) * 0.4), o.scale.y * s * (0.8 + rast(i, 3) * 0.7), o.scale.z * s)
      o.rotation.y += rast(i, 4) * 6.28
      o.position.y -= 0.02 + 0.07 * rast(i, 5)
    }
    o.position.y += kabarti(har, v.x, v.z)
    // eğimdeki çam, gölün alçaltılan kıyısındaki taş ve saz, kameriye yolu
    if (/^(Pine_|GL_tas|GL_saz|KM_patika)/.test(o.name)) oturt(o, yuzey)
  }
  for (const o of atilan) o.removeFromParent()
  return orman
}

/* ---------------- çim, çiçek ve orman ---------------- */
export interface Yerlesim { x: number; z: number; olcek: number; agac?: number }

/** Çiçeklerin toplandığı yerler: kulübe ve kuyu çevresi ile adacık kenarları. */
const CICEKLIK: Nokta[] = [[-0.75, 17.6], [-4.9, 17.4], [1.5, 18.2], [4.3, 18], [4.6, 15.9], [-4.6, 15.9], [2, 13.2], [-2, 12.4], [0.9, 8.5], [-3.2, 7.4], [5.3, 5.2], [-5.9, 2.4], [7.6, 3.6], [-8, 9.2], [10.5, 9.6], [-5.8, -5.4], [2.4, -4.6], [5.6, -6.5], [14.6, -3.6], [-13.6, -4.4], [-9.8, -13.2], [6, -15.4], [15.4, 7.8], [-15, 8.6]]

/**
 * Örnek bir bitkinin yeni yeri; null ise hiç çizilmez. Çim öbek öbek toplanır, arada sakin boşluk kalır;
 * seyrelen yerlerdeki tutamların bir kısmı adacık kenarlarına geçer ve yolun sınırını örter.
 */
export function bitkiYeri(har: Harita, ad: string, i: number, x: number, z: number): Yerlesim | null {
  if (/^Pebble/.test(ad)) return null
  if (/^Petal/.test(ad)) return rast(i, 1) < 0.35 ? { x, z, olcek: 1 } : null
  if (/^Pine/.test(ad)) {
    const r = Math.hypot(x, z), k = dalga(x, z, 13, 9)
    // yakın ormana geniş yapraklılar karışır, çamlar kümeler halinde büyür ve küçülür
    if (r < 58 && rast(i, 2) < 0.08 + 0.34 * yumusak(0.5, 0.75, dalga(x, z, 11, 4))) return { x, z, olcek: 0.62 + 0.55 * rast(i, 3), agac: rast(i, 4) < 0.5 ? 0 : 1 }
    return { x, z, olcek: 0.6 + 0.75 * k + 0.25 * rast(i, 5) }
  }
  if (/^Grass/.test(ad)) {
    const k = dalga(x, z, 2.6, 1) * 0.72 + dalga(x, z, 0.9, 2) * 0.28, dolu = yumusak(0.34, 0.58, k)
    if (rast(i, 1) < 0.3 + 0.7 * dolu) return { x, z, olcek: 0.85 + 0.6 * dolu }
    if (rast(i, 2) > 0.55) return null
    let en = { d: 1.7, x, z }
    for (const a of har.adacik) { const c = cizgiye(x, z, a.sinir, true); if (c.d < en.d) en = c }
    if (en.d >= 1.7) return null
    const kay = (rast(i, 3) - 0.35) * 0.42, d = en.d || 1
    return { x: en.x + ((x - en.x) / d) * kay, z: en.z + ((z - en.z) / d) * kay, olcek: 0.75 + 0.45 * rast(i, 4) }
  }
  // çiçek ve yonca: en yakın çiçekliğe toplanır
  let en = 1e9, c: Nokta = [x, z]
  for (const n of CICEKLIK) { const d = Math.hypot(n[0] - x, n[1] - z); if (d < en) { en = d; c = n } }
  if (en > 7 || rast(i, 5) < 0.2) return en > 7 && rast(i, 6) < 0.4 ? { x, z, olcek: 1 } : null
  const aci = rast(i, 7) * 6.283, yay = 0.15 + 1.15 * rast(i, 8) ** 1.3
  return { x: c[0] + Math.cos(aci) * yay, z: c[1] + Math.sin(aci) * yay, olcek: 0.85 + 0.5 * rast(i, 9) }
}
