import { describe, expect, test } from 'bun:test'
import { calismaGunleri, dagit, isDurumu, karistir, turArasi, type Konu } from './secim-plan.js'

const konu = (i: number): Konu => ({ konuId: i, ad: `K${i}`, subject: ['Matematik', 'Türkçe', 'Fizik'][i % 3], soru: 6, kind: 'yeni' })
const konular = (n: number) => Array.from({ length: n }, (_, i) => konu(i + 1))
const gunler = (n: number) => Array.from({ length: n }, (_, i) => `g${i}`)

describe('konu seçerek plan', () => {
  for (const [k, g] of [[1, 1], [3, 2], [8, 7], [10, 10], [40, 30], [130, 90], [2, 60]]) {
    test(`${k} konu ${g} güne: her konu bir kez ilk tur, sığarsa sonra ikinci tur`, () => {
      const p = dagit({ ilkler: konular(k), sadeceIkinci: [], gunler: gunler(g), ara: 5 })
      for (const x of konular(k)) {
        const ilk = p.flatMap((d, i) => d.filter((s) => s.konu.konuId === x.konuId && s.tur === 1).map(() => i))
        const iki = p.flatMap((d, i) => d.filter((s) => s.konu.konuId === x.konuId && s.tur === 2).map(() => i))
        expect(ilk).toHaveLength(1)
        expect(iki.length).toBe(g === 1 ? 0 : 1)
        if (iki.length) expect(iki[0]).toBeGreaterThan(ilk[0])
      }
      // yük dengeli: en dolu gün ortalamanın iki katını birkaç işten fazla aşmaz
      if (g > 1) expect(Math.max(...p.map((d) => d.length))).toBeLessThanOrEqual(Math.ceil((2 * k) / g) * 2 + 1)
    })
  }
  test('son gün ve yedinci gün yeni konu konmaz', () => {
    const p = dagit({ ilkler: konular(30), sadeceIkinci: [], gunler: gunler(20), ara: 5 })
    for (const i of [6, 13, 19]) expect(p[i].some((s) => s.tur === 1)).toBe(false)
  })
  test('dersler karışır, ders içi sıra bozulmaz', () => {
    const s = karistir([1, 4, 7, 2, 3].map(konu)).map((k) => k.konuId)
    expect(s).toEqual([1, 2, 3, 4, 7])
  })
  test('çalışılmayan günler atlanır', () => {
    expect(calismaGunleri('2026-12-25', '2026-12-31', [0, 6])).toEqual(['2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'])
  })
  test('iki tur arası sınav yaklaştıkça kısalır', () => { expect([200, 60, 5].map(turArasi)).toEqual([14, 6, 2]) })
  test('ilk tur bitmeden ikinci sayılmaz; erken çözülen de sayılır', () => {
    const c = (gun: string, soru: string) => ({ konuId: 1, gun, soru })
    const s = isDurumu(2, 1, [c('d1', 'a'), c('d1', 'a'), c('d2', 'b'), c('d3', 'a')], {})
    expect(s[1]).toEqual({ cozulen: 2, bitti: true })
    expect(s[2]).toEqual({ cozulen: 1, bitti: false })
  })
  test('sorusu olmayan konu yalnız beyanla biter', () => {
    expect(isDurumu(0, 1, [], {})[1].bitti).toBe(false)
    expect(isDurumu(0, 1, [], { '1:1': 'x' })[1].bitti).toBe(true)
  })
})
