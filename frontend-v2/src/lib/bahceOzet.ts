import { useEffect, useSyncExternalStore } from 'react'
import { apiGet } from './api.js'

/*
 * BAHÇE ÖZETİ — oyun yayında mı, kaç ağaç susadı (GET /garden/oyun/ozet).
 * Menüdeki rozet ve /bahce kapısı aynı cevabı paylaşır: tek istek, tek kaynak.
 * Uç hata verirse (migration eksik, brain eski) `acik: false` sayılır → eski Bahçem açılır.
 */
/** `agac`: dikili ağaç sayısı; eski sunucu göndermezse null (bilinmiyor, sıfır değil). */
export interface BahceOzeti { acik: boolean; susuz: number; agac: number | null }

const TAZELIK = 5 * 60_000
let deger: BahceOzeti | null = null
let zaman = 0
let bekleyen: Promise<void> | null = null
const dinleyen = new Set<() => void>()

export function bahceOzetiYenile(zorla = true): void {
  if (bekleyen || (!zorla && deger && Date.now() - zaman < TAZELIK)) return
  bekleyen = (apiGet('/garden/oyun/ozet') as Promise<BahceOzeti>)
    .then((r) => ({ acik: r?.acik === true, susuz: Number(r?.susuz) || 0, agac: typeof r?.agac === 'number' ? r.agac : null }))
    // açıkken gelen geçici hata öğrenciyi oyundan eski sayfaya düşürmesin
    .catch(() => deger ?? { acik: false, susuz: 0, agac: null })
    .then((r) => { deger = r; zaman = Date.now(); bekleyen = null; dinleyen.forEach((f) => f()) })
}
/** Çıkışta temizlenir: sonraki hesap öncekinin sayısını görmesin. */
export function bahceOzetiSifirla(): void { deger = null; zaman = 0; dinleyen.forEach((f) => f()) }

/** `etkin` false iken (öğretmen, yönetici) istek atılmaz. */
export function useBahceOzeti(etkin = true): BahceOzeti | null {
  const d = useSyncExternalStore((f) => { dinleyen.add(f); return () => { dinleyen.delete(f) } }, () => deger)
  useEffect(() => {
    if (!etkin) return
    bahceOzetiYenile(false)
    const odak = () => { if (!document.hidden) bahceOzetiYenile(false) }
    document.addEventListener('visibilitychange', odak)
    return () => document.removeEventListener('visibilitychange', odak)
  }, [etkin, d])
  return etkin ? d : null
}
