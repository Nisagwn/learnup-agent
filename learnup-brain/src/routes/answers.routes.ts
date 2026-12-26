import { Router } from 'express'
import { z } from 'zod'
import { processAnswer, type AnswerBody } from '../lib/answers.js'
import { validateBody } from '../middleware/validate.js'

const metin = (n: number) => z.string().max(n).nullish()
/** Bir gün açık kalan sekme reddedilmez, süresi tavana çekilir. */
const sure = (tavan: number) => z.number().transform((n) => Math.min(tavan, Math.round(n))).nullish()

/** Bilinmeyen alanlar atılır; doğruluk (`isCorrect`) zaten sunucuda hesaplanır. */
const CevapSchema = z.object({
  questionId: metin(64), attemptId: metin(64), selectedOption: metin(2),
  subject: metin(80), topic: metin(200), subTopic: metin(200), difficulty: metin(20),
  kazanimId: z.number().int().nullish(),
  isSkipped: z.boolean().nullish(), placement: z.boolean().nullish(),
  durationMs: sure(86_400_000), durationSec: sure(86_400),
})

/**
 * POST /api/v1/answers — BİRLEŞİK cevap ucu (§B6).
 * record-answer + telemetry çift-yazımının yerini alır: tek istek → atomik yazım
 * (record_answer RPC) + sinyal penceresi + BKT-lite mastery. Yanıt sözleşmesi
 * /api/practice/record ile birebir (frontend cutover'ı düşürmeden geçsin diye).
 */
export const answersRouter = Router()

answersRouter.post('/', validateBody(CevapSchema), async (req, res, next) => {
  try {
    res.json(await processAnswer(req.userId!, (req as unknown as { validatedBody: AnswerBody }).validatedBody))
  } catch (err) {
    next(err)
  }
})
