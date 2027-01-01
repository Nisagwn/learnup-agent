/*
 * BAHÇE SAATLERİ — bahçe öğrencinin gerçek saatini yaşar (DESIGN.md, beş saat).
 * Gündüz hep altın saattir (ikindi); tepedeki öğle güneşi yalnız elle seçilir.
 * Gün doğumu ve batımı mevsime göre kayar (Türkiye ortalaması, konum istenmez).
 */
export type Saat = 'safak' | 'ogle' | 'ikindi' | 'aksam' | 'gece'
export const SAAT_AD: Record<Saat, string> = { safak: 'Şafak', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', gece: 'Gece' }
export const SAATLER = Object.keys(SAAT_AD) as Saat[]

export function saatBul(t: Date): Saat {
  const gun = (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - Date.UTC(t.getFullYear(), 0, 1)) / 864e5
  const mevsim = Math.cos(((gun - 1) / 365) * Math.PI * 2) // 1: kış ortası, −1: yaz ortası
  const dogus = 6.7 + 1.25 * mevsim, batis = 18.8 - 1.4 * mevsim
  const s = t.getHours() + t.getMinutes() / 60
  if (s < dogus - 0.5 || s >= batis + 1) return 'gece'
  if (s < dogus + 1.25) return 'safak'
  if (s < batis - 0.5) return 'ikindi'
  return 'aksam'
}

const KAYIT = 'bahce_saat'
export function kayitliSaat(): Saat | null {
  try { const k = localStorage.getItem(KAYIT); return SAATLER.includes(k as Saat) ? (k as Saat) : null } catch { return null }
}
export function saatKaydet(s: Saat | null) {
  try { if (s) localStorage.setItem(KAYIT, s); else localStorage.removeItem(KAYIT) } catch { /* gizli sekme */ }
}
