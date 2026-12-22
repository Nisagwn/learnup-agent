/** Bahçe oyunu uçları — doğrulama, hak kontrolü ve RPC hata eşlemesi (Supabase taklit edilir). */
import { beforeEach, describe, expect, mock, test } from 'bun:test'
import type { NextFunction, Request, Response } from 'express'

type RpcCevap = { data: unknown; error: { message: string } | null }
const durum = {
  rpc: {} as Record<string, (p: Record<string, unknown>) => RpcCevap>,
  tablolar: {} as Record<string, unknown[]>,
  eklenen: [] as [string, unknown][],
}
const ortam = { BAHCE_OYUNU: 'on' as 'on' | 'off' }
mock.module('../config/env.js', () => ({ env: ortam }))

// Zincirlenebilir sorgu taklidi: select/eq/gt/update → await edilince tablo verisi döner.
function sorgu(tablo: string) {
  const s: Record<string, unknown> = {}
  const zincir = () => s
  Object.assign(s, {
    select: zincir, eq: zincir, gt: zincir, update: zincir, delete: zincir, upsert: zincir,
    insert: (v: unknown) => { durum.eklenen.push([tablo, v]); return s },
    maybeSingle: async () => ({ data: (durum.tablolar[tablo] ?? [])[0] ?? null, error: null }),
    then: (ok: (v: unknown) => void) => ok({ data: durum.tablolar[tablo] ?? [], error: null }),
  })
  return s
}

mock.module('../clients/supabase.js', () => ({
  supabase: {
    from: (t: string) => sorgu(t),
    rpc: async (ad: string, p: Record<string, unknown>) => (durum.rpc[ad] ? durum.rpc[ad](p) : { data: [], error: null }),
  },
}))

const express = (await import('express')).default
const { bahceOyunuRouter } = await import('./bahce-oyunu.routes.js')

const app = express()
app.use(express.json())
app.use((req, _res, next) => { (req as unknown as { userId: string }).userId = 'u1'; next() })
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
  test('fiyat sunucudan gider, yetersiz coin 400', async () => {
    let fiyat: unknown = null
    durum.rpc.satin_al = (p) => { fiyat = p.p_price; return { data: null, error: { message: 'yetersiz_coin' } } }
    expect((await post('/su-al', {})).kod).toBe(400)
    expect(fiyat).toBe(10)
  })
  test('kova boşken sulama 400', async () => {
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

const al = async (yol: string) => { const r = await fetch(taban + yol); return { kod: r.status, govde: await r.json() as Record<string, unknown> } }

describe('GET /oyun/ozet', () => {
  test('kapalıyken veritabanına gitmeden kapalı döner', async () => {
    ortam.BAHCE_OYUNU = 'off'
    durum.rpc.bahce_unite_durumu = () => { throw new Error('çağrılmamalı') }
    expect((await al('/ozet')).govde).toEqual({ acik: false, susuz: 0 })
    expect((await post('/tasin', {})).kod).toBe(409)
  })
  test('susayan ağaçları sayar, yeni sulananı saymaz', async () => {
    const agac = { subject: 'Matematik', sinav: 'TYT', unite: 'Cebir' }
    durum.rpc.bahce_unite_durumu = () => ({ data: [CEBIR], error: null })
    durum.tablolar.bahce_nesneler = [{ ...agac, sulandi_at: null }]
    expect((await al('/ozet')).govde).toEqual({ acik: true, susuz: 1 })
    durum.tablolar.bahce_nesneler = [{ ...agac, sulandi_at: new Date().toISOString() }]
    expect((await al('/ozet')).govde).toEqual({ acik: true, susuz: 0 })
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
    expect(durum.eklenen).toEqual([['bahce_paylasim', { user_id: 'u1', kod: r.govde.kod }]])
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
