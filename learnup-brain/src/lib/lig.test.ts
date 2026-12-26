/** Hafta dönünce lig: ilk sıralar yükselir, son sıralar düşer, hiç çalışmayan yükselmez. */
import { beforeEach, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t) } }))
const { guncelGamification } = await import('./lig.js')
const { resolveTierWeek } = await import('./gamification.js')

const ham = (tier: string, weekId = '2026-W51') => ({ league: { tier, weekId, weeklyXP: 90 } })
const lig = async (uid: string, h: unknown) => (await guncelGamification(uid, h, '2026-12-22', '2026-W52')).league
const tablo = (tier: string, xp: number[]) => xp.map((x, i) => ({ week_id: '2026-W51', uid: `u${i}`, tier, weekly_xp: x, role: 'student' }))

beforeEach(() => { db = sahteDb() })

test('ilk sıradaki yükselir, sondaki düşer, haftalık XP sıfırlanır', async () => {
  db.tablolar.league_entries = tablo('silver', [90, 60, 40, 10])
  expect(await lig('u0', ham('silver'))).toEqual({ tier: 'gold', weekId: '2026-W52', weeklyXP: 0 })
  expect((await lig('u3', ham('silver'))).tier).toBe('bronze')
  expect((await lig('u2', ham('silver'))).tier).toBe('silver')
})

test('hafta aynıysa tablo okunmaz, lig ve XP durur', async () => {
  db.bozuk.add('league_entries')
  expect(await lig('u0', ham('gold', '2026-W52'))).toEqual({ tier: 'gold', weekId: '2026-W52', weeklyXP: 90 })
})

test('tablo okunamazsa hafta dönmez: hak edilen yükselme kaybolmasın', async () => {
  db.bozuk.add('league_entries')
  await expect(lig('u0', ham('silver'))).rejects.toBeDefined()
})

test('ligde tek başına kalan düşmez, hiç XP kazanmayan yükselmez', () => {
  expect(resolveTierWeek([{ uid: 'a', weekly_xp: 0 }], 'gold')[0]!.newTier).toBe('gold')
  expect(resolveTierWeek([{ uid: 'a', weekly_xp: 0 }, { uid: 'b', weekly_xp: 0 }], 'bronze').map((s) => s.outcome)).toEqual(['stay', 'stay'])
})
