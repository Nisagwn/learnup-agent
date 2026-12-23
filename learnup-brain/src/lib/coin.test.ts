import { describe, expect, mock, test } from 'bun:test'
import { coinDevri, coinForAnswer } from './gamification.js'

mock.module('../clients/supabase.js', () => ({ supabase: {} }))
mock.module('../utils/logger.js', () => ({ logger: { warn() {}, info() {}, error() {} } }))
const { tekrarTakvimi } = await import('./mastery.js')

describe('coin kazanma', () => {
  const dogru = { isCorrect: true, isSkipped: false, onceCozuldu: false }
  test('yalnız doğru cevap kazandırır, zor soru daha çok', () => {
    expect(coinForAnswer({ ...dogru, difficulty: 'kolay' })).toBe(2)
    expect(coinForAnswer({ ...dogru, difficulty: 'zor' })).toBe(5)
    expect(coinForAnswer({ ...dogru, difficulty: null })).toBe(3)
    expect(coinForAnswer({ ...dogru, isCorrect: false, difficulty: 'zor' })).toBe(0)
    expect(coinForAnswer({ ...dogru, isSkipped: true, difficulty: 'zor' })).toBe(0)
  })
  test('daha önce çözülmüş soru 1 coin', () => {
    expect(coinForAnswer({ ...dogru, onceCozuldu: true, difficulty: 'zor' })).toBe(1)
  })
  test('devir bir kez: yeni öğrenci 20, eski öğrenci emeğine göre, tavan 400', () => {
    expect(coinDevri({})).toBe(20)
    expect(coinDevri({ correctAnswers: 50 })).toBe(120)
    expect(coinDevri({ correctAnswers: 5000 })).toBe(400)
    expect(coinDevri({ correctAnswers: 50, coinDevri: true })).toBe(0)
  })
})

describe('kazanım tekrar takvimi (susama)', () => {
  const simdi = new Date('2026-12-24T12:00:00Z'), gun = (n: number) => new Date(+simdi + n * 86_400_000).toISOString()
  test('ilk doğru cevap yarına, vadesi gelen tekrar daha uzağa atar', () => {
    expect(tekrarTakvimi({ box: 0, dueAt: null }, true, simdi)).toEqual({ box: 1, dueAt: gun(1) })
    expect(tekrarTakvimi({ box: 1, dueAt: gun(-1) }, true, simdi)).toEqual({ box: 2, dueAt: gun(3) })
  })
  test('vadesi gelmeden art arda doğru çözmek takvimi ilerletmez', () => {
    expect(tekrarTakvimi({ box: 1, dueAt: gun(1) }, true, simdi)).toEqual({ box: 1, dueAt: gun(1) })
  })
  test('yanlış cevap başa alır', () => {
    expect(tekrarTakvimi({ box: 4, dueAt: gun(9) }, false, simdi)).toEqual({ box: 0, dueAt: gun(1) })
  })
})
