import { describe, expect, test } from 'bun:test'
import { blokOturumu, calisilanGun, gunlukYuk, hazirPlanlar, yeterliGun } from './plan'

const cuma = new Date(2026, 11, 25)
const ders = (subject: string, n: number, tyt = true): any => ({ subject, tyt, uniteler: [{ sinav: 'TYT', konular: Array.from({ length: n }, (_, i) => ({ konuId: n * 100 + i, soruSayisi: i === 0 ? 2 : 5, cozulen: i === 0 ? 2 : 0 })) }] })

describe('plan hesabı', () => {
  test('dinlenilen günler sayılmaz', () => { expect(calisilanGun(7, [0, 6], cuma)).toBe(5) })
  test('yeterli gün bulunur, sığmayan null döner', () => {
    expect(yeterliGun(10, [], 4, cuma)).toBe(5)
    expect(gunlukYuk(10, 5, [], cuma)).toBe(4)
    expect(yeterliGun(10, [0, 1, 2, 3, 4, 5, 6], 6, cuma)).toBeNull()
  })
  test('hazır plan bitmiş konuyu öne almaz, sığmayan plan sunulmaz', () => {
    const p = hazirPlanlar([ders('Matematik', 3), ders('Türkçe', 4), ders('Mantık', 5, false)], 100)
    expect(p[0].konular).toEqual([301, 302, 401, 402])
    expect(p[1].konular).toHaveLength(7)
    expect(hazirPlanlar([ders('Matematik', 90)], 25).map((x) => x.ad)).toEqual(['Her dersten iki konu'])
  })
  test('blok doğru oturuma gider', () => {
    const b = { kazanim_id: 0, title: 'x', subject: 'y', kind: 'yeni', count: 4, difficulty: '' }
    expect(blokOturumu({ ...b, konu_id: 7 })).toMatchObject({ source: 'konu', konuId: 7, adet: 4 })
    expect(blokOturumu({ ...b, kazanim_id: 3 })).toMatchObject({ source: 'ai', kazanimId: 3 })
    expect(blokOturumu(b).source).toBe('review')
  })
})
