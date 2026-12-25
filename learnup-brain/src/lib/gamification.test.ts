import { expect, test } from 'bun:test'
import { ensureGamification, getWeekId } from './gamification.js'

test('lig haftası İstanbul saatiyle pazartesi 00.00 da başlar', () => {
  expect(getWeekId(new Date('2026-12-20T20:59:00Z'))).toBe('2026-W51')   // pazar 23.59
  expect(getWeekId(new Date('2026-12-20T21:00:00Z'))).toBe('2026-W52')   // pazartesi 00.00, UTC'de hâlâ pazar
  expect(getWeekId(new Date('2027-01-03T20:59:00Z'))).toBe('2026-W53')   // ISO yıl sınırı
  expect(getWeekId(new Date('2027-01-03T21:00:00Z'))).toBe('2027-W01')
})

test('okunan ham profil değişmez (yazım kilidi onunla karşılaştırır)', () => {
  const ham = { subjects: { fizik: { solved: 1 } }, streak: { freezeUsedDates: [] } }
  const g = ensureGamification(ham, '2026-12-25', '2026-W52')
  g.subjects.fizik!.solved = 9
  g.streak.freezeUsedDates.push('2026-12-25')
  expect(ham).toEqual({ subjects: { fizik: { solved: 1 } }, streak: { freezeUsedDates: [] } })
})
