import { describe, expect, test } from 'bun:test'
import { anlariBul } from './anlar'
import type { Dikili, Harita } from './veri'

const har = { adacik: [{ id: 'a', ad: 'Matematik', kilitli: false, merkez: [0, 0] }, { id: 'b', ad: 'Fizik', kilitli: false, merkez: [5, 0] }] } as unknown as Harita
const agac = (ustalik: number, cicek: number): Dikili[] => [{ id: '1', itemId: 'sogut_seed', tur: 'agac', x: 1, z: 1, yon: 0, agac: { obj: 'x', ders: 'Matematik', unite: 'Cebir', evre: 'fidan', ustalik, p: [1, 1], cicek } }]
const gorulen = { adaciklar: ['a', 'b'], agaclar: { 1: 0.5 }, cicekler: { 1: 1 } }

describe('bahçedeki anlar', () => {
  test('düzelen konu çiçek anı oynatır, değişmeyen oynatmaz', () => {
    expect(anlariBul(gorulen, har, agac(0.5, 2))).toMatchObject([{ tur: 'cicek', onceki: 1, yeni: 2 }])
    expect(anlariBul(gorulen, har, agac(0.5, 1))).toEqual([])
  })
  test('çiçeklerden önceki kayıtta geçmiş çiçekler için an oynatılmaz', () => {
    expect(anlariBul({ adaciklar: ['a', 'b'], agaclar: { 1: 0.5 } }, har, agac(0.5, 3))).toEqual([])
  })
  test('ağaç evre atlayınca büyüme, sonra çiçek', () => {
    expect(anlariBul(gorulen, har, agac(0.85, 2)).map((a) => a.tur)).toEqual(['evre', 'cicek'])
  })
})
