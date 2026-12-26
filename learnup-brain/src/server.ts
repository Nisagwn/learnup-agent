import { env } from './config/env.js'
import { logger } from './utils/logger.js'
import { createApp } from './app.js'
import { redis, redisBlocking, redisLimiter, redisSession, pingRedis, redisReady } from './clients/redis.js'
import { setInprocHandler } from './agents/bus.js'
import { handleTask } from './agents/ritim.js'

const app = createApp()

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'learnup-brain API dinlemede')
})

// Başlangıçta Redis bağlantısını doğrula (opsiyonel — başlatmayı bloklamaz).
//
// ⚠️ ÖNCE redisReady() BEKLENİR, sonra ping atılır. Doğrudan ping atmak YANLIŞ TEŞHİS ürettiriyordu:
// hot-path client `enableOfflineQueue:false` olduğu için soket açılmadan gelen PING anında reddedilir
// → süreç, Redis TAMAMEN SAĞLIKLIYKEN bile "erişilemedi" basıyordu. (Ölçüldü: uyarıdan 10ms sonra
// aynı client "redis bağlandı" logluyordu; uyarı ekranda kalıp Redis'i suçlu gösteriyordu.)
if (redis) {
  void redisReady(5000)
    .then(() => pingRedis())
    .then((status) => {
      if (status === 'ok') logger.info('redis bağlantısı doğrulandı (PONG)')
      else logger.warn({ status }, 'redis yapılandırıldı ama erişilemedi — ajan orkestrasyonu devre dışı olabilir')
    })
} else {
  // ⚠️ REDİS'SİZ DÜŞÜŞ ARTIK GERÇEK. bus.ts'te tam olarak yazılmış bir in-process kuyruk vardı
  // (eşzamanlılık 2) ama setInprocHandler HİÇ ÇAĞRILMIYORDU — yani belgelenen "zarif düşüş"
  // gerçekte YOKTU: REDIS_URL olmadan her görev sonsuza kadar PENDING'de kalıyordu (worker da
  // Redis'siz açılmıyor, dolayısıyla bekçi bile toparlamıyordu). Görevler sessizce kayboluyordu.
  // Handler burada enjekte edilir; bus → ritim döngüsel import'u böyle kırılır.
  setInprocHandler(handleTask)
  logger.warn('REDIS_URL tanımsız — ajan görevleri bu süreçte İN-PROCESS işlenecek (eşzamanlılık 2)')
}

/** Nazik kapanış — açık bağlantıları bitirip çıkar. */
let kapaniyor = false
function shutdown(signal: string, kod = 0): void {
  if (kapaniyor) return
  kapaniyor = true
  logger.info({ signal }, 'kapanıyor…')
  server.close(() => {
    logger.info('HTTP sunucusu kapandı')
    // Açık Redis soketlerini nazikçe kapat (varsa).
    void Promise.allSettled([redis?.quit(), redisBlocking?.quit(), redisLimiter?.quit(), redisSession?.quit()]).then(() =>
      process.exit(kod),
    )
  })
  // Emniyet: açık sohbet akışı kapanışı tutabilir. 20 sn sonra zorla çık (compose 30 sn bekler).
  setTimeout(() => process.exit(1), 20_000).unref()
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

// Yakalanmamış bir ret tek isteğin arızasıdır: kaydet, süreci (ve öteki öğrencileri) düşürme.
process.on('unhandledRejection', (err) => logger.error({ err }, 'yakalanmamış söz reddi'))
// Yakalanmamış istisnadan sonra süreç durumu güvenilmez: kaydet, kapan, yeniden başlatılsın.
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'yakalanmamış istisna')
  shutdown('uncaughtException', 1)
})
