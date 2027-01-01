import { describe, expect, test } from 'bun:test'
import { DONUS_HIZI, kameraAyari, sar, yonAdimi, yonHali, type Girdi } from './yon'

const ILERI: Girdi = { x: 0, y: 1 }, SAG: Girdi = { x: 1, y: 0 }, SOL: Girdi = { x: -1, y: 0 }, GERI: Girdi = { x: 0, y: -1 }
const ayni = (a: number | null, b: number, hane = 5) => { expect(a).not.toBeNull(); expect(sar(a! - b)).toBeCloseTo(0, hane) }
const DT = 1 / 60
/** n kare oynatır; son yönü, kamera açısını ve bir karedeki en büyük kamera dönüşünü döner. */
function oyna() {
  const h = yonHali()
  let yaw = 0, enBuyuk = 0
  return (g: Girdi | null, n = 30, izle = true) => {
    let yon: number | null = null
    for (let i = 0; i < n; i++) {
      const once = yaw
      ;({ yon, yaw } = yonAdimi(h, g, yaw, izle, DT))
      enBuyuk = Math.max(enBuyuk, Math.abs(yaw - once))
    }
    return { yon, yaw, enBuyuk }
  }
}

describe('elle yürüme yönü', () => {
  test('sağa dönüp ileri basınca baktığı yöne gider, eski ileriye dönmez', () => {
    const o = oyna()
    ayni(o(ILERI).yon, Math.PI)
    const sag = o(SAG, 90).yon!
    expect(Math.PI - sag).toBeGreaterThan(1.2)
    o(null, 60)
    const ileri = o(ILERI).yon!
    expect(Math.abs(sar(ileri - sag))).toBeLessThan(0.25)
  })
  test('kamera hiçbir tuşta sıçramaz', () => {
    const o = oyna()
    for (const g of [ILERI, SAG, SOL, GERI, null, SAG, ILERI, { x: 1, y: -1 }, SOL]) o(g, 40)
    expect(o(null).enBuyuk).toBeLessThanOrEqual(DONUS_HIZI * DT + 1e-9)
  })
  test('dönüş yavaş başlar', () => {
    expect(oyna()(SAG, 1).enBuyuk).toBeLessThan(DONUS_HIZI * DT * 0.2)
  })
  test('sol ve sağ ters yöne döner, karakter hep kameranın önüne yürür', () => {
    const a = oyna()(SAG), b = oyna()(SOL)
    expect(a.yaw).toBeCloseTo(-b.yaw, 6)
    ayni(a.yon, a.yaw + Math.PI)
  })
  test('geri yürürken kamera dönmez', () => {
    const r = oyna()(GERI)
    ayni(r.yon, 0)
    expect(r.yaw).toBe(0)
  })
  test('tuş bırakılınca kamera kısa sürede durur', () => {
    const o = oyna()
    o(SAG, 60)
    const a = o(null, 60).yaw
    expect(o(null, 60).yaw).toBe(a)
  })
  test('sabit kamerada ve kuşbakışında görüntü dönmez, yönler ekrana göredir', () => {
    const r = oyna()(SAG, 30, false)
    expect(r.yaw).toBe(0)
    ayni(r.yon, Math.PI / 2)
    ayni(oyna()(ILERI, 30, false).yon, Math.PI)
  })
  test('kamera varsayılan olarak sabittir', () => expect(kameraAyari.izler).toBe(false))
  test('çubuk yandan geriye kayarken yön atlamaz', () => {
    let once: number | null = null
    for (let a = 0; a <= Math.PI; a += 0.02) {
      const { yon } = yonAdimi(yonHali(), { x: Math.sin(a), y: Math.cos(a) }, 0, true, DT)
      if (once !== null) expect(Math.abs(sar(yon! - once))).toBeLessThan(0.2)
      once = yon
    }
  })
})
