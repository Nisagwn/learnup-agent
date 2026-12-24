import { beforeEach, describe, expect, test } from 'bun:test'
import { kademeBul, kademeSec, simdikiKademe, yavasladi } from './kademe'

const kutu = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kutu.get(k) ?? null, setItem: (k: string, v: string) => kutu.set(k, v), removeItem: (k: string) => kutu.delete(k) } })
beforeEach(() => kutu.clear())
const PC = { dokunmatik: false, cekirdek: 12, bellek: 8 }

describe('kademe', () => {
  test('cihazın gücüne göre seçer', () => {
    expect(kademeBul(PC)).toBe('zengin')
    expect(kademeBul({ dokunmatik: false, cekirdek: 4, bellek: 8 })).toBe('dengeli')
    expect(kademeBul({ dokunmatik: true, cekirdek: 8, bellek: 6 })).toBe('dengeli')
    expect(kademeBul({ dokunmatik: true, cekirdek: 8, bellek: 2 })).toBe('hafif')
    expect(kademeBul({ dokunmatik: true })).toBe('dengeli')
  })
  test('gömülü ekran kartı Zengin açılmaz, ayrı kart açılır', () => {
    const kart = (k: string) => kademeBul({ ...PC, kart: k })
    expect(kart('ANGLE (Intel, Intel(R) UHD Graphics (0x000046A3) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('dengeli')
    expect(kart('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)')).toBe('dengeli')
    expect(kart('ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU Direct3D11)')).toBe('zengin')
    expect(kart('ANGLE (AMD, AMD Radeon RX 6600 XT Direct3D11)')).toBe('zengin')
    expect(kart('ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)')).toBe('zengin')
    expect(kart('ANGLE (Apple, ANGLE Metal Renderer: Apple M2)')).toBe('zengin')
    expect(kart('Google SwiftShader')).toBe('hafif')
  })
  test('yavaşlayınca sonraki giriş bir kademe iner', () => {
    yavasladi('zengin')
    expect(simdikiKademe(PC)).toBe('dengeli')
    yavasladi('dengeli')
    expect(simdikiKademe(PC)).toBe('hafif')
  })
  test('elle seçim yavaşlama kaydından üstündür, otomatiğe dönünce kayıt sıfırlanır', () => {
    yavasladi('zengin')
    kademeSec('zengin')
    yavasladi('zengin')
    expect(simdikiKademe(PC)).toBe('zengin')
    kademeSec(null)
    expect(simdikiKademe(PC)).toBe('zengin')
  })
})
