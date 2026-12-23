import type { Dikili, Harita } from './veri'

/*
 * ANLAR — öğrenci bahçede yokken olan güzel şeyler (adacık kilidi açıldı, ağaç evre atladı).
 * Ustalık bahçenin dışında, soru çözerken değişir; öğrenci bahçeye dönünce son gördüğü hal
 * ile şimdiki hal karşılaştırılır ve fark tek tek, kamera oraya giderek gösterilir.
 * "Son görülen" bu tarayıcıda, kullanıcı başına saklanır (başka cihazda an yeniden oynayabilir).
 */

export type An =
  | { tur: 'kilit'; adaId: string; ad: string; x: number; z: number }
  | { tur: 'evre'; id: string; unite: string; onceki: number; yeni: number; x: number; z: number }
  /** Yabani ot gitti, yerinde çiçek açtı (takıldığı konuyu düzeltti). */
  | { tur: 'cicek'; id: string; unite: string; onceki: number; yeni: number; x: number; z: number }

export interface Gorulen { adaciklar: string[]; agaclar: Record<string, number>; cicekler?: Record<string, number> }

const EN_COK_AN = 4

function evreSirasi(ustalik: number) { return ustalik >= 0.8 ? 2 : ustalik >= 0.25 ? 1 : 0 }

/**
 * Saf karşılaştırma. İlk ziyarette (gorulen=null) an oynatılmaz; tek istisna yalnız bir açık
 * adacığı olan yeni öğrenci — kilidin nasıl açıldığını ilk kez burada görür.
 * Ustalık düşerse ağaç küçülür ama bunun için an oynatılmaz.
 */
export function anlariBul(gorulen: Gorulen | null, har: Harita, dikili: Dikili[]): An[] {
  const acik = har.adacik.filter((a) => !a.kilitli)
  const kilitler = gorulen ? acik.filter((a) => !gorulen.adaciklar.includes(a.id)) : acik.length === 1 ? acik : []
  const anlar: An[] = kilitler.map((a) => ({ tur: 'kilit', adaId: a.id, ad: a.ad, x: a.merkez[0], z: a.merkez[1] }))
  if (gorulen) {
    for (const d of dikili) {
      const onceki = gorulen.agaclar[d.id]
      if (!d.agac || onceki === undefined || evreSirasi(d.agac.ustalik) <= evreSirasi(onceki)) continue
      anlar.push({ tur: 'evre', id: d.id, unite: d.agac.unite, onceki, yeni: d.agac.ustalik, x: d.x, z: d.z })
    }
  }
  for (const d of dikili) {
    const onceki = gorulen?.cicekler?.[d.id], yeni = d.agac?.cicek ?? 0
    if (d.agac && onceki !== undefined && yeni > onceki) anlar.push({ tur: 'cicek', id: d.id, unite: d.agac.unite, onceki, yeni, x: d.x, z: d.z })
  }
  return anlar.slice(0, EN_COK_AN)
}

/* ---------------- saklama ---------------- */
let anahtar: string | null = null

/** Kullanıcı başına kayıt anahtarı; null ise hiçbir şey saklanmaz (örnek bahçe). */
export function gorulenAnahtari(kullanici: string | null) {
  anahtar = kullanici ? 'bahce_gorulen:' + kullanici : null
}

export function gorulenOku(): Gorulen | null {
  if (!anahtar) return null
  try {
    const g = JSON.parse(localStorage.getItem(anahtar) ?? 'null') as Gorulen | null
    return g && Array.isArray(g.adaciklar) && g.agaclar ? g : null
  } catch { return null }
}

function gorulenYaz(g: Gorulen) {
  if (!anahtar) return
  try { localStorage.setItem(anahtar, JSON.stringify(g)) } catch { /* gizli sekme: hatırlanmaz */ }
}

/** Şimdiki hali kaydeder; henüz oynatılmamış anlar eski haliyle kalır (yarıda çıkılırsa yeniden oynar). */
export function simdikiHaliKaydet(har: Harita, dikili: Dikili[], bekleyen: An[]) {
  const bekleyenAda = new Set(bekleyen.flatMap((a) => (a.tur === 'kilit' ? [a.adaId] : [])))
  const bekleyenAgac = new Map(bekleyen.flatMap((a) => (a.tur === 'evre' ? [[a.id, a.onceki] as const] : [])))
  const bekleyenCicek = new Map(bekleyen.flatMap((a) => (a.tur === 'cicek' ? [[a.id, a.onceki] as const] : [])))
  gorulenYaz({
    adaciklar: har.adacik.filter((a) => !a.kilitli && !bekleyenAda.has(a.id)).map((a) => a.id),
    agaclar: Object.fromEntries(dikili.flatMap((d) => (d.agac ? [[d.id, bekleyenAgac.get(d.id) ?? d.agac.ustalik]] : []))),
    cicekler: Object.fromEntries(dikili.flatMap((d) => (d.agac ? [[d.id, bekleyenCicek.get(d.id) ?? d.agac.cicek ?? 0]] : []))),
  })
}

export function agacGoruldu(id: string, ustalik: number, cicek?: number) {
  const g = gorulenOku()
  if (g) gorulenYaz({ ...g, agaclar: { ...g.agaclar, [id]: ustalik }, cicekler: cicek === undefined ? g.cicekler : { ...g.cicekler, [id]: cicek } })
}

export function anGoruldu(an: An) {
  if (an.tur === 'evre') { agacGoruldu(an.id, an.yeni); return }
  const g = gorulenOku()
  if (an.tur === 'cicek') { if (g) gorulenYaz({ ...g, cicekler: { ...g.cicekler, [an.id]: an.yeni } }); return }
  if (g && !g.adaciklar.includes(an.adaId)) gorulenYaz({ ...g, adaciklar: [...g.adaciklar, an.adaId] })
}
