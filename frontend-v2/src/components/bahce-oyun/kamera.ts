/*
 * Kamera kontrolü — sahne dışından (arayüz düğmeleri, tekerlek, klavye) değiştirilir,
 * Kamera bileşeni her karede okur. React durumu yerine düz nesne: her karede
 * yeniden çizim olmasın diye.
 * zoom: −1 çiftçinin gözü · 0 yüksek takip · 1 kuşbakışı
 */
import { GIRIS } from './duzen'

export const kamera = {
  zoomH: -0.3,
  yawH: GIRIS.yaw,
  /** Karakter seçimi açıkken önceki zoom saklanır. */
  oncekiZoom: null as number | null,
  /** Giriş süzülmesi sürüyor; true iken `girisGec` çağrılırsa kamera hemen yerine gider. */
  giris: false,
  /** Doluysa kamera oyuncu yerine bu noktayı izler (anlar). */
  odak: null as { x: number; z: number } | null,
}

/** Bahçenin kıyısı: çevre çalılarının iç yüzü; kulübenin, kuyunun ve gölün olduğu yanda çayırın ucu. */
export function bahceKiyisi(x: number, z: number): number {
  const t = Math.max(0, Math.min(1, (0.98 - Math.abs(Math.atan2(x, z))) / 0.36))
  return 16.6 + 4 * t * t * (3 - 2 * t)
}
/** Oyuncudan (x, z) kamera yönüne (dx, dz) doğru, bahçeden çıkmadan gidilebilen yatay mesafe; en çok `en`. */
export function kameraIzni(x: number, z: number, dx: number, dz: number, en: number): number {
  const ADIM = 0.25, icte = (d: number) => { const a = x + dx * d, b = z + dz * d; return Math.hypot(a, b) <= bahceKiyisi(a, b) }
  // oyuncu çalıların dışına çıktıysa kamera onun yakınında, üstünde kalır
  let d = 0
  while (d < en && icte(Math.min(en, d + ADIM))) d += ADIM
  if (d >= en) return en
  let a = d, b = d + ADIM
  for (let i = 0; i < 6; i++) { const o = (a + b) / 2; if (icte(o)) a = o; else b = o }
  return a
}

export function zoomDegis(d: number) {
  kamera.zoomH = Math.max(-1, Math.min(1, kamera.zoomH + d))
}

export function dondur(yon: 1 | -1) {
  const ceyrek = Math.PI / 2
  kamera.yawH = Math.round((kamera.yawH + yon * ceyrek) / ceyrek) * ceyrek
}

export function gozDegis() {
  kamera.zoomH = kamera.zoomH < -0.6 ? -0.3 : -1
}

/** Sahne dışından (mini harita, kart düğmesi) yürüyüş başlatmak için; Yuruyus bileşeni okur. */
export const yuruyus = {
  istek: null as { x: number; z: number; hamHedef?: boolean } | null,
  /** Karakter dokunulan yere kendisi yürüyor. */
  suruyor: false,
  /** true yazılırsa yürüyüş kesilir (Yuruyus okuyup siler). */
  dur: false,
  git(x: number, z: number, hamHedef = false) { this.istek = { x, z, hamHedef } },
}

/** Fotoğraf: Sahne kurar, fotoğraf modu çağırır. */
export const foto = { cek: null as (() => HTMLCanvasElement) | null }

/** Oyuncunun son konumu ve yönü (mini harita için; sahne her karede yazar). */
export const oyuncuKonum = { x: 0, y: 0, z: 0, yon: Math.PI, hiz: 0 }

/** Yerleştirme önizlemesinin konumu ve yönü (sahne yazar, arayüz okur / döndürür). */
export const onizleme = {
  x: 0,
  z: 0,
  yon: 0,
  dondur(adim = Math.PI / 4) { this.yon = (this.yon + adim) % (Math.PI * 2) },
}
