import { Router, type Response } from 'express'
import { supabase } from '../clients/supabase.js'
import { getCatalogItem, katalogListesi } from '../lib/market-catalog.js'
import {
  acikAdaciklar, DERS_ADACIK, evreHesapla, konumGecerli, SU_FIYAT, SU_ITEM, susuzMu, type UniteSayilari,
} from '../lib/bahce-oyunu.js'

/**
 * Bahçe oyunu uçları — /api/v1/garden/oyun/* (frontend-v2 /bahce-oyun).
 * Yazımların hepsi atomik RPC'lerde (0039); fiyat, kilit ve ünite hakkı SUNUCUDA doğrulanır.
 * İstemci yalnız ne yapmak istediğini ve nereye söyler.
 */
export const bahceOyunuRouter = Router()

type Nesne = {
  id: string; tur: 'agac' | 'sus'; item_id: string; subject: string | null; sinav: string | null
  unite: string | null; x: number; z: number; yon: number; sulandi_at: string | null
}

function hata(res: Response, kod: number, mesaj: string) {
  res.status(kod).json({ error: mesaj })
}

/** RPC hata mesajındaki iş kuralı anahtarını yakalar (raise exception '<anahtar>'). */
function rpcAnahtar(err: { message?: string } | null, anahtarlar: string[]): string | null {
  const m = err?.message ?? ''
  return anahtarlar.find((a) => m.includes(a)) ?? null
}

// GET /garden/oyun — bahçenin tamamı: coin, kova, envanter, nesneler, üniteler, açık adacıklar.
bahceOyunuRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.userId!
    const [prof, inv, nesneler, uniteler, dersler] = await Promise.all([
      supabase.from('profiles').select('gamification, unlocked_badges').eq('id', userId).maybeSingle(),
      supabase.from('inventory').select('item_id, kind, count').eq('user_id', userId).gt('count', 0),
      supabase.from('bahce_nesneler').select('id, tur, item_id, subject, sinav, unite, x, z, yon, sulandi_at').eq('user_id', userId),
      supabase.rpc('bahce_unite_durumu', { p_user_id: userId }),
      supabase.rpc('bahce_acik_dersler', { p_user_id: userId }),
    ])
    for (const r of [nesneler, uniteler, dersler]) if (r.error) throw r.error

    const liste = (nesneler.data ?? []) as Nesne[]
    const agacBul = (u: UniteSayilari) => liste.find((n) => n.tur === 'agac' && n.subject === u.subject && n.sinav === u.sinav && n.unite === u.unite)
    const simdi = new Date()
    const uniteCikti = ((uniteler.data ?? []) as UniteSayilari[])
      .filter((u) => DERS_ADACIK[u.subject])
      .sort((a, b) => a.subject.localeCompare(b.subject, 'tr') || a.sinav.localeCompare(b.sinav) || a.unite_sira - b.unite_sira)
      .map((u) => {
        const agac = agacBul(u)
        const evre = susuzMu(u, agac?.sulandi_at ?? null, simdi) ? 'susuz' : evreHesapla(u.ustalik)
        return {
          ders: DERS_ADACIK[u.subject], subject: u.subject, sinav: u.sinav, unite: u.unite,
          acik: u.acik, ustalik: Math.round(u.ustalik * 1000) / 1000, evre, agacId: agac?.id ?? null,
        }
      })
    const envanter = (inv.data ?? []) as { item_id: string; kind: string; count: number }[]
    const g = (prof.data?.gamification ?? {}) as { coins?: number }
    res.json({
      coins: Number(g.coins ?? 0),
      kova: envanter.find((e) => e.item_id === SU_ITEM)?.count ?? 0,
      envanter: envanter.filter((e) => e.item_id !== SU_ITEM),
      nesneler: liste.map((n) => ({
        id: n.id, tur: n.tur, itemId: n.item_id, subject: n.subject, sinav: n.sinav, unite: n.unite,
        ders: n.subject ? DERS_ADACIK[n.subject] ?? null : null, x: n.x, z: n.z, yon: n.yon, sulandiAt: n.sulandi_at,
      })),
      uniteler: uniteCikti,
      acikAdaciklar: acikAdaciklar(((dersler.data ?? []) as { subject: string }[]).map((d) => d.subject)),
      suFiyat: SU_FIYAT,
      catalog: katalogListesi(),
      badges: Object.keys((prof.data?.unlocked_badges as Record<string, unknown>) ?? {}),
    })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/su-al — kuyudan bir kova su (coin düşer). Elde dolu kova varken ikincisi alınmaz.
