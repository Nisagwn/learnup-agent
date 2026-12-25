/** İstek kaydında oturum anahtarı ve çerez görünmez. Gerçek logger ayrı süreçte koşar: diğer testler onu taklit ediyor. */
import { expect, test } from 'bun:test'

const KOD = `
const express = (await import('express')).default
const { pinoHttp } = await import('pino-http')
const { logger } = await import('./src/utils/logger.js')
const app = express()
app.use(pinoHttp({ logger }))
app.get('/', (_q, r) => { r.setHeader('Set-Cookie', 'oturum=GIZLI_SETCEREZ'); r.json({}) })
const s = app.listen(0, async () => {
  await fetch('http://127.0.0.1:' + s.address().port + '/', { headers: { Authorization: 'Bearer GIZLI_ANAHTAR', Cookie: 'a=GIZLI_CEREZ' } })
  setTimeout(() => process.exit(0), 50)
})`

test('Authorization ve çerez kayda düz yazılmaz', async () => {
  const p = Bun.spawn([process.execPath, '-e', KOD], {
    cwd: new URL('../..', import.meta.url).pathname,
    env: { ...process.env, SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'x', OPENROUTER_API_KEY: 'x' },
    stdout: 'pipe', stderr: 'pipe',
  })
  const cikti = await new Response(p.stdout).text()
  expect(cikti).toContain('request completed')
  expect(cikti).toContain('"authorization":"[gizli]"')
  expect(cikti).not.toContain('GIZLI_')
})
