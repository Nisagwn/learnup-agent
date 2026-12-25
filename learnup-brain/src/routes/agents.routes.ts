import { Router } from 'express'
import { enqueueTask, type TaskKind } from '../agents/bus.js'
import { kocaAnlat, runPusula } from '../agents/pusula.js'
import { buildPlan, otomatikIlerleme, type Plan } from '../lib/planner.js'
import { ilerlemeEkle, kalanlariDagit, planOku, planYaz, secimPlaniKur, suruyorMu, tarifOku } from '../lib/secim-plan.js'
import { gecersizIstek } from '../lib/hata.js'
import { logger } from '../utils/logger.js'
import { supabase } from '../clients/supabase.js'

/** Ajan orkestrasyonu — dispatch (async), pusula (senkron), status. */
export const agentsRouter = Router()

/**
 * HTTP'DEN TETİKLENEBİLEN GÖREV TÜRLERİ — BEYAZ LİSTE.
 *
 * ⚠️ Bu uç `kimlikli` ile mount ediliyor (app.ts), yani ROL KONTROLÜ YOK: her öğrenci
 * hesabı buraya yazabilir. Eskiden `kind` doğrudan gövdeden alınıyordu ve `TaskKind`
 * birleşiminin TAMAMI erişilebilirdi — `'eval'` dahil. `eval`, binlerce soru üzerinde
 * O(n²) benzerlik taraması koşan YÖNETİM görevidir (ritim.handleTask → evalKosVeYaz) ve
 * kendi yolu zaten admin arkasında (POST /admin/eval/kosum, requireRole('admin')).
 * Öğrenci hesabından tetiklenebilmesi bedava bir kaynak tüketim kapısıydı.
 *
 * Listeye ekleme yaparken ölçüt: "bu görevi öğrenci KENDİ hesabı için istemekte haklı mı?"
 * Sistem/yönetim görevleri buraya girmez; kendi yetkili uçlarından kuyruğa atılır.
 */
export const HTTP_GOREVLERI = new Set<TaskKind>([
  'topup', 'session', 'forge_topup',   // kendi kazanımı için soru üretimi
  'roadmap', 'plan',                    // kendi yol haritası
  'diagnose', 'closure_check',          // kendi yanılgı teşhisi
  'affect', 'nudge', 'compact',         // kendi durumu / oturum özeti
])

// Görev enqueue (async) — Ritim worker tüketir; taskId hemen döner.
agentsRouter.post('/dispatch', async (req, res, next) => {
  try {
    const body = req.body as { kind?: TaskKind; payload?: Record<string, unknown> }
    const kind: TaskKind = body.kind ?? 'topup'
    if (!HTTP_GOREVLERI.has(kind)) {
      res.status(403).json({ error: `bu görev türü HTTP'den tetiklenemez: ${String(kind)}` })
      return
    }
    const task = await enqueueTask({ userId: req.userId!, kind, payload: body.payload ?? {} })
    res.status(202).json({ taskId: task.id, status: 'PENDING' })
  } catch (err) {
    next(err)
  }
})

// Pusula orkestrasyonu (senkron tool-loop; oturumları Ritim'e delege eder).
agentsRouter.post('/pusula', async (req, res, next) => {
  try {
    const result = await runPusula(req.userId!)
    res.json(result)
  } catch (err) {
    next(err)
  }
})

const tarihMi = (t: unknown): t is string => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(+new Date(t))

/** GET /api/v1/agents/roadmap — etkin plan. Bloklar ilerlemesiyle gelir: `cozulen` null ise okunamadı. */
agentsRouter.get('/roadmap', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('roadmaps')
      .select('steps, updated_at')
      .eq('user_id', req.userId!)
      .maybeSingle()
    if (error) throw error
    const plan = (data?.steps ?? null) as Plan | null
    const days = !plan?.days ? null : tarifOku(plan) ? await ilerlemeEkle(req.userId!, plan) : await otomatikIlerleme(req.userId!, plan)
    res.json({ steps: plan && days ? { days, generated_at: plan.generated_at, inputs: plan.inputs } : null, updatedAt: data?.updated_at ?? null })
  } catch (err) {
    next(err)
  }
})

/**
 * POST /api/v1/agents/plan — planı kurar, YANITI BEKLETMEZ (Koç'a anlatım arkadan yazılır).
 *  { tur: 'otomatik' }                                     çözümlere göre yedi gün
 *  { tur: 'secim', ad, konular, gun, bosGunler }           öğrencinin seçtiği konular ve süre
 *  { tur: 'kalan' }                                        bitmeyenleri bugünden yeniden dağıt
 */
