/*
 * GELDİĞİN YER: soru ekranı (/coz) menüsüzdür; çıkınca öğrenci hangi ekrandan geldiyse oraya
 * döner. Önceden herkes Bugün'e düşüyordu: Konular'da üç adım inip ünite seçen öğrenci testten
 * sonra yolu baştan yürüyordu.
 */
const TANISMA = { source: 'tanisma', title: 'Tanışma Sınavı' } as const
/** Tanışma sınavına giden tek hedef; her düğme aynı seti açar. */
export const TANISMA_YOLU = ['/coz', { state: TANISMA }] as const

let son = '/'
export function yolKaydet(yol: string): void { if (!/^\/(coz|giris|gizlilik)/.test(yol)) son = yol }

const ADLAR: [RegExp, string][] = [
  [/^\/konular/, 'Konulara dön'], [/^\/harita/, 'Analizlere dön'], [/^\/rota/, 'Plana dön'], [/^\/kaptan/, 'Koç’a dön'],
  [/^\/bahce/, 'Bahçene dön'], [/^\/odevler/, 'Ödevlere dön'], [/^\/ben/, 'Profile dön'],
]
export const donusYeri = (): { yol: string; ad: string } => ({ yol: son, ad: ADLAR.find(([k]) => k.test(son))?.[1] ?? 'Bugün’e dön' })
