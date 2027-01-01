import { rast } from './duzen'
import { citCizgisi, icinde, type Adacik, type Harita } from './veri'

/*
 * DERS ADACIKLARININ KARAKTERİ — her dersin kendi çiti, çiçek rengi ve kapı önü süsleri.
 * Açık adacıkta kapının iki yanında birer süs takımı, onların yanında kısa çitler durur.
 * Kilitli adacık çepeçevre çitlidir; dersin süsü yabani çiçeklerin ortasında, uzaktan görünür.
 * Süsler sınır çizgisinin dışındadır: dikilebilen alan ve kayıtlı ağaçların yeri değişmez.
 */

/** [model, kapıya göre yana, yukarı, dışa (m), dönüş, ölçek] — modeller: ada-kit.glb */
export type Parca = readonly [ad: string, x: number, y: number, z: number, yon?: number, olcek?: number]
export type CitTuru = 'cit_kazik' | 'cit_ray' | 'cit_izgara' | 'cit_demir'
export interface AdaTema { cit: CitTuru; citRenk: string; cicek: string; sol: { r: number; p: Parca[] }; sag: { r: number; p: Parca[] } }

const FENER: Parca = ['fener', 0, 0, 0, 0]
export const TEMA: Record<string, AdaTema> = {
  // üst üste dizilmiş küpler
  Matematik: { cit: 'cit_izgara', citRenk: '#e2b77c', cicek: '#ffb765',
    sol: { r: 0.45, p: [['kasa', -0.26, 0, 0.02, 0.08], ['kasa', 0.25, 0, -0.03, -0.1], ['kasa', 0, 0.5, 0, 0.3, 0.88], ['parsomen', 0.02, 0.94, 0, 0.5, 1.5]] },
    sag: { r: 0.32, p: [['tabure', 0, 0, 0, 0.3], ['kitap_yigin', 0, 0.48, 0, 0.5], ['parsomen2', 0.3, 0, 0.2, 1.1, 1.6]] } },
  Fizik: { cit: 'cit_ray', citRenk: '#a9bbd6', cicek: '#8fb0ff',
    sol: { r: 0.36, p: [['teleskop', 0, 0, 0, 2.6]] },
    sag: { r: 0.4, p: [['ors', 0, 0, 0, 0.6]] } },
  Kimya: { cit: 'cit_kazik', citRenk: '#a3c9b6', cicek: '#8fe0cc',
    sol: { r: 0.45, p: [['kazan', 0, 0, 0, 0.4], ['iksir4', 0.52, 0, 0.16, 0.4]] },
    sag: { r: 0.36, p: [['fici', 0, 0, 0, 0.2], ['iksir2', -0.12, 0.71, 0.03, 0.4], ['iksir1', 0.13, 0.71, 0.1, 1, 1.15], ['siseler', 0.02, 0.71, -0.16, 0.2, 1.1]] } },
  Biyoloji: { cit: 'cit_kazik', citRenk: '#f2ead4', cicek: '#fff6dc',
    sol: { r: 0.45, p: [['elma_kasa', -0.1, 0, 0.1, 0.2], ['elma_kasa', 0.06, 0.24, -0.05, -0.5, 0.85]] },
    sag: { r: 0.36, p: [['elma_fici', 0, 0, 0, 0.4]] } },
  'Türkçe': { cit: 'cit_izgara', citRenk: '#e9bcc0', cicek: '#ff9dc0',
    sol: { r: 0.3, p: [['kitaplik', 0, 0, 0, 0]] },
    sag: { r: 0.36, p: [['kasa', 0, 0, 0, 0.25], ['kitap_sira', -0.05, 0.49, 0, 0.35], ['kitap_yigin2', 0.38, 0, 0.18, 0.9]] } },
  Tarih: { cit: 'cit_demir', citRenk: '#dcc6a3', cicek: '#ff8766',
    sol: { r: 0.42, p: [['kup', -0.08, 0, -0.05, 0.3], ['testi', 0.42, 0, 0.14, 1], ['kirik', -0.42, 0, 0.3, 0.4, 0.7]] },
    sag: { r: 0.36, p: [['sutun', 0, 0, 0, 0.2], ['kalkan', 0.05, 0, 0.4, 0]] } },
  'Coğrafya': { cit: 'cit_kazik', citRenk: '#b4d0da', cicek: '#93d6f5',
    sol: { r: 0.36, p: [['tabure', 0, 0, 0, 0.2, 1.1], ['kure', 0, 0.52, 0, 0.5]] },
    sag: { r: 0.36, p: [['kasa', 0, 0, 0, -0.2], ['pusula', 0, 0.5, 0.06, 0.2], ['parsomen', 0.36, 0, 0.2, 0.8, 1.7]] } },
  Felsefe: { cit: 'cit_demir', citRenk: '#cdc6da', cicek: '#bda6ff',
    sol: { r: 0.36, p: [['sutun', 0, 0, 0, 0], ['parsomen2', 0, 0.95, 0.03, 0.4, 1.6], ['parsomen', 0.05, 1.03, -0.05, -0.5, 1.5]] },
    sag: { r: 0.36, p: [['tabure', 0, 0, 0, 0.5], ['kitap', 0, 0.48, 0, 0.3, 1.2], ['kitap_yigin', 0.36, 0, 0.12, 0.3]] } },
  'Din Kültürü': { cit: 'cit_ray', citRenk: '#b88f66', cicek: '#ffdf8f',
    sol: { r: 0.24, p: [FENER, ['testi', 0.34, 0, 0.14, 0.3, 0.75]] },
    sag: { r: 0.3, p: [['kitaplik', 0, 0, 0, 0]] } },
}

