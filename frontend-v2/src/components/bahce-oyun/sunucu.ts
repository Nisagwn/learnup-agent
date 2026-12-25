import { apiGet, apiPost } from '../../lib/api.js'
import { supabase } from '../../lib/supabase.js'
import type { BahceYaniti } from '../../lib/types'
import type { Surpriz } from './surpriz'
import type { Evre, KarakterId, Ot } from './veri'

/*
 * Bahçe oyunu sunucu istemcisi — learnup-brain /api/v1/garden/oyun/* (0039).
 * Fiyat, ünite hakkı ve kilitler sunucuda doğrulanır; buradaki çağrılar yalnız niyet iletir.
 */

export interface SunucuNesne {
  id: string
  tur: 'agac' | 'sus'
  itemId: string
  subject: string | null
  sinav: 'TYT' | 'AYT' | null
  unite: string | null
  ders: string | null
  x: number
  z: number
  yon: number
  sulandiAt: string | null
}

export interface SunucuUnite {
  ders: string
  subject: string
  sinav: 'TYT' | 'AYT'
  unite: string
  acik: boolean
  ustalik: number
  evre: Evre
  agacId: string | null
  otlar?: Ot[]
  cicek?: number
}

export interface OyunDurumu {
  coins: number
  kova: number
  envanter: { item_id: string; kind: string; count: number }[]
  nesneler: SunucuNesne[]
  uniteler: SunucuUnite[]
  acikAdaciklar: string[]
  suFiyat: number
  catalog: BahceYaniti['catalog']
  badges: string[]
  /** Eski Bahçem tablosunda kalan bitki sayısı (yayında ilk girişte çantaya geçer). */
  eskiBitki?: number
  surpriz?: Surpriz | null
}

/** Arkadaşın bahçesi: ünite adı, ustalık ve susama bilgisi sunucudan hiç gelmez. */
export interface ZiyaretDurumu {
  ad: string
  benim: boolean
  nesneler: { tur: 'agac' | 'sus'; itemId: string; ders: string | null; evre: 'tohum' | 'fidan' | 'ulu' | null; x: number; z: number; yon: number }[]
  acikAdaciklar: string[]
}
export const ziyaretDurumu = (kod: string) => apiGet('/garden/oyun/ziyaret/' + encodeURIComponent(kod)) as Promise<ZiyaretDurumu>
export const eskiBahceyiTasi = () => apiPost('/garden/oyun/tasin') as Promise<{ tasinan: number }>
export const paylasimDurumu = () => apiGet('/garden/oyun/paylasim') as Promise<{ kod: string | null }>
export const paylasimAc = () => apiPost('/garden/oyun/paylasim') as Promise<{ kod: string | null }>
export const paylasimKapat = () => apiPost('/garden/oyun/paylasim/kapat') as Promise<{ kod: string | null }>

/** kayitli false: sunucuda henüz yeri yok, seçim tarayıcıda kalır. */
export const karakterKaydet = (karakter: KarakterId) => apiPost('/garden/oyun/karakter', { karakter }) as Promise<{ kayitli: boolean }>

export const oyunDurumu = () => apiGet('/garden/oyun') as Promise<OyunDurumu>
export const suAlIstegi = () => apiPost('/garden/oyun/su-al') as Promise<{ coins: number; kova: number }>
export const sulaIstegi = (nesneId: string) => apiPost('/garden/oyun/sula', { nesneId }) as Promise<{ sulandiAt: string; kova: number; sulananlar?: string[] }>
export const dikIstegi = (b: { itemId: string; subject: string; sinav: string; unite: string; x: number; z: number }) =>
  apiPost('/garden/oyun/dik', b) as Promise<{ nesneId: string; kalan: number; evre: Evre; ustalik: number }>
export const yerlestirIstegi = (b: { itemId: string; x: number; z: number; yon: number }) =>
  apiPost('/garden/oyun/yerlestir', b) as Promise<{ nesneId: string; kalan: number }>
export const tasiIstegi = (b: { nesneId: string; x: number; z: number; yon: number }) =>
  apiPost('/garden/oyun/tasi', b) as Promise<{ success: boolean }>
export const surprizAlIstegi = () => apiPost('/garden/oyun/surpriz') as Promise<{ itemId: string | null; coin: number; coins: number; yeniSayi: number }>
export const turDegistirIstegi = (nesneId: string, itemId: string) => apiPost('/garden/oyun/tur-degistir', { nesneId, itemId }) as Promise<{ itemId: string; kalan: number }>
export const kaldirIstegi = (nesneId: string) => apiPost('/garden/oyun/kaldir', { nesneId }) as Promise<{ itemId: string; yeniSayi: number }>
/** Kulübe alışverişi mevcut atomik uçtan (satin_al RPC). */
export const satinAlIstegi = (itemId: string) => apiPost('/garden/purchase', { itemId }) as Promise<{ coins: number; itemId: string; newCount: number }>

/** Oturumdaki kullanıcının kimliği ("son görülen bahçe" kaydı kullanıcı başına tutulur). */
export const kullaniciKimligi = (): Promise<string | null> =>
  supabase.auth.getSession().then(({ data }: { data: { session: { user: { id: string } } | null } }) => data.session?.user.id ?? null).catch(() => null)

/** API hatasından kullanıcıya gösterilecek metin (brain Türkçe `error` döner). */
export function hataMetni(e: unknown, yedek = 'Bir şeyler ters gitti, tekrar dene.'): string {
  const m = e instanceof Error ? e.message : ''
  return m && !/^(HTTP|Failed|NetworkError|TypeError|İstek başarısız)/i.test(m) ? m : yedek
}
