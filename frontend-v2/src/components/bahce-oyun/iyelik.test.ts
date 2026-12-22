import { describe, expect, test } from 'bun:test'
import { iyelik, kodAyikla } from './iyelik'

test('ilgi eki ünlü uyumuna uyar', () => {
  expect(['Elif', 'Ayşe', 'Uğur', 'Nisa', 'Gökay', 'Ömür', 'Işıl', 'Duru', 'İlkim'].map(iyelik))
    .toEqual(['Elif’in', 'Ayşe’nin', 'Uğur’un', 'Nisa’nın', 'Gökay’ın', 'Ömür’ün', 'Işıl’ın', 'Duru’nun', 'İlkim’in'])
})
describe('kodAyikla', () => {
  test('link ve kod kabul edilir', () => {
    for (const m of ['abcdefghjk', ' ABCDEFGHJK ', 'https://learnup.app/bahce/abcdefghjk', 'learnup.app/bahce/abcdefghjk?x=1']) expect(kodAyikla(m)).toBe('abcdefghjk')
  })
  test('başka metin reddedilir', () => { for (const m of ['', 'abc', 'https://learnup.app/bahce', 'abcdefghjkl']) expect(kodAyikla(m)).toBeNull() })
})
