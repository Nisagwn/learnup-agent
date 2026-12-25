import { expect, test } from 'bun:test'
import { soruLatexBozuk } from '../utils/latex.js'
import { FEN } from './fen.js'
import { MATEMATIK } from './matematik.js'
import { setKur } from './motor.js'

const HEPSI = [...MATEMATIK, ...FEN]
for (const k of HEPSI) test(`${k.ad}: iki hesap tutar, en az 5 farklı soru çıkar, şıklar sağlam`, () => {
  const s = setKur([k], 25, 7)
  expect(s.length).toBeGreaterThanOrEqual(5)
  for (const q of s) {
    expect(new Set(Object.values(q.siklar)).size).toBe(5)
    expect(q.siklar[q.dogru]).toBeDefined()
    expect(soruLatexBozuk(q as never, true)).toBeNull()
    expect(`${q.soru}${q.cozum}${Object.values(q.siklar).join('')}`).not.toMatch(/NaN|undefined|Infinity|\+-|--/)
  }
})
test('doğru cevap tek harfe yığılmaz', () => {
  const s = setKur(HEPSI, 12, 3), n: Record<string, number> = {}
  for (const q of s) n[q.dogru] = (n[q.dogru] ?? 0) + 1
  for (const h of 'ABCDE') expect(n[h]! / s.length).toBeGreaterThan(0.08)
})
