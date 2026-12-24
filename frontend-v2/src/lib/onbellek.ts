/*
 * EKRAN ÖNBELLEĞİ: ekranlar arasında gezerken veri baştan istenmez. Açılan ekran son bilinen
 * veriyi hemen çizer, tazesi arkadan gelir. Aynı istek aynı anda iki kez gitmez.
 *
 * Yazma yapan her istek (cevap, plan, alışveriş, sohbet) bütün kayıtları bayatlatır; bayat kayıt
 * GÖSTERİLMEZ, yoksa testten dönen öğrenci eski sayısını görürdü. Oturum değişince silinir.
 */
interface Kayit { veri: unknown; zaman: number; surum: number; bekleyen: Promise<unknown> | null }

export type Veri<T> = readonly [anahtar: string, getir: () => Promise<T>]

const TAZE = 20_000
const kayitlar = new Map<string, Kayit>()
let surum = 0
let nesil = 0

export function onbellekOku<T>(anahtar: string): T | null {
  const k = kayitlar.get(anahtar)
  return k && k.zaman > 0 && k.surum === surum ? (k.veri as T) : null
}

export function onbellekGetir<T>([anahtar, getir]: Veri<T>, zorla = false): Promise<T> {
  const k = kayitlar.get(anahtar) ?? { veri: null, zaman: 0, surum: -1, bekleyen: null }
  if (k.bekleyen && k.surum === surum) return k.bekleyen as Promise<T>
  if (!zorla && k.surum === surum && k.zaman > 0 && Date.now() - k.zaman < TAZE) return Promise.resolve(k.veri as T)
  const [s, n, eski] = [surum, nesil, k]
  // Bekleyen istek sürerken eldeki veri okunabilir kalır.
  const istek = getir().then((veri) => {
    if (n === nesil) kayitlar.set(anahtar, { veri, zaman: Date.now(), surum: s, bekleyen: null })
    return veri
  }, (hata) => {
    if (n === nesil && kayitlar.get(anahtar)?.bekleyen === istek) kayitlar.set(anahtar, { ...eski, bekleyen: null })
    throw hata
  })
  kayitlar.set(anahtar, k.surum === surum ? { ...k, bekleyen: istek } : { veri: null, zaman: 0, surum: s, bekleyen: istek })
  return istek
}

/** Sunucuda bir şey değişti: eldeki hiçbir sayıya güvenilmez. */
export function onbellekBayatlat(): void { surum++ }
/** Oturum değişti: önceki hesabın verisi kalmaz, yoldaki cevapları da yazılmaz. */
export function onbellekSil(): void { kayitlar.clear(); surum++; nesil++ }

/** Sessizce önden getirir; hata ekranın kendi isteğinde görünür. */
export function onYukle(...veriler: Veri<unknown>[]): Promise<unknown> {
  return veriler.reduce((s, v) => s.then(() => onbellekGetir(v)).catch(() => {}), Promise.resolve() as Promise<unknown>)
}
