/** Bahçe oyunu uçları — doğrulama, hak kontrolü ve RPC hata eşlemesi (Supabase taklit edilir). */
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { NextFunction, Request, Response } from 'express'

type RpcCevap = { data: unknown; error: { message: string } | null }
const durum = {
  rpc: {} as Record<string, (p: Record<string, unknown>) => RpcCevap>,
  tablolar: {} as Record<string, unknown[]>,
  eklenen: [] as [string, unknown][],
  guncellenen: [] as [string, unknown][],
  guncelleHatasi: null as { code: string; message: string } | null,
}
const ortam = { BAHCE_OYUNU: 'on' as 'on' | 'off' }
mock.module('../config/env.js', () => ({ env: ortam }))

// Zincirlenebilir sorgu taklidi: select/eq/gt/update → await edilince tablo verisi döner.
function sorgu(tablo: string) {
  const s: Record<string, unknown> = {}
  const zincir = () => s
  let hataVar: typeof durum.guncelleHatasi = null
  Object.assign(s, {
    select: zincir, eq: zincir, neq: zincir, in: zincir, gt: zincir, delete: zincir, upsert: zincir,
    update: (v: unknown) => { durum.guncellenen.push([tablo, v]); hataVar = durum.guncelleHatasi; return s },
    insert: (v: unknown) => { durum.eklenen.push([tablo, v]); return s },
    maybeSingle: async () => ({ data: (durum.tablolar[tablo] ?? [])[0] ?? null, error: null }),
    then: (ok: (v: unknown) => void) => ok({ data: durum.tablolar[tablo] ?? [], error: hataVar }),
  })
  return s
}

mock.module('../clients/supabase.js', () => ({
  supabase: {
    from: (t: string) => sorgu(t),
    rpc: async (ad: string, p: Record<string, unknown>) => (durum.rpc[ad] ? durum.rpc[ad](p) : { data: [], error: null }),
  },
}))

mock.module('../utils/logger.js', () => ({ logger: { warn() {}, info() {}, error() {} } }))

const express = (await import('express')).default
const { bahceOyunuRouter } = await import('./bahce-oyunu.routes.js')
const { gununSurprizi } = await import('../lib/bahce-oyunu.js')
const { todayISO } = await import('../lib/gamification.js')
// yağmurlu günde hiçbir ağaç susamaz; testler bugün yağmur görmeyen bir öğrenciyle koşar
const OGRENCI = Array.from({ length: 60 }, (_, i) => 'u' + i).find((id) => gununSurprizi(id, todayISO())?.tur === 'tohum')!

const app = express()
app.use(express.json())
app.use((req, _res, next) => { (req as unknown as { userId: string }).userId = OGRENCI; next() })
app.use('/oyun', bahceOyunuRouter)
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => { res.status(500).json({ error: err.message }) })
const sunucu = app.listen(0)
const taban = `http://127.0.0.1:${(sunucu.address() as { port: number }).port}/oyun`

const post = async (yol: string, govde: unknown) => {
  const r = await fetch(taban + yol, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
  return { kod: r.status, govde: await r.json() as Record<string, unknown> }
}

const CEBIR = { subject: 'Matematik', sinav: 'TYT', unite: 'Cebir', unite_sira: 2, kazanim_sayisi: 3, calisilan: 2, acik: true, ustalik: 0.5, vadeli: 2 }

beforeEach(() => {
  durum.rpc = {}
  durum.tablolar = {}
  durum.eklenen = []
  durum.guncellenen = []
  durum.guncelleHatasi = null
  ortam.BAHCE_OYUNU = 'on'
})

describe('POST /oyun/dik', () => {
  const govde = { itemId: 'sogut_seed', subject: 'Matematik', sinav: 'TYT', unite: 'Cebir', x: 3, z: 1 }

  test('katalogda olmayan ya da tohum olmayan ürün reddedilir', async () => {
    expect((await post('/dik', { ...govde, itemId: 'decor_idol_deer' })).kod).toBe(400)
    expect((await post('/dik', { ...govde, itemId: 'toString' })).kod).toBe(400)
  })
  test('dünya dışı konum reddedilir', async () => {
    expect((await post('/dik', { ...govde, x: 99 })).kod).toBe(400)
  })
  test('tohumu açılmamış ünite 403', async () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: [{ ...CEBIR, acik: false }], error: null })
    expect((await post('/dik', govde)).kod).toBe(403)
  })
  test('ünite doluysa 409, tohum yoksa 400', async () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.rpc.bahce_dik = () => ({ data: null, error: { message: 'unite_dolu' } })
    expect((await post('/dik', govde)).kod).toBe(409)
    durum.rpc.bahce_dik = () => ({ data: null, error: { message: 'tohum_yok' } })
    expect((await post('/dik', govde)).kod).toBe(400)
  })
  test('başarılı dikimde evre sunucudan hesaplanır', async () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.rpc.bahce_dik = () => ({ data: [{ nesne_id: 'n1', remaining: 0 }], error: null })
    const r = await post('/dik', govde)
    expect(r.kod).toBe(200)
    expect(r.govde.nesneId).toBe('n1')
    expect(r.govde.evre).toBe('fidan')
  })
})

