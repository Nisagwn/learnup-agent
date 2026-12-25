/**
 * SORU KALIPLARI: model çağırmadan soru üretir. Kalıp bir kez elle yazılır; sayıları kod seçer,
 * cevabı kod hesaplar ve İKİNCİ bir yoldan (`sina`) yeniden bulur. İkisi tutmazsa soru çıkmaz.
 * Yanlış şıklar rastgele sayı değildir: her biri bilinen bir öğrenci hatasının sonucudur.
 */
export type Zorluk = 'kolay' | 'orta' | 'zor'
export type Rng = { tam: (a: number, b: number) => number; sec: <T>(l: readonly T[]) => T; karistir: <T>(l: readonly T[]) => T[] }
export interface Taslak {
  soru: string
  dogru: number | string
  /** Hatalı yolların sonuçları, en çekicisi önde. Dörtten azsa ya da çakışırsa soru elenir. */
  yanlis: (number | string)[]
  cozum: string
  /** Cevabı farklı yöntemle (çoğunlukla deneyerek) yeniden bulur. */
  sina: () => number | string
  /** Sayısal şıkkın ekranda yazılışı. */
  bicim?: (x: number) => string
}
export interface Kalip { ad: string; ders: string; konu: string; zorluk: Zorluk; uret: (r: Rng) => Taslak | null }
export interface Soru { ders: string; konu: string; kalip: string; soru: string; siklar: Record<string, string>; dogru: string; zorluk: Zorluk; cozum: string }

export function rng(tohum: number): Rng {
  let s = tohum >>> 0
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }
  const tam = (a: number, b: number) => a + Math.floor(f() * (b - a + 1))
  return {
    tam, sec: (l) => l[tam(0, l.length - 1)]!,
    karistir: (l) => { const y = [...l]; for (let i = y.length - 1; i > 0; i--) { const j = tam(0, i); [y[i], y[j]] = [y[j]!, y[i]!] } return y },
  }
}
export const obeb = (a: number, b: number): number => (b ? obeb(b, a % b) : Math.abs(a))
export const okek = (a: number, b: number) => (a / obeb(a, b)) * b
export const aralik = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
/** a/b sadeleşmiş LaTeX. */
export const kesir = (a: number, b: number) => { const g = obeb(a, b); return b / g === 1 ? `$${a / g}$` : `$\\dfrac{${a / g}}{${b / g}}$` }
const HARF = ['A', 'B', 'C', 'D', 'E'] as const
const esit = (a: number | string, b: number | string) => (typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b)

export function kur(k: Kalip, r: Rng): Soru | null {
  const t = k.uret(r)
  if (!t) return null
  if (!esit(t.dogru, t.sina())) throw new Error(`${k.ad}: iki hesap tutmadı (${t.dogru} / ${t.sina()}) ${t.soru}`)
  const yaz = (x: number | string) => (typeof x === 'string' ? x : (t.bicim ?? ((n: number) => `$${String(n).replace('.', '{,}')}$`))(x))
  const gorulen = new Set([yaz(t.dogru)]), aday: (number | string)[] = []
  for (const y of t.yanlis) {
    if (typeof y === 'number' && (!Number.isFinite(y) || Math.abs(y * 100 - Math.round(y * 100)) > 1e-6 || (typeof t.dogru === 'number' && t.dogru > 0 && y <= 0))) continue
    const m = yaz(y)
    if (!gorulen.has(m)) { gorulen.add(m); aday.push(y) }
  }
  if (aday.length < 4) return null
  // Sayılar ÖSYM'deki gibi küçükten büyüğe; metin şıklar karışık. En çekici yanlış hep kalır, ötekiler
  // doğru cevabı rastgele bir harfe düşürecek biçimde seçilir: "cevap hep C ya da D" ipucu olmasın.
  const sayisal = [t.dogru, ...aday].every((x) => typeof x === 'number')
  const hedef = r.tam(0, 4)
  // Hatalı yollar hep aynı yana düşüyorsa araya yakın değerler girer (tam sayıda, sayının yuvarlaklığında).
  if (sayisal && Number.isInteger(t.dogru)) {
    const n = t.dogru as number, adim = [100, 50, 10, 5].find((a) => n % a === 0 && n / a > 4) ?? (n > 60 ? 3 : 1)
    for (const y of [1, 2, 3].flatMap((i) => [n - i * adim, n + i * adim])) {
      const m = yaz(y)
      if ((n <= 0 || y > 0) && !gorulen.has(m)) { gorulen.add(m); aday.push(y) }
    }
  }
  let hepsi: (number | string)[] = []
  for (let d = 0; d < 60; d++) {
    const dene = [t.dogru, aday[0]!, ...r.karistir(aday.slice(1)).slice(0, 3)]
    hepsi = sayisal ? (dene as number[]).sort((x, y) => x - y) : r.karistir(dene)
    if (esit(hepsi[hedef]!, t.dogru)) break
  }
  return {
    ders: k.ders, konu: k.konu, kalip: k.ad, zorluk: k.zorluk, soru: t.soru, cozum: t.cozum,
    siklar: Object.fromEntries(hepsi.map((x, i) => [HARF[i], yaz(x)])), dogru: HARF[hepsi.findIndex((x) => esit(x, t.dogru))]!,
  }
}

/** Kalıp başına en çok `adet` farklı soru. Aynı tohum aynı seti verir. */
export function setKur(kaliplar: Kalip[], adet: number, tohum = 1): Soru[] {
  const hepsi: Soru[] = []
  kaliplar.forEach((k, i) => {
    const r = rng(tohum * 1000 + i), gorulen = new Set<string>()
    for (let d = 0; gorulen.size < adet && d < adet * 400; d++) {
      const s = kur(k, r)
      if (!s || gorulen.has(s.soru)) continue
      gorulen.add(s.soru); hepsi.push(s)
    }
  })
  return hepsi
}
