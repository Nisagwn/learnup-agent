import { describe, expect, test } from 'bun:test'
import { haftayiKur, yapilanlar, yeniKonular, type ScoredNode } from './planner.js'

const DERS = ['Matematik', 'Türkçe', 'Fizik']
const konu = (i: number, mEff = 0.2): ScoredNode => ({ nodeId: i, title: `K${i}`, subject: DERS[i % 3], mEff, score: 1 / i, remediation: false })
const yeni = (i: number) => ({ nodeId: 100 + i, title: `Y${i}`, subject: DERS[i % 3] })
const temel = { bugun: '2026-12-25', konular: [1, 2, 3, 4, 5].map((i) => konu(i)), yeniler: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(yeni), srsAdet: 0, hafif: false, sinavaGun: 177, havuz: new Map<number, number>() }

describe('haftalık plan', () => {
  test('hiç çözülmemiş konu her gün yer bulur ve yalnız ona yeni denir', () => {
    const g = haftayiKur(temel)
    expect(g.map((d) => d.day)[6]).toBe('2026-12-31')
    for (const d of g) expect(d.blocks.some((b) => b.kind === 'yeni')).toBe(true)
    for (const b of g.flatMap((d) => d.blocks)) expect(b.kind === 'yeni').toBe(b.kazanim_id > 100)
  })
  test('zayıf konu üç gün sonra bir kez daha gelir, üçüncü kez gelmez', () => {
    const gunler = haftayiKur(temel).flatMap((d, i) => (d.blocks.some((b) => b.kazanim_id === 1) ? [i] : []))
    expect(gunler).toEqual([0, 3])
  })
  test('sınava az kala ve hafif günde yeni konu yok', () => {
    for (const p of [{ sinavaGun: 40 }, { hafif: true }]) expect(haftayiKur({ ...temel, ...p }).flatMap((d) => d.blocks).some((b) => b.kind === 'yeni')).toBe(false)
  })
  test('blok, konudaki soru sayısından fazlasını istemez', () => {
    expect(haftayiKur({ ...temel, havuz: new Map([[1, 2]]) })[0].blocks.find((b) => b.kazanim_id === 1)?.count).toBe(2)
  })
  test('aynı güne başka ders varken aynı dersten iki konu konmaz', () => {
    const b = haftayiKur({ ...temel, konular: [1, 4, 2, 3].map((i) => konu(i)) })[0].blocks.filter((x) => x.kind !== 'yeni')
    expect(new Set(b.map((x) => x.subject)).size).toBe(3)
  })
  test('hiç soru çözülmediyse plan boş tek gündür', () => {
    expect(haftayiKur({ ...temel, konular: [] })).toEqual([{ day: '2026-12-25', blocks: [], tactic_notes: [] }])
  })
  test('yeni konular dersler arasında döner, çözülmüş ve kapsam dışı ders girmez', () => {
    const h = [[1, 'Matematik'], [2, 'Matematik'], [3, 'Türkçe'], [4, 'Mantık'], [5, 'Türkçe']].map(([k, s]) => ({ kazanimId: k as number, title: `x${k}`, subject: s as string }))
    expect(yeniKonular(h, new Set([5]), new Set(['Matematik', 'Türkçe']), (d) => (d === 'Türkçe' ? 2 : 1)).map((k) => k.nodeId)).toEqual([3, 1, 2])
  })
  test('ilerleme öğrencinin gününe göre ve farklı sorularla sayılır', () => {
    const r = (question_id: string, created_at: string) => ({ kazanim_id: 7, question_id, created_at })
    expect(yapilanlar([r('a', '2026-12-25T10:00:00Z'), r('a', '2026-12-25T11:00:00Z'), r('b', '2026-12-25T22:30:00Z')]))
      .toEqual({ '2026-12-25': { 7: 1 }, '2026-12-26': { 7: 1 } })
  })
})
