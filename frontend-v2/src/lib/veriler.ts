import { apiGet, apiPost } from './api.js'
import { onYukle, type Veri } from './onbellek'
import type { KonularYaniti, RoadmapYaniti, ReviewYaniti, RontgenYanit } from './types'

/** Birden çok öğrenci ekranının okuduğu uçlar. Aynı anahtar = tek istek, tek kopya. */
export const RONTGEN: Veri<RontgenYanit> = ['rontgen', () => apiGet('/mastery/rontgen')]
export const GUNLUK: Veri<any> = ['gunluk', () => apiPost('/gamification/daily', {})]
export const LIG: Veri<any> = ['lig', () => apiGet('/gamification/league')]
export const ONERI: Veri<any> = ['oneri', () => apiGet('/practice/suggest')]
export const HAVUZ: Veri<any> = ['havuz', () => apiGet('/questions/ai/topics')]
export const KONULAR: Veri<KonularYaniti> = ['konular', () => apiGet('/questions/ai/konular', { tumu: 1 })]
export const TEKRAR: Veri<ReviewYaniti> = ['tekrar', () => apiGet('/practice/review')]
export const PLAN: Veri<RoadmapYaniti> = ['plan', () => apiGet('/agents/roadmap')]
export const ODEVLER: Veri<any> = ['odevler', () => apiGet('/assignments')]

/** İstek atılmaması gereken rol için boş okuma. */
export const YOK: Veri<any> = ['yok', () => Promise.resolve(null)]

const EKRAN: Record<string, Veri<any>[]> = {
  '/': [RONTGEN, GUNLUK, PLAN, ONERI, HAVUZ, TEKRAR], '/konular': [KONULAR], '/harita': [RONTGEN, HAVUZ],
  '/rota': [PLAN, TEKRAR], '/kaptan': [ONERI], '/ben': [GUNLUK, LIG], '/odevler': [ODEVLER],
}
let ogrenci = false
/** Bu uçlar yalnız öğrencide anlamlı; öğretmen ve yönetici için önden istek atılmaz. */
export const ogrenciMi = (evet: boolean): void => { ogrenci = evet }
export const ekranVerisi = (yol: string): Promise<unknown> => (ogrenci ? Promise.all((EKRAN[yol] ?? []).map((v) => onYukle(v))) : Promise.resolve())
/** Test bitince: öğrencinin döneceği Bugün ekranı taze sayılarla hazır beklesin. */
export const bugunuTazele = (): Promise<unknown> => onYukle(RONTGEN, GUNLUK, PLAN, ONERI)
