import { expect, test } from 'bun:test'
import { dengeliSec } from './dengeli-sec.js'

const havuz = [
  ...Array.from({ length: 24 }, (_, i) => ({ id: `m${i}`, subject: 'Matematik' })),
  ...['Türkçe', 'Fizik', 'Tarih'].flatMap((d) => [0, 1, 2].map((i) => ({ id: `${d}${i}`, subject: d }))),
]

test('sorular derslere dengeli dağılır, tekrar etmez', () => {
  const s = dengeliSec(havuz, 10)
  expect(new Set(s).size).toBe(10)
  expect(s.filter((x) => x.startsWith('m')).length).toBeLessThanOrEqual(3)
})

test('havuz küçükse olanı verir, boşsa boş döner', () => {
  expect(dengeliSec(havuz.slice(-2), 10).length).toBe(2)
  expect(dengeliSec([], 10)).toEqual([])
})
