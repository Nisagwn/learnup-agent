/*
 * MEVSİMLER — bahçe takvimi izler (Türkiye), öğrenci isterse ayarlardan başka mevsim seçer.
 * Yalnız görüntü ve sestir: büyüme, susama ve coin mevsime bağlı değildir.
 */
export type Mevsim = 'ilkbahar' | 'yaz' | 'sonbahar' | 'kis'
export const MEVSIM_AD: Record<Mevsim, string> = { ilkbahar: 'İlkbahar', yaz: 'Yaz', sonbahar: 'Sonbahar', kis: 'Kış' }
export const MEVSIMLER = Object.keys(MEVSIM_AD) as Mevsim[]

export interface MevsimAyari {
  cim: string
  toprak: string
  /** Yaprakların çalacağı iki renk ve payı. Öğrencinin seçtiği türlerin kendi rengi değişmez. */
  yaprak: [string, string]
  yaprakPay: number
  /** 0 yok · 1 her yer karlı. */
  kar: number
  /** Çayırdaki yabani çiçeklerin boyu (öğrencinin kazandığı çiçekler hep açık kalır). */
  cicek: number
  ruzgar: number
  /** Havada uçuşan: renkler, görünen boy, düşme hızı (m/sn), yoğunluk payı. */
  ucusan: { renk: [string, string]; boy: number; hiz: number; pay: number; yuvarlak: boolean }
}

export const MEVSIM_AYAR: Record<Mevsim, MevsimAyari> = {
  ilkbahar: { cim: '#9cb45c', toprak: '#bd9468', yaprak: ['#93b556', '#f2a0bd'], yaprakPay: 0.45, kar: 0, cicek: 1.3, ruzgar: 0.9, ucusan: { renk: ['#f9cfe0', '#fff3f7'], boy: 0.07, hiz: 0.55, pay: 0.45, yuvarlak: false } },
  yaz: { cim: '#97a957', toprak: '#bf9d76', yaprak: ['#6f9a4c', '#93b556'], yaprakPay: 0.55, kar: 0, cicek: 1, ruzgar: 0.7, ucusan: { renk: ['#fff2b8', '#ffffff'], boy: 0.028, hiz: 0.06, pay: 0.3, yuvarlak: true } },
  sonbahar: { cim: '#b9a856', toprak: '#b98d5f', yaprak: ['#d8702a', '#e6b53c'], yaprakPay: 0.85, kar: 0, cicek: 0.55, ruzgar: 1.3, ucusan: { renk: ['#d8702a', '#e6b53c'], boy: 0.1, hiz: 0.8, pay: 0.4, yuvarlak: false } },
  kis: { cim: '#9aa878', toprak: '#a08a74', yaprak: ['#a98a5e', '#8f9a6a'], yaprakPay: 0.5, kar: 1, cicek: 0, ruzgar: 0.8, ucusan: { renk: ['#ffffff', '#e9f1fb'], boy: 0.05, hiz: 0.9, pay: 1, yuvarlak: true } },
}

export function mevsimBul(t: Date): Mevsim {
  const ay = t.getMonth()
  return ay < 2 || ay === 11 ? 'kis' : ay < 5 ? 'ilkbahar' : ay < 8 ? 'yaz' : 'sonbahar'
}

const KAYIT = 'bahce_mevsim'
export function kayitliMevsim(): Mevsim | null {
  try { const k = localStorage.getItem(KAYIT); return MEVSIMLER.includes(k as Mevsim) ? (k as Mevsim) : null } catch { return null }
}
export function mevsimKaydet(m: Mevsim | null) {
  try { if (m) localStorage.setItem(KAYIT, m); else localStorage.removeItem(KAYIT) } catch { /* gizli sekme */ }
}

/** Esinti: 0 durgun · 1 sert. Birkaç yavaş dalganın toplamı; görüntü de ses de aynı değeri kullanır. */
export function esinti(t: number): number {
  const d = Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.17 + 1.3) * 0.35 + Math.sin(t * 0.73 + 4) * 0.15
  return Math.pow(Math.max(0, Math.min(1, d * 0.5 + 0.5)), 1.6)
}
