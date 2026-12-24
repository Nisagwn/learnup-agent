import { expect, test } from 'bun:test'
import { bagla, bol, bulunma, serp, yaziyla } from './gokyuzu'

const K = { x: 10, y: 20, w: 800, h: 600 }

test('bol: alan ağırlıkla orantılı paylaşılır, taşma olmaz', () => {
  const k = bol([34, 22, 20, 18, 5], K)
  expect(k).toHaveLength(5)
  expect(k.reduce((s, b) => s + b.w * b.h, 0)).toBeCloseTo(800 * 600)
  expect((k[0].w * k[0].h) / (800 * 600)).toBeCloseTo(34 / 99)
  for (const b of k) expect(b.x + b.w <= 810.001 && b.y + b.h <= 620.001 && b.x >= 10 && b.y >= 20).toBe(true)
  expect(bol([], K)).toEqual([])
})

test('serp: aynı tohum aynı gökyüzü, hepsi kutunun içinde', () => {
  const a = serp(40, K, 'mat')
  expect(a).toEqual(serp(40, K, 'mat'))
  expect(a.every((p) => p.x >= 10 && p.x <= 810 && p.y >= 20 && p.y <= 620)).toBe(true)
})

test('bagla: n yıldıza n-1 çizgi, hepsi bağlı', () => {
  const c = bagla(serp(12, K, 'x'))
  expect(c).toHaveLength(11)
  expect(new Set(c.flat()).size).toBe(12)
  expect(bagla([{ x: 0, y: 0 }])).toEqual([])
})

test('Türkçe ekler', () => {
  expect(['Matematik', 'Fizik', 'Kimya', 'Biyoloji', 'Türkçe', 'Tarih', 'Edebiyat', 'Geometri'].map(bulunma))
    .toEqual(['Matematik’te', 'Fizik’te', 'Kimya’da', 'Biyoloji’de', 'Türkçe’de', 'Tarih’te', 'Edebiyat’ta', 'Geometri’de'])
  expect(yaziyla(3)).toBe('üç'); expect(yaziyla(12)).toBe('12')
})
