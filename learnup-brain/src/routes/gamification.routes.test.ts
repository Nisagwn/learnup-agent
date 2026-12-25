/** Günlük durum ve seri dondurma: okunamayan profil yazılmaz, araya giren yazım ezilmez. */
import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t), rpc: (a: string, p: any) => db.rpc(a, p) } }))
mock.module('../utils/logger.js', () => ({ logger: { warn() {}, info() {}, error() {}, debug() {} } }))
const express = (await import('express')).default
const { gamificationRouter } = await import('./gamification.routes.js')
const { errorHandler } = await import('../middleware/error.js')

const app = express()
app.use(express.json())
app.use((req, _res, next) => { req.userId = 'u1'; next() })
app.use(gamificationRouter)
app.use(errorHandler)
const sunucu = app.listen(0)
afterAll(() => { sunucu.close() })
const post = async (yol: string, govde = {}) => {
  const r = await fetch(`http://127.0.0.1:${(sunucu.address() as { port: number }).port}${yol}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
  return { kod: r.status, govde: await r.json() as any }
}
const profil = () => db.tablolar.profiles[0]!

beforeEach(() => {
  db = sahteDb()
  db.tablolar.profiles = [{ id: 'u1', role: 'student', updated_at: 'ilk', gamification: { xp: 100, coins: 40, streak: { count: 9, freezesAvailable: 1 } } }]
})

test('profil okunamazsa üç uç da yazmadan 503 döner', async () => {
  db.bozuk.add('profiles')
  for (const [yol, govde] of [['/daily', {}], ['/quests/claim', { questId: 'g' }], ['/streak/freeze', { consume: true }]] as const) {
    expect((await post(yol, govde)).kod).toBe(503)
  }
  expect(db.yazimlar).toEqual([])
})

test('günlük yenileme, araya giren cevabın XP ve coinini ezmez', async () => {
  db.araya = () => Object.assign(profil(), { updated_at: 'yeni', gamification: { ...profil().gamification, xp: 115, coins: 43 } })
  const r = await post('/daily')
  expect(r.kod).toBe(200)
  expect(profil().gamification).toMatchObject({ xp: 115, coins: 43 })
  expect(profil().gamification.dailyQuests.quests).toHaveLength(3)
})

test('günlük yenileme lig satırındaki puanı ezmez', async () => {
  db.tablolar.league_entries = [{ uid: 'u1', weekly_xp: 70 }]
  await post('/daily')
  expect(db.tablolar.league_entries).toEqual([{ uid: 'u1', weekly_xp: 70 }])
})

test('dondurma günde bir harcanır, XP korunur', async () => {
  db.araya = () => Object.assign(profil(), { updated_at: 'yeni', gamification: { ...profil().gamification, xp: 115 } })
  await post('/streak/freeze', { consume: true })
  const r = await post('/streak/freeze', { consume: true })
  expect(r.govde.streak.freezesAvailable).toBe(0)
  expect(profil().gamification.xp).toBe(115)
  expect((await post('/streak/freeze')).kod).toBe(403)
})
