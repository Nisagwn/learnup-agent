/** Model bütçesi yalnız model çağırabilen isteklerde azalır: okuma (GET) sayılmaz. */
import { expect, mock, test } from 'bun:test'
mock.module('../clients/redis.js', () => ({
  redis: null, redisBlocking: null, redisLimiter: null, redisSession: null,
  redisTry: async (_f: unknown, yedek: unknown) => yedek, redisSessionTry: async (_f: unknown, yedek: unknown) => yedek,
  redisReady: async () => false, requireRedis: () => { throw new Error('test: redis yok') },
  pingRedis: async () => 'disabled', pingSessionRedis: async () => 'disabled',
}))
const express = (await import('express')).default
const { llmLimiter } = await import('./rateLimit.js')

test('llmLimiter GET isteklerini saymaz, 11. POST sade Türkçe mesajla durur', async () => {
  const app = express()
  app.use((req, _res, next) => { (req as unknown as { userId: string }).userId = 'limit-ogr'; next() })
  app.use(llmLimiter, (_req, res) => { res.json({}) })
  const s = app.listen(0)
  const adres = `http://127.0.0.1:${(s.address() as { port: number }).port}/`
  for (let i = 0; i < 15; i++) expect((await fetch(adres)).status).toBe(200)
  for (let i = 0; i < 10; i++) expect((await fetch(adres, { method: 'POST' })).status).toBe(200)
  const r = await fetch(adres, { method: 'POST' })
  expect(r.status).toBe(429)
  expect((await r.json() as { message: string }).message).toContain('Bir dakika bekleyip')
  s.close()
})
