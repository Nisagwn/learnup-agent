/** Koç sohbeti: güvenlik yanıtı modelden, kayıttan ve görevden bağımsız; uzunluk sınırı ve veri ayarı. */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

const redisVeri = new Map<string, string>()
const pencere: string[] = []
const yazilan: [string, unknown][] = []
const modelCagrilari: Record<string, unknown>[] = []
const kayitlar: unknown[] = []
/** Sahte modelin yazacağı parça sayısı; `uretilen` gerçekte kaçını yazdığı. */
let uzunluk = 1, uretilen = 0, akisKapandi = false

const sahteRedis = {
  get: async (k: string) => redisVeri.get(k) ?? null,
  set: async (k: string, v: string) => { redisVeri.set(k, v); return 'OK' },
  lrange: async () => [...pencere],
  multi: () => {
    const m = { lpush: (_k: string, v: string) => { pencere.unshift(v); return m }, ltrim: () => m, expire: () => m, exec: async () => [] }
    return m
  },
}
mock.module('../clients/redis.js', () => ({
  redis: null, redisBlocking: null, redisLimiter: null, redisSession: null,
  redisTry: async (fn: (r: unknown) => Promise<unknown>, yedek: unknown) => { try { return await fn(sahteRedis) } catch { return yedek } },
  redisSessionTry: async (_f: unknown, yedek: unknown) => yedek,
  redisReady: async () => false, requireRedis: () => { throw new Error('test: redis yok') },
  pingRedis: async () => 'disabled', pingSessionRedis: async () => 'disabled',
}))
mock.module('../clients/supabase.js', () => {
  const sorgu = (tablo: string) => {
    const s: Record<string, unknown> = {}
    for (const ad of ['select', 'eq', 'in', 'order', 'limit']) s[ad] = () => s
    s.insert = (v: unknown) => { yazilan.push([tablo, v]); return s }
    s.maybeSingle = async () => ({ data: null, error: null })
    s.then = (ok: (v: unknown) => void) => ok({ data: [], error: null })
    return s
  }
  return { supabase: { from: sorgu, rpc: async () => ({ data: [], error: null }) } }
})
mock.module('../clients/openrouter.js', () => ({
  openrouter: {
    embeddings: { create: async (g: Record<string, unknown>) => { modelCagrilari.push({ ...g, tur: 'embed' }); return { data: [{ embedding: new Array(768).fill(0) }] } } },
    chat: { completions: { create: async (g: Record<string, unknown>) => {
      modelCagrilari.push({ ...g, tur: 'sohbet' })
      return (async function* () {
        try {
          for (let i = 0; i < uzunluk; i++) {
            if (i) await new Promise((r) => setTimeout(r, 10))
            uretilen++
            yield { choices: [{ delta: { content: 'Tamam.' } }] }
          }
        } finally { akisKapandi = true }
      })()
    } } },
  },
}))
const yaz = (...a: unknown[]) => { kayitlar.push(a) }
mock.module('../utils/logger.js', () => ({ logger: { debug: yaz, info: yaz, warn: yaz, error: yaz } }))

const express = (await import('express')).default
const { chatRouter } = await import('./chat.routes.js')
const { chatGate, runAffect, runNudge } = await import('../agents/nabiz.js')
const { KRIZ_YANITI, KRIZ_NOTU } = await import('../lib/kriz.js')

