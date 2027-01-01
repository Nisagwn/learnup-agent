import { describe, expect, test } from 'bun:test'
import { bitkiYeri, kabarti, yukseltileriIsle } from './duzen'
import { yukseklik, type Harita } from './veri'

const ham: Harita = await Bun.file(new URL('../../../public/bahce-oyun/harita.json', import.meta.url)).json()
const har = yukseltileriIsle(structuredClone(ham))

describe('bahçenin yerleşimi', () => {
  test('adacıkların yeri ve sınırı değişmez', () => {
    expect(har.adacik).toEqual(ham.adacik)
    for (const a of har.adacik) for (const [x, z] of a.sinir) expect(Math.abs(kabarti(har, x, z))).toBeLessThan(0.08)
  })
  test('adacıkların ortası yürünebilir eğimle kabarır', () => {
    for (const a of har.adacik) expect(kabarti(har, ...a.merkez)).toBeGreaterThan(0.1)
    const H = har.yukseklik
    for (let x = -15; x < 15; x += 0.5) for (let z = -15; z < 15; z += 0.5) expect(Math.abs(kabarti(har, x + 0.5, z) - kabarti(har, x, z))).toBeLessThan(0.25)
    expect(yukseklik(H, 0, 0)).toBeGreaterThan(yukseklik(ham.yukseklik, 0, 0))
  })
  test('yapıların altı düz kalır, ikinci işlem bir şey değiştirmez', () => {
    for (const c of har.engel.cokgen) for (const [x, z] of c.n) expect(Math.abs(kabarti(har, x, z))).toBeLessThan(0.02)
    const h = har.yukseklik.h
    expect(yukseltileriIsle(har).yukseklik.h).toBe(h)
  })
  test('çakıl çizilmez, bitkiler her açılışta aynı yerdedir', () => {
    expect(bitkiYeri(har, 'Pebble_Round_1', 3, 1, 1)).toBeNull()
    expect(bitkiYeri(har, 'Grass_Common_Tall', 3, 1, 1)).toBeNull()
    for (let i = 0; i < 50; i++) expect(bitkiYeri(har, 'Clover_1', i, i / 5, 3)).toEqual(bitkiYeri(har, 'Clover_1', i, i / 5, 3))
  })
})