export interface Cizgi { n: [number, number][]; uz: number[]; toplam: number; kapi: number }
/** Kapalı çizgi üstünde kapıdan başlayan uzunluk ölçüsü. */
export function cizgiKur(n: [number, number][], kapi: [number, number]): Cizgi {
  const uz = n.map((p, i) => { const q = n[(i + 1) % n.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) })
  let en = 1e9, yer = 0, gecen = 0
  n.forEach((p, i) => {
    const q = n[(i + 1) % n.length], L = uz[i] || 1
    const t = Math.max(0, Math.min(1, ((kapi[0] - p[0]) * (q[0] - p[0]) + (kapi[1] - p[1]) * (q[1] - p[1])) / (L * L)))
    const d = Math.hypot(p[0] + (q[0] - p[0]) * t - kapi[0], p[1] + (q[1] - p[1]) * t - kapi[1])
    if (d < en) { en = d; yer = gecen + t * L }
    gecen += L
  })
  return { n, uz, toplam: gecen, kapi: yer }
}
/** Kapıdan `s` metre ötedeki nokta (eksi: öbür yan). */
export function noktaAl(c: Cizgi, s: number): [number, number] {
  let h = (((c.kapi + s) % c.toplam) + c.toplam) % c.toplam, i = 0
  while (i < c.n.length - 1 && h > c.uz[i]) h -= c.uz[i++]
  const p = c.n[i], q = c.n[(i + 1) % c.n.length], t = h / (c.uz[i] || 1)
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
}

export interface Panel { a: [number, number]; b: [number, number] }
/** Kilitli adacığın kapalı çit çizgisi ve kilidin asıldığı yer. */
export function kapaliCit(har: Harita, a: Adacik): { c: Cizgi; kapi: { x: number; z: number; yon: number } } {
  const c = cizgiKur(har.engel.cit.find((x) => x.ad === a.id)?.n ?? citCizgisi(a), a.kapi)
  const p = noktaAl(c, -0.3), q = noktaAl(c, 0.3), [x, z] = noktaAl(c, 0), yon = disYon(a, p, q)
  return { c, kapi: { x: x + Math.sin(yon) * 0.09, z: z + Math.cos(yon) * 0.09, yon } }
}
/** Çizginin adacıktan dışarı bakan yönü. */
export function disYon(a: Adacik, p: [number, number], q: [number, number]): number {
  let nx = q[1] - p[1], nz = -(q[0] - p[0])
  if (((p[0] + q[0]) / 2 - a.merkez[0]) * nx + ((p[1] + q[1]) / 2 - a.merkez[1]) * nz < 0) { nx = -nx; nz = -nz }
  return Math.atan2(nx, nz)
}

