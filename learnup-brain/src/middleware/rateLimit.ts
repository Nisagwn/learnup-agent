import rateLimit from 'express-rate-limit'
import type { Request } from 'express'
import { RedisStore } from 'rate-limit-redis'
import { redisLimiter } from '../clients/redis.js'
import { env } from '../config/env.js'
import { krizMi } from '../lib/kriz.js'

/** Güvenlik yanıtı hiçbir sınıra takılmaz: model çağırmaz ve o anda gelmesi gerekir. */
const krizMesaji = (req: Request): boolean => typeof req.body?.message === 'string' && krizMi(req.body.message)

/** Anahtar = doğrulanmış userId. Limiter'lar requireAuth'tan SONRA mount edilir, yani
 *  userId daima vardır; IP yalnız teorik bir yedek. */
const kullaniciAnahtari = (req: Request): string => req.userId ?? req.ip ?? 'anon'

/**
 * ⚠️ HOT-PATH client'ı BURADA KULLANMA. Store, kurulduğu anda (bu modülün gövdesi çalışırken,
 * yani soket henüz açılmadan) `SCRIPT LOAD` gönderir. `enableOfflineQueue:false` olan hot-path
 * client bunu anında reddeder, rate-limit-redis reddedişi yakalamaz → unhandled rejection →
 * süreç açılışta ölür. Redis erişilebilirken bile ölüyordu; bu yüzden ayrı bir 'limiter'
 * profili var (offline queue açık + commandTimeout ile sınırlı). Bkz. clients/redis.ts.
 */
function buildStore(prefix: string): RedisStore | undefined {
  if (!redisLimiter) return undefined
  return new RedisStore({
    // @ts-expect-error ioredis v5 Redis, rate-limit-redis'in beklediği tiple tam eşleşmiyor;
    // çalışma zamanında uyumludur (send_command mevcut).
    sendCommand: (...args: string[]) => redisLimiter!.call(...args),
    prefix: `lb:rl:${prefix}:`,
  })
}

/**
 * Redis store hata verirse (kapalı, commandTimeout doldu) isteği 500'e düşürme — limitsiz geçir.
 *
 * Neden fail-OPEN: mimarinin kuralı "Redis = hot-path, yokluğu ÖZELLİK KAYBI'dır, HATA değil".
 * Redis düştüğünde tüm API'yi kapatmak, hız katmanının arızasını hakikat katmanının arızasına
 * çevirir. Kaybedilen şey dağıtık sayımdır; fatura tavanı LLM zincirlerindeki bütçe kapısında
 * ayrıca durur (bkz. model-router). Store hataları pino ile görünür kalır.
 */
const storeHatasindaGec = { passOnStoreError: true } as const

/**
 * Normal rotalar için standart limit.
 * `/api/chat` (SSE) bu limiter'a mount EDİLMEZ — bkz. chatLimiter.
 *
 * ⚠️ ESKİDEN keyGenerator YOKTU → express-rate-limit varsayılan olarak req.ip'yi kullanır.
 * Sonuç iki yönlü bozuktu:
 *   · Saldırı yönü: LLM çağıran her rota (/tests, /questions, /ai, /agents…) IP başına
 *     sınırlanıyordu. Proxy havuzu olan TEK bir hesap, pratikte SINIRSIZ ücretli LLM çağrısı
 *     yapabiliyordu — doğrudan fatura.
 *   · Ters yön: uygulama ters vekil arkasında (Docker/ingress) ve `trust proxy` hiç
 *     ayarlanmamış. O hâlde req.ip TÜM kullanıcılar için vekilin IP'si olur → herkes tek bir
 *     60/dk kovasına düşer → tek kullanıcı bütün öğrencileri kilitleyebilir.
 * Anahtar artık doğrulanmış JWT'nin userId'si: adil, sahtelenemez, vekilden bağımsız.
 *
 * Store: Redis varsa dağıtık (multi-instance güvenli), yoksa in-memory fallback.
 */
export const standardLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: kullaniciAnahtari,
  message: { error: 'cok_fazla_istek', message: 'Çok hızlı istek gönderdin. Bir dakika bekleyip yeniden dene.' },
  store: buildStore('std'),
  ...storeHatasindaGec,
})

/** Model çağırabilen yazma uçları (plan kurma) için dar limit: burada mesele hız değil, para. */
export const llmLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: kullaniciAnahtari,
  // Bu limiter'ın arkasındaki GET uçları yalnız veritabanı okur; model bütçesinden yemesin.
  skip: (req) => req.method === 'GET',
  message: { error: 'cok_fazla_uretim', message: 'Çok hızlı istek gönderdin. Bir dakika bekleyip yeniden dene.' },
  store: buildStore('llm'),
  ...storeHatasindaGec,
})

/**
 * GÜNLÜK TAVAN — dakika sınırı tek başına yetmez: dakikada 20 mesaj günde 28.800 paralı çağrıdır.
 * Sayılar yoğun çalışan bir öğrencinin çok üstünde; yalnız otomatik kötüye kullanımı keser.
 */
const gunluk = (ad: string, sinir: number, mesaj: string) => rateLimit({
  windowMs: 86_400_000,
  limit: sinir,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: kullaniciAnahtari,
  skip: (req) => req.method !== 'POST' || krizMesaji(req),
  message: { error: 'gunluk_sinir', message: mesaj },
  store: buildStore(ad),
  ...storeHatasindaGec,
})
export const gunlukSohbetLimiter = gunluk('chat-gun', env.GUNLUK_SOHBET, 'Bugünlük mesaj sınırına ulaştın. Yarın devam edebiliriz.')
export const gunlukPlanLimiter = gunluk('plan-gun', env.GUNLUK_PLAN, 'Bugün çok fazla plan kurdun. Yarın yeniden dene.')

/**
 * ANTRENMAN İPUCU: yalnız modelin GERÇEKTEN çağrılacağı istek sayılır (yanlış cevap + soru metni).
 * Sınır aşılırsa istek reddedilmez, ipucu üretilmeden sıradaki soru verilir: öğrenci takılmaz.
 */
export const ipucuLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: kullaniciAnahtari,
  skip: (req) => !(req.body?.isCorrect === false && req.body?.questionText),
  handler: (_req, res, next) => { res.locals.ipucuSiniri = true; next() },
  store: buildStore('ipucu'),
  ...storeHatasindaGec,
})

/**
 * Chat SSE için: YALNIZ istek başlatmayı sınırlar (akış süresini DEĞİL — SSE tek istektir).
 */
export const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: kullaniciAnahtari,
  skip: krizMesaji,
  message: { error: 'cok_fazla_mesaj', message: 'Çok hızlı mesaj gönderdin. Bir dakika bekleyip yeniden dene.' },
  store: buildStore('chat'),
  ...storeHatasindaGec,
})