describe('POST /oyun/su-al ve /sula', () => {
  test('kova doluyken ikinci su alınmaz', async () => {
    durum.tablolar.inventory = [{ count: 1 }]
    expect((await post('/su-al', {})).kod).toBe(409)
  })
  const susuzBahce = () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR, { ...CEBIR, unite: 'Sayılar' }], error: null })
    durum.tablolar.bahce_nesneler = [
      { id: 'n1', subject: 'Matematik', sinav: 'TYT', unite: 'Cebir', sulandi_at: null },
      { id: 'n2', subject: 'Matematik', sinav: 'TYT', unite: 'Sayılar', sulandi_at: null },
    ]
  }
  test('susayan ağaç yokken su satılmaz', async () => {
    durum.rpc.satin_al = () => { throw new Error('çağrılmamalı') }
    expect((await post('/su-al', {})).kod).toBe(409)
  })
  test('bir kova aynı adacıktaki bütün susamışları sular', async () => {
    susuzBahce()
    durum.rpc.bahce_sula = () => ({ data: [{ sulandi_at: '2026-01-01T00:00:00Z', kalan_su: 0 }], error: null })
    expect(((await post('/sula', { nesneId: 'n1' })).govde.sulananlar as string[])).toContain('n2')
  })
  test('susamamış ağaca su harcanmaz', async () => {
    durum.rpc.bahce_sula = () => { throw new Error('çağrılmamalı') }
    expect((await post('/sula', { nesneId: 'n1' })).kod).toBe(409)
  })
  test('fiyat sunucudan gider, yetersiz coin 400', async () => {
    susuzBahce()
    let fiyat: unknown = null
    durum.rpc.satin_al = (p) => { fiyat = p.p_price; return { data: null, error: { message: 'yetersiz_coin' } } }
    expect((await post('/su-al', {})).kod).toBe(400)
    expect(fiyat).toBe(10)
  })
  test('kova boşken sulama 400', async () => {
    susuzBahce()
    durum.rpc.bahce_sula = () => ({ data: null, error: { message: 'su_yok' } })
    expect((await post('/sula', { nesneId: 'n1' })).kod).toBe(400)
  })
})

describe('GET /oyun', () => {
  test('dikili ağacın evresi ve susaması hesaplanır, eşlemesiz ders düşer', async () => {
    durum.tablolar.bahce_nesneler = [{ id: 'n1', tur: 'agac', item_id: 'sogut_seed', subject: 'Matematik', sinav: 'TYT', unite: 'Cebir', x: 3, z: 1, yon: 0, sulandi_at: null }]
    durum.tablolar.inventory = [{ item_id: 'su_kovasi', kind: 'su', count: 1 }, { item_id: 'sogut_seed', kind: 'seed', count: 2 }]
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR, { ...CEBIR, subject: 'Bilinmeyen' }], error: null })
    durum.rpc.bahce_acik_dersler = () => ({ data: [{ subject: 'Matematik' }, { subject: 'Mantık' }], error: null })
    const r = await fetch(taban)
    const g = await r.json() as { kova: number; envanter: unknown[]; uniteler: { evre: string; agacId: string; ders: string }[]; acikAdaciklar: string[] }
    expect(r.status).toBe(200)
    expect(g.kova).toBe(1)
    expect(g.envanter).toHaveLength(1)
    expect(g.uniteler).toHaveLength(1)
    expect(g.uniteler[0]).toMatchObject({ ders: 'Matematik', evre: 'susuz', agacId: 'n1' })
    expect(g.acikAdaciklar.sort()).toEqual(['Felsefe', 'Matematik'])
  })
})

describe('günün sürprizi ve yabani otlar', () => {
  test('ot ve çiçek kendi ünitesine düşer', async () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.tablolar.user_mastery = [{ node_id: 5, misconceptions: [{ status: 'resolved' }, { status: 'persists', student_facing_hint: 'İşarete bak.' }] }]
    durum.tablolar.kazanim_konu = [{ kazanim_id: 5, konular: { id: 9, ad: 'Denklemler', subject: 'Matematik', sinav: 'TYT', unite: 'Cebir' } }]
    const g = await (await fetch(taban)).json() as { uniteler: { otlar: unknown[]; cicek: number }[] }
    expect(g.uniteler[0]).toMatchObject({ otlar: [{ konuId: 9, konu: 'Denklemler', ipucu: 'İşarete bak.' }], cicek: 1 })
  })
  test('sürpriz ikinci kez alınamaz, ne verileceğini sunucu seçer', async () => {
    let istek: Record<string, unknown> | null = null
    durum.rpc.bahce_surpriz_al = (p) => { istek = p; return { data: null, error: { message: 'surpriz_alindi' } } }
    const r = await post('/surpriz', { itemId: 'parilti_seed', coin: 9999 })
    expect(r.kod).toBe(409)
    expect((istek as unknown as Record<string, unknown>).p_item_id).toMatch(/^(mavi_cam|egri_agac|dev_agac|burgu)_seed$/)
    expect((istek as unknown as Record<string, unknown>).p_coin).toBe(0)
  })
  test('çantada olmayan tohumla tür değişmez', async () => {
    durum.rpc.bahce_tur_degistir = () => ({ data: null, error: { message: 'tohum_yok' } })
    expect((await post('/tur-degistir', { nesneId: 'n1', itemId: 'burgu_seed' })).kod).toBe(400)
    expect((await post('/tur-degistir', { nesneId: 'n1', itemId: 'decor_mushroom_beige' })).kod).toBe(400)
  })
})

