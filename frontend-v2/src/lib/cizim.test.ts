import { describe, expect, test } from 'bun:test'
import { doluMu, dokunmaMi, gorunenler, type Cizgi } from './cizim'

const k: Cizgi = { alet: 'kursun', n: [0, 0, 9, 9] }, s: Cizgi = { alet: 'silgi', n: [0, 0] }, t: Cizgi = { alet: 'temizle', n: [] }

describe('soru üstüne çizim', () => {
  test('temizle öncekileri gizler, geri alınınca geri gelir', () => {
    expect(gorunenler([k, k, t, k])).toEqual([k])
    expect(gorunenler([k, k, t].slice(0, -1))).toEqual([k, k])
  })
  test('yalnız silgi izi boş sayfadır', () => {
    expect(doluMu([])).toBe(false)
    expect(doluMu([k, t, s])).toBe(false)
    expect(doluMu([k])).toBe(true)
  })
  test('yerinde kısa basış dokunmadır, sürükleme ve uzun basış değildir', () => {
    expect(dokunmaMi([10, 10, 12, 13], 120)).toBe(true)
    expect(dokunmaMi([10, 10, 40, 10, 10, 10], 120)).toBe(false)
    expect(dokunmaMi([10, 10], 900)).toBe(false)
  })
})
