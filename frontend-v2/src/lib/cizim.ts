/* SORU ÜSTÜNE ÇİZİM: çizgiler vektör olarak durur, tuval her seferinde bunlardan yeniden çizilir. */

export const ALETLER = ['kursun', 'mavi', 'kirmizi', 'fosfor', 'silgi'] as const
export type Alet = (typeof ALETLER)[number]
/** n: x, y, x, y… x, soru sütununun ortasına göredir: pencere genişleyince çizim soruyla birlikte kayar. */
export interface Cizgi { alet: Alet | 'temizle'; n: number[] }

const KALINLIK: Record<Alet, number> = { kursun: 2.4, mavi: 3, kirmizi: 3, fosfor: 20, silgi: 30 }
const RENK = { mavi: ['#1f5fbf', '#8ec1ff'], kirmizi: ['#c8321f', '#ff9c8a'], fosfor: ['#ffd21f', '#ffd21f'] }

/** Temizle de geri alınabilir bir adımdır; ondan öncekiler çizilmez. */
export const gorunenler = (liste: Cizgi[]) => liste.slice(liste.map((c) => c.alet).lastIndexOf('temizle') + 1)
/** Silinecek bir şey var mı? Yalnız silgi izi kaldıysa sayfa boştur. */
export const doluMu = (liste: Cizgi[]) => gorunenler(liste).some((c) => c.alet !== 'silgi')

/** Dokunma mı, çizgi mi? Kısa ve yerinde duran basış, altındaki şıkkı seçer. */
export function dokunmaMi(n: number[], ms: number) {
  for (let i = 2; i < n.length; i += 2) if (Math.hypot(n[i] - n[0], n[i + 1] - n[1]) > 6) return false
  return ms < 450
}

export function ciz(c: CanvasRenderingContext2D, orta: number, liste: Cizgi[], yazi: string, koyu: boolean) {
  for (const { alet, n } of gorunenler(liste)) {
    if (alet === 'temizle') continue
    c.save()
    c.translate(orta, 0)
    c.lineCap = c.lineJoin = 'round'
    c.lineWidth = KALINLIK[alet]
    c.strokeStyle = c.fillStyle = alet === 'kursun' ? yazi : alet === 'silgi' ? '#000' : RENK[alet][koyu ? 1 : 0]
    if (alet === 'silgi') c.globalCompositeOperation = 'destination-out'
    if (alet === 'fosfor') c.globalAlpha = 0.42
    c.beginPath()
    if (n.length <= 2) { c.arc(n[0], n[1], KALINLIK[alet] / 2 + 0.4, 0, Math.PI * 2); c.fill() }
    else {
      // ara noktalardan geçen eğri: köşeli değil, el yazısı gibi
      c.moveTo(n[0], n[1])
      for (let i = 2; i < n.length - 2; i += 2) c.quadraticCurveTo(n[i], n[i + 1], (n[i] + n[i + 2]) / 2, (n[i + 1] + n[i + 3]) / 2)
      c.lineTo(n[n.length - 2], n[n.length - 1])
      c.stroke()
    }
    c.restore()
  }
}
