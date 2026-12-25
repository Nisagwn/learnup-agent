import { Router } from 'express'
import { hesabiSil } from '../lib/hesap-sil.js'

/** Hesap işlemleri — KVKK hesap silme. (Edge: delete-account) */
export const accountRouter = Router()

// POST /api/account/delete — hesabı, bütün verisini ve Redis izlerini siler (lib/hesap-sil.ts).
accountRouter.post('/delete', async (req, res, next) => {
  try {
    // Hata metni DIŞARI VERİLMEZ (middleware/error.ts): Postgres hataları tablo ve kolon adı taşır.
    await hesabiSil(req.userId!)
    res.json({ success: true })
  } catch (err) {
    next(err)
  }
})
