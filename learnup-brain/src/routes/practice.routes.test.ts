/** Antrenman seçimi (çözülmemiş, komşu zorluk, dürüst bitiş), ipucu sınırı ve Konular çözüm sayısı. */
import { afterAll, beforeEach, describe, expect, mock, test } from 'bun:test'

type Satir = Record<string, unknown>
let tablolar: Record<string, Satir[]> = {}
let modelCagrisi = 0
let eklenen: [string, Satir][] = []

// Bellek içi tablo: süzgeçler gerçekten uygulanır, PostgREST gibi en çok 1000 satır döner.
function sorgu(tablo: string) {
  const suzgec: ((s: Satir) => boolean)[] = []
  let bas = 0, son = 999
  // cevaplanabilir_sorular bir görünümdür: AI havuzunu da içerir.
  const kaynak = tablo === 'cevaplanabilir_sorular' ? 'yks_ai_questions' : tablo
  const satirlar = () => (tablolar[kaynak] ?? []).filter((s) => suzgec.every((f) => f(s)))
  const s = {
    select: () => s, order: () => s, insert: (v: Satir) => { eklenen.push([tablo, v]); return s }, upsert: () => s,
    eq: (k: string, v: unknown) => { suzgec.push((r) => r[k] === v); return s },
    neq: (k: string, v: unknown) => { suzgec.push((r) => r[k] !== v); return s },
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

beforeEach(() => { tablolar = {}; modelCagrisi = 0; eklenen = []; kimlik = 'ogr' })

describe('POST /practice/next', () => {
  test('çözülmüş soruyu değil çözülmemişi verir', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta'), soru('b', 'orta'), soru('c', 'orta')]
    tablolar.user_logs = [cozdu('a'), cozdu('b')]
    for (let i = 0; i < 10; i++) expect((await sonraki()).nextQuestion?.id).toBe('c')
  })

  test('zor yoksa ortadan verir, seviye gerçek zorluğu gösterir, canlı üretim beklenmez', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta'), soru('b', 'kolay'), soru('x', 'orta')]
    const r = await sonraki({ isCorrect: true, givenAnswer: '1', difficulty: 2, questionId: 'x' })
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
    tablolar.yks_ai_questions = [soru('a', 'kolay'), soru('x', 'kolay')]
    // istemci "doğru" dese de cevap yanlış: sayılmayan istek modele gitmez
    for (let i = 0; i < 15; i++) await sonraki({ isCorrect: true, questionText: 'S', questionId: 'x', givenAnswer: '2' })
    expect(modelCagrisi).toBe(0)
    let ipucu = 0
    for (let i = 0; i < 12; i++) {
      const r = await sonraki({ isCorrect: false, questionText: 'S', questionId: 'x', givenAnswer: '2' })
      expect(r.nextQuestion?.id).toBe('a')
      if (r.pedagogicalHint) ipucu++
    }
    expect(ipucu).toBe(10)
    expect(modelCagrisi).toBe(10)
  })
})

describe('cevabın doğruluğu sunucuda', () => {
  const kayit = () => eklenen.filter(([t]) => t === 'user_answers').map(([, v]) => v.is_correct)

  test('istemcinin iddiası yok sayılır: yanlış cevap yanlış, doğru cevap doğru yazılır', async () => {
    tablolar.yks_ai_questions = [soru('x', 'orta')]
    tablolar.questions = [{ id: 'q', category: 'Matematik', verified: true, question_text: 'S', options: ['bir', 'iki'], correct_answer: 'iki' }]
    const r = await sonraki({ isCorrect: true, questionId: 'x', givenAnswer: '2', difficulty: 2 })
    expect(r.stats).toMatchObject({ correctStreak: 0, wrongStreak: 1 })
    await sonraki({ isCorrect: false, questionId: 'x', givenAnswer: '1' })
    await sonraki({ questionId: 'x', givenAnswer: 'A' })
    await sonraki({ isCorrect: false, questionId: 'q', givenAnswer: 'iki' })
    await sonraki({ isCorrect: true, questionId: 'q', givenAnswer: 'bir' })
    expect(kayit()).toEqual([false, true, true, true, false])
  })

  test('hesaplanamayan cevap doğru sayılmaz, kayda ve seriye işlemez', async () => {
    tablolar.yks_ai_questions = [soru('x', 'orta')]
    for (const g of [{ questionId: 'yok', givenAnswer: '1' }, { questionId: 'x', givenAnswer: 'şıklarda yok' }, { questionId: 'x' }, {}]) {
      const r = await sonraki({ isCorrect: true, difficulty: 2, ...g })
      expect(r.stats).toMatchObject({ correctStreak: 0, wrongStreak: 0, currentLevel: 2 })
    }
    expect(kayit()).toEqual([])
  })
})

describe('açık ödev soruları', () => {
  const eski = (id: string): Satir => ({ id, category: 'Matematik', verified: true, question_text: `S ${id}`, options: ['bir', 'iki'], correct_answer: 'iki' })
  const yarin = new Date(Date.now() + 86_400_000).toISOString(), dun = new Date(Date.now() - 86_400_000).toISOString()

  test('hedefli set ve sınıf ödevi soruları iki havuzdan da gelmez', async () => {
    tablolar.yks_ai_questions = [soru('a', 'orta')]
    tablolar.questions = [eski('q1'), eski('q2'), eski('q3')]
    tablolar.targeted_assignments = [{ id: 't', student_id: 'ogr', status: 'pending', question_ids: ['a', 'q1'] }]
    tablolar.assignments = [{ id: 'o', status: 'active', due_date: yarin, question_ids: ['q2'] }]
    for (let i = 0; i < 10; i++) expect((await sonraki()).nextQuestion?.id).toBe('q3')
    tablolar.questions.pop()
    expect((await sonraki()).nextQuestion).toBeNull()
  })

  test('teslim edilen, süresi geçen, kapalı ya da başkasına ait ödev soruyu engellemez', async () => {
    const verilir = async () => expect((await sonraki()).nextQuestion?.id).toBe('q1')
    tablolar.questions = [eski('q1')]
    tablolar.targeted_assignments = [
      { id: 't1', student_id: 'ogr', status: 'completed', question_ids: ['q1'] },
      { id: 't2', student_id: 'baskasi', status: 'pending', question_ids: ['q1'] },
    ]
    tablolar.assignments = [
      { id: 'o1', status: 'active', due_date: dun, question_ids: ['q1'] },
      { id: 'o2', status: 'closed', due_date: null, question_ids: ['q1'] },
    ]
    await verilir()
    tablolar.assignments.push({ id: 'o3', status: 'active', due_date: null, question_ids: ['q1'] })
    expect((await sonraki()).nextQuestion).toBeNull()
    tablolar.assignment_submissions = [{ assignment_id: 'o3', student_id: 'ogr' }]
    await verilir()
  })

  test('ödev sorusunun doğruluğu bu uçtan yoklanamaz', async () => {
    tablolar.questions = [eski('q1')]
    tablolar.assignments = [{ id: 'o', status: 'active', due_date: null, question_ids: ['q1'] }]
    const cevap = (givenAnswer: string) => sonraki({ isCorrect: false, questionText: 'S', questionId: 'q1', givenAnswer, difficulty: 2 })
    expect(await cevap('iki')).toEqual(await cevap('bir'))
    expect(eklenen.filter(([t]) => t === 'user_answers')).toHaveLength(0)
    expect(modelCagrisi).toBe(0)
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
