import { create } from 'zustand'
import type { Agac, Adacik, KarakterId, Yer } from './veri'
import { KARAKTERLER, SU_FIYAT } from './veri'

/*
 * Oyun durumu (zustand). Sahne (R3F) ile arayüz (DOM) arasındaki tek köprü.
 * Coin şimdilik ÖRNEK bakiye; gerçek bakiye ve harcama sunucuya bağlanınca
 * `suAl` bir API çağrısına dönüşür (fiyat otoritesi sunucuda).
 */

export type Secim =
  | { tur: 'agac'; v: Agac }
  | { tur: 'yer'; v: Yer }
  | { tur: 'ada'; v: Adacik }
  | null

export type Sahne =
  | { tur: 'cek'; t: number }
  | { tur: 'sula'; t: number; agac: Agac }
  | null

const KAYIT = 'bahcem_karakter'

function kayitliKarakter(): KarakterId | null {
  try {
    const k = localStorage.getItem(KAYIT)
    return KARAKTERLER.some((c) => c.id === k) ? (k as KarakterId) : null
  } catch { return null }
}

interface Durum {
  coin: number
  kova: boolean
  karakter: KarakterId
  secimAcik: boolean
  secim: Secim
  sahne: Sahne
  /** Kulübeden alınanlar (örnek bakiye ile; dikme ve yerleştirme sonraki adım). */
  envanter: Record<string, number>
  /** Ağacın evresi değişince (sulama) sahne bu sayaçla yeniden okur. */
  surum: number
  setSecim: (s: Secim) => void
  karakterSec: (id: KarakterId) => void
  secimiAc: () => void
  secimiKapat: () => void
  suAl: () => 'tamam' | 'dolu' | 'yetersiz'
  satinAl: (itemId: string, fiyat: number) => 'tamam' | 'yetersiz'
  sulamaBasla: (a: Agac) => void
  sahneIlerle: (dt: number) => void
}

export const useBahce = create<Durum>((set, get) => ({
  coin: 340,
  kova: false,
  karakter: kayitliKarakter() ?? 'ranger',
  secimAcik: kayitliKarakter() === null,
  secim: null,
  sahne: null,
  surum: 0,
  envanter: {},
  setSecim: (secim) => set({ secim }),
  karakterSec: (karakter) => set({ karakter }),
  secimiAc: () => set({ secimAcik: true }),
  secimiKapat: () => {
    try { localStorage.setItem(KAYIT, get().karakter) } catch { /* gizli sekme: hatırlanmaz */ }
    set({ secimAcik: false })
  },
  suAl: () => {
    const { kova, coin } = get()
    if (kova) return 'dolu'
    if (coin < SU_FIYAT) return 'yetersiz'
    set({ coin: coin - SU_FIYAT, kova: true, sahne: { tur: 'cek', t: 0 } })
    return 'tamam'
  },
  satinAl: (itemId, fiyat) => {
    const { coin, envanter } = get()
    if (coin < fiyat) return 'yetersiz'
    set({ coin: coin - fiyat, envanter: { ...envanter, [itemId]: (envanter[itemId] ?? 0) + 1 } })
    return 'tamam'
  },
  sulamaBasla: (agac) => set({ sahne: { tur: 'sula', t: 0, agac }, secim: null }),
  sahneIlerle: (dt) => {
    const s = get().sahne
    if (!s) return
    const t = s.t + dt
    if (s.tur === 'cek') { set({ sahne: t > 1.2 ? null : { ...s, t } }); return }
    if (t > 4.6) {
      s.agac.evre = 'ulu'
      set((d) => ({ sahne: null, kova: false, surum: d.surum + 1 }))
      return
    }
    set({ sahne: { ...s, t } })
  },
}))
