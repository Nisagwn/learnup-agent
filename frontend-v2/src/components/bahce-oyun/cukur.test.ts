import { describe, expect, test } from 'bun:test'
import { cukurYerleri } from './cukur'
import type { AcikUnite } from './durum'
import type { Dikili, Harita } from './veri'

const har = { adacik: [
  { id: 'a', ad: 'Matematik', kilitli: false, merkez: [0, 0], sinir: [[-5, -5], [5, -5], [5, 5], [-5, 5]] },
  { id: 'b', ad: 'Fizik', kilitli: true, merkez: [20, 0], sinir: [[15, -5], [25, -5], [25, 5], [15, 5]] },
] } as unknown as Harita
const u = (ders: string, unite: string): AcikUnite => ({ ders, subject: ders, sinav: 'TYT', unite })

describe('ağacını bekleyen yerler', () => {
  test('her üniteye kendi adacığında ayrı yer, kilitli adacıkta yer yok', () => {
    const l = cukurYerleri(har, [u('Matematik', 'A'), u('Matematik', 'B'), u('Fizik', 'C')], [], () => true)
    expect(l.map((c) => c.unite.unite)).toEqual(['A', 'B'])
    expect(Math.hypot(l[0].x - l[1].x, l[0].z - l[1].z)).toBeGreaterThanOrEqual(1.9)
  })
  test('dikili ağacın dibine yer ayrılmaz (dikim kuralı en az 1,5 m ister)', () => {
    const [c] = cukurYerleri(har, [u('Matematik', 'A')], [{ x: 0, z: 0 } as Dikili], () => true)
    expect(Math.hypot(c.x, c.z)).toBeGreaterThanOrEqual(1.7)
  })
})
