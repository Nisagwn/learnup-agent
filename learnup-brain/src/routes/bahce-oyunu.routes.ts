import { randomInt } from 'node:crypto'
import { Router, type Response } from 'express'
import { env } from '../config/env.js'
import { supabase } from '../clients/supabase.js'
import { getCatalogItem, katalogListesi } from '../lib/market-catalog.js'
import {
  acikAdaciklar, DERS_ADACIK, evreHesapla, gununSurprizi, KARAKTERLER, konumGecerli, otVeCicek, SU_FIYAT, SU_ITEM, surprizOdulu, susuzMu,
  type OtBilgisi, type UniteSayilari, type YanilgiKaydi,
} from '../lib/bahce-oyunu.js'
import { todayISO } from '../lib/gamification.js'
import { logger } from '../utils/logger.js'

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

const uniteAnahtari = (u: { subject: string | null; sinav: string | null; unite: string | null }) => `${u.subject}|${u.sinav}|${u.unite}`
const yagmurluMu = (userId: string) => gununSurprizi(userId, todayISO())?.tur === 'yagmur'

/** Ünite başına yabani otlar ve çiçekler. Süs bilgisidir: okunamazsa bahçe onlarsız açılır. */
async function otlariOku(userId: string): Promise<Map<string, { otlar: OtBilgisi[]; cicek: number }>> {
  const m = new Map<string, { otlar: OtBilgisi[]; cicek: number }>()
  try {
    const { data, error } = await supabase.from('user_mastery').select('node_id, misconceptions').eq('user_id', userId).neq('misconceptions', '[]')
    if (error) throw error
    const satirlar = (data ?? []) as { node_id: number; misconceptions: YanilgiKaydi[] }[]
    if (!satirlar.length) return m
    const bag = await supabase.from('kazanim_konu').select('kazanim_id, konular(id, ad, subject, sinav, unite)').in('kazanim_id', satirlar.map((s) => s.node_id))
    if (bag.error) throw bag.error
    type Konu = { id: number; ad: string; subject: string; sinav: string; unite: string | null }
    for (const b of (bag.data ?? []) as unknown as { kazanim_id: number; konular: Konu | null }[]) {
      const kayit = satirlar.find((s) => s.node_id === b.kazanim_id)?.misconceptions
      if (!b.konular?.unite || !Array.isArray(kayit)) continue
      const { ot, cicek } = otVeCicek(kayit), a = uniteAnahtari(b.konular)
      const e = m.get(a) ?? { otlar: [], cicek: 0 }
      e.cicek += cicek
      if (ot && !e.otlar.some((o) => o.konuId === b.konular!.id)) e.otlar.push({ konuId: b.konular.id, konu: b.konular.ad, ipucu: ot.student_facing_hint ?? null })
      m.set(a, e)
    }
  } catch (err) {
    logger.warn({ err }, 'bahçe otları okunamadı (izole)')
    m.clear()
  }
  return m
}

