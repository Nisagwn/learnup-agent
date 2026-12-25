/** Antrenman seçimi (çözülmemiş, komşu zorluk, dürüst bitiş), ipucu sınırı ve Konular çözüm sayısı. */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

type Satir = Record<string, unknown>
let tablolar: Record<string, Satir[]> = {}
let modelCagrisi = 0

// Bellek içi tablo: süzgeçler gerçekten uygulanır, PostgREST gibi en çok 1000 satır döner.
function sorgu(tablo: string) {
  const suzgec: ((s: Satir) => boolean)[] = []
  let bas = 0, son = 999
  const satirlar = () => (tablolar[tablo] ?? []).filter((s) => suzgec.every((f) => f(s)))
  const s = {
    select: () => s, order: () => s, insert: () => s, upsert: () => s,
    eq: (k: string, v: unknown) => { suzgec.push((r) => r[k] === v); return s },
    in: (k: string, v: unknown[]) => { suzgec.push((r) => v.includes(r[k])); return s },
    not: (k: string) => { suzgec.push((r) => r[k] != null); return s },
    limit: (n: number) => { son = Math.min(son, n - 1); return s },
    range: (a: number, b: number) => { bas = a; son = Math.min(b, a + 999); return s },
    single: async () => ({ data: satirlar()[0] ?? null, error: null }),
    maybeSingle: async () => ({ data: satirlar()[0] ?? null, error: null }),
    then: (ok: (v: unknown) => void) => ok({ data: satirlar().slice(bas, son + 1), count: satirlar().length, error: null }),
  }
  return s
}
mock.module('../clients/supabase.js', () => ({ supabase: { from: sorgu, rpc: async () => ({ data: [], error: null }) } }))
mock.module('../clients/redis.js', () => ({
  redis: null, redisBlocking: null, redisLimiter: null, redisSession: null,
  redisTry: async (_f: unknown, yedek: unknown) => yedek, redisSessionTry: async (_f: unknown, yedek: unknown) => yedek,
  redisReady: async () => false, requireRedis: () => { throw new Error('test: redis yok') },
  pingRedis: async () => 'disabled', pingSessionRedis: async () => 'disabled',
}))
mock.module('../clients/openrouter.js', () => ({
  openrouter: {
    embeddings: { create: async () => { modelCagrisi++; return { data: [{ embedding: new Array(768).fill(0) }] } } },
    chat: { completions: { create: async () => { modelCagrisi++; return { choices: [{ message: { content: 'İpucu.' } }] } } } },
  },
}))
mock.module('../utils/logger.js', () => ({ logger: { debug() {}, info() {}, warn() {}, error() {} } }))

