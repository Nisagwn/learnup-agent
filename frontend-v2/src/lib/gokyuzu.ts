/* Analizler'in gökyüzü: her konu bir yıldız, her ders bir takımyıldız.
   Saf hesap — aynı veri her açılışta AYNI gökyüzünü verir (öğrenci yıldızını yerinde bulsun). */

export interface Kutu { x: number; y: number; w: number; h: number }
export interface Nokta { x: number; y: number }
export type Kademe = 'zayif' | 'gelisiyor' | 'saglam'

export const kademe = (ustalik: number): Kademe => (ustalik < 0.5 ? 'zayif' : ustalik < 0.75 ? 'gelisiyor' : 'saglam')

/** mulberry32 — tohumlu rastgelelik. */
function rastgele(tohum: number): () => number {
  let t = tohum >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const tohumla = (s: string): number => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)

/** Alanı ağırlıklara göre böler (uzun kenardan ikiye ayırarak). Sıra korunur. */
export function bol(agirliklar: number[], kutu: Kutu): Kutu[] {
  if (agirliklar.length <= 1) return agirliklar.length ? [kutu] : []
  const toplam = agirliklar.reduce((a, b) => a + b, 0)
  let k = 1, sol = agirliklar[0]
  while (k < agirliklar.length - 1 && Math.abs(toplam / 2 - sol - agirliklar[k]) < Math.abs(toplam / 2 - sol)) sol += agirliklar[k++]
  const o = sol / toplam
  const { x, y, w, h } = kutu
  const [a, b]: [Kutu, Kutu] = w >= h * 0.9
    ? [{ x, y, w: w * o, h }, { x: x + w * o, y, w: w * (1 - o), h }]
    : [{ x, y, w, h: h * o }, { x, y: y + h * o, w, h: h * (1 - o) }]
  return [...bol(agirliklar.slice(0, k), a), ...bol(agirliklar.slice(k), b)]
}

/** n yıldızı kutuya serper: her yeni yıldız, adaylar içinde öncekilere en uzak olanıdır. */
export function serp(n: number, kutu: Kutu, tohum: string): Nokta[] {
  const r = rastgele(tohumla(tohum))
  const cikan: Nokta[] = []
  for (let i = 0; i < n; i++) {
    let iyi: Nokta = { x: kutu.x + kutu.w / 2, y: kutu.y + kutu.h / 2 }, uzak = -1
    for (let j = 0; j < 14 + i; j++) {
      const p = { x: kutu.x + r() * kutu.w, y: kutu.y + r() * kutu.h }
      const d = cikan.length ? Math.min(...cikan.map((c) => (c.x - p.x) ** 2 + (c.y - p.y) ** 2)) : r()
      if (d > uzak) { uzak = d; iyi = p }
    }
    cikan.push(iyi)
  }
  return cikan
}

/** Takımyıldız çizgileri: en kısa bağlayan ağaç (Prim) — çizgiler kesişmez, her yıldız bağlı. */
export function bagla(p: Nokta[]): [number, number][] {
  const icte = new Set([0]), cizgi: [number, number][] = []
  while (icte.size < p.length) {
    let en: [number, number] = [0, 0], d = Infinity
    for (const a of icte) for (let b = 0; b < p.length; b++) {
      if (icte.has(b)) continue
      const u = (p[a].x - p[b].x) ** 2 + (p[a].y - p[b].y) ** 2
      if (u < d) { d = u; en = [a, b] }
    }
    icte.add(en[1]); cizgi.push(en)
  }
  return cizgi
}

/** Türkçe bulunma eki: "Matematik’te", "Kimya’da". */
export function bulunma(ad: string): string {
  const unlu = ad.toLocaleLowerCase('tr-TR').match(/[aıoueiöü]/g)?.pop() ?? 'e'
  return `${ad}’${/[fstkçşhp]$/i.test(ad) ? 't' : 'd'}${'aıou'.includes(unlu) ? 'a' : 'e'}`
}

const RAKAM = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz', 'on']
export const yaziyla = (n: number): string => RAKAM[n] ?? String(n)
