/** /tests/generate doğru şıkkı ve çözümü öğrenciye göndermez. */
import { afterAll, expect, mock, test } from 'bun:test'

const soru = { id: 's1', soru: '2+2?', siklar: { A: '1', B: '2', C: '3', D: '4', E: '5' }, dogru: 'D', cozum: 'toplama' }
const { cevapsiz } = await import('../lib/test-modes.js')
mock.module('../lib/test-modes.js', () => ({
  cevapsiz, buildMicroTest: async () => [soru], buildMesoTest: async () => [soru],
  buildMacroTest: async () => ({ questions: [soru], timeLimitSec: 60 }),
}))
const express = (await import('express')).default
const { testsRouter } = await import('./tests.routes.js')
const sunucu = express().use(express.json(), testsRouter).listen(0)
afterAll(() => { sunucu.close() })

test.each(['micro', 'meso', 'macro'])('%s', async (mode) => {
  const r = await fetch(`http://127.0.0.1:${(sunucu.address() as { port: number }).port}/generate`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, kazanimId: 1 }) })
  const { questions } = await r.json() as { questions: unknown[] }
  expect(questions).toEqual([{ id: 's1', soru: soru.soru, siklar: soru.siklar }])
})
