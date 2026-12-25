/*
 * AĞ İSTEĞİ: süre sınırı ve öğrenciye gösterilebilir hata metni. Tarayıcının "Failed to fetch"i
 * ya da çıplak durum kodu ekrana çıkmaz; sunucunun bilerek yazdığı Türkçe mesaj olduğu gibi kalır.
 */
const BAGLANTI = 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.'
const SURE_MS = 25_000
/** İçinde plan kuran, soru üreten ya da toplu iş yapan uçlar uzun sürebilir: süre sınırı yok. */
const UZUN = /\/v1\/(agents\/pusula|practice\/next|account\/delete|admin\/|teacher\/)/

/** Ekran isteği kendisi iptal ettiyse hata olduğu gibi kalır (çağıranlar AbortError'ı ayırır). */
export const agHatasi = (e: unknown, signal?: AbortSignal | null) => (signal?.aborted ? e : new Error(BAGLANTI))

export async function iste(url: string, init: RequestInit = {}, sure = SURE_MS) {
  const kesici = new AbortController()
  const kes = () => kesici.abort()
  if (init.signal?.aborted) kes()
  init.signal?.addEventListener('abort', kes)
  const sayac = UZUN.test(url) ? undefined : setTimeout(kes, sure)
  try {
    const res = await fetch(url, { ...init, signal: kesici.signal })
    // Gövde de sürenin içinde okunur; yarıda kesilen yanıt "boş yanıt" sayılmaz.
    const govde = await res.json().catch((e) => { if (e instanceof SyntaxError) return {}; throw e })
    return { ok: res.ok, status: res.status, json: async (): Promise<any> => govde }
  } catch (e) {
    throw agHatasi(e, init.signal)
  } finally {
    clearTimeout(sayac)
    init.signal?.removeEventListener('abort', kes)
  }
}

/** Önce `message` (insan için), sonra `error`; `not_found` gibi makine kodları gösterilmez. */
export function sunucuMesaji(json: any): string {
  const kod = typeof json?.error === 'string' && !/^[a-z0-9_]+$/.test(json.error) ? json.error : ''
  return json?.message || kod || 'Şu an yanıt alamadık. Biraz sonra yeniden dene.'
}