// GET /garden/oyun — bahçenin tamamı: coin, kova, envanter, nesneler, üniteler, açık adacıklar.
bahceOyunuRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.userId!
    const [prof, inv, nesneler, uniteler, dersler, eski, otlar, bugun] = await Promise.all([
      supabase.from('profiles').select('gamification, unlocked_badges').eq('id', userId).maybeSingle(),
      supabase.from('inventory').select('item_id, kind, count').eq('user_id', userId).gt('count', 0),
      supabase.from('bahce_nesneler').select('id, tur, item_id, subject, sinav, unite, x, z, yon, sulandi_at').eq('user_id', userId),
      supabase.rpc('bahce_unite_durumu', { p_user_id: userId }),
      supabase.rpc('bahce_acik_dersler', { p_user_id: userId }),
      supabase.from('garden').select('id').eq('user_id', userId),
      otlariOku(userId),
      supabase.from('bahce_gunluk').select('surpriz').eq('user_id', userId).eq('gun', todayISO()).maybeSingle(),
    ])
    const surpriz = gununSurprizi(userId, todayISO()), yagmur = surpriz?.tur === 'yagmur'
    // günlük kullanım ölçümü (0041): bahçe açılışını bekletmez, hatası yutulur
    void Promise.resolve(supabase.from('bahce_gunluk').upsert({ user_id: userId }, { onConflict: 'gun,user_id', ignoreDuplicates: true })).catch(() => {})
    for (const r of [nesneler, uniteler, dersler]) if (r.error) throw r.error

    const liste = (nesneler.data ?? []) as Nesne[]
    const agacBul = (u: UniteSayilari) => liste.find((n) => n.tur === 'agac' && n.subject === u.subject && n.sinav === u.sinav && n.unite === u.unite)
    const simdi = new Date()
    const uniteCikti = ((uniteler.data ?? []) as UniteSayilari[])
      .filter((u) => DERS_ADACIK[u.subject])
      .sort((a, b) => a.subject.localeCompare(b.subject, 'tr') || a.sinav.localeCompare(b.sinav) || a.unite_sira - b.unite_sira)
      .map((u) => {
        const agac = agacBul(u)
        const evre = susuzMu(u, agac?.sulandi_at ?? null, simdi, yagmur) ? 'susuz' : evreHesapla(u.ustalik)
        return {
          ders: DERS_ADACIK[u.subject], subject: u.subject, sinav: u.sinav, unite: u.unite,
          acik: u.acik, ustalik: Math.round(u.ustalik * 1000) / 1000, evre, agacId: agac?.id ?? null,
          otlar: otlar.get(uniteAnahtari(u))?.otlar ?? [], cicek: otlar.get(uniteAnahtari(u))?.cicek ?? 0,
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
      // alinabilir: karşılığı var ve bugün alınmadı. 0042 basılmamışsa sütun yok → yalnız görünür, alınmaz.
      surpriz: surpriz && { ...surpriz, alinabilir: !!surprizOdulu(surpriz) && !bugun.error && !bugun.data?.surpriz },
      suFiyat: SU_FIYAT,
      eskiBitki: (eski.data ?? []).length,
      catalog: katalogListesi(),
      badges: Object.keys((prof.data?.unlocked_badges as Record<string, unknown>) ?? {}),
    })
  } catch (err) {
    next(err)
  }
})

// GET /garden/oyun/ozet — oyun yayında mı, kaç ağaç susadı (menü rozeti + Bahçem kapısı).
bahceOyunuRouter.get('/ozet', async (req, res, next) => {
  try {
    if (env.BAHCE_OYUNU !== 'on') { res.json({ acik: false, susuz: 0, agac: 0 }); return }
    const userId = req.userId!
    const [agaclar, uniteler, paylasim] = await Promise.all([
      supabase.from('bahce_nesneler').select('subject, sinav, unite, sulandi_at').eq('user_id', userId).eq('tur', 'agac'),
      supabase.rpc('bahce_unite_durumu', { p_user_id: userId }),
      // 0041 uygulanmış mı: tablo yoksa hata → istemci eski Bahçem'de kalır
      supabase.from('bahce_paylasim').select('kod').eq('user_id', userId),
    ])
    for (const r of [agaclar, uniteler, paylasim]) if (r.error) throw r.error
    const simdi = new Date(), yagmur = yagmurluMu(userId), durumlar = (uniteler.data ?? []) as UniteSayilari[]
    const susuz = ((agaclar.data ?? []) as Pick<Nesne, 'subject' | 'sinav' | 'unite' | 'sulandi_at'>[]).filter((a) => {
      const u = durumlar.find((v) => v.subject === a.subject && v.sinav === a.sinav && v.unite === a.unite)
      return !!u && !!DERS_ADACIK[u.subject] && susuzMu(u, a.sulandi_at, simdi, yagmur)
    }).length
    res.json({ acik: true, susuz, agac: (agaclar.data ?? []).length })
  } catch (err) {
    next(err)
  }
})

