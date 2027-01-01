import { describe, expect, test } from 'bun:test'
import { BUYUME_SURESI, buyumeEgrisi, hizAdimi, KOSMA, YURUME, yonYumusat } from './hareket'

const kosu = (sn: number, kos: boolean, fps = 60, bas = 0) => { let h = bas; for (let i = 0; i < sn * fps; i++) h = hizAdimi(h, kos, 0, 1 / fps); return h }

describe('karakterin hareketi', () => {
  test('yürüme hızına yaklaşık üçte bir saniyede çıkar, bir karede sıçramaz', () => {
    expect(kosu(1 / 60, false)).toBeLessThan(1.2)
    expect(kosu(0.35, false)).toBeGreaterThan(YURUME * 0.85)
    expect(kosu(1.5, true)).toBeGreaterThan(KOSMA * 0.95)
  })
  test('kare hızı sonucu değiştirmez', () => {
    expect(Math.abs(kosu(0.3, true, 30) - kosu(0.3, true, 120))).toBeLessThan(0.15)
  })
  test('geri dönüşte yavaşlar', () => {
    let h = YURUME
    for (let i = 0; i < 12; i++) h = hizAdimi(h, false, Math.PI, 1 / 60)
    expect(h).toBeLessThan(YURUME * 0.65)
  })
  test('yön kısa yoldan ve en çok yarım saniyede döner', () => {
    let y = 3
    const ilk = yonYumusat(y, -3, 1 / 60)
    expect(ilk).toBeGreaterThan(3)
    for (let i = 0; i < 30; i++) y = yonYumusat(y, -3, 1 / 60)
    expect(Math.abs(y - (2 * Math.PI - 3))).toBeLessThan(0.03)
  })
})

describe('büyüme eğrisi', () => {
  test('toplanırken büyümez, sonra taşar ve tam boyda oturur', () => {
    expect(buyumeEgrisi(0.5, 0.8).boy).toBe(0)
    let enBoy = 0
    for (let t = 0.8; t < 0.8 + BUYUME_SURESI; t += 0.02) enBoy = Math.max(enBoy, buyumeEgrisi(t, 0.8).boy)
    expect(enBoy).toBeGreaterThan(1.08)
    expect(enBoy).toBeLessThan(1.3)
    const son = buyumeEgrisi(0.8 + BUYUME_SURESI, 0.8)
    expect(Math.abs(son.boy - 1)).toBeLessThan(0.01)
    expect(Math.abs(son.ez)).toBeLessThan(0.01)
  })
})
