/** Cevap işleme: yarış, doğrulanamayan cevap, ödev sorusu, okunamayan profil. */
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t), rpc: (a: string, p: any) => db.rpc(a, p) } }))
mock.module('../utils/logger.js', () => ({ logger: { warn() {}, info() {}, error() {}, debug() {} } }))
mock.module('../agents/katip.js', () => ({ markActive: async () => {} }))
mock.module('../agents/atlas.js', () => ({ onAnswer: async () => {} }))
const { processAnswer } = await import('./answers.js')

const O = 'ogrenci'
const profil = () => db.tablolar.profiles[0]!
const cevap = (b = {}) => processAnswer(O, { questionId: 's1', selectedOption: 'C', ...b })

beforeEach(() => {
  db = sahteDb()
  db.tablolar = {
    profiles: [{ id: O, role: 'student', name: 'Ada', gamification: { coinDevri: true, coins: 10, xp: 50 }, unlocked_badges: {} }],
    cevaplanabilir_sorular: ['s1', 's2', 's3'].map((id) => ({ id, correct_option: 'C', solution: 'çözüm', kazanim_id: null, subject: 'Matematik', difficulty: 'orta' })),
  }
})

describe('yarış', () => {
  test('aynı cevabın 20 paralel gönderimi bir kez ödüllenir', async () => {
    const r = await Promise.all(Array.from({ length: 20 }, () => cevap()))
    expect(profil().gamification).toMatchObject({ coins: 13, xp: 65, totalSolved: 1, correctAnswers: 1 })
    expect(r.filter((x) => x.coinGained > 0)).toHaveLength(1)
    expect(db.tablolar.user_logs).toHaveLength(20)
  })
  test('farklı soruların paralel cevapları birbirini ezmez', async () => {
    await Promise.all(['s1', 's2', 's3'].map((questionId) => cevap({ questionId })))
    expect(profil().gamification).toMatchObject({ coins: 19, xp: 95, totalSolved: 3 })
  })
  test('araya giren alışveriş ve görev ödülü geri sarılmaz', async () => {
    db.araya = () => { profil().gamification = { ...profil().gamification, coins: 0, xp: 80, claimed: true } }
    await cevap()
    expect(profil().gamification).toMatchObject({ coins: 3, xp: 95, claimed: true })
  })
  test('0046 basılmamışsa eski yoldan yazar', async () => {
    db.yok.add('record_answer_kilitli')
    await cevap()
    expect(db.yazimlar).toContain('record_answer_coin')
    expect(profil().gamification).toMatchObject({ coins: 13, xp: 65 })
  })
})

test('aynı sorunun başka yazılmış kimliği yeni soru sayılmaz', async () => {
  // Postgres büyük harfli uuid'yi de bulur; kayda sorunun kendi kimliği geçmeli.
  db.tablolar.cevaplanabilir_sorular = [{ ...db.tablolar.cevaplanabilir_sorular[0], id: 'S1' }]
  const asil = db.from.bind(db)
  db.from = (t) => {
    const s = asil(t)
    if (t === 'cevaplanabilir_sorular') s.then = (ok: any) => ok({ data: { id: 's1', correct_option: 'C' }, error: null })
    return s
  }
  await cevap({ questionId: 'S1' })
  expect(db.tablolar.user_logs[0]!.question_id).toBe('s1')
})

test('doğrulanamayan cevap doğru sayılmaz, seriyi ilerletmez', async () => {
  for (const questionId of [null, 'uydurma']) {
    const r = await cevap({ questionId, isCorrect: true })
    expect(r).toMatchObject({ isCorrect: null, xpGained: 0, coinGained: 0, streak: { count: 0 } })
  }
  expect(db.tablolar.user_logs.map((l) => l.is_correct)).toEqual([null, null])
})

test('profil okunamazsa hiçbir şey yazılmaz', async () => {
  db.bozuk.add('profiles')
  await expect(cevap()).rejects.toMatchObject({ status: 503, code: 'profil_okunamadi' })
  db.bozuk.clear(); db.tablolar.profiles = []
  await expect(cevap()).rejects.toMatchObject({ status: 503 })
  expect(db.yazimlar).toEqual([])
})

describe('ödev sorusu', () => {
  const odev = { id: 'o1', status: 'active', due_date: null as string | null, question_ids: ['q1'] }
  const cevapla = () => cevap({ questionId: 'q1', selectedOption: 'B' })
  beforeEach(() => {
    db.tablolar.questions = [{ id: 'q1', options: ['3', '4'], correct_answer: '4', explanation: 'toplama' }]
  })
  test('teslim edilmemiş açık ödevin sorusu cevap anahtarı vermez', async () => {
    db.tablolar.assignments = [odev]
    await expect(cevapla()).rejects.toMatchObject({ status: 409, code: 'odev_sorusu' })
    expect(db.yazimlar).toEqual([])
  })
  test('tamamlanmamış hedefli set de aynı', async () => {
    db.tablolar.targeted_assignments = [{ id: 'h1', student_id: O, status: 'draft', question_ids: ['q1'] }]
    await expect(cevapla()).rejects.toMatchObject({ status: 409 })
  })
  test('teslimden ya da son tarihten sonra çözülebilir', async () => {
    db.tablolar.assignments = [odev]
    db.tablolar.assignment_submissions = [{ assignment_id: 'o1', student_id: O }]
    expect(await cevapla()).toMatchObject({ isCorrect: true, correctOption: 'B' })
    db.tablolar.assignment_submissions = []
    db.tablolar.assignments = [{ ...odev, due_date: '2020-01-01T00:00:00Z' }]
    expect(await cevapla()).toMatchObject({ isCorrect: true })
  })
})
