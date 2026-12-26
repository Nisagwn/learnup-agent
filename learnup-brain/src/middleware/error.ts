import type { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger.js'
import { HttpHatasi } from '../lib/hata.js'

/** Tanımsız route → 404. */
export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'not_found', message: 'Aradığın şey bulunamadı.' })
}

/**
 * İSTEMCİDEN KAYNAKLANAN ama bizim fırlatmadığımız hatalar. Eskiden hepsi 500 dönüyordu:
 * bozuk bir istek izlemede sunucu arızası gibi görünüyor, kullanıcı ne yapacağını bilemiyordu.
 *   · express.json(): bozuk JSON (400), sınırı aşan gövde (413)
 *   · Postgres: uuid olmayan kimlik (22P02), sığmayan sayı (22003)
 */
function istemciHatasi(err: unknown): HttpHatasi | null {
  const e = err as { status?: unknown; type?: unknown; code?: unknown } | null
  if (typeof e?.type === 'string' && typeof e.status === 'number' && e.status >= 400 && e.status < 500) {
    return e.status === 413
      ? new HttpHatasi(413, 'istek_cok_buyuk', 'Gönderdiğin içerik çok büyük. Kısaltıp yeniden dene.')
      : new HttpHatasi(e.status, 'istek_okunamadi', 'İstek okunamadı. Sayfayı yenileyip yeniden dene.')
  }
  return e?.code === '22P02' || e?.code === '22003'
    ? new HttpHatasi(400, 'gecersiz_deger', 'Gönderilen bilgi geçersiz. Sayfayı yenileyip yeniden dene.')
    : null
}

/**
 * Merkezi hata yakalayıcı — middleware zincirinin EN SONUNDA mount edilir.
 * Express bir middleware'i 4 parametreli olduğunda "error handler" sayar; `_next` bu yüzden var.
 *
 * İKİ SINIF HATA:
 *  - HttpHatasi  → KASITLI. status/code/message olduğu gibi istemciye gider.
 *  - diğer her şey → BEKLENMEYEN. 500 + jenerik mesaj.
 *
 * ⚠️ Beklenmeyen hatanın `err.message`'ı artık DIŞARI ÇIKMIYOR (eskiden çıkıyordu):
 * Postgres/PostgREST hataları mesajın içinde tablo ve kolon adı taşır — o metni
 * istemciye vermek şema keşfine davetiyedir. Ayrıntı log'da kalır.
 */
export function errorHandler(ham: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const err = istemciHatasi(ham) ?? ham
  const kasitli = err instanceof HttpHatasi
  const status = kasitli ? err.status : 500
  const code = kasitli ? err.code : 'internal_error'
  const message = kasitli ? err.message : 'Beklenmeyen bir hata oluştu.'

  // 4xx istemci hatasıdır, gürültü değil → warn. 5xx bizim arızamız → error.
  logger[status >= 500 ? 'error' : 'warn']({ err: ham }, 'istek hatası')

  // SSE gibi akış zaten başladıysa gövdenin üzerine yazma.
  if (res.headersSent) return
  res.status(status).json({ error: code, message })
}
