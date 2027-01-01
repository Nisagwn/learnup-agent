import { describe, expect, test } from 'bun:test'
import { saatBul } from './saat'
const s = (ay: number, gun: number, saat: number, dk = 0) => saatBul(new Date(2026, ay - 1, gun, saat, dk))
describe('saatBul', () => {
  test('yaz ve kış aynı saatte farklı ışık verir', () => {
    expect(s(12, 22, 18, 45)).toBe('gece')
    expect(s(6, 21, 18, 45)).toBe('ikindi')
  })
  test('günün akışı sırayla geçer', () => {
    expect([3, 8, 12, 15, 17, 23].map((h) => s(12, 22, h))).toEqual(['gece', 'safak', 'ikindi', 'ikindi', 'aksam', 'gece'])
    expect([3, 6, 12, 18, 20, 23].map((h) => s(6, 21, h))).toEqual(['gece', 'safak', 'ikindi', 'ikindi', 'aksam', 'gece'])
  })
})