/** Kapı tabelasının baktığı yön. */
export function kapiYonu(a: Adacik): number { const c = cizgiKur(a.sinir, a.kapi); return disYon(a, noktaAl(c, -0.5), noktaAl(c, 0.5)) }

export interface Takim { x: number; z: number; yon: number; r: number; p: Parca[] }
export interface AdaDuzeni { id: string; ad: string; kilitli: boolean; takimlar: Takim[]; paneller: Panel[]; /** Kapının yanındaki kısa çitler: çizgi, başı ve sonu (m). */ seritler: { c: Cizgi; s0: number; s1: number }[]; orta: Takim }

/** Süs takımının kapıya uzaklığı, çitin başladığı yer ve panel boyu (m). */
const SUS_YERI = 1.45, CIT_BASI = 2, PANEL = 1.25
export const CIT_DIS = 0.16

/** Adacıkların açık hallerindeki süs ve çit yerleri. Öğrencinin koyduğu süsle çakışan parça konmaz. */
export function adaDuzeni(har: Harita, koyulan: { x: number; z: number }[] = []): AdaDuzeni[] {
  const bos = (x: number, z: number, r: number) => koyulan.every((k) => Math.hypot(k.x - x, k.z - z) > r)
  // dardaki geçitler kapanmaz: başka bir adacığın sınırına ve sabit engellere pay bırakılır
  const acik = (id: string, x: number, z: number, r: number) => bos(x, z, r + 0.45)
    && har.adacik.every((b) => b.id === id || (!icinde(x, z, b.sinir) && b.sinir.every(([p, q]) => Math.hypot(p - x, q - z) > r + 0.8)))
    && har.engel.daire.every((d) => d.ad.startsWith('ada:') || /^KAPI/.test(d.ad) || Math.hypot(d.p[0] - x, d.p[1] - z) > d.r + r * 0.6)
    && har.yer.every((y) => Math.hypot(y.p[0] - x, y.p[1] - z) > 1.9 + r)
  return har.adacik.map((a) => {
    const t = TEMA[a.ad], c = cizgiKur(a.sinir, a.kapi), takimlar: Takim[] = [], paneller: Panel[] = [], seritler: AdaDuzeni['seritler'] = []
    const disari = (s: number): [number, number] => { const [x, z] = noktaAl(c, s), y = disYon(a, noktaAl(c, s - 0.3), noktaAl(c, s + 0.3)); return [x + Math.sin(y) * CIT_DIS, z + Math.cos(y) * CIT_DIS] }
    if (t) for (const [yan, tk] of [[-1, t.sol], [1, t.sag]] as const) {
      // kapının yanında, geçidi daraltmayan ilk yere konur
      for (const uz of [SUS_YERI, 1.3, 1.6, 1.15, 1.75]) {
        const p = noktaAl(c, yan * uz - 0.2), q = noktaAl(c, yan * uz + 0.2), yon = disYon(a, p, q)
        // dışa çekilir: dikilebilen alanın kenarı (sınırdan 0,5 m içeri) boş kalır
        const dis = tk.r + 0.06, x = (p[0] + q[0]) / 2 + Math.sin(yon) * dis, z = (p[1] + q[1]) / 2 + Math.cos(yon) * dis
        if (Math.hypot(x - a.kapi[0], z - a.kapi[1]) - tk.r < 0.72 || !acik(a.id, x, z, tk.r)) continue
        takimlar.push({ x, z, yon, ...tk })
        break
      }
      let son = 0
      for (let i = 0; i < 2; i++) {
        const s = yan * (CIT_BASI + i * PANEL), m = noktaAl(c, s + (yan * PANEL) / 2)
        if (!acik(a.id, m[0], m[1], 0.1)) break
        paneller.push({ a: disari(s), b: disari(s + yan * PANEL) })
        son = s + yan * PANEL
      }
      if (son) seritler.push({ c, s0: Math.min(yan * CIT_BASI, son), s1: Math.max(yan * CIT_BASI, son) })
    }
    return { id: a.id, ad: a.ad, kilitli: a.kilitli, takimlar, paneller, seritler, orta: { x: a.merkez[0], z: a.merkez[1], yon: Math.atan2(a.kapi[0] - a.merkez[0], a.kapi[1] - a.merkez[1]), r: 0.5, p: !t || har.agac.some((g) => Math.hypot(g.p[0] - a.merkez[0], g.p[1] - a.merkez[1]) < 1.2) ? [] : t.sol.p } }
  })
}

