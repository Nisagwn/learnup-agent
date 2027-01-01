import { Router } from 'express'
import { z } from 'zod'
import { supabase } from '../clients/supabase.js'
import { logger } from '../utils/logger.js'
import { routedText } from '../lib/model-router.js'
import { resolveKazanimByTopic } from '../lib/curriculum.js'
import { antrenmanSorusu } from '../lib/test-modes.js'
import { cozulenSorular } from '../lib/cozulenler.js'
import { acikOdevSorulari } from '../lib/acik-odev.js'
import { cevabiDenetle } from '../lib/cevap-anahtari.js'
import { validateBody } from '../middleware/validate.js'
import { ipucuLimiter } from '../middleware/rateLimit.js'
import { MESAJ_SINIRI } from '../lib/mesaj-siniri.js'
import { poolTopics } from './aiquestions.routes.js'
import { fetchAll, kesin } from '../lib/pg.js'
import { dengeliSec } from '../lib/dengeli-sec.js'

/** Adaptif pratik motoru + otoriter gamification yazımı.
 *  (Edge: submit-answer [adaptif sıradaki soru], record-answer [XP/seri/görev/rozet/SRS]) */
export const practiceRouter = Router()

/**
 * DB satırını (snake_case) client'ın beklediği çift-şemalı biçime indirger.
 *
 * ⚠️ CEVAP KÂHİNİ KAPALI. Bu fonksiyon `...q` ile satırın TAMAMINI yayıyor, üstüne bir de
 * `correctAnswer` + `correct_answer` + `explanation` ekliyordu — yani öğrenci soruyu daha
 * cevaplamadan doğru şıkkı görüyordu. Aynı repoda assignments.routes'un `sorulariSoy()`
 * fonksiyonu bu alanları KASTEN soyuyor; disiplin bu uçta uygulanmamıştı.
 *
 * Artık BEYAZ LİSTE: yalnız soruyu göstermek için gereken alanlar geçer. Doğru şık ve
 * çözüm, cevap verildikten SONRA `/api/v1/answers` yanıtında döner (lib/answers.ts §6).
 */
function shapeQuestion(q: any) {
  if (!q) return null
  const options = Array.isArray(q.options) ? q.options : Object.values(q.options || {})
  const questionText = q.question_text ?? q.text ?? ''
  return {
    id: q.id ?? null,
    text: questionText,
    question_text: questionText,
    options,
    isAI: !!(q.is_ai_generated ?? q.isAI),
    is_ai_generated: !!(q.is_ai_generated ?? q.isAI),
    category: q.category ?? q.subject ?? null,
    subject: q.subject ?? q.category ?? null,
    topic: q.topic ?? null,
    sub_topic: q.sub_topic ?? null,
    difficulty: q.difficulty ?? null,
    kazanim_id: q.kazanim_id ?? null,
    kazanim: q.kazanim ?? null,
  }
}

/**
 * GET /api/practice/suggest — "Koç seçsin": bugün çalışılacak kazanımı öner.
 *
 * Kural: pratik YALNIZ havuzdan okur (canlı üretim yok) → öneri de havuzda sorusu olan
 * kazanımlardan olmalı, yoksa öğrenci boş sete düşer. İki katman:
 *   1) EN ZAYIF ∩ HAVUZ: weak_kazanimlar (mastery) ile havuz konularını kesiştir.
 *   2) YEDEK (yeni öğrenci — mastery henüz yok, attempts<3): havuzun EN DOLU konusu.
 * Öneri yoksa (havuz tümüyle boş) reason='empty' döner → istemci "havuzu doldur" der.
 */
