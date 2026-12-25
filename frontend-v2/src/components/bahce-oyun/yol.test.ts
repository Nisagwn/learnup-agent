import { describe, expect, test } from 'bun:test'
import { izgaraKur, yolBul } from './yol'
import type { Harita } from './veri'

// 6×6 kapalı çit (merkez 6,0) ve boş bir bahçe
const cit: [number, number][] = [[3, -3], [9, -3], [9, 3], [3, 3]]
const har = { sinir_r: 20, engel: { daire: [], cokgen: [], cit: [{ ad: 'a', n: cit }] } } as unknown as Harita
const uzaklik = (x: number, z: number) => Math.min(...cit.map((a, i) => {
  const b = cit[(i + 1) % 4], vx = b[0] - a[0], vz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz)))
  return Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t)
}))
const enDar = (bas: [number, number], yol: [number, number][]) => {
  let en = 1e9, a = bas
  for (const b of yol) { for (let k = 0; k <= 50; k++) en = Math.min(en, uzaklik(a[0] + ((b[0] - a[0]) * k) / 50, a[1] + ((b[1] - a[1]) * k) / 50)); a = b }
  return en
}

describe('yürüme rotası', () => {
  const iz = izgaraKur(har)
  test('engel yoksa tek düz çizgi', () => {
    expect(yolBul(iz, -5, -5, -5, 6)).toEqual([[-5, 6]])
  })
  test('çitin yanından sürtünmeden geçer', () => {
    // karakter 0,3 + çitin yarı kalınlığı 0,1: bundan yakını sürtünür
    expect(enDar([1, -6], yolBul(iz, 1, -6, 7, 6)!)).toBeGreaterThan(0.4)
  })
  test('kilitli çitin içine dokununca çitin önünde durur', () => {
    const yol = yolBul(iz, -5, 0, 6, 0)!, son = yol[yol.length - 1]
    expect(son[0]).toBeLessThan(3)
    expect(son[0]).toBeGreaterThan(2)
    expect(enDar([-5, 0], yol)).toBeGreaterThan(0.4)
  })
})
