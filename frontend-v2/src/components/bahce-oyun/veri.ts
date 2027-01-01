import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { AdaDuzeni } from './adacik'

/*
 * BAHÇE OYUNU — veri tipleri, sabitler ve çarpışma geometrisi.
 * Kaynak: public/bahce-oyun/harita.json (Blender sahnesinden harita.py ile üretilir).
 * Koordinatlar glTF düzleminde: x = blender x, z = −blender y.
 * Ünite adları, evreler ve ustalık oranları ÖRNEK veridir; gerçek veri bağlanınca
 * yalnız `Agac` listesi sunucudan gelir, sahne ve engeller aynı kalır.
 */

export const VARLIK = '/bahce-oyun/'
/** Sürümlü adres: dosya değişmedikçe tarayıcı bir daha indirmez, değişince adres de değişir (vite.config + nginx). */
export const varlik = (ad: string) => `${VARLIK}${ad}?v=${__VARLIK_SURUM__}`

export type Evre = 'tohum' | 'fidan' | 'ulu' | 'susuz'

export interface Agac {
  obj: string
  ders: string
  unite: string
  evre: Evre
  ustalik: number
  p: [number, number]
  /** Gerçek veride ünitenin dersi (konular.subject); "bu konuyu çalış" bununla açılır. */
  subject?: string
  sinav?: 'TYT' | 'AYT'
  /** Üst üste yanlış yapılan konular: ağacın dibinde birer yabani ot. */
  otlar?: Ot[]
  /** Çözülmüş takılmalar: otun yerinde açan çiçekler. */
  cicek?: number
}

export interface Ot { konuId: number; konu: string; ipucu: string | null }

export interface Yer {
  id: 'kulube' | 'kuyu' | 'kameriye' | 'gol' | 'geyik'
  ad: string
  p: [number, number]
  r: number
}

export interface Adacik {
  id: string
  ad: string
  unite: number
  kilitli: boolean
  merkez: [number, number]
  kapi: [number, number]
  sinir: [number, number][]
}

export interface Harita {
  /** `ham`: yükseltiler işlenmeden önceki yükseklik (duzen.ts). */
  yukseklik: { x0: number; z0: number; adim: number; n: number; h: number[][]; ham?: number[][] }
  engel: {
    daire: { p: [number, number]; r: number; ad: string }[]
    cokgen: { ad: string; n: [number, number][] }[]
    cit: { ad: string; n: [number, number][] }[]
  }
  adacik: Adacik[]
  agac: Agac[]
  yer: Yer[]
  baslangic: [number, number]
  sinir_r: number
  gol_su_y: number
  /** Adacıkların süs ve çit yerleri (adacik.ts). */
  ada?: AdaDuzeni[]
}

export const DERS_RENK: Record<string, string> = {
  Matematik: '#B45309', Fizik: '#2563EB', Kimya: '#0F766E', Biyoloji: '#4D7C0F', 'Türkçe': '#BE185D',
  Tarih: '#C2410C', 'Coğrafya': '#0369A1', Felsefe: '#4338CA', 'Din Kültürü': '#6B4F3A',
}

export const EVRE_AD: Record<Evre, string> = {
  tohum: 'Tohum', fidan: 'Fidan', ulu: 'Ulu ağaç', susuz: 'Susamış ağaç',
}

export const KARAKTERLER = [
  { id: 'farmer', ad: 'Çiftçi', not: 'Hasır şapkalı, eli toprağa alışık' },
  { id: 'sailor', ad: 'Denizci', not: 'Çizgili kazaklı, rüzgârı seven' },
  { id: 'ranger', ad: 'Korucu', not: 'Atkılı, yol bilen bir gezgin' },
  { id: 'rogue', ad: 'Gezgin', not: 'Pelerinli, sessiz adımlı' },
  { id: 'mage', ad: 'Büyücü', not: 'Sivri şapkalı bilge' },
  { id: 'knight', ad: 'Şövalye', not: 'Miğferli, cesur' },
  { id: 'barbarian', ad: 'Barbar', not: 'Ayı başlıklı, güçlü' },
] as const
export type KarakterId = (typeof KARAKTERLER)[number]['id']
/** Henüz seçim yapmamış öğrencinin gördüğü karakter. */
export const VARSAYILAN_KARAKTER: KarakterId = 'farmer'

/** Karakterin modeli ve hareketleri. Çiftçi ile Denizci'nin iskeleti ayrıdır, sulama kabı elinde gelir. */
export const karakterDosyalari = (id: KarakterId) =>
  [`karakter-${id}.glb`, ...(id === 'farmer' || id === 'sailor' ? ['anim-koylu.glb'] : ['anim-genel.glb', 'anim-hareket.glb'])].map(varlik)

/** Prototip fiyatı — gerçek fiyat ve kilit otoritesi sunucuda kalır (BAHCE-KURALLARI). */
export const SU_FIYAT = 10