const app = express()
app.use(express.json())
app.use((req, _res, next) => { (req as unknown as { userId: string }).userId = 'ogr'; next() })
app.use('/chat', chatRouter)
const sunucu = app.listen(0)
afterAll(() => { sunucu.close() })
const gonder = async (message: string) => {
  const r = await fetch(`http://127.0.0.1:${(sunucu.address() as { port: number }).port}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 's', message }),
  })
  const govde = await r.text()
  const olaylar = [...govde.matchAll(/^event: (.*)\ndata: (.*)$/gm)].map((m) => [m[1], JSON.parse(m[2]!)] as [string, unknown])
  return { kod: r.status, govde, olaylar }
}

beforeEach(() => {
  redisVeri.clear(); pencere.length = 0; yazilan.length = 0; modelCagrilari.length = 0; kayitlar.length = 0
  uzunluk = 1; uretilen = 0; akisKapandi = false
})

const MESAJ = 'babam beni dövüyor, artık yaşamak istemiyorum'

describe('güvenlik yanıtı', () => {
  test('sabit metin döner, çip yok, model çağrılmaz, metin hiçbir yere yazılmaz', async () => {
    const { kod, olaylar } = await gonder(MESAJ)
    expect(kod).toBe(200)
    expect(olaylar).toEqual([['token', KRIZ_YANITI], ['oneri', []], ['done', 'ok']])
    expect(modelCagrilari).toHaveLength(0)
    expect(yazilan).toHaveLength(0)
    expect(JSON.stringify([kayitlar, pencere, [...redisVeri]])).not.toContain('babam')
    expect(pencere.join()).toContain(KRIZ_NOTU)
  })

  test('uzun mesajda da hata değil güvenlik yanıtı döner', async () => {
    const { kod, olaylar } = await gonder(`${'bugün çok kötü geçti. '.repeat(150)}${MESAJ}`)
    expect(kod).toBe(200)
    expect(olaylar[0]).toEqual(['token', KRIZ_YANITI])
  })

  test('sonraki mesajda çip ve ders butonu araçları kapalı, dürtme görevi doğmaz', async () => {
    await gonder(MESAJ)
    const { olaylar } = await gonder('çok korkuyorum')
    expect(olaylar).toContainEqual(['oneri', []])
    const cagri = modelCagrilari.find((c) => c.tur === 'sohbet')!
    const araclar = (cagri.tools as { function: { name: string } }[]).map((a) => a.function.name)
    expect(araclar).not.toContain('eylem_oner')
    expect(araclar).not.toContain('oneri_ver')
    expect(JSON.stringify(cagri.messages)).not.toContain('babam')
    expect(yazilan.map(([t]) => t)).not.toContain('agent_tasks')
    const gorev = { id: '1', userId: 'ogr', kind: 'affect' as const, payload: { text: 'x' } }
    expect(await runAffect(gorev)).toHaveProperty('skipped')
    expect(await runNudge({ ...gorev, kind: 'nudge' })).toHaveProperty('skipped')
  })

  test('chatGate olağan duygu cümlesini görev yapar, güvenlik cümlesini yapmaz', async () => {
    await chatGate('ogr', 'çok stresliyim')
    expect(yazilan.map(([t]) => t)).toEqual(['agent_tasks'])
    await chatGate('ogr', 'stres yüzünden ölmek istiyorum')
    expect(yazilan).toHaveLength(1)
  })
})

describe('olağan sohbet', () => {
  test('2.000 karakter geçer, fazlası sade hatayla döner ve modele gitmez', async () => {
    expect((await gonder('a'.repeat(2000))).kod).toBe(200)
    modelCagrilari.length = 0
    const r = await gonder('a'.repeat(2001))
    expect(r.kod).toBe(400)
    expect(JSON.parse(r.govde).message).toContain('En fazla 2.000 karakter')
    expect(modelCagrilari).toHaveLength(0)
  })

  test('öğrenci metni taşıyan her çağrı veri toplamayan sağlayıcı ister', async () => {
    await gonder('türevi anlat')
    expect(modelCagrilari.map((c) => c.tur).sort()).toEqual(['embed', 'sohbet'])
    for (const c of modelCagrilari) expect((c.provider as { data_collection?: string }).data_collection).toBe('deny')
  })
})

describe('sohbet akışı', () => {
  test('öğrenci ayrılınca model yazmayı bırakır, yazılan kısım kaydedilir', async () => {
    uzunluk = 500
    const kesici = new AbortController()
    const r = await fetch(`http://127.0.0.1:${(sunucu.address() as { port: number }).port}/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 's', message: 'türev nedir' }), signal: kesici.signal,
    })
    const okuyucu = r.body!.getReader()
    while (uretilen < 3) await okuyucu.read()
    kesici.abort()
    for (let i = 0; i < 100 && !akisKapandi; i++) await new Promise((c) => setTimeout(c, 10))
    expect(akisKapandi).toBe(true)
    expect(uretilen).toBeLessThan(100)
    await new Promise((c) => setTimeout(c, 20))
    expect(JSON.stringify(yazilan)).toContain('Tamam.')
  })

  test('oturum kimliği geçersizse model çağrılmaz', async () => {
    const r = await fetch(`http://127.0.0.1:${(sunucu.address() as { port: number }).port}/chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'a b', message: 'selam' }),
    })
    expect(r.status).toBe(400)
    expect(modelCagrilari).toHaveLength(0)
  })
})
