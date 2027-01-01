import { describe, expect, test } from 'bun:test'
import { esinti, mevsimBul } from './mevsim'

describe('mevsim', () => {
  test('on iki ay doğru mevsime düşer', () => {
    const k = 'kis', i = 'ilkbahar', y = 'yaz', s = 'sonbahar'
    expect(Array.from({ length: 12 }, (_, ay) => mevsimBul(new Date(2026, ay, 15)))).toEqual([k, k, i, i, i, y, y, y, s, s, s, k])
  })
  test('esinti 0-1 arasında kalır, hem diner hem sertleşir', () => {
    const v = Array.from({ length: 4000 }, (_, n) => esinti(n * 0.1))
    expect(Math.min(...v)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...v)).toBeLessThanOrEqual(1)
    expect(Math.min(...v)).toBeLessThan(0.1)
    expect(Math.max(...v)).toBeGreaterThan(0.8)
  })
})
