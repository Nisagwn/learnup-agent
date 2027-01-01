/** Ödev gönderimi: veritabanı arızası öğrenciye 0 puan yazmaz, tek gönderim hakkını yakmaz. */
import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import express from 'express'
import type { AddressInfo } from 'node:net'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t) } }))
const { assignmentsRouter } = await import('./assignments.routes.js')
const { errorHandler } = await import('../middleware/error.js')

const U = '11111111-1111-4111-8111-111111111111', O = '22222222-2222-4222-8222-222222222222'
const ODEV = '33333333-3333-4333-8333-333333333333', SET = '44444444-4444-4444-8444-444444444444'
const S = '55555555-5555-4555-8555-555555555555'

const app = express()
app.use(express.json())
app.use((req, _res, next) => { req.userId = U; next() })
app.use(assignmentsRouter)
app.use(errorHandler)
const sunucu = app.listen(0)
afterAll(() => { sunucu.close() })
const gonder = async (yol: string, govde: unknown) => {
  const r = await fetch(`http://127.0.0.1:${(sunucu.address() as AddressInfo).port}${yol}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde),
  })
  return { kod: r.status, govde: await r.json() as Record<string, unknown> }
}
const cevap = [{ questionId: S, selectedIndex: 1 }]

beforeEach(() => {
  db = sahteDb()
  db.tablolar.profiles = [{ id: U, teacher_id: O }]
  db.tablolar.assignments = [{ id: ODEV, teacher_id: O, status: 'active', question_ids: [S] }]
  db.tablolar.targeted_assignments = [{ id: SET, student_id: U, status: 'pending', question_ids: [S] }]
  db.tablolar.questions = [{ id: S, options: ['a', 'b'], correct_answer: 'b' }]
})

test('doğru cevap puanlanır ve yazılır', async () => {
  const r = await gonder('/submit', { assignmentId: ODEV, answers: cevap })
  expect(r.kod).toBe(200)
  expect(r.govde).toMatchObject({ score: 1, maxScore: 1 })
  expect(db.tablolar.assignment_submissions).toHaveLength(1)
})

for (const [ad, yol, govde] of [
  ['sınıf ödevi', '/submit', { assignmentId: ODEV, answers: cevap }],
  ['hedefli set', '/targeted/submit', { targetedAssignmentId: SET, answers: cevap }],
] as const) {
  test(`${ad}: sorular okunamazsa hiçbir şey yazılmaz`, async () => {
    db.bozuk.add('questions')
    expect((await gonder(yol, govde)).kod).toBeGreaterThanOrEqual(500)
    expect(db.yazimlar).toEqual([])
  })
  test(`${ad}: sorular boş dönerse 503 ve anlaşılır mesaj`, async () => {
    db.tablolar.questions = []
    const r = await gonder(yol, govde)
    expect(r.kod).toBe(503)
    expect(String(r.govde.message)).toContain('yeniden dene')
    expect(db.yazimlar).toEqual([])
  })
}

test('ödev tablosu okunamazsa "ödev yok" denmez', async () => {
  db.bozuk.add('assignments')
  expect((await gonder('/submit', { assignmentId: ODEV, answers: cevap })).kod).toBe(500)
})
