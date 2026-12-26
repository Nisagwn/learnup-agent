import { beforeEach, expect, mock, test } from 'bun:test'
import { sahteDb } from '../test/sahte-db.js'

let db = sahteDb()
mock.module('../clients/supabase.js', () => ({ supabase: { from: (t: string) => db.from(t), rpc: (a: string, p: any) => db.rpc(a, p) } }))
const { secimPlaniKur, kalanlariDagit, ilerlemeEkle, planOku, planYaz } = await import('./secim-plan.js')
const { todayISO } = await import('./gamification.js')

const gun = (n: number) => todayISO(new Date(Date.now() + n * 86_400_000))
beforeEach(() => {
  db = sahteDb()
  db.tablolar.konu_havuz = [1, 2, 3, 4].map((i) => ({ konu_id: i, subject: i % 2 ? 'Matematik' : 'Türkçe', ad: `K${i}`, soru_sayisi: i === 4 ? 0 : 2, sinav: 'TYT', sira: i, unite_sira: 1 }))
  db.tablolar.yks_ai_questions = [1, 2, 3].flatMap((i) => ['a', 'b'].map((h) => ({ id: `${i}${h}`, konu_id: i, kazanim_id: null })))
})
const coz = (...idler: string[]) => (db.tablolar.user_logs ??= []).push(...idler.map((question_id) => ({ student_id: 'u1', is_skipped: false, question_id, is_correct: true, created_at: new Date().toISOString() })))

test('seçilen konular süreye dağılır, çözünce ve işaretleyince biter', async () => {
  let plan = await secimPlaniKur('u1', { ad: 'Deneme', konular: [1, 2, 3, 4], gun: 8, bosGunler: [] })
  expect(plan.days).toHaveLength(8)
  expect(plan.days.flatMap((d) => d.blocks)).toHaveLength(8)
  coz('1a', '1b')
  await planYaz('u1', { ...plan, isaretler: { '4:1': 'x' } })
  plan = (await planOku('u1'))!
  const biten = (await ilerlemeEkle('u1', plan)).flatMap((d) => d.blocks).filter((b) => b.bitti).map((b) => b.anahtar)
  expect(biten.sort()).toEqual(['1:1', '4:1'])
})

test('aksayan konular bugünden dağıtılır, biten konu yeniden gelmez, geçmiş durur', async () => {
  const plan = await secimPlaniKur('u1', { ad: 'Deneme', konular: [1, 2, 3], gun: 6, bosGunler: [] })
  // planı üç gün geriye al: ilk günler kaçırıldı
  const geri = { ...plan, days: plan.days.map((d, i) => ({ ...d, day: gun(i - 3) })), inputs: { ...plan.inputs, tarif: { ...(plan.inputs.tarif as object), baslangic: gun(-3), bitis: gun(2) } } }
  coz('1a', '1b')
  const y = await kalanlariDagit('u1', geri as typeof plan)
  expect(y.days.slice(0, 3).map((d) => d.day)).toEqual([gun(-3), gun(-2), gun(-1)])
  const ileri = y.days.slice(3).flatMap((d) => d.blocks)
  expect(ileri.filter((b) => b.tur === 1 && b.konu_id !== 1).map((b) => b.konu_id).sort()).toEqual([2, 3])
  expect(ileri.filter((b) => b.tur === 2).map((b) => b.konu_id).sort()).toEqual([1, 2, 3])
  expect(db.tablolar.roadmaps).toHaveLength(1)
})

test('süreye sığmayan plan yazılmaz', async () => {
  db.tablolar.konu_havuz = Array.from({ length: 20 }, (_, i) => ({ konu_id: i + 1, subject: 'Matematik', ad: `K${i}`, soru_sayisi: 2, sinav: 'TYT', sira: i, unite_sira: 1 }))
  await expect(secimPlaniKur('u1', { ad: 'x', konular: Array.from({ length: 20 }, (_, i) => i + 1), gun: 3, bosGunler: [] })).rejects.toThrow('sığmıyor')
  expect(db.tablolar.roadmaps ?? []).toHaveLength(0)
})
