import { describe, expect, test } from 'bun:test'
import { adaCicekleri, adalariKur, kapaliCit, TEMA } from './adacik'
import { yukseltileriIsle } from './duzen'
import { citCizgisi, icinde, type Harita } from './veri'
import { izgaraAl, tabanSerbest, yolBul } from './yol'

const ham: Harita = await Bun.file(new URL('../../../public/bahce-oyun/harita.json', import.meta.url)).json()
const kur = (acik: (ad: string) => boolean, koyulan: { x: number; z: number }[] = [], sus = true) => {
  const har = yukseltileriIsle(structuredClone(ham))
  for (const a of har.adacik) a.kilitli = !acik(a.ad)
  har.engel.cit = har.adacik.filter((a) => a.kilitli).map((a) => har.engel.cit.find((c) => c.ad === a.id) ?? { ad: a.id, n: citCizgisi(a) })
  return sus ? adalariKur(har, koyulan) : har
}

describe('ders adacıkları', () => {
  test('her dersin kendi çit–renk çifti ve çiçek rengi vardır', () => {
    const t = ham.adacik.map((a) => TEMA[a.ad])
    expect(t.every(Boolean)).toBe(true)
    expect(new Set(t.map((x) => x.cit + x.citRenk)).size).toBe(9)
    expect(new Set(t.map((x) => x.cicek)).size).toBe(9)
  })
  test('süsler dikilebilen alanı daraltmaz', () => {
    const once = izgaraAl(kur(() => true, [], false)), har = kur(() => true), sonra = izgaraAl(har)
    let kayip = 0
    for (const a of har.adacik) for (let x = -17; x < 17; x += 0.2) for (let z = -17; z < 17; z += 0.2)
      if ([[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([p, q]) => icinde(x + p, z + q, a.sinir)) && tabanSerbest(once, x, z) && !tabanSerbest(sonra, x, z)) kayip++
    // ızgara hücresi 0,4 m: sınırdaki birkaç örnek yuvarlamadan düşebilir
    expect(kayip * 0.04).toBeLessThan(1)
  })
  for (const [ad, acik] of [['hepsi açık', () => true], ['hepsi kilitli', () => false], ['karışık', (d: string) => !['Coğrafya', 'Din Kültürü', 'Felsefe'].includes(d)]] as const) test(`her kapıya yürünür: ${ad}`, () => {
    const har = kur(acik), iz = izgaraAl(har), once = izgaraAl(kur(acik, [], false))
    for (const a of har.adacik) {
      const hedef: [number, number] = a.kilitli ? a.kapi : a.merkez
      const kalan = (i: typeof iz) => { const son = yolBul(i, 0.75, 13.5, ...hedef)!.at(-1)!; return Math.hypot(son[0] - hedef[0], son[1] - hedef[1]) }
      expect(kalan(iz)).toBeLessThan(kalan(once) + 0.3)
    }
  })
  test('kapının önü açık kalır ve öğrencinin süsüyle çakışan parça konmaz', () => {
    const har = kur(() => true)
    for (const d of har.ada!) { expect(d.takimlar.length).toBe(2); const k = har.adacik.find((a) => a.id === d.id)!.kapi; for (const t of d.takimlar) expect(Math.hypot(t.x - k[0], t.z - k[1]) - t.r).toBeGreaterThan(0.7) }
    const t = har.ada!.find((d) => d.takimlar.length)!.takimlar[0]
    expect(kur(() => true, [{ x: t.x, z: t.z }]).ada!.flatMap((d) => d.takimlar).some((x) => Math.hypot(x.x - t.x, x.z - t.z) < 0.01)).toBe(false)
  })
  test('kilit kapının önündedir, çiçekler kendi adacığındadır', () => {
    const har = kur(() => false)
    for (const a of har.adacik) { const { kapi: k } = kapaliCit(har, a); expect(Math.hypot(k.x - a.kapi[0], k.z - a.kapi[1])).toBeLessThan(0.6) }
    const l = adaCicekleri(har)
    expect(l.filter((c) => icinde(c.x, c.z, har.adacik.find((a) => a.ad === c.ada)!.sinir)).length / l.length).toBeGreaterThan(0.95)
  })
})
