import { sar } from './yon'

/*
 * KARAKTERİN HIZLANMASI VE DÖNÜŞÜ (saf hesap, birimleri metre ve saniye).
 * Kontrol kütüphanesi hızı ve yönü bir karede değiştirir; burada ikisi de yumuşatılır. Yüz ve hız aynı
 * yumuşatılmış yönü kullanır, bu yüzden karakter baktığı yönün dışına kaymaz.
 */
export const YURUME = 3.2, KOSMA = 6
/** Kontrol kütüphanesine verilen ivme ve zemin sürtünmesi: bir karede ekleyeceği hız buradan bulunur. */
export const IVME = 34, SURTUNME = 0.8
/** İlk adım hemen gelsin: düğmeye basınca bekleme hissi olmaz. */
const ILK_HIZ = 0.7
const HIZLANMA = 7, KOSUYA_GECIS = 4.6, YON_YUMUSAMA = 13, EN_HIZLI_DONUS = 11

/** Her kare hız sınırını hedefe yaklaştırır; keskin dönüşte kısa süre yavaşlar. */
export function hizAdimi(sinir: number, kos: boolean, sapma: number, dt: number): number {
  const hedef = (kos ? KOSMA : YURUME) * (0.45 + 0.55 * Math.max(0, Math.cos(sapma)))
  const s = Math.max(ILK_HIZ, sinir), k = hedef < s ? 9 : s > YURUME * 0.9 ? KOSUYA_GECIS : HIZLANMA
  return s + (hedef - s) * (1 - Math.exp(-k * dt))
}
/** Yürüme yönünü istenen yöne çevirir. */
export function yonYumusat(yon: number, istenen: number, dt: number): number {
  const f = sar(istenen - yon), en = EN_HIZLI_DONUS * dt
  return yon + Math.max(-en, Math.min(en, f * (1 - Math.exp(-YON_YUMUSAMA * dt))))
}

/** Giriş süzülmesi: kamera bu sürede yukarıdan karakterin arkasına iner (sn). */
export const GIRIS_SURESI = 3
/** 0 → 1, iki ucu yumuşak. */
export const yumusakGecis = (o: number) => { const k = Math.max(0, Math.min(1, o)); return k * k * k * (k * (k * 6 - 15) + 10) }

/**
 * Büyüme anının eğrisi: önce toplanır (hafif çöküp titrer), sonra taşarak uzar ve oturur.
 * `t` saniye, `topla` toplanma süresi. boy: 0 eski boy · 1 yeni boy; ez: enine şişme payı (boy uzarken incelir).
 */
export function buyumeEgrisi(t: number, topla: number): { boy: number; ez: number; titre: number } {
  if (t < topla) { const o = t / topla; return { boy: 0, ez: 0.09 * Math.sin(o * Math.PI * 0.5) * o, titre: o * o } }
  const q = t - topla, son = Math.exp(-4.6 * q)
  return { boy: 1 - son * Math.cos(7.5 * q), ez: son * (0.09 - 0.3 * Math.sin(Math.min(Math.PI, q * 7))), titre: 0 }
}
/** Büyümeden önceki toplanma (sn): ışık dipten ağaca sarılır. */
export const TOPLANMA = 0.95
/** Eğrinin oturduğu an (sn): bundan sonra ağaç tam boyunda durur. */
export const BUYUME_SURESI = 1.5
