import { describe, expect, test } from 'bun:test'
import { acikAdaciklar, evreHesapla, konumGecerli, susuzMu, SULAMA_SURESI_GUN } from './bahce-oyunu.js'

describe('bahçe oyunu — evre', () => {
  test('eşikler: 0,25 altı tohum, 0,80 ve üstü ulu', () => {
    expect(evreHesapla(0)).toBe('tohum')
    expect(evreHesapla(0.249)).toBe('tohum')
    expect(evreHesapla(0.25)).toBe('fidan')
    expect(evreHesapla(0.79)).toBe('fidan')
    expect(evreHesapla(0.8)).toBe('ulu')
  })
})

describe('bahçe oyunu — susama', () => {
  const simdi = new Date('2026-12-22T12:00:00Z')
  test('tohum susamaz', () => {
    expect(susuzMu({ calisilan: 3, vadeli: 3, ustalik: 0.1 }, null, simdi)).toBe(false)
  })
  test('çalışılanların üçte biri vadeliyse susar', () => {
    expect(susuzMu({ calisilan: 6, vadeli: 1, ustalik: 0.5 }, null, simdi)).toBe(false)
    expect(susuzMu({ calisilan: 6, vadeli: 2, ustalik: 0.5 }, null, simdi)).toBe(true)
    expect(susuzMu({ calisilan: 1, vadeli: 1, ustalik: 0.9 }, null, simdi)).toBe(true)
  })
  test('sulanınca belirli süre canlı kalır, sonra yeniden susar', () => {
    const dun = new Date(simdi.getTime() - 86_400_000).toISOString()
    const eski = new Date(simdi.getTime() - (SULAMA_SURESI_GUN + 1) * 86_400_000).toISOString()
    expect(susuzMu({ calisilan: 3, vadeli: 3, ustalik: 0.5 }, dun, simdi)).toBe(false)
    expect(susuzMu({ calisilan: 3, vadeli: 3, ustalik: 0.5 }, eski, simdi)).toBe(true)
  })
})

describe('bahçe oyunu — doğrulama ve adacıklar', () => {
  test('konum dünya içinde ve sonlu olmalı', () => {
    expect(konumGecerli(3, 4)).toBe(true)
    expect(konumGecerli(30, 0)).toBe(false)
    expect(konumGecerli(Number.NaN, 0)).toBe(false)
    expect(konumGecerli('3', 0)).toBe(false)
  })
  test('alt dersler adacığa toplanır, eşlemesizler düşer', () => {
    expect(acikAdaciklar(['Matematik', 'Mantık', 'Sosyoloji', 'Bilinmeyen']).sort()).toEqual(['Felsefe', 'Matematik'])
    expect(acikAdaciklar(['Din Kültürü ve Ahlak Bilgisi'])).toEqual(['Din Kültürü'])
  })
})
