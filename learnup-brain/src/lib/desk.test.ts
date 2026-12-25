import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

const db = sahteDb()
const redis = new Map<string, string>()
mock.module('../clients/supabase.js', () => ({ supabase: db }))
mock.module('../clients/redis.js', () => ({
  redis: null,
  redisTry: async (f: (r: unknown) => unknown, yedek: unknown) => {
    const r = { get: (k: string) => redis.get(k) ?? null, set: (k: string, v: string) => { redis.set(k, v) }, del: (k: string) => redis.delete(k), lrange: () => [] }
    try { return await f(r) } catch { return yedek }
  },
}))
mock.module('./generation.js', () => ({ buildStudentContext: async () => 'canlı bağlam' }))
const { composeDesk, cozumOzeti } = await import('./desk.js')

describe('koçun gördüğü öğrenci', () => {
  beforeEach(() => { redis.clear(); db.tablolar = {}; db.bozuk.clear() })

  test('çözümler ders ders, taze okunur', async () => {
    db.tablolar.user_logs = [
      { student_id: 'a', subject: 'Matematik', is_correct: false },
      { student_id: 'a', subject: 'Coğrafya', is_correct: true },
      { student_id: 'a', subject: 'Coğrafya', is_correct: true },
      { student_id: 'a', subject: 'Fizik', is_correct: null },
      { student_id: 'b', subject: 'Tarih', is_correct: true },
    ]
    const o = await cozumOzeti('a')
    expect(o).toContain('Matematik: 1 soruda 0 doğru')
    expect(o).toContain('Coğrafya: 2 soruda 2 doğru')
    expect(o).not.toContain('Fizik')
    expect(o).not.toContain('Tarih')
  })
  test('okunamazsa "çözmedi" denmez', async () => {
    db.bozuk.add('user_logs')
    expect(await cozumOzeti('a')).toBe('')
  })
  test('uzman notu yokken canlı bağlam saklanmaz', async () => {
    expect(await composeDesk('a')).toBe('canlı bağlam')
    expect(redis.size).toBe(0)
  })
})
