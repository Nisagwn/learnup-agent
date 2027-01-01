import type { Request as ExpressRequest, Response, NextFunction } from 'express'
import { z, type ZodSchema, type ZodError } from 'zod'
import { gecersizIstek } from '../lib/hata.js'
import { logger } from '../utils/logger.js'

/**
 * Zod şemasına göre body/query/param doğrulayan Express middleware'leri.
 * Şema ihlâlinde 400 + `gecersiz_istek` döner.
 */

type Req = ExpressRequest

function formatZod(err: ZodError): string[] {
  return err.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
}

/** Alan adları ve şema dili kullanıcıya değil kayda gider: ekranda "answers.0: Invalid input" görünüyordu. */
function semaHatasi(req: Req, err: ZodError) {
  logger.warn({ yol: req.path, ihlal: formatZod(err).slice(0, 5) }, 'istek şemaya uymadı')
  return gecersizIstek('gecersiz_istek', 'Gönderilen bilgi eksik ya da geçersiz. Sayfayı yenileyip yeniden dene.')
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Req, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) {
      next(semaHatasi(req, parsed.error))
      return
    }
    // Doğrulanmış veriye handler'da erişim kolaylığı için ekle (opt-in).
    ;(req as Req & { validatedBody: T }).validatedBody = parsed.data
    next()
  }
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Req, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query)
    if (!parsed.success) {
      next(semaHatasi(req, parsed.error))
      return
    }
    ;(req as Req & { validatedQuery: T }).validatedQuery = parsed.data
    next()
  }
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Req, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params)
    if (!parsed.success) {
      next(semaHatasi(req, parsed.error))
      return
    }
    ;(req as Req & { validatedParams: T }).validatedParams = parsed.data
    next()
  }
}

/** Sık kullanılan atomik şemalar */
export const IdParam = z.object({ id: z.guid() })