/** Açık adacıkların süs ve çitleri yürüyüşe engel olur. Bahçe verisi yüklendikten sonra bir kez çağrılır. */
export function adalariKur(har: Harita, koyulan: { x: number; z: number }[] = []): Harita {
  har.engel.daire = har.engel.daire.filter((d) => !d.ad.startsWith('ada:'))
  har.engel.cit = har.engel.cit.filter((c) => !c.ad.startsWith('ada:'))
  har.ada = adaDuzeni(har, koyulan)
  for (const d of har.ada) if (!d.kilitli) {
    for (const t of d.takimlar) har.engel.daire.push({ p: [t.x, t.z], r: t.r, ad: 'ada:' + d.id })
    for (const p of d.paneller) har.engel.cit.push({ ad: 'ada:' + d.id, n: [p.a, p.b] })
  }
  return har
}

export interface Cicek { x: number; z: number; olcek: number; yon: number; tur: 0 | 1; ada: string }
/** Dersin renginde çiçekler: açık adacıkta kenar boyunca öbek öbek, kilitli adacıkta her yere yayılmış. */
export function adaCicekleri(har: Harita): Cicek[] {
  const l: Cicek[] = []
  for (const a of har.adacik) {
    const c = cizgiKur(a.sinir, a.kapi), no = a.merkez[0] * 7 + a.merkez[1] * 3
    // öbek: birbirine yakın 3–5 çiçek, ortadakiler uzun; öbek bir tek türdür
    const obek = (x: number, z: number, i: number) => {
      const adet = 3 + Math.floor(rast(i, no) * 3), tur = rast(i, no + 5) < 0.8 ? 0 : 1
      for (let k = 0; k < adet; k++) {
        const aci = k * 2.4 + rast(i, no + 1) * 6, r = 0.15 * Math.sqrt(k) * (0.85 + 0.4 * rast(i * 9 + k, no)), px = x + Math.cos(aci) * r, pz = z + Math.sin(aci) * r
        if (icinde(px, pz, a.sinir)) l.push({ x: px, z: pz, olcek: (1.2 - 0.09 * k) * (0.85 + 0.3 * rast(i * 7 + k, no + 3)), yon: rast(i * 5 + k, no + 4) * 6.28, tur, ada: a.ad })
      }
    }
    const adet = Math.round(c.toplam / 1.5)
    for (let i = 0; i < adet; i++) {
      const s = ((i + 0.7 * (rast(i, no + 6) - 0.5)) / adet) * c.toplam, [x, z] = noktaAl(c, s), d = Math.hypot(x - a.merkez[0], z - a.merkez[1]) || 1
      if (Math.min(s, c.toplam - s) < 1 || rast(i, no + 2) < 0.25) continue
      const k = (0.24 + 0.16 * rast(i, no + 1)) / d
      obek(x + (a.merkez[0] - x) * k, z + (a.merkez[1] - z) * k, i)
    }
    if (a.kilitli) for (let i = 0; i < 30; i++) {
      const aci = i * 2.39996, r = 0.64 * Math.sqrt(i + 2.5), x = a.merkez[0] + Math.cos(aci) * r, z = a.merkez[1] + Math.sin(aci) * r
      if (icinde(x + Math.cos(aci) * 0.9, z + Math.sin(aci) * 0.9, a.sinir) && rast(i, no + 8) > 0.35) obek(x, z, 100 + i)
    }
  }
  return l
}
