/** Başlangıç soruları: JSON ile migration aynı kalsın, anahtar biçimi bozulmasın. */
import { expect, test } from 'bun:test'
const sorular = await Bun.file(new URL('../../data/baslangic-sorulari.json', import.meta.url)).json() as { soru: string; siklar: Record<string, string>; dogru: string }[]

const sql = await Bun.file(new URL('../../migrations/0043_baslangic_sorulari.sql', import.meta.url)).text()

test('migration ve JSON aynı soruları taşır', () => {
  expect(JSON.parse(sql.split('$soru$')[1]!)).toEqual(sorular)
})
test('her sorunun beş farklı şıkkı ve bunlardan biri olan anahtarı var', () => {
  for (const q of sorular) {
    expect(new Set(Object.values(q.siklar)).size).toBe(5)
    expect(Object.keys(q.siklar)).toContain(q.dogru)
  }
})
test('5a34 sorusunun cevabı 18', () => {
  const q = sorular.find((s) => s.soru.includes('$5a34$'))!
  expect(q.siklar[q.dogru]).toBe('18')
})
