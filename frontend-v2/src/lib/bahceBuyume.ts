import { apiGet } from './api.js'

/*
 * BÜYÜME ANI — test öncesi ve sonrası ünite ustalığı karşılaştırılır; fark varsa sonuç
 * ekranında o ünitenin ağacı büyür (GET /garden/oyun/ustalik). Bahçe kapalıysa, uç yoksa ya da
 * hiçbir şey değişmediyse null döner ve ekran eski sade haliyle kalır. three içermez.
 */
export interface UniteUstaligi { subject: string; sinav: string; unite: string; acik: boolean; ustalik: number; itemId: string | null }

export interface Buyume {
  /** 'buyudu': dikili ağaç uzadı · 'tohum': bu testte tohum hakkı açıldı · 'bekliyor': ilerledi ama ağacı dikilmemiş */
  tur: 'buyudu' | 'tohum' | 'bekliyor'
  unite: string
  itemId: string | null
  once: number
  sonra: number
}

/** Bundan küçük fark yüzdeye yansımaz; "büyüdü" demek yalan olurdu. */
const EN_AZ = 0.005
const evre = (u: number) => (u >= 0.8 ? 2 : u >= 0.25 ? 1 : 0)
const anahtar = (u: UniteUstaligi) => `${u.subject}|${u.sinav}|${u.unite}`

export function buyumeBul(once: UniteUstaligi[] | null, sonra: UniteUstaligi[] | null): Buyume | null {
  if (!once || !sonra) return null
  const eski = new Map(once.map((u) => [anahtar(u), u]))
  const adaylar = sonra.flatMap((u): (Buyume & { puan: number })[] => {
    const e = eski.get(anahtar(u)), o = e?.ustalik ?? 0, fark = u.ustalik - o
    const ortak = { unite: u.unite, itemId: u.itemId, once: o, sonra: u.ustalik }
    // önce evre atlayan ağaç, sonra yeni açılan tohum, sonra en çok uzayan ağaç
    if (u.itemId && fark >= EN_AZ) return [{ ...ortak, tur: 'buyudu', puan: fark + (evre(u.ustalik) > evre(o) ? 10 : 2) }]
    if (!u.itemId && u.acik && !e?.acik) return [{ ...ortak, tur: 'tohum', puan: 5 + fark }]
    if (!u.itemId && u.acik && fark >= EN_AZ) return [{ ...ortak, tur: 'bekliyor', puan: fark }]
    return []
  })
  if (!adaylar.length) return null
  const { puan: _, ...en } = adaylar.reduce((a, b) => (b.puan > a.puan ? b : a))
  return en
}

export const ustalikOku = (): Promise<UniteUstaligi[] | null> =>
  (apiGet('/garden/oyun/ustalik') as Promise<{ acik: boolean; uniteler: UniteUstaligi[] }>)
    .then((r) => (r?.acik ? r.uniteler : null)).catch(() => null)

/** Ağacın çizilen boyu (0–1); oyundaki agacOlcegi ile aynı eğri. */
export const boyOrani = (u: number) => (u >= 0.8 ? 1 : u >= 0.25 ? 0.35 + ((u - 0.25) / 0.55) * 0.45 : 0)