describe('POST /oyun/karakter', () => {
  test('bilinen karakter hesaba yazılır', async () => {
    expect((await post('/karakter', { karakter: 'mage' })).govde).toEqual({ kayitli: true })
    expect(durum.guncellenen).toEqual([['profiles', { karakter: 'mage' }]])
  })
  test('listede olmayan değer yazılmadan reddedilir', async () => {
    for (const karakter of ['luna', '', null, ['mage'], 'toString']) expect((await post('/karakter', { karakter })).kod).toBe(400)
    expect(durum.guncellenen).toEqual([])
  })
  test('kolon henüz yoksa hatasız "kaydedilmedi" döner, başka hata gizlenmez', async () => {
    durum.guncelleHatasi = { code: 'PGRST204', message: 'column not found' }
    expect(await post('/karakter', { karakter: 'mage' })).toEqual({ kod: 200, govde: { kayitli: false } })
    durum.guncelleHatasi = { code: '08006', message: 'bağlantı yok' }
    expect((await post('/karakter', { karakter: 'mage' })).kod).toBe(500)
  })
})

const al = async (yol: string) => { const r = await fetch(taban + yol); return { kod: r.status, govde: await r.json() as Record<string, unknown> } }

describe('GET /oyun/ozet', () => {
  test('kapalıyken veritabanına gitmeden kapalı döner', async () => {
    ortam.BAHCE_OYUNU = 'off'
    durum.rpc.bahce_unite_durumu = () => { throw new Error('çağrılmamalı') }
    expect((await al('/ozet')).govde).toEqual({ acik: false, susuz: 0, agac: 0 })
    expect((await post('/tasin', {})).kod).toBe(409)
  })
  test('susayan ağaçları sayar, yeni sulananı saymaz', async () => {
    const agac = { subject: 'Matematik', sinav: 'TYT', unite: 'Cebir' }
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.tablolar.bahce_nesneler = [{ ...agac, sulandi_at: null }]
    expect((await al('/ozet')).govde).toMatchObject({ acik: true, susuz: 1 })
    durum.tablolar.bahce_nesneler = [{ ...agac, sulandi_at: new Date().toISOString() }]
    expect((await al('/ozet')).govde).toMatchObject({ acik: true, susuz: 0 })
  })
  test('migration eksikse hata verir (istemci eski sayfada kalır)', async () => {
    durum.rpc.bahce_unite_durumu = () => ({ data: null, error: { message: 'function does not exist' } })
    expect((await al('/ozet')).kod).toBe(500)
  })
})

describe('bahçeni göster', () => {
  test('ilk açılışta 10 haneli kod üretilir, açıkken aynı kod döner', async () => {
    const r = await post('/paylasim', {})
    expect(r.govde.kod).toMatch(/^[a-hjkmnp-z2-9]{10}$/)
    expect(durum.eklenen).toEqual([['bahce_paylasim', { user_id: OGRENCI, kod: r.govde.kod }]])
    durum.tablolar.bahce_paylasim = [{ kod: 'abcdefghjk' }]
    expect((await post('/paylasim', {})).govde.kod).toBe('abcdefghjk')
  })
  test('paylaşılmayan ya da bozuk kod 404', async () => {
    expect((await al('/ziyaret/abcdefghjk')).kod).toBe(404)
    expect((await al('/ziyaret/' + encodeURIComponent("a' or 1=1"))).kod).toBe(404)
  })
  test('ziyaretçiye kişisel öğrenme verisi SIZMAZ', async () => {
    durum.tablolar.bahce_paylasim = [{ user_id: 'gizli-kimlik' }]
    durum.tablolar.profiles = [{ name: 'Elif Naz Yılmaz' }]
    durum.tablolar.bahce_nesneler = [{ tur: 'agac', item_id: 'sogut_seed', subject: 'Matematik', sinav: 'TYT', unite: 'Cebir', x: 3, z: 1, yon: 0 }]
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.rpc.bahce_acik_dersler = () => ({ data: [{ subject: 'Matematik' }], error: null })
    const r = await al('/ziyaret/abcdefghjk')
    expect(r.govde).toEqual({
      ad: 'Elif', benim: false, acikAdaciklar: ['Matematik'],
      nesneler: [{ tur: 'agac', itemId: 'sogut_seed', ders: 'Matematik', evre: 'fidan', x: 3, z: 1, yon: 0 }],
    })
    expect(JSON.stringify(r.govde)).not.toMatch(/Cebir|gizli-kimlik|Yılmaz|ustalik|susuz/)
  })
})
