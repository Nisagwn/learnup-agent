import { beforeEach, describe, expect, test } from 'bun:test'
import { SULAMA_SURESI, TOPRAK_SURESI, useBahce } from './durum'
import type { Agac } from './veri'

const agac = { obj: 'dikili-1', ders: 'Matematik', unite: 'Sayılar', evre: 'susuz', ustalik: 0.5, p: [0, 0] } as Agac
const g = () => useBahce.getState()
const gecir = (sn: number) => { for (let t = 0; t < sn; t += 0.05) g().sahneIlerle(0.05) }

beforeEach(() => { g().bosalt(); useBahce.setState({ kova: true }) })

describe('basılı tutarak sulama', () => {
  test('bırakınca durur, aynı ağaçta kaldığı yerden sürer, kova harcanmaz', () => {
    g().suDok(agac, false)
    gecir(1)
    g().tutBirak(); gecir(0.1)
    expect(g().sahne).toBeNull()
    const yarim = g().sulama!.dolum
    expect(yarim).toBeGreaterThan(0.3)
    expect(g().kova).toBe(true)
    g().suDok(agac, false)
    expect(g().sulama!.dolum).toBe(yarim)
    gecir(SULAMA_SURESI * (1 - yarim) + 0.1)
    expect(g().sahne).toMatchObject({ tur: 'sula', asama: 'bekle' })
  })
  test('başka ağaca geçince baştan başlar', () => {
    g().suDok(agac, false); gecir(1); g().tutBirak(); gecir(0.1)
    g().suDok({ ...agac, obj: 'dikili-2' }, false)
    expect(g().sulama!.dolum).toBe(0)
  })
  test('kısa dokunuş da iş yapar, tek basış (oto) tamamlar', () => {
    g().suDok(agac, false); g().tutBirak(); gecir(0.6)
    expect(g().sulama!.dolum).toBeGreaterThan(0.1)
    expect(g().sahne).toBeNull()
    g().suDok(agac, true); g().tutBirak(); gecir(SULAMA_SURESI)
    expect(g().sahne).toMatchObject({ asama: 'bekle' })
  })
  test('sunucu reddederse su kovada kalır', () => {
    g().suDok(agac, true); gecir(SULAMA_SURESI + 0.1); g().sulamaGeriAl()
    expect([g().sahne, g().sulama, g().kova]).toEqual([null, null, true])
  })
})

describe('adım adım dikim', () => {
  const basla = (hazir: boolean) => { g().yerlestirmeBaslat({ itemId: 'sogut_seed', tur: 'agac', unite: 'Paragraf', ders: 'Türkçe' }); g().dikimBasla(1, 2, 0, hazir) }
  const adim = () => { const s = g().sahne; return s?.tur === 'dik' ? s.adim : null }
  test('kaz, bırak, ört: her adım yeni bir basış ister', () => {
    basla(false)
    g().tutBasla(false); expect(g().tutus).toBeNull() // yürürken basış sayılmaz
    g().dikimVardi(); expect(adim()).toBe('kaz')
    g().tutBasla(false); gecir(TOPRAK_SURESI + 1); expect(adim()).toBe('tohum')
    g().tutBasla(false); g().tutBirak(); gecir(0.7); expect(adim()).toBe('ort')
    g().tutBasla(false); gecir(0.4); g().tutBirak(); gecir(1); expect(adim()).toBe('ort')
    g().tutBasla(false); gecir(TOPRAK_SURESI); expect(adim()).toBe('bitti')
    g().dikimIptal(); expect(adim()).toBe('bitti') // bitmiş dikim geri alınmaz
  })
  test('hazır çukurda kazma yok; vazgeçince tohum çantada kalır', () => {
    useBahce.setState({ envanter: { sogut_seed: 1 } })
    basla(true); g().dikimVardi(); expect(adim()).toBe('tohum')
    g().dikimIptal()
    expect([g().sahne, g().envanter.sogut_seed, g().dikili.length]).toEqual([null, 1, 0])
  })
})
