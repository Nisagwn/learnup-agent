import { describe, expect, test } from 'bun:test'
import { bulunma, dersleriKur, durum, siradakiKonu } from './analiz'

const n = (kazanimId: number, subject: string, attempts: number, correct: number): any => ({ kazanimId, subject, title: 'K' + kazanimId, attempts, correct, mastery: 0.3 })

describe('analiz', () => {
  test('üç sorudan azına hüküm verilmez, doğru cevap "zor" sayılmaz', () => {
    expect([[1, 1], [2, 0], [3, 1], [4, 3], [5, 4]].map(([a, c]) => durum({ attempts: a, correct: c }))).toEqual(['az', 'az', 'zor', 'orta', 'iyi'])
  })
  test('ders toplamı konulardan gelir, çok çözülen önce', () => {
    expect(dersleriKur([n(1, 'Fizik', 1, 1), n(2, 'Matematik', 3, 2), n(3, 'Matematik', 2, 0), n(4, 'Kimya', 0, 0)]).map((d) => [d.ad, d.attempts, d.correct])).toEqual([['Matematik', 5, 2], ['Fizik', 1, 1]])
  })
  test('sıradaki konu: sorusu olan en zor konu; hiç zor yoksa az çözülen', () => {
    const l = [n(1, 'Fizik', 5, 1), n(2, 'Fizik', 5, 2), n(3, 'Fizik', 1, 1)]
    expect(siradakiKonu(l, () => true)?.kazanimId).toBe(1)
    expect(siradakiKonu(l, (i) => i !== 1)?.kazanimId).toBe(2)
    expect(siradakiKonu([n(4, 'Fizik', 5, 5), n(3, 'Fizik', 1, 1)], () => true)?.kazanimId).toBe(3)
  })
  test('ek uyumu', () => { expect(['Matematik', 'Kimya', 'Türkçe'].map(bulunma)).toEqual(['Matematik’te', 'Kimya’da', 'Türkçe’de']) })
})
