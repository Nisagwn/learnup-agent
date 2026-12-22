/*
 * Kamera kontrolü — sahne dışından (arayüz düğmeleri, tekerlek, klavye) değiştirilir,
 * Kamera bileşeni her karede okur. React durumu yerine düz nesne: her karede
 * yeniden çizim olmasın diye.
 * zoom: −1 çiftçinin gözü · 0 yüksek takip · 1 kuşbakışı
 */
export const kamera = {
  zoomH: -0.3,
  yawH: 0,
  /** Karakter seçimi açıkken önceki zoom saklanır. */
  oncekiZoom: null as number | null,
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
