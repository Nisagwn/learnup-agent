import type { AcikUnite } from './durum'
import { icinde, type Dikili, type Harita } from './veri'

/*
 * AĞACINI BEKLEYEN YERLER — tohumu açılmış ama dikilmemiş her ünite kendi adacığında kazılmış
 * bir çukur olarak durur. Boş çayır yerine "burası senin için ayrıldı" der; dikim buradan başlar.
 */
export interface Cukur { unite: AcikUnite; x: number; z: number }
/** Fidanlığın dönüşü: yerine göre sabit, hafifçe yan durur. */
export const yatakYonu = (c: { x: number; z: number }) => 0.3 * Math.sin(c.x * 5.1 + c.z * 3.7)
export const uniteKimligi = (u: Pick<AcikUnite, 'subject' | 'sinav' | 'unite'>) => `${u.subject}|${u.sinav}|${u.unite}`

/** Adacığın ortasından dışa açılan sarmalda ilk uygun yerler; ağaçlara ve birbirine uzak. */
export function cukurYerleri(har: Harita, uniteler: AcikUnite[], dikili: Dikili[], serbest: (x: number, z: number) => boolean): Cukur[] {
  const l: Cukur[] = []
  for (const unite of uniteler) {
    const ada = har.adacik.find((a) => a.ad === unite.ders && !a.kilitli)
    if (!ada) continue
    for (let i = 0; i < 90; i++) {
      const a = i * 2.39996, r = 0.62 * Math.sqrt(i), x = ada.merkez[0] + Math.cos(a) * r, z = ada.merkez[1] + Math.sin(a) * r
      if (![[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([dx, dz]) => icinde(x + dx, z + dz, ada.sinir)) || !serbest(x, z)) continue
      // örnek bahçede haritanın kendi ağaçları da var (dikili listesinde değiller)
      if (dikili.some((d) => Math.hypot(d.x - x, d.z - z) < 1.7) || har.agac?.some((b) => Math.hypot(b.p[0] - x, b.p[1] - z) < 1.7) || l.some((c) => Math.hypot(c.x - x, c.z - z) < 1.9)) continue
      l.push({ unite, x, z })
      break
    }
  }
  return l
}

/** Sahnedeki güncel çukurlar (Cukurlar.tsx yazar; yakındaki kart ve haber satırı okur). */
export const cukurlar: { liste: Cukur[] } = { liste: [] }