export const YER_METIN: Record<Yer['id'], { baslik: string; alt: string }> = {
  kulube: { baslik: 'Tohum kulübesi', alt: 'Açtığın ünitelerin tohumlarını burada coinle alırsın.' },
  kuyu: { baslik: 'Kuyu', alt: 'Susamış ağaçların için buradan coinle su alırsın.' },
  kameriye: { baslik: 'Kameriye', alt: 'Bahçende dinlenme köşesi.' },
  gol: { baslik: 'Göl', alt: 'Nilüferli küçük bir göl.' },
  geyik: { baslik: 'Geyik totemi', alt: 'Bahçeni bekleyen bronz geyik.' },
}

/** Kilitli adacığın çit çizgisi: sınırın biraz içi (kenar taşlarının gerisinde). */
export function citCizgisi(a: Adacik): [number, number][] {
  return a.sinir.map(([x, z]) => {
    const dx = x - a.merkez[0], dz = z - a.merkez[1], r = Math.hypot(dx, dz) || 1
    const k = (r - 0.3) / r
    return [a.merkez[0] + dx * k, a.merkez[1] + dz * k]
  })
}

/** Yükseklik haritasından çift doğrusal yükseklik. */
export function yukseklik(H: Harita['yukseklik'], x: number, z: number): number {
  const fx = (x - H.x0) / H.adim, fz = (z - H.z0) / H.adim
  const i = Math.max(0, Math.min(H.n - 2, Math.floor(fx)))
  const j = Math.max(0, Math.min(H.n - 2, Math.floor(fz)))
  const tx = Math.min(1, Math.max(0, fx - i)), tz = Math.min(1, Math.max(0, fz - j))
  const a = H.h[j][i], b = H.h[j][i + 1], c = H.h[j + 1][i], d = H.h[j + 1][i + 1]
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz
}

export function icinde(x: number, z: number, n: [number, number][]): boolean {
  let ic = false
  for (let i = 0, j = n.length - 1; i < n.length; j = i++) {
    const a = n[i], b = n[j]
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) ic = !ic
  }
  return ic
}

const DUVAR_Y = 2.4

/** İki nokta arasında dikey, ince duvar (çit, sınır). */
function duvar(ax: number, az: number, bx: number, bz: number, y0: number, kalinlik: number): THREE.BufferGeometry {
  const L = Math.hypot(bx - ax, bz - az) || 0.01
  const g = new THREE.BoxGeometry(L, DUVAR_Y, kalinlik)
  g.rotateY(-Math.atan2(bz - az, bx - ax))
  g.translate((ax + bx) / 2, y0 + DUVAR_Y / 2 - 0.4, (az + bz) / 2)
  return g
}

/**
 * Görünmez çarpışma geometrisi: yükseklik haritasından zemin + engellerden duvarlar.
 * Görsel sahnenin binlerce üçgeni yerine prototipte ayarlanmış sade şekiller kullanılır;
 * bvhecctrl bunun üstünde yürür ve çarpışır.
 */
export function carpismaGeometrisi(har: Harita): THREE.BufferGeometry {
  const H = har.yukseklik
  const parcalar: THREE.BufferGeometry[] = []

  // zemin
  const zemin = new THREE.PlaneGeometry((H.n - 1) * H.adim, (H.n - 1) * H.adim, H.n - 1, H.n - 1)
  zemin.rotateX(-Math.PI / 2)
  zemin.translate(H.x0 + ((H.n - 1) * H.adim) / 2, 0, H.z0 + ((H.n - 1) * H.adim) / 2)
  const pos = zemin.attributes.position as THREE.BufferAttribute
  for (let k = 0; k < pos.count; k++) pos.setY(k, yukseklik(H, pos.getX(k), pos.getZ(k)))
  zemin.computeVertexNormals()
  parcalar.push(zemin.toNonIndexed())

  // daireler: çalı, kaya, ağaç gövdesi
  for (const c of har.engel.daire) {
    const y0 = yukseklik(H, c.p[0], c.p[1])
    const g = new THREE.CylinderGeometry(c.r, c.r, DUVAR_Y, 10, 1, false)
    g.translate(c.p[0], y0 + DUVAR_Y / 2 - 0.4, c.p[1])
    parcalar.push(g.toNonIndexed())
  }

  // dışbükey çokgenler: kulübe, kuyu, kameriye, totem, göl
  for (const c of har.engel.cokgen) {
    const sekil = new THREE.Shape(c.n.map(([x, z]) => new THREE.Vector2(x, -z)))
    const y0 = Math.min(...c.n.map(([x, z]) => yukseklik(H, x, z)))
    const g = new THREE.ExtrudeGeometry(sekil, { depth: DUVAR_Y, bevelEnabled: false })
    g.rotateX(-Math.PI / 2)
    g.translate(0, y0 - 0.4, 0)
    parcalar.push(g.index ? g.toNonIndexed() : g)
  }

  // kilitli adacıkların çitleri (kapalı çizgi)
  for (const s of har.engel.cit) {
    for (let i = 0; i < s.n.length; i++) {
      const a = s.n[i], b = s.n[(i + 1) % s.n.length]
      parcalar.push(duvar(a[0], a[1], b[0], b[1], yukseklik(H, a[0], a[1]), 0.2).toNonIndexed())
    }
  }

  // dünya sınırı
  const R = har.sinir_r + 0.3, N = 72
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2
    const ax = Math.cos(t0) * R, az = Math.sin(t0) * R, bx = Math.cos(t1) * R, bz = Math.sin(t1) * R
    parcalar.push(duvar(ax, az, bx, bz, yukseklik(H, ax, az), 0.3).toNonIndexed())
  }

  for (const p of parcalar) {
    // bvhecctrl yalnız position + normal taşıyan meshleri birleştirir
    for (const ad of Object.keys(p.attributes)) if (ad !== 'position' && ad !== 'normal') p.deleteAttribute(ad)
  }
  const birlesik = mergeGeometries(parcalar, false)
  parcalar.forEach((p) => p.dispose())
  return birlesik
}