bahceOyunuRouter.post('/su-al', async (req, res, next) => {
  try {
    const userId = req.userId!
    const { data: mevcut } = await supabase.from('inventory').select('count').eq('user_id', userId).eq('item_id', SU_ITEM).maybeSingle()
    if ((mevcut?.count ?? 0) > 0) { hata(res, 409, 'Kovan zaten dolu.'); return }
    const { data, error } = await supabase.rpc('satin_al', { p_user_id: userId, p_item_id: SU_ITEM, p_kind: 'su', p_price: SU_FIYAT })
    if (error) {
      if (rpcAnahtar(error, ['yetersiz_coin'])) { hata(res, 400, 'Yetersiz coin.'); return }
      throw error
    }
    const row = (data as { coins: number; new_count: number }[])?.[0]
    res.json({ coins: row?.coins ?? 0, kova: row?.new_count ?? 1 })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/sula { nesneId } — kova −1, ağaç sulanır.
bahceOyunuRouter.post('/sula', async (req, res, next) => {
  try {
    const { nesneId } = req.body ?? {}
    if (!nesneId) { hata(res, 400, 'nesneId gerekli.'); return }
    const { data, error } = await supabase.rpc('bahce_sula', { p_user_id: req.userId!, p_nesne_id: String(nesneId) })
    if (error) {
      const a = rpcAnahtar(error, ['su_yok', 'agac_yok'])
      if (a === 'su_yok') { hata(res, 400, 'Kovan boş.'); return }
      if (a === 'agac_yok') { hata(res, 404, 'Ağaç bulunamadı.'); return }
      throw error
    }
    const row = (data as { sulandi_at: string; kalan_su: number }[])?.[0]
    res.json({ sulandiAt: row?.sulandi_at ?? null, kova: row?.kalan_su ?? 0 })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/dik { itemId, subject, sinav, unite, x, z } — ünite tohumunu dik.
bahceOyunuRouter.post('/dik', async (req, res, next) => {
  try {
    const userId = req.userId!
    const { itemId, subject, sinav, unite, x, z } = req.body ?? {}
    const item = typeof itemId === 'string' ? getCatalogItem(itemId) : null
    if (!item || item.kind !== 'seed') { hata(res, 400, 'Geçersiz tohum.'); return }
    if (typeof subject !== 'string' || typeof unite !== 'string' || (sinav !== 'TYT' && sinav !== 'AYT')) { hata(res, 400, 'Ünite bilgisi eksik.'); return }
    if (!DERS_ADACIK[subject]) { hata(res, 400, 'Bu dersin bahçede adacığı yok.'); return }
    if (!konumGecerli(x, z)) { hata(res, 400, 'Geçersiz konum.'); return }
    // Tohum hakkı: ünitede en az bir doğru cevap (BAHCE-KURALLARI)
    const { data: uniteler, error: uerr } = await supabase.rpc('bahce_unite_durumu', { p_user_id: userId })
    if (uerr) throw uerr
    const u = ((uniteler ?? []) as UniteSayilari[]).find((v) => v.subject === subject && v.sinav === sinav && v.unite === unite)
    if (!u || !u.acik) { hata(res, 403, 'Bu ünitenin tohumu henüz açılmadı.'); return }
    const { data, error } = await supabase.rpc('bahce_dik', {
      p_user_id: userId, p_item_id: itemId, p_subject: subject, p_sinav: sinav, p_unite: unite, p_x: x, p_z: z,
    })
    if (error) {
      const a = rpcAnahtar(error, ['tohum_yok', 'unite_dolu'])
      if (a === 'tohum_yok') { hata(res, 400, 'Çantanda bu tohum yok.'); return }
      if (a === 'unite_dolu') { hata(res, 409, 'Bu ünitenin ağacı zaten dikili.'); return }
      throw error
    }
    const row = (data as { nesne_id: string; remaining: number }[])?.[0]
    res.json({ nesneId: row?.nesne_id, kalan: row?.remaining ?? 0, evre: evreHesapla(u.ustalik), ustalik: u.ustalik })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/yerlestir { itemId, x, z, yon } — süsü bahçeye koy.
bahceOyunuRouter.post('/yerlestir', async (req, res, next) => {
  try {
    const { itemId, x, z, yon = 0 } = req.body ?? {}
    const item = typeof itemId === 'string' ? getCatalogItem(itemId) : null
    if (!item || (item.kind !== 'decor' && item.kind !== 'special')) { hata(res, 400, 'Geçersiz süs.'); return }
    if (!konumGecerli(x, z) || typeof yon !== 'number' || !Number.isFinite(yon)) { hata(res, 400, 'Geçersiz konum.'); return }
    const { data, error } = await supabase.rpc('bahce_yerlestir', { p_user_id: req.userId!, p_item_id: itemId, p_x: x, p_z: z, p_yon: yon })
    if (error) {
      if (rpcAnahtar(error, ['sus_yok'])) { hata(res, 400, 'Çantanda bu süs yok.'); return }
      throw error
    }
    const row = (data as { nesne_id: string; remaining: number }[])?.[0]
    res.json({ nesneId: row?.nesne_id, kalan: row?.remaining ?? 0 })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/tasi { nesneId, x, z, yon } — kendi ağacını/süsünü taşı.
bahceOyunuRouter.post('/tasi', async (req, res, next) => {
  try {
    const { nesneId, x, z, yon } = req.body ?? {}
    if (!nesneId) { hata(res, 400, 'nesneId gerekli.'); return }
    if (!konumGecerli(x, z)) { hata(res, 400, 'Geçersiz konum.'); return }
    const patch: { x: number; z: number; yon?: number } = { x, z: z as number }
    if (typeof yon === 'number' && Number.isFinite(yon)) patch.yon = yon
    const { data, error } = await supabase.from('bahce_nesneler').update(patch).eq('id', String(nesneId)).eq('user_id', req.userId!).select('id')
    if (error) throw error
    if (!data || data.length === 0) { hata(res, 404, 'Nesne bulunamadı.'); return }
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/kaldir { nesneId } — süsü çantaya geri koy (ağaçlar kaldırılamaz).
bahceOyunuRouter.post('/kaldir', async (req, res, next) => {
  try {
    const { nesneId } = req.body ?? {}
    if (!nesneId) { hata(res, 400, 'nesneId gerekli.'); return }
    const { data, error } = await supabase.rpc('bahce_kaldir', { p_user_id: req.userId!, p_nesne_id: String(nesneId) })
    if (error) {
      if (rpcAnahtar(error, ['nesne_yok'])) { hata(res, 404, 'Süs bulunamadı.'); return }
      throw error
    }
    const row = (data as { item_id: string; new_count: number }[])?.[0]
    res.json({ itemId: row?.item_id ?? null, yeniSayi: row?.new_count ?? 0 })
  } catch (err) {
    next(err)
  }
})
