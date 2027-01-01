/** İstemciden kaynaklanan hatalar 4xx ve anlaşılır mesaj döner; beklenmeyen hata ayrıntı sızdırmaz. */
import { afterAll, expect, test } from 'bun:test'
import express from 'express'
import type { AddressInfo } from 'node:net'
import { errorHandler } from './error.js'

const app = express()
app.use(express.json({ limit: '1kb' }))
app.post('/', (_req, res) => { res.json({ ok: true }) })
app.get('/pg/:kod', (req, _res, next) => next({ code: req.params.kod, message: 'relation "profiles" gizli' }))
app.use(errorHandler)
const sunucu = app.listen(0)
afterAll(() => { sunucu.close() })
const iste = async (yol: string, init?: RequestInit) => {
  const r = await fetch(`http://127.0.0.1:${(sunucu.address() as AddressInfo).port}${yol}`, init)
  return { kod: r.status, govde: await r.json() as { error: string; message: string } }
}
const gonder = (body: string) => iste('/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })

test('bozuk JSON 400, büyük gövde 413 döner', async () => {
  expect(await gonder('{bozuk')).toMatchObject({ kod: 400, govde: { error: 'istek_okunamadi' } })
  const buyuk = await gonder(JSON.stringify({ a: 'x'.repeat(2000) }))
  expect(buyuk).toMatchObject({ kod: 413, govde: { error: 'istek_cok_buyuk' } })
  expect(buyuk.govde.message).toContain('Kısaltıp')
})

test('geçersiz kimlik 400, öteki veritabanı hatası 500; tablo adı sızmaz', async () => {
  expect((await iste('/pg/22P02')).kod).toBe(400)
  const r = await iste('/pg/42P01')
  expect(r.kod).toBe(500)
  expect(JSON.stringify(r.govde)).not.toContain('profiles')
})