/* ---------------- dikim ve yerleştirme ---------------- */

export interface Dikili {
  id: string
  itemId: string
  tur: 'agac' | 'sus'
  x: number
  z: number
  yon: number
  /** Ağaçsa bağlı olduğu ünite (künye ve kart için harita.agac'a da eklenir). */
  agac?: Agac
}

/**
 * Tohumu açılmış ama henüz dikilmemiş üniteler — ÖRNEK veri. Gerçek veri bağlanınca
 * sunucudan gelir (ünitede ilk doğru cevap → tohum hakkı, BAHCE-KURALLARI).
 */
export const ACIK_UNITELER: { ders: string; unite: string }[] = [
  { ders: 'Matematik', unite: 'Fonksiyonlar' },
  { ders: 'Fizik', unite: 'Enerji' },
  { ders: 'Biyoloji', unite: 'Kalıtım' },
  { ders: 'Kimya', unite: 'Kimyasal Tepkimeler' },
  { ders: 'Türkçe', unite: 'Cümle Bilgisi' },
  { ders: 'Tarih', unite: 'İlk Türk Devletleri' },
]

/** Ağaç türü → kit modeli, ulu ağaç boyu (m) ve yaprak tonu. */
export const TUR_AYAR: Record<string, { model: string; boy: number; ton?: string; parla?: number }> = {
  sogut: { model: 'A_sogut', boy: 3.4, ton: '#8fc463' },
  akca_agac: { model: 'A_akca_agac', boy: 3.6, ton: '#ef8a35' },
  mavi_cam: { model: 'A_mavi_cam', boy: 3.8, ton: '#86b4d6' },
  egri_agac: { model: 'A_egri_agac', boy: 3.4 },
  dev_agac: { model: 'A_dev_agac', boy: 4.6 },
  burgu: { model: 'A_burgu', boy: 3.8, ton: '#6fae4c' },
  isik_agaci: { model: 'A_isik_agaci', boy: 3.8, ton: '#f3d270', parla: 0.25 },
  parilti: { model: 'A_parilti', boy: 3.6, ton: '#f0a6d0', parla: 0.2 },
}

/** Süs → kit modeli, boy (m) ve renk tonu. Modeli olmayan süsler kulübede "yakında" görünür. */
export const SUS_AYAR: Record<string, { model: string; boy: number; ton?: string }> = {
  decor_mushroom_red_lg: { model: 'D_mantar', boy: 0.9, ton: '#d64b3c' },
  decor_mushroom_red_md: { model: 'D_mantar', boy: 0.6, ton: '#d64b3c' },
  decor_mushroom_red_sm: { model: 'D_mantar', boy: 0.35, ton: '#d64b3c' },
  decor_mushroom_chanterelle_lg: { model: 'D_mantar_iri', boy: 0.8, ton: '#eaa53a' },
  decor_mushroom_chanterelle_md: { model: 'D_mantar_iri', boy: 0.55, ton: '#eaa53a' },
  decor_mushroom_chanterelle_sm: { model: 'D_mantar_iri', boy: 0.35, ton: '#eaa53a' },
  decor_mushroom_beige: { model: 'D_mantar', boy: 0.5, ton: '#d9c7a5' },
}

// Süs ağacı: eski Bahçem'de coinle alınmış yetişkin ağaçlar. Üniteye bağlı değil, büyümez; fidan boyunda durur.
for (const [tur, a] of Object.entries(TUR_AYAR)) SUS_AYAR[tur + '_mature'] = { model: a.model, ton: a.ton, boy: a.boy * 0.55 }

/** Kulübeden alınan ürün bahçeye konabilir mi (modeli var mı)? */
export function yerlestirilebilir(itemId: string): boolean {
  if (itemId.endsWith('_seed')) return !!TUR_AYAR[itemId.slice(0, -5)]
  return !!SUS_AYAR[itemId]
}

/** Fidan boyu ustalıkla sürekli büyür: tohum → filiz, fidan → ulu boyun %35–80'i, ulu → %100. */
export function agacOlcegi(evre: Evre, ustalik: number): number {
  if (evre === 'tohum') return 0
  if (evre === 'fidan' || (evre === 'susuz' && ustalik < 0.8)) return 0.35 + Math.max(0, Math.min(1, (ustalik - 0.25) / 0.55)) * 0.45
  return 1
}
