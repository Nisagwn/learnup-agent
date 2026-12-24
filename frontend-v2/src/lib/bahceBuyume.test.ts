import { describe, expect, mock, test } from 'bun:test'
mock.module('./api.js', () => ({ apiGet: async () => null }))
const { boyOrani, buyumeBul } = await import('./bahceBuyume')
import type { UniteUstaligi } from './bahceBuyume'

const u = (unite: string, ustalik: number, itemId: string | null = 'sogut_seed', acik = true): UniteUstaligi => ({ subject: 'Matematik', sinav: 'TYT', unite, acik, ustalik, itemId })

describe('büyüme anı', () => {
  test('değişim yoksa, ustalık düştüyse ya da veri gelmediyse an yok', () => {
    expect(buyumeBul([u('Cebir', 0.4)], [u('Cebir', 0.4)])).toBeNull()
    expect(buyumeBul([u('Cebir', 0.4)], [u('Cebir', 0.35)])).toBeNull()
    expect(buyumeBul(null, [u('Cebir', 0.5)])).toBeNull()
  })
  test('en çok uzayan ağaç seçilir, evre atlayan öne geçer', () => {
    expect(buyumeBul([u('A', 0.3), u('B', 0.4)], [u('A', 0.35), u('B', 0.5)])?.unite).toBe('B')
    expect(buyumeBul([u('A', 0.79), u('B', 0.4)], [u('A', 0.81), u('B', 0.6)])?.unite).toBe('A')
  })
  test('ilk doğru cevap tohum açar', () => {
    expect(buyumeBul([], [u('Cebir', 0.1, null)])).toMatchObject({ tur: 'tohum', unite: 'Cebir', once: 0 })
    expect(buyumeBul([u('Cebir', 0.1, null)], [u('Cebir', 0.2, null)])?.tur).toBe('bekliyor')
  })
  test('boy oyundaki eğriyle aynı', () => {
    expect(boyOrani(0.1)).toBe(0)
    expect(boyOrani(0.25)).toBeCloseTo(0.35)
    expect(boyOrani(0.9)).toBe(1)
  })
})
