import { create } from 'zustand'
import type { Agac, Adacik, Dikili, KarakterId, Yer } from './veri'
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
  | { tur: 'sus'; v: Dikili }
  | null

export type Sahne =
  | { tur: 'cek'; t: number }
  | { tur: 'sula'; t: number; agac: Agac }
  | null

/** Yerleştirme modu: ne konuyor, nereye (tohumsa hangi ünite ve ders), taşınıyorsa hangi nesne. */
export interface Yerlestirme {
  itemId: string
  tur: 'agac' | 'sus'
  ders?: string
  unite?: string
  tasiId?: string
}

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
  dikili: Dikili[]
  /** Dikilmiş üniteler (açık ünite listesinden düşer). */
  dikilenUniteler: string[]
  yerlestirme: Yerlestirme | null
  /** Önizleme uygun mu ve uygun değilse neden — arayüz bu ikisini gösterir. */
  uygun: { tamam: boolean; neden: string }
  /** Ağacın evresi değişince (sulama) sahne bu sayaçla yeniden okur. */
  surum: number
  setSecim: (s: Secim) => void
  karakterSec: (id: KarakterId) => void
  secimiAc: () => void
  secimiKapat: () => void
  suAl: () => 'tamam' | 'dolu' | 'yetersiz'
  satinAl: (itemId: string, fiyat: number) => 'tamam' | 'yetersiz'
  sulamaBasla: (a: Agac) => void
  yerlestirmeBaslat: (y: Yerlestirme) => void
  yerlestirmeIptal: () => void
  setUygun: (tamam: boolean, neden: string) => void
  yerlestir: (x: number, z: number, yon: number, agac?: Agac) => Dikili | null
  kaldir: (id: string) => void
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
  dikili: [],
  dikilenUniteler: [],
  yerlestirme: null,
  uygun: { tamam: false, neden: '' },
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
  yerlestirmeBaslat: (yerlestirme) => set({ yerlestirme, secim: null, uygun: { tamam: false, neden: '' } }),
  yerlestirmeIptal: () => set({ yerlestirme: null }),
  setUygun: (tamam, neden) => {
    const u = get().uygun
    if (u.tamam !== tamam || u.neden !== neden) set({ uygun: { tamam, neden } })
  },
  yerlestir: (x, z, yon, agac) => {
    const { yerlestirme: y, dikili, envanter, dikilenUniteler } = get()
    if (!y) return null
    if (y.tasiId) {
      const yeni = dikili.map((d) => (d.id === y.tasiId ? { ...d, x, z, yon } : d))
      const tasinan = yeni.find((d) => d.id === y.tasiId) ?? null
      if (tasinan?.agac) tasinan.agac.p = [x, z]
      set({ dikili: yeni, yerlestirme: null })
      return tasinan
    }
    if ((envanter[y.itemId] ?? 0) < 1) return null
    const d: Dikili = { id: 'dikili-' + Date.now().toString(36), itemId: y.itemId, tur: y.tur, x, z, yon, agac }
    set({
      dikili: [...dikili, d],
      envanter: { ...envanter, [y.itemId]: envanter[y.itemId] - 1 },
      dikilenUniteler: y.unite ? [...dikilenUniteler, y.unite] : dikilenUniteler,
      yerlestirme: null,
    })
    return d
  },
  kaldir: (id) => {
    const { dikili, envanter } = get()
    const d = dikili.find((x) => x.id === id)
    if (!d || d.tur !== 'sus') return
    set({ dikili: dikili.filter((x) => x.id !== id), envanter: { ...envanter, [d.itemId]: (envanter[d.itemId] ?? 0) + 1 }, secim: null })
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