const express = (await import('express')).default
const { practiceRouter } = await import('./practice.routes.js')
const { aiQuestionsRouter } = await import('./aiquestions.routes.js')
let kimlik = 'ogr'
const app = express()
app.use(express.json())
app.use((req, _res, next) => { (req as unknown as { userId: string }).userId = kimlik; next() })
app.use('/practice', practiceRouter)
app.use('/ai', aiQuestionsRouter)
const sunucu = app.listen(0)
afterAll(() => { sunucu.close() })
const taban = () => `http://127.0.0.1:${(sunucu.address() as { port: number }).port}`
const sonraki = async (govde: unknown = {}) => {
  const r = await fetch(`${taban()}/practice/next`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
  expect(r.status).toBe(200)
  return await r.json() as { nextQuestion: { id: string; difficulty: string; options: string[] } | null; stats: { currentLevel: number }; bitis: string | null; pedagogicalHint: string | null }
}

const soru = (id: string, difficulty: string, ek: Satir = {}): Satir => ({
  id, difficulty, subject: 'Matematik', kazanim_id: 1, topic: 'Sayılar', question_text: `Soru ${id}`,
  options: { A: '1', B: '2', C: '3', D: '4', E: '5' }, correct_option: 'A', verified: true, karantina: false, ...ek,
})
const cozdu = (question_id: string, ek: Satir = {}): Satir => ({ student_id: 'ogr', question_id, is_correct: true, is_skipped: false, ...ek })

beforeEach(() => { tablolar = {}; modelCagrisi = 0; kimlik = 'ogr' })

describe('POST /practice/next', () => {
  test('çözülmüş soruyu değil çözülmemişi verir', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta'), soru('b', 'orta'), soru('c', 'orta')]
    tablolar.user_logs = [cozdu('a'), cozdu('b')]
    for (let i = 0; i < 10; i++) expect((await sonraki()).nextQuestion?.id).toBe('c')
  })

  test('zor yoksa ortadan verir, seviye gerçek zorluğu gösterir, canlı üretim beklenmez', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta'), soru('b', 'kolay')]
    const r = await sonraki({ isCorrect: true, difficulty: 2, questionId: 'x' })
    expect(r.nextQuestion?.difficulty).toBe('orta')
    expect(r.nextQuestion?.options).toEqual(['1', '2', '3', '4', '5'])
    expect(r.stats.currentLevel).toBe(2)
    expect(modelCagrisi).toBe(0)
  })

  test('doğru şık ve denetlenmemiş/karantinadaki soru sızmaz', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta', { verified: false }), soru('b', 'orta', { karantina: true }), soru('c', 'orta')]
    const r = await sonraki()
    expect(r.nextQuestion?.id).toBe('c')
    expect(JSON.stringify(r)).not.toContain('correct_option')
  })

  test('gerçekten bittiyse nedenini söyler, üretim başlatmaz', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta')]
    tablolar.user_logs = [cozdu('a')]
    const r = await sonraki()
    expect(r.nextQuestion).toBeNull()
    expect(r.bitis).toContain('hepsini çözdün')
    expect((await sonraki({ subject: 'Fizik' })).bitis).toContain('henüz')
    expect(modelCagrisi).toBe(0)
  })

  test('ipucu sınırı yalnız yanlış cevapta sayılır ve aşılınca soru gelmeye devam eder', async () => {
    kimlik = 'ipucu-ogr'
    tablolar.yks_ai_questions = [soru('a', 'kolay')]
    for (let i = 0; i < 15; i++) await sonraki({ isCorrect: true, questionText: 'S' })
    expect(modelCagrisi).toBe(0)
    let ipucu = 0
    for (let i = 0; i < 12; i++) {
      const r = await sonraki({ isCorrect: false, questionText: 'S' })
      expect(r.nextQuestion?.id).toBe('a')
      if (r.pedagogicalHint) ipucu++
    }
    expect(ipucu).toBe(10)
    expect(modelCagrisi).toBe(10)
  })
})

describe('GET /questions/ai/konular çözüm sayısı', () => {
  test('bütün çözümler user_logs\'tan, aynı soru bir kez, atlanan ve başkası hariç, 1000 satırdan sonrası dahil', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta'), soru('b', 'orta'), soru('c', 'orta'), soru('d', 'orta')]
    tablolar.kazanim_konu = [{ kazanim_id: 1, konu_id: 7 }]
    tablolar.ders_kapsam = [{ subject: 'Matematik', tyt: true, ayt_alanlar: [], sira: 1 }]
    tablolar.konu_havuz = [{ konu_id: 7, subject: 'Matematik', ad: 'Sayılar', sinav: 'TYT', sira: 1, unite: 'Sayılar', unite_sira: 1, soru_sayisi: 4, kolay: 0, orta: 4, zor: 0 }]
    tablolar.user_logs = [
      cozdu('a', { is_correct: false }), ...Array.from({ length: 1200 }, () => cozdu('a')),
      cozdu('b', { is_correct: false }), cozdu('c', { is_skipped: true }), cozdu('d', { student_id: 'baskasi' }),
    ]
    const r = await (await fetch(`${taban()}/ai/konular`)).json() as { dersler: { cozulen: number; dogru: number }[] }
    expect(r.dersler[0]).toMatchObject({ cozulen: 2, dogru: 1 })
  })
})
