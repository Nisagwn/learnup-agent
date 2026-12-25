import { beforeEach, describe, expect, mock, test } from 'bun:test'

const kutu = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kutu.get(k) ?? null, setItem: (k: string, v: string) => kutu.set(k, v), removeItem: (k: string) => kutu.delete(k) } })

const gonderilen: string[] = []
let cevap: () => Promise<{ kayitli: boolean }>
mock.module('./sunucu', () => ({ karakterKaydet: (k: string) => { gonderilen.push(k); return cevap() } }))
const { useBahce } = await import('./durum')

const d = () => useBahce.getState()
const gir = (kimlik: string, profil: object | null) => { d().hesapDegisti(kimlik); d().profilGeldi(profil) }
const sec = async (k: 'mage' | 'knight') => { d().secimiAc(); d().karakterSec(k); d().secimiKapat(); await Bun.sleep(0) }
const OGRENCI = { role: 'student', karakter: null }

beforeEach(() => {
  kutu.clear()
  gonderilen.length = 0
  cevap = async () => ({ kayitli: true })
  useBahce.setState({ secimAcik: false })
  d().hesapDegisti(null)
})

describe('karakter hesapta', () => {
  test('yeni cihazda hesaptaki karakter gelir, seçim ekranı hiç açılmaz', () => {
    d().hesapDegisti('a')
    expect(d().secimAcik).toBe(false)
    d().profilGeldi({ role: 'student', karakter: 'mage' })
    expect(d()).toMatchObject({ kayitli: 'mage', karakter: 'mage', secimAcik: false })
    expect(gonderilen).toEqual([])
  })
  test('hiç seçmemiş öğrenciye seçim ekranı açılır, karakteri varmış gibi gösterilmez', () => {
    gir('a', OGRENCI)
    expect(d()).toMatchObject({ kayitli: null, secimAcik: true })
  })
  test('seçim hesaba yazılır, aynı seçim yeniden gönderilmez', async () => {
    gir('a', OGRENCI)
    await sec('mage')
    await sec('mage')
    expect(gonderilen).toEqual(['mage'])
  })
  test('çıkışta ve başka hesapta öncekinin karakteri görünmez, geri dönünce hemen gelir', async () => {
    gir('a', OGRENCI)
    await sec('mage')
    d().hesapDegisti(null)
    expect(d().kayitli).toBeNull()
    gir('b', OGRENCI)
    expect(d().kayitli).toBeNull()
    d().hesapDegisti('a')
    expect(d().kayitli).toBe('mage')
  })
  test('eski kayıt öğrenciye taşınır ve hesaba yazılır, sonraki hesaba kalmaz', () => {
    kutu.set('bahcem_karakter', 'knight')
    gir('ogretmen', { role: 'teacher', karakter: null })
    expect(d().kayitli).toBeNull()
    gir('a', OGRENCI)
    expect(d().kayitli).toBe('knight')
    expect(gonderilen).toEqual(['knight'])
    gir('b', OGRENCI)
    expect(d().kayitli).toBeNull()
  })
  test('eski kayıt hesaptaki karakterin üstüne yazmaz', () => {
    kutu.set('bahcem_karakter', 'knight')
    gir('a', { role: 'student', karakter: 'mage' })
    expect(d().kayitli).toBe('mage')
    expect(gonderilen).toEqual([])
  })
  test('kolon yokken tarayıcıdaki kayıt çalışır, kolon gelince hesaba geçer', async () => {
    cevap = async () => ({ kayitli: false })
    gir('a', { role: 'student' })
    await sec('mage')
    gir('a', { role: 'student' })
    expect(d()).toMatchObject({ kayitli: 'mage', secimAcik: false })
    expect(gonderilen).toEqual(['mage'])
    gir('a', OGRENCI)
    expect(gonderilen).toEqual(['mage', 'mage'])
  })
  test('yazılamayan yeni seçim hesaptaki eskisine yenilmez', async () => {
    gir('a', { role: 'student', karakter: 'mage' })
    cevap = () => Promise.reject(new Error('ağ yok'))
    await sec('knight')
    cevap = async () => ({ kayitli: true })
    gir('a', { role: 'student', karakter: 'mage' })
    expect(d().kayitli).toBe('knight')
    await Bun.sleep(0)
    // yazıldıktan sonra başka cihazdaki seçim geçerli
    gir('a', { role: 'student', karakter: 'ranger' })
    expect(d().kayitli).toBe('ranger')
  })
  test('profil okunamazsa hesabın tarayıcıdaki kaydı kalır; bilinmeyen değer sayılmaz', async () => {
    gir('a', OGRENCI)
    await sec('mage')
    gir('a', null)
    expect(d().kayitli).toBe('mage')
    gir('c', { role: 'student', karakter: 'ejderha' })
    expect(d().kayitli).toBeNull()
  })
})