agentsRouter.post('/plan', async (req, res, next) => {
  try {
    const b = (req.body ?? {}) as Record<string, unknown>
    const userId = req.userId!
    const sinavTarihi = tarihMi(b.sinavTarihi) ? b.sinavTarihi : undefined
    let plan: Plan
    if (b.tur === 'secim') {
      const sayilar = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(Number))].filter((n) => Number.isInteger(n) && n >= 0) : [])
      const konular = sayilar(b.konular), bosGunler = sayilar(b.bosGunler).filter((g) => g < 7), gun = Number(b.gun)
      if (!konular.length || konular.length > 250) throw gecersizIstek('gecersiz_konu', 'En az bir konu seç.')
      if (!Number.isInteger(gun) || gun < 1 || gun > 180) throw gecersizIstek('gecersiz_gun', 'Süre 1 ile 180 gün arasında olmalı.')
      const ad = typeof b.ad === 'string' && b.ad.trim() ? b.ad.trim().slice(0, 60) : 'Kendi planın'
      plan = await secimPlaniKur(userId, { ad, konular, gun, bosGunler, sinavTarihi })
    } else if (b.tur === 'kalan') {
      const onceki = await planOku(userId)
      plan = suruyorMu(onceki) ? await kalanlariDagit(userId, onceki!, sinavTarihi) : await buildPlan(userId, sinavTarihi)
    } else if (b.tur === 'otomatik') plan = await buildPlan(userId, sinavTarihi)
    else throw gecersizIstek('gecersiz_tur', 'Plan türü anlaşılamadı.')
    void kocaAnlat(userId, plan).catch((err) => logger.warn({ err }, 'plan Koç masasına yazılamadı'))
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

/** GET /api/v1/agents/nudges — Koç'un bekleyen dürtmeleri (zil rozeti).
 *  POST /api/v1/agents/nudges/seen — görüldü işareti (PENDING→SENT, kendi satırları). */
agentsRouter.get('/nudges', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('nudges')
      .select('id, kind, message, created_at')
      .eq('user_id', req.userId!)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false })
      .limit(10)
    if (error) throw error
    res.json({ nudges: data ?? [] })
  } catch (err) {
    next(err)
  }
})

agentsRouter.post('/nudges/seen', async (req, res, next) => {
  try {
    const ids = Array.isArray((req.body as { ids?: unknown[] })?.ids)
      ? (req.body as { ids: unknown[] }).ids.map(Number).filter(Number.isFinite)
      : []
    if (!ids.length) {
      res.status(400).json({ error: 'ids gerekli' })
      return
    }
    const { error } = await supabase
      .from('nudges')
      .update({ status: 'SENT' })
      .in('id', ids)
      .eq('user_id', req.userId!) // sahiplik: başkasının dürtmesi işaretlenemez
      .eq('status', 'PENDING')
    if (error) throw error
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

/**
 * GÖREV DURUMU (Postgres = hakikat) — AYRI ROUTER, BİLEREK.
 *
 * ⚠️ NEDEN `agentsRouter`'DAN ÇIKARILDI: `/agents/*` app.ts'te `llmLimiter` ile mount edilir
 * (10 istek/dk/kullanıcı) çünkü oradaki uçların çoğu LLM zinciri tetikler — orada sınır hız
 * değil FATURA meselesidir. Ama bu uç TEK BİR `maybeSingle()` SELECT'tir; hiçbir LLM çağrısı
 * yapmaz. Yoklama (polling) için tasarlanmış bir ucu 10/dk kovasına koymak, onu kullanılamaz
 * kılıyordu: 3 saniyede bir yoklama = 20 istek/dk → istemci daha ilk yarım dakikada 429 alır.
 *
 * Express sıralı eşleştiği için app.ts bunu `/agents`'tan ÖNCE mount eder (aynı desen:
 * `/questions/ai` → `/questions`, app.ts §3.5.8). Böylece `/agents/status/:id` standardLimiter'a
 * (60/dk), diğer bütün `/agents/*` uçları llmLimiter'a düşer.
 *
 * ⚠️ KULLANICI KAPSAMI KORUNUR: `.eq('user_id', req.userId!)` — başkasının görev kimliğini
 * bilen biri onun durumunu okuyamaz. Yoklama ucu olması bu kapıyı gevşetmez.
 */
export const agentsStatusRouter = Router()

agentsStatusRouter.get('/:taskId', async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('agent_tasks')
      .select('id, status, result, error')
      .eq('id', req.params.taskId)
      .eq('user_id', req.userId!)
      .maybeSingle()
    if (error) throw error
    if (!data) {
      res.status(404).json({ error: 'görev bulunamadı' })
      return
    }
    res.json(data)
  } catch (err) {
    next(err)
  }
})

/** POST /api/v1/agents/isaret — { anahtar, bitti }: "çalıştım" beyanı. Puan kazandırmaz.
 *  Ayrı router: model çağırmaz, plan kurmanın dar kovasından yemesin. */
export const planIsaretRouter = Router()
planIsaretRouter.post('/', async (req, res, next) => {
  try {
    const { anahtar, bitti } = (req.body ?? {}) as { anahtar?: unknown; bitti?: unknown }
    const plan = await planOku(req.userId!)
    const gecerli = typeof anahtar === 'string' && plan?.days.some((d) => d.blocks.some((x) =>
      (x.konu_id ? `${x.konu_id}:${x.tur ?? 1}` : `${d.day}:${x.kazanim_id}`) === anahtar && (x.konu_id || x.kazanim_id > 0)))
    if (!plan || !gecerli) throw gecersizIstek('is_yok', 'Bu konu planında yok.')
    const isaretler = { ...plan.isaretler }
    if (bitti === false) delete isaretler[anahtar as string]
    else isaretler[anahtar as string] = new Date().toISOString()
    await planYaz(req.userId!, { ...plan, isaretler })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