practiceRouter.get('/suggest', async (req, res, next) => {
  try {
    const userId = req.userId!
    const topics = await poolTopics()
    if (!topics.length) {
      res.json({ kazanim: null, reason: 'empty' })
      return
    }
    const havuzda = new Set(topics.map((t) => t.kazanimId))

    // 1) Zayıf ∩ havuz
    const { data: zayif } = await kesin(supabase.rpc('weak_kazanimlar', { p_user_id: userId, p_limit: 20 }))
    const eslesen = (zayif ?? []).find((z: any) => havuzda.has(Number(z.kazanim_id)))
    const t = eslesen ? topics.find((x) => x.kazanimId === Number(eslesen.kazanim_id)) : null
    if (eslesen && t) {
      res.json({
        kazanim: { kazanimId: t.kazanimId, code: t.code, title: t.title, subject: t.subject, count: t.count },
        reason: 'weak',
        wrongRate: Number(eslesen.wrong_rate) || null,
      })
      return
    }

    // 2) Yedek: havuzun en dolu konusu (poolTopics zaten adete göre sıralı)
    const y = topics[0]
    res.json({
      kazanim: { kazanimId: y.kazanimId, code: y.code, title: y.title, subject: y.subject, count: y.count },
      reason: 'fallback',
    })
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/practice/tanisma: tanışma sınavının 10 sorusu. Yalnız TYT dersleri (herkesin ortak
 * alanı), derslere dengeli ve her denemede farklı; zor soru yok, ilk izlenim gözdağı olmasın.
 */
const TANISMA_ADET = 10

practiceRouter.get('/tanisma', async (_req, res, next) => {
  try {
    const [{ data: tyt }, havuz] = await Promise.all([
      kesin(supabase.from('ders_kapsam').select('subject').eq('tyt', true)),
      fetchAll<{ id: string; subject: string }>(() =>
        supabase.from('yks_ai_questions').select('id, subject')
          .eq('verified', true).eq('karantina', false).in('difficulty', ['kolay', 'orta']),
      ),
    ])
    const dersler = new Set((tyt ?? []).map((d) => d.subject as string))
    const idler = dengeliSec(havuz.filter((q) => dersler.has(q.subject)), TANISMA_ADET)
    if (!idler.length) { res.json({ questions: [] }); return }
    const { data, error } = await supabase
      .from('yks_ai_questions').select('id, subject, kazanim_id, topic, question_text, options, difficulty').in('id', idler)
    if (error) throw error
    const sira = new Map(idler.map((id, i) => [id, i]))
    res.json({ questions: (data ?? []).sort((a, b) => sira.get(a.id)! - sira.get(b.id)!) })
  } catch (err) {
    next(err)
  }
})

/**
 * GET /api/practice/review — SRS vadesi gelen kartlardan Çöz'e hazır tekrar seti.
 * Leitner kutuları applySrsAnswer ile ilerliyor ama vade hiçbir yerde GÖRÜNMÜYORDU.
 * Sorular yks tablolarından YALNIZ verified=true çekilir — cevaplanabilir_sorular
 * view'inde verified kolonu YOK (0013), oradan servis etmek denetimsiz soru sızdırırdı.
 *
 * ⚠️ `count` = SERVİS EDİLEBİLEN SORU SAYISI, vadeli kart sayısı DEĞİL.
 * Eskiden `count: kartlar.length` dönüyordu; arayüz onu "10 soruluk tekrar" etiketiyle
 * birleştirince öğrenci "10 soru" deyip 4 soru gören bir ekranla karşılaşıyordu — çünkü
 * kartların bir kısmı aşağıdaki elemede sessizce düşüyor (çıkmış/öğretmen havuzu,
 * verified=false, karantina). Arayüzün sayı basacağı TEK alan servis edilebilen settir.
 * Elenen bakiye `vadeliKart`ta ayrıca döner (teşhis/telemetri; ekranda sayı olarak
 * gösterilmez — "vadesi geldi ama veremiyorum" ürün vaadi değildir).
 */
const REVIEW_TARAMA = 120   // taranan vadeli kart tavanı
const REVIEW_SET = 10       // bir tekrar oturumundaki soru tavanı

practiceRouter.get('/review', async (req, res, next) => {
  try {
    const userId = req.userId!
    const simdi = new Date().toISOString()
    // count:'exact' → `vadeli`, limit'ten BAĞIMSIZ gerçek vadeli kart sayısı (PostgREST
    // Content-Range). Tarama tavanı 30 değil 120: eski çıkmış kartları vade sırasının
    // başını doldurduğunda 30'luk pencere elemeden sonra 3-5 soruya iniyordu — set
    // dolmadan aç kalıyordu. 120 kart tarayıp 10 soruya kesmek bu açlığı bitirir.
    const { data: due, count: vadeli, error } = await supabase
      .from('srs_cards')
      .select('question_id, next_review_at', { count: 'exact' })
      .eq('user_id', userId)
      .not('next_review_at', 'is', null)
      .lte('next_review_at', simdi)
      .order('next_review_at', { ascending: true })
      .limit(REVIEW_TARAMA)
    if (error) throw error
    const kartlar = due ?? []
    const vadeliKart = vadeli ?? kartlar.length
    if (!kartlar.length) {
      res.json({ count: 0, vadeliKart: 0, questions: [] })
      return
    }
    const ids = [...new Set(kartlar.map((k) => String(k.question_id)))]
    // correct_option/solution BİLEREK YOK: tekrar seti de cevabı önden vermez (bkz. shapeQuestion).
    const SECIM = 'id, subject, kazanim_id, question_text, options, difficulty'
    // TELİF KARARI (2026-07-22): yks_questions (çıkmış ÖSYM) buradan da OKUNMAZ — SRS kartı
    // Arşiv döneminden bir çıkmışa işaret ediyorsa, eski `questions` (öğretmen) havuzu kartları
    // gibi sessizce atlanır. Tekrar seti yalnız AI havuzundan kurulur.
    // 0025: karantinadaki soru tekrar setine de girmez (kartı sessizce atlanır).
    const { data: ai } = await kesin(supabase
      .from('yks_ai_questions').select(SECIM).in('id', ids)
      .eq('verified', true).eq('karantina', false))
    const byId = new Map<string, unknown>()
    for (const q of ai ?? []) byId.set(String((q as { id: string }).id), q)
    // Vade sırası korunur; AI havuzunda karşılığı olmayan kartlar (öğretmen/çıkmış) atlanır
    const questions = ids.map((id) => byId.get(id)).filter(Boolean).slice(0, REVIEW_SET)
    res.json({ count: questions.length, vadeliKart, questions })
  } catch (err) {
    next(err)
  }
})

const metin = (n: number) => z.string().max(n).nullish()
const SonrakiSchema = z.object({
  subject: metin(80), topic: metin(200), sub_topic: metin(200), concept_tag: metin(200), conceptTag: metin(200),
  questionId: metin(64), questionText: metin(10_000), givenAnswer: metin(4_000),
  isCorrect: z.boolean().nullish(),
  difficulty: z.coerce.number().int().min(1).max(3).nullish().catch(null),
  duration: z.number().min(0).max(86_400).nullish().catch(null),
  // Uzun bir oturum reddedilmez; en yenileri yeter, çözülmüş sorular zaten sunucudan da okunur.
  solvedQuestionIds: z.array(z.string().max(64)).max(5_000).transform((l) => l.slice(-300)).nullish(),
})

// POST /api/practice/next — cevabı analitik kaydeder ve SIRADAKI adaptif soruyu döndürür.
practiceRouter.post('/next', validateBody(SonrakiSchema), ipucuLimiter, async (req, res, next) => {
  try {
    const userId = req.userId!
    const body = ((req as unknown) as { validatedBody: z.infer<typeof SonrakiSchema> }).validatedBody
    const {
      subject: reqSubject = null, topic: reqTopic = null, sub_topic: reqSubTopic = null,
      isCorrect = null, givenAnswer = null, duration = null, questionId = null, questionText = null,
    } = body

    const subject = reqSubject || reqTopic || 'Matematik'
    const topic = reqTopic || subject
    const sub_topic = reqSubTopic || body.concept_tag || body.conceptTag || 'Genel'
    // `Number(duration) || 15`: 0 saniye (anlık cevap) FALSY olduğu için 15'e yuvarlanıyordu —
    // hız temelli ölçümler (tuzak analizi, duration_ms) tam da en anlamlı uçta bozuluyordu.
    const durationValue = duration ?? 15
    const solvedFromClient = body.solvedQuestionIds ?? []

    // Quiz session: son 30 soru id + mevcut zorluk
    const { data: sessionRow } = await kesin(supabase.from('quiz_sessions').select('*').eq('user_id', userId).maybeSingle())
    const sessionData: any = sessionRow || { user_id: userId, current_difficulty: 2, last_30_ids: [] }
    let last30Ids: string[] = Array.isArray(sessionData.last_30_ids)
      ? sessionData.last_30_ids.map((x: any) => String(x))
      : []
    const difficultyNum = body.difficulty || Number(sessionData.current_difficulty) || 2

    /**
     * Doğruluk SUNUCUDA hesaplanır; gövdedeki `isCorrect` yalnız ipucu isteğidir. Açık ödevdeki
     * soru denetlenmez: dönen seviye "doğru bildin" demek olurdu. null: hesaplanamadı, kayda da
     * seviyeye de işlemez.
     */
    const odevSorulari = await acikOdevSorulari(userId)
    const denetim = await cevabiDenetle(questionId, givenAnswer)
    const sonuc = denetim && !odevSorulari.has(denetim.id) ? denetim : null

    if (questionId) {
      last30Ids = Array.from(new Set([...last30Ids, denetim?.id ?? String(questionId)]))
      if (last30Ids.length > 30) last30Ids.shift()
    }
    const excludeIds = new Set<string>([...last30Ids, ...solvedFromClient])

    // Pedagojik ipucu (yanlış cevapta)
    let pedagogicalHint: string | null = null
    // İstemci koşulu ipucuLimiter.skip ile aynı kalmalı: sayılmayan istek modele gitmesin.
    if (sonuc?.dogru === false && isCorrect === false && questionText && !res.locals.ipucuSiniri) {
      try {
        const hintPrompt = `Öğrenci şu soruyu yanlış cevapladı:
Soru: ${sonuc.soru.slice(0, MESAJ_SINIRI)}
Seçtiği Yanlış Cevap: ${String(givenAnswer).slice(0, 300)}

Lütfen öğrenciyi motive edecek ve bu hatasındaki konsept eksiğini anlamasını sağlayacak tam 2 cümlelik pedagojik bir ipucu üret.`
        pedagogicalHint = (await routedText('chat', {
          messages: [{ role: 'user', content: hintPrompt }], temperature: 0.6, max_tokens: 150,
        })).trim()
      } catch (hintErr) {
        logger.warn({ err: hintErr }, 'Pedagojik ipucu üretilemedi')
      }
    }

    // Analitik kaydı (user_answers) — izole
    // ⚠️ supabase-js SORGU HATALARINDA REJECT ETMEZ — `{ data, error }` döndürür.
    // Buradaki try/catch bu yüzden ÖLÜ KODDU: `error` hiç okunmadığı için user_answers
    // insert'i sessizce düşüyor, catch bloğu da hiçbir zaman çalışmıyordu. Bu tablo
    // admin-havuz'un ampirik zorluk ölçümünü besliyor: sessiz kayıp doğrudan yanlış ölçüme dönüşür.
    if (sonuc) {
      const { error: aErr } = await supabase.from('user_answers').insert({
        user_id: userId,
        question_id: sonuc.id,
        subject,
        sub_topic: sub_topic || null,
        is_correct: sonuc.dogru,
        given_answer: String(givenAnswer),
        skipped: false,
        duration: durationValue,
      })
      if (aErr) logger.warn({ err: aErr }, 'user_answers kaydı başarısız')
    }

    // Sıradaki zorluk — adaptif tier [1,3]
    let nextDifficultyNum = difficultyNum
    if (sonuc?.dogru === true) nextDifficultyNum = Math.min(3, difficultyNum + 1)
    else if (sonuc?.dogru === false) nextDifficultyNum = Math.max(1, difficultyNum - 1)

    // ── Sonraki soru: YALNIZ denetlenmiş havuzdan, öğrencinin çözmediği ──
    // Soru üretimi burada beklenmez; havuzu yönetici doldurur.
    const cozulenler = await cozulenSorular(userId)
    const haric = new Set<string>([...excludeIds, ...cozulenler.keys(), ...odevSorulari])
    const zorluk = nextDifficultyNum === 1 ? 'kolay' : nextDifficultyNum === 3 ? 'zor' : 'orta'
    // Konu verilmediyse dersin tamamı: ders adını konu gibi eşlemek seti tek konuya hapsediyordu.
    const konu = sub_topic !== 'Genel' ? sub_topic : topic
    const eslesme = konu === subject ? null : await resolveKazanimByTopic(subject, konu)
      .catch((err) => { logger.warn({ err }, 'kazanım çözümlenemedi'); return null })

    const secilen =
      (eslesme ? await antrenmanSorusu({ subject, kazanimId: eslesme.node.id, zorluk, haric }) : null) ??
      (await antrenmanSorusu({ subject, zorluk, haric }))
    let newQuestion: any = secilen && {
      ...secilen,
      options: ['A', 'B', 'C', 'D', 'E'].map((L) => secilen.options[L as 'A']),
      subject, sub_topic, topic: secilen.topic ?? topic, is_ai_generated: true,
    }
    // Komşu zorluktan soru geldiyse gösterilen ve saklanan seviye GERÇEK zorluktur.
    if (secilen) nextDifficultyNum = { kolay: 1, orta: 2, zor: 3 }[secilen.difficulty] ?? nextDifficultyNum

    // Yedek: eski `questions` havuzu, yine yalnız denetlenmiş ve çözülmemiş satırlar.
    if (!newQuestion) {
      const { data } = await kesin(supabase.from('questions').select('*')
        .eq('category', subject).eq('verified', true).limit(500))
      const kalan = (data ?? []).filter((q: any) => !haric.has(String(q.id)))
      const yakinlik = (q: any) => (q.sub_topic === sub_topic ? 2 : q.topic === topic ? 1 : 0)
      const enYakin = Math.max(...kalan.map(yakinlik))
      const aday = kalan.filter((q: any) => yakinlik(q) === enYakin)
      newQuestion = aday[Math.floor(Math.random() * aday.length)] ?? null
    }

    // Soru gerçekten bittiyse nedenini söyle: hepsi çözüldü mü, bu derste hiç soru yok mu?
    let bitis: string | null = null
    if (!newQuestion) {
      const { count } = await kesin(supabase.from('yks_ai_questions').select('id', { count: 'exact', head: true })
        .eq('subject', subject).eq('verified', true).eq('karantina', false))
      bitis = count
        ? 'Bu dersteki antrenman sorularının hepsini çözdün. Eski sorulara tekrar destesinden dönebilirsin.'
        : 'Bu ders için henüz antrenman sorusu yok.'
    }

    // Session güncelle (7 gün TTL) — aynı ölü-catch hatası burada da vardı.
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    const { error: sErr } = await supabase.from('quiz_sessions').upsert(
      { user_id: userId, current_difficulty: nextDifficultyNum, last_30_ids: last30Ids, expires_at: expiresAt },
      { onConflict: 'user_id' },
    )
    if (sErr) logger.warn({ err: sErr }, 'quiz_sessions güncellenemedi')

    res.json({
      success: true,
      stats: {
        currentLevel: nextDifficultyNum,
        correctStreak: sonuc?.dogru === true ? 1 : 0,
        wrongStreak: sonuc?.dogru === false ? 1 : 0,
      },
      nextQuestion: shapeQuestion(newQuestion),
      bitis,
      pedagogicalHint,
      mastery: { topic, value: null, levelUp: false, levelName: null },
    })
  } catch (err) {
    next(err)
  }
})
