import { Router } from 'express'
import { supabase } from '../clients/supabase.js'
import { pingRedis, pingSessionRedis } from '../clients/redis.js'

export const healthRouter = Router()

// Liveness — dış bağımlılık kontrolü yok, süreç ayakta mı?
healthRouter.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'learnup-brain', ts: new Date().toISOString() })
})

/** Veritabanı cevap veriyor mu? Uç kimliksiz olduğu için sonuç 5 sn saklanır, her çağrı sorguya dönmez. */
let sonDb: { zaman: number; durum: 'ok' | 'error' } | null = null
async function dbDurumu(): Promise<'ok' | 'error'> {
  if (sonDb && Date.now() - sonDb.zaman < 5_000) return sonDb.durum
  const { error } = await supabase.from('ders_kapsam').select('subject').limit(1)
    .abortSignal(AbortSignal.timeout(3_000))
  sonDb = { zaman: Date.now(), durum: error ? 'error' : 'ok' }
  return sonDb.durum
}

// Readiness — veritabanı ve Redis durumu. Sunucu içinden okunur, nginx dışarı açmaz.
// Redis bu fazda opsiyonel: 'disabled' hazır sayılır; yalnız 'error' (yapılandırılmış ama
// erişilemez) 503 döndürür.
//
// ⚠️ OTURUM DEPOSU AYRI SATIRDIR ve 503 ÜRETMEZ: oturum katmanı fail-open'dır
// (middleware/oturum.ts) — deposu düştüğünde API çalışmayı sürdürür, yalnız oturum
// iptali uygulanamaz. Bunu 503'e çevirmek, kapının kendi tasarım kararıyla çelişirdi.
// Ama GÖRÜNMEZ de kalmamalı: 'error' burada okunur, çünkü o pencerede çıkış yaptırılan
// cihazlar hâlâ içeride demektir.
healthRouter.get('/ready', async (_req, res) => {
  const [redis, oturum, db] = await Promise.all([pingRedis(), pingSessionRedis(), dbDurumu().catch(() => 'error' as const)])
  const ready = redis !== 'error' && db === 'ok'
  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'degraded',
    service: 'learnup-brain',
    deps: { db, redis, oturum },
    ts: new Date().toISOString(),
  })
})
