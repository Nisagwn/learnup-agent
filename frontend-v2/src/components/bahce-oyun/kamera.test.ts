import { describe, expect, test } from 'bun:test'
import { bahceKiyisi, kameraIzni } from './kamera'

describe('kamera bahçenin içinde kalır', () => {
  test('oyuncu nerede, kamera hangi yönde olursa olsun kıyı aşılmaz', () => {
    for (let x = -16; x <= 16; x += 2) for (let z = -16; z <= 16; z += 2) {
      if (Math.hypot(x, z) > 16) continue
      for (let a = 0; a < 6.28; a += 0.3) {
        const d = kameraIzni(x, z, Math.sin(a), Math.cos(a), 9), cx = x + Math.sin(a) * d, cz = z + Math.cos(a) * d
        expect(Math.hypot(cx, cz)).toBeLessThanOrEqual(bahceKiyisi(cx, cz) + 1e-6)
      }
    }
  })
  test('ortada tam mesafe, kıyıda dışarı doğru sıfıra yakın', () => {
    expect(kameraIzni(0, 0, 1, 0, 8.6)).toBe(8.6)
    expect(kameraIzni(16.4, 0, 1, 0, 8.6)).toBeLessThan(0.3)
    expect(kameraIzni(30, 0, 1, 0, 8.6)).toBeLessThan(0.3)
  })
})
