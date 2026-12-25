import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import '../ortak.css'

/**
 * SİTENİN TEK ZEMİNİ: bahçe oyununun içinden çekilmiş, bulanık 360 derecelik görüntü
 * (açık temada gün batımı, koyu temada gece). Her ekran aynı bahçenin bir köşesidir;
 * ekran değişince görüntü o köşeye kayar, ekranların kendi zemini YOKTUR.
 * Sayılar görüntünün enine oranı: 0.05 kulübe, 0.12 kameriye, 0.34 batan güneş, 0.45 yol, 0.53 pembe ağaç,
 * 0.72 mavi çam, 0.89 turuncu ağaç, 0.95 gölet. Menüde sağdaki ekran bahçede de sağdadır.
 */
const KOSE: [RegExp, number][] = [
  [/^\/giris|^\/sifre/, 0.3], [/^\/konular/, 0.47], [/^\/rota/, 0.58], [/^\/kaptan/, 0.7], [/^\/harita/, 0.83], [/^\/odevler/, 0.94], [/^\/ben/, 1.07],
  [/^\/sinif$/, 0.34], [/^\/sinif\/isi/, 0.47], [/^\/sinif\/odev/, 0.58], [/^\/sinif\/karsilastir/, 0.7], [/^\/sinif/, 0.4],
  [/^\/kule$/, 0.34], [/^\/kule\/kullanicilar/, 0.45], [/^\/kule\/siniflar/, 0.55], [/^\/kule\/havuz/, 0.65], [/^\/kule\/ozgunluk/, 0.75], [/^\/kule\/denetim/, 0.85], [/^\/kule/, 0.95],
]
export const kose = (yol: string) => KOSE.find(([k]) => k.test(yol))?.[1] ?? 0.38

export function Zemin() {
  const yol = useLocation().pathname
  const kap = useRef<HTMLDivElement>(null)
  // Uzun ekranda aşağı inildikçe bahçe hafifçe kararır, yazılar rahat okunur.
  useEffect(() => {
    const bak = () => kap.current?.style.setProperty('--iner', String(Math.min(scrollY / 500, 1)))
    bak()
    addEventListener('scroll', bak, { passive: true })
    return () => removeEventListener('scroll', bak)
  }, [])
  return <div ref={kap} className="zemin" aria-hidden><i style={{ '--kose': kose(yol) } as React.CSSProperties} /></div>
}
