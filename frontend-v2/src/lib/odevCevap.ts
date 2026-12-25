/* Gönderilmemiş ödev cevapları: kullanıcıya ve ödeve bağlı durur, gönderince silinir. */
export const ODEV_ONEKI = 'learnup.odev.'
export type OdevCevaplari = Record<string, number>
const anahtar = (kisi: string, odev: string) => `${ODEV_ONEKI}${kisi}.${odev}`

export function odevCevapOku(kisi: string, odev: string): OdevCevaplari {
  try {
    const v = JSON.parse(localStorage.getItem(anahtar(kisi, odev)) ?? 'null')
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}

/** `null` kaydı siler. */
export function odevCevapYaz(kisi: string, odev: string, cevaplar: OdevCevaplari | null): void {
  try {
    if (cevaplar) localStorage.setItem(anahtar(kisi, odev), JSON.stringify(cevaplar))
    else localStorage.removeItem(anahtar(kisi, odev))
  } catch { /* kota ya da gizli kip */ }
}
