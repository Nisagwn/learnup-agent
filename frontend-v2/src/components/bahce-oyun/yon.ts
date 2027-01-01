/*
 * ELLE YÜRÜME YÖNÜ (tuş ve çubuk).
 * Sabit kamera (varsayılan): görüntü kendiliğinden dönmez, yönler ekrana göredir; bakışı yalnız
 * oyuncu çevirir. Kendiliğinden dönen görüntü baş ağrısı ve mide bulantısı yapabilir.
 * Karakteri izleyen kamera (ayarlardan): ileri = baktığı yön. Sağ/sol basılı tutulurken karakter
 * yavaşça döner, kamera aynı hızla onunla döner. Geri yürürken kamera dönmez.
 */
const KAYIT = 'bahce_kamera'
const oku = () => { try { return localStorage.getItem(KAYIT) === 'izler' } catch { return false } }
/** Kamera karakteri izlesin mi; sahne her karede okur. */
export const kameraAyari = { izler: oku() }
export function kameraSec(izler: boolean) {
  kameraAyari.izler = izler
  try { if (izler) localStorage.setItem(KAYIT, 'izler'); else localStorage.removeItem(KAYIT) } catch { /* gizli sekme */ }
}

export interface Girdi {
  /** x: sağ, y: ileri */
  x: number
  y: number
}
/** donus: o anki dönüş payı (−1 sol · 1 sağ), yumuşayarak değişir. */
export interface YonHali { donus: number; yuruyor: boolean }

export const yonHali = (): YonHali => ({ donus: 0, yuruyor: false })
export const sar = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** En yüksek dönüş hızı (radyan/sn): çeyrek tur yaklaşık bir buçuk saniye. */
export const DONUS_HIZI = 1.2
/** Dönüşün başlama ve bitme yumuşaklığı (1/sn). */
const YUMUSAMA = 6

/**
 * Bir kare ilerletir. Dönen `yon` karakterin yürüyeceği dünya yönüdür (null: dur), `yaw` kameranın açısı.
 * `izle` kapalıysa (sabit kamera, kuşbakışı, fotoğraf, yerleştirme) kamera dönmez, yönler ekrana göredir.
 */
export function yonAdimi(h: YonHali, girdi: Girdi | null, yaw: number, izle: boolean, dt: number): { yon: number | null; yaw: number } {
  const aci = girdi ? Math.atan2(girdi.x, girdi.y) : 0
  // yana kadar ileri sayılır; geriye yaklaştıkça yön ekrana göre olur (çubukta ani atlama olmasın)
  const g = Math.max(0, Math.min(1, (Math.abs(aci) - 1.7) / 0.6)), geri = izle ? g * g * (3 - 2 * g) : 1
  const hedef = girdi ? Math.max(-1, Math.min(1, girdi.x)) * (1 - geri) : 0
  h.donus += (hedef - h.donus) * Math.min(1, dt * YUMUSAMA)
  if (!izle || (!hedef && Math.abs(h.donus) < 0.01)) h.donus = 0
  h.yuruyor = !!girdi
  const y = yaw - h.donus * DONUS_HIZI * dt
  return { yon: girdi ? y + Math.PI - aci * geri : null, yaw: y }
}
