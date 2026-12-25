import { beforeEach, expect, test } from 'bun:test'
import { devamYaz, yarimKalan } from './devam'
import { odevCevapOku, odevCevapYaz } from './odevCevap'
import type { HavuzSoru } from './types'

const kutu = new Map<string, string>()
globalThis.localStorage = {
  getItem: (k: string) => kutu.get(k) ?? null, setItem: (k: string, v: string) => void kutu.set(k, v), removeItem: (k: string) => void kutu.delete(k),
} as unknown as Storage
beforeEach(() => kutu.clear())

const sorular = ['a', 'b', 'c'].map((id) => ({ id }) as unknown as HavuzSoru)
const ilerleme = { dogru: 1, toplam: 2, xp: 10, coin: 2, dokum: [], yanlislar: [] }

test('set ilk cevaplanmamış sorudan ve eski sonuçla sürer', () => {
  devamYaz('k1', { source: 'ai' }, sorular, 0, ilerleme)
  expect(yarimKalan('k1')).toBeNull()
  devamYaz('k1', { source: 'ai' }, sorular, 2, ilerleme)
  expect(yarimKalan('k1')).toMatchObject({ source: 'ai', startIndex: 2, questions: sorular, ilerleme })
  expect(yarimKalan('baska')).toBeNull()
})
test('son soru cevaplanınca kayıt silinir', () => {
  devamYaz('k1', { source: 'ai' }, sorular, 2, ilerleme)
  devamYaz('k1', { source: 'ai' }, sorular, 3, ilerleme)
  expect(kutu.size).toBe(0)
})
test('ödev cevapları kişiye ve ödeve özel', () => {
  odevCevapYaz('u1', 'sinif-1', { a: 0 })
  expect(odevCevapOku('u1', 'sinif-1')).toEqual({ a: 0 })
  expect(odevCevapOku('u2', 'sinif-1')).toEqual({})
  expect(odevCevapOku('u1', 'hedefli-1')).toEqual({})
  odevCevapYaz('u1', 'sinif-1', null)
  expect(odevCevapOku('u1', 'sinif-1')).toEqual({})
})