// GET /garden/oyun/ustalik — test öncesi ve sonrası karşılaştırılan hafif özet ("büyüme anı").
bahceOyunuRouter.get('/ustalik', async (req, res, next) => {
  try {
    if (env.BAHCE_OYUNU !== 'on') { res.json({ acik: false, uniteler: [] }); return }
    const userId = req.userId!
    const [agaclar, uniteler] = await Promise.all([
      supabase.from('bahce_nesneler').select('item_id, subject, sinav, unite').eq('user_id', userId).eq('tur', 'agac'),
      supabase.rpc('bahce_unite_durumu', { p_user_id: userId }),
    ])
    for (const r of [agaclar, uniteler]) if (r.error) throw r.error
    const dikili = new Map(((agaclar.data ?? []) as Nesne[]).map((a) => [uniteAnahtari(a), a.item_id]))
    res.json({
      acik: true,
      uniteler: ((uniteler.data ?? []) as UniteSayilari[]).filter((u) => DERS_ADACIK[u.subject] && u.calisilan > 0).map((u) => ({
        subject: u.subject, sinav: u.sinav, unite: u.unite, acik: u.acik, ustalik: Math.round(u.ustalik * 1000) / 1000, itemId: dikili.get(uniteAnahtari(u)) ?? null,
      })),
    })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/surpriz — günün sürprizini al (günde bir; ne olduğunu sunucu belirler).
bahceOyunuRouter.post('/surpriz', async (req, res, next) => {
  try {
    const s = gununSurprizi(req.userId!, todayISO()), odul = s && surprizOdulu(s)
    if (!s || !odul) { hata(res, 404, 'Bugün alınacak bir sürpriz yok.'); return }
    const { data, error } = await supabase.rpc('bahce_surpriz_al', { p_user_id: req.userId!, p_tur: s.tur, p_item_id: odul.itemId, p_kind: odul.kind, p_coin: odul.coin })
    if (error) {
      if (rpcAnahtar(error, ['surpriz_alindi'])) { hata(res, 409, 'Bugünün sürprizini zaten aldın.'); return }
      throw error
    }
    const row = (data as { coins: number; new_count: number }[])?.[0]
    res.json({ tur: s.tur, itemId: odul.itemId, coin: odul.coin, coins: row?.coins ?? 0, yeniSayi: row?.new_count ?? 0 })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/tur-degistir { nesneId, itemId } — ağacın türü çantadaki tohumla değişir, büyümesi kalır.
bahceOyunuRouter.post('/tur-degistir', async (req, res, next) => {
  try {
    const { nesneId, itemId } = req.body ?? {}
    const item = typeof itemId === 'string' ? getCatalogItem(itemId) : null
    if (!nesneId || !item || item.kind !== 'seed') { hata(res, 400, 'Geçersiz tohum.'); return }
    const { data, error } = await supabase.rpc('bahce_tur_degistir', { p_user_id: req.userId!, p_nesne_id: String(nesneId), p_item_id: itemId })
    if (error) {
      const a = rpcAnahtar(error, ['tohum_yok', 'agac_yok'])
      if (a === 'tohum_yok') { hata(res, 400, 'Çantanda bu tohum yok.'); return }
      if (a === 'agac_yok') { hata(res, 409, 'Bu ağaç zaten o türden.'); return }
      throw error
    }
    res.json({ itemId, kalan: (data as { remaining: number }[])?.[0]?.remaining ?? 0 })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/karakter { karakter } — seçilen karakter hesaba yazılır (profiles.karakter, 0044).
bahceOyunuRouter.post('/karakter', async (req, res, next) => {
  try {
    const { karakter } = req.body ?? {}
    if (!KARAKTERLER.includes(karakter)) { hata(res, 400, 'Geçersiz karakter.'); return }
    const { error } = await supabase.from('profiles').update({ karakter }).eq('id', req.userId!)
    // 0044 basılmamışsa kolon yok: seçim tarayıcıda kalır, istemci sonra yeniden dener
    if (error && ['PGRST204', '42703'].includes(error.code)) { res.json({ kayitli: false }); return }
    if (error) throw error
    res.json({ kayitli: true })
  } catch (err) {
    next(err)
  }
})

// POST /garden/oyun/tasin — eski Bahçem'deki bitkiler çantaya geçer (tek sefer; sonrakiler 0 döner).
bahceOyunuRouter.post('/tasin', async (req, res, next) => {
  try {
    if (env.BAHCE_OYUNU !== 'on') { hata(res, 409, 'Bahçe oyunu henüz yayında değil.'); return }
    const { data, error } = await supabase.rpc('bahce_tasin', { p_user_id: req.userId! })
    if (error) throw error
    res.json({ tasinan: (data as { tasinan: number }[])?.[0]?.tasinan ?? 0 })
  } catch (err) {
    next(err)
  }
})

/* ── Bahçeni göster ─────────────────────────────────────────────────────────
   Paylaşım KAPALI başlar; öğrenci açınca tahmin edilemez bir kod üretilir (31^10).
   Ziyaretçiye yalnız ilk ad, ağaç türleri, evreler ve yerleşim gider. Ünite adı, ustalık
   yüzdesi, susama, coin ve kullanıcı kimliği GİTMEZ (öğrenciler reşit olmayabilir). */
const KOD_HARF = 'abcdefghjkmnpqrstuvwxyz23456789'
const kodUret = () => Array.from({ length: 10 }, () => KOD_HARF[randomInt(KOD_HARF.length)]).join('')

bahceOyunuRouter.get('/paylasim', async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('bahce_paylasim').select('kod').eq('user_id', req.userId!).maybeSingle()
    if (error) throw error
    res.json({ kod: data?.kod ?? null })
  } catch (err) {
    next(err)
  }
})

bahceOyunuRouter.post('/paylasim', async (req, res, next) => {
  try {
    const userId = req.userId!
    const oku = () => supabase.from('bahce_paylasim').select('kod').eq('user_id', userId).maybeSingle()
    const mevcut = await oku()
    if (mevcut.error) throw mevcut.error
    if (mevcut.data) { res.json({ kod: mevcut.data.kod }); return }
    const kod = kodUret()
    const { error } = await supabase.from('bahce_paylasim').insert({ user_id: userId, kod })
    if (error) {
      // iki sekmeden aynı anda açıldıysa ilk yazılan geçerli
      const simdi = await oku()
      if (simdi.data) { res.json({ kod: simdi.data.kod }); return }
      throw error
    }
    res.json({ kod })
  } catch (err) {
    next(err)
  }
})

bahceOyunuRouter.post('/paylasim/kapat', async (req, res, next) => {
  try {
    const { error } = await supabase.from('bahce_paylasim').delete().eq('user_id', req.userId!)
    if (error) throw error
    res.json({ kod: null })
  } catch (err) {
    next(err)
  }
})

// GET /garden/oyun/ziyaret/:kod — arkadaşın bahçesi, salt okunur.
bahceOyunuRouter.get('/ziyaret/:kod', async (req, res, next) => {
  try {
    const kod = String(req.params.kod ?? '')
    if (!/^[a-z0-9]{10}$/.test(kod)) { hata(res, 404, 'Bu bahçe paylaşımda değil.'); return }
    const { data: sahip, error } = await supabase.from('bahce_paylasim').select('user_id').eq('kod', kod).maybeSingle()
    if (error) throw error
    if (!sahip) { hata(res, 404, 'Bu bahçe paylaşımda değil.'); return }
    const [prof, nesneler, uniteler, dersler] = await Promise.all([
      supabase.from('profiles').select('name').eq('id', sahip.user_id).maybeSingle(),
      supabase.from('bahce_nesneler').select('tur, item_id, subject, sinav, unite, x, z, yon').eq('user_id', sahip.user_id),
      supabase.rpc('bahce_unite_durumu', { p_user_id: sahip.user_id }),
      supabase.rpc('bahce_acik_dersler', { p_user_id: sahip.user_id }),
    ])
    for (const r of [nesneler, uniteler, dersler]) if (r.error) throw r.error
    const durumlar = (uniteler.data ?? []) as UniteSayilari[]
    res.json({
      ad: String(prof.data?.name ?? '').trim().split(/\s+/)[0] || 'Arkadaşın',
      benim: sahip.user_id === req.userId,
      nesneler: ((nesneler.data ?? []) as Nesne[]).map((n) => {
        const u = n.tur === 'agac' ? durumlar.find((v) => v.subject === n.subject && v.sinav === n.sinav && v.unite === n.unite) : undefined
        return {
          tur: n.tur, itemId: n.item_id, ders: n.subject ? DERS_ADACIK[n.subject] ?? null : null,
          evre: n.tur === 'agac' ? evreHesapla(u?.ustalik ?? 0) : null, x: n.x, z: n.z, yon: n.yon,
        }
      }),
      acikAdaciklar: acikAdaciklar(((dersler.data ?? []) as { subject: string }[]).map((d) => d.subject)),
    })
  } catch (err) {
    next(err)
  }
})

/** Şu an susamış dikili ağaçlar (yağmur ve son sulama hesaba katılır). */
async function susuzAgaclar(userId: string): Promise<{ id: string; ders: string }[]> {
  const [agaclar, uniteler] = await Promise.all([
    supabase.from('bahce_nesneler').select('id, subject, sinav, unite, sulandi_at').eq('user_id', userId).eq('tur', 'agac'),
    supabase.rpc('bahce_unite_durumu', { p_user_id: userId }),
  ])
  for (const r of [agaclar, uniteler]) if (r.error) throw r.error
  const durumlar = new Map(((uniteler.data ?? []) as UniteSayilari[]).map((u) => [uniteAnahtari(u), u]))
  const simdi = new Date(), yagmur = yagmurluMu(userId)
  return ((agaclar.data ?? []) as Nesne[]).flatMap((a) => {
    const u = durumlar.get(uniteAnahtari(a)), ders = a.subject ? DERS_ADACIK[a.subject] : undefined
    return u && ders && susuzMu(u, a.sulandi_at, simdi, yagmur) ? [{ id: a.id, ders }] : []
  })
}

// POST /garden/oyun/su-al — kuyudan bir kova su (coin düşer). Elde dolu kova varken ikincisi alınmaz.
bahceOyunuRouter.post('/su-al', async (req, res, next) => {
  try {
    const userId = req.userId!
    const { data: mevcut } = await supabase.from('inventory').select('count').eq('user_id', userId).eq('item_id', SU_ITEM).maybeSingle()
    if ((mevcut?.count ?? 0) > 0) { hata(res, 409, 'Kovan zaten dolu.'); return }
    // Susayan ağaç yokken coin boşa gitmesin
    if ((await susuzAgaclar(userId)).length === 0) { hata(res, 409, 'Şu an susayan ağacın yok, coinin sende kalsın.'); return }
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

// POST /garden/oyun/sula { nesneId } — kova −1; bir kova, ağacın adacığındaki bütün susamışlara yeter.
bahceOyunuRouter.post('/sula', async (req, res, next) => {
  try {
    const { nesneId } = req.body ?? {}
    if (!nesneId) { hata(res, 400, 'nesneId gerekli.'); return }
    const susuz = await susuzAgaclar(req.userId!)
    const ders = susuz.find((a) => a.id === String(nesneId))?.ders
    if (!ders) { hata(res, 409, 'Bu ağaç şu an susamış değil.'); return }
    const { data, error } = await supabase.rpc('bahce_sula', { p_user_id: req.userId!, p_nesne_id: String(nesneId) })
    if (error) {
      const a = rpcAnahtar(error, ['su_yok', 'agac_yok'])
      if (a === 'su_yok') { hata(res, 400, 'Kovan boş.'); return }
      if (a === 'agac_yok') { hata(res, 404, 'Ağaç bulunamadı.'); return }
      throw error
    }
    const row = (data as { sulandi_at: string; kalan_su: number }[])?.[0]
    const komsular = susuz.filter((a) => a.ders === ders && a.id !== String(nesneId)).map((a) => a.id)
    let sulananlar = [String(nesneId)]
    if (komsular.length) {
      // Kova düştü, asıl ağaç sulandı; komşular ikramdır. Yazılamazsa susuz kalırlar, coin kaybı olmaz.
      const k = await supabase.from('bahce_nesneler').update({ sulandi_at: row?.sulandi_at ?? new Date().toISOString() }).eq('user_id', req.userId!).in('id', komsular).select('id')
      if (k.error) logger.warn({ err: k.error }, 'komşu ağaçlar sulanamadı')
      else sulananlar = [...sulananlar, ...((k.data ?? []) as { id: string }[]).map((x) => x.id)]
    }
    res.json({ sulandiAt: row?.sulandi_at ?? null, kova: row?.kalan_su ?? 0, sulananlar })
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
// 'tree': eski Bahçem'den gelen yetişkin ağaç; üniteye bağlı değildir, süs ağacı olarak durur.
bahceOyunuRouter.post('/yerlestir', async (req, res, next) => {
  try {
    const { itemId, x, z, yon = 0 } = req.body ?? {}
    const item = typeof itemId === 'string' ? getCatalogItem(itemId) : null
    if (!item || !['decor', 'special', 'tree'].includes(item.kind)) { hata(res, 400, 'Geçersiz süs.'); return }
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
