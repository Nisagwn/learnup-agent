import { Router } from 'express'
import { z } from 'zod'
import { supabase } from '../clients/supabase.js'
import { kesin } from '../lib/pg.js'
import { HttpHatasi } from '../lib/hata.js'
import { validateBody, validateParams, IdParam } from '../middleware/validate.js'

const SubmitSchema = z.object({
  assignmentId: z.string().uuid(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    selectedIndex: z.number().int().min(0),
  })).max(200).default([]),
})

const TargetedSubmitSchema = z.object({
  targetedAssignmentId: z.string().uuid(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    selectedIndex: z.number().int().min(0),
  })).max(200).default([]),
})

/** Ödevler — otoriter (backend) puanlama. record-answer ÇAĞRILMAZ (çift sayım yok).
 *  (Edge: submit-assignment, submit-targeted-assignment)
 *
 * ⚠️ YETKİ SINIRI: bu servis SERVICE-ROLE anahtarı kullanır → RLS BAYPAS EDİLİR.
 * Postgres artık kimseyi korumuyor; her sorgunun JWT'den gelen req.userId'ye kapsanması
 * ZORUNLU. Gövdeden gelen bir id'yi sahiplik kontrolü olmadan kullanmak = doğrudan IDOR.
 */
export const assignmentsRouter = Router()

/** answers[i] = { questionId, selectedIndex }; seçilen metin correct_answer ile eşleşirse doğru. */
function scoreAnswers(
  answers: Array<{ questionId: string; selectedIndex: number }>,
  byId: Map<string, any>,
): number {
  let correctCount = 0
  for (const ans of answers) {
    const q = byId.get(String(ans?.questionId))
    if (!q) continue
    const opts = Array.isArray(q.options) ? q.options : []
    const idx = Number(ans?.selectedIndex)
    if (!Number.isInteger(idx) || idx < 0 || idx >= opts.length) continue // boş/geçersiz
    if (String(opts[idx]) === String(q.correct_answer)) correctCount += 1
  }
  return correctCount
}

async function loadQuestionsById(questionIds: string[]): Promise<Map<string, any>> {
  if (questionIds.length === 0) return new Map()
  const { data } = await kesin(supabase.from('questions').select('id, options, correct_answer').in('id', questionIds))
  const byId = new Map<string, any>((data || []).map((r: any) => [String(r.id), r]))
  // Tek gönderim hakkı var: hiçbir soru okunamadıysa 0 puan yazıp hakkı yakmaktansa dur.
  if (!byId.size) throw new HttpHatasi(503, 'sorular_okunamadi', 'Ödevin soruları şu an okunamadı. Cevapların gönderilmedi, biraz sonra yeniden dene.')
  return byId
}

/** Soru satırını İSTEMCİYE GÜVENLİ hâle soy: correct_answer/explanation ASLA gitmez
 *  (cevap kâhini — puanlama yalnız sunucuda; submit uçları zaten tek-gönderimli). */
function sorulariSoy(rows: any[]): any[] {
  return rows.map((q: any) => ({
    id: q.id,
    question_text: q.question_text ?? q.text ?? '',
    options: Array.isArray(q.options) ? q.options : Object.values(q.options ?? {}),
    subject: q.category ?? q.subject ?? null,
    topic: q.topic ?? null,
    difficulty: q.difficulty ?? null,
  }))
}

/** GET /api/v1/assignments — öğrencinin ödev panosu: sınıf ödevleri (öğretmen üzerinden,
 *  submit ile AYNI sahiplik kuralı) + hedefli setler (student_id=ben) + gönderim durumu. */
assignmentsRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.userId!
    const { data: profil } = await kesin(supabase
      .from('profiles').select('teacher_id').eq('id', userId).single())
    const teacherId = (profil as any)?.teacher_id ?? null

    const [sinif, hedefli, gonderim] = await Promise.all([
      teacherId
        ? kesin(supabase.from('assignments').select('*').eq('teacher_id', teacherId)
            .order('created_at', { ascending: false }).limit(50))
        : Promise.resolve({ data: [] as any[], error: null }),
      kesin(supabase.from('targeted_assignments').select('*').eq('student_id', userId)
        .order('created_at', { ascending: false }).limit(50)),
      kesin(supabase.from('assignment_submissions').select('*').eq('student_id', userId).limit(200)),
    ])

    const subBy = new Map((gonderim.data ?? []).map((s: any) => [String(s.assignment_id), s]))

    /**
     * ⚠️ ARŞİVLENMİŞ ÖDEV LİSTEDE KALMAZ — AMA GÖNDERİLMİŞSE KALIR.
     *
     * Öğretmen artık ödevi kapatabiliyor (PATCH/DELETE /teacher/odev/:id). Süzgeç
     * olmasaydı kapatılan ödev öğrencinin panosunda durmaya devam eder, öğrenci açar,
     * çözer ve ancak GÖNDERİRKEN "Bu ödev artık açık değil" (409) duvarına çarpardı —
     * yani öğretmenin "kaldırdım" dediği ödev, öğrenciye emeğini boşa harcatırdı.
     * Kapının kendisi `submit`te zaten var (`status !== 'active'` → 409); liste onunla
     * AYNI ölçüyü kullanır.
     *
     * Zaten GÖNDERİLMİŞ olan arşiv ödevleri görünür kalır: onlar öğrencinin geçmişi ve
     * aldığı puan orada yazıyor. Kapatma, yapılmış işi silmek değildir (aynı gerekçe
     * DELETE ucunun "gönderim varsa silme, arşivle" kararında da var).
     */
    const gorunurOdevler = ((sinif.data as any[]) ?? []).filter(
      (a: any) => a.status === 'active' || subBy.has(String(a.id)),
    )

    res.json({
      teacherId,
      assignments: gorunurOdevler.map((a: any) => {
        const s = subBy.get(String(a.id))
        return {
          id: a.id,
          /** 'active' dışı = kapalı. İstemci bunu "kapandı" rozetiyle gösterebilir; alan
           *  olmadan gönderilmiş bir arşiv ödevi hâlâ açıkmış gibi görünürdü. */
          status: a.status ?? 'active',
          title: a.title ?? a.name ?? 'Ödev',
          createdAt: a.created_at ?? null,
          dueDate: a.due_date ?? null,
          soruSayisi: Array.isArray(a.question_ids) ? a.question_ids.length : 0,
          submission: s
            ? { score: s.score ?? null, maxScore: s.max_score ?? null, submittedAt: s.created_at ?? null }
            : null,
        }
      }),
      targeted: ((hedefli.data as any[]) ?? []).map((t: any) => ({
        id: t.id,
        title: t.title ?? 'Hedefli Set',
        createdAt: t.created_at ?? null,
        status: t.status ?? 'pending',
        soruSayisi: Array.isArray(t.question_ids) ? t.question_ids.length : 0,
        score: t.score ?? null,
        maxScore: t.max_score ?? null,
        completedAt: t.completed_at ?? null,
      })),
    })
  } catch (err) {
    next(err)
  }
})

/** GET /api/v1/assignments/:id/questions — sınıf ödevinin soruları (cevapsız).
 *  Sahiplik: submit ile birebir aynı kural (öğretmenim ≠ ödevin öğretmeni → 403). */
assignmentsRouter.get('/:id/questions', validateParams(IdParam), async (req, res, next) => {
  try {
    const userId = req.userId!
    const { id } = ((req as unknown) as { validatedParams: z.infer<typeof IdParam> }).validatedParams
    const { data: assignment } = await kesin(supabase
      .from('assignments').select('id, teacher_id, question_ids, title').eq('id', id).maybeSingle())
    if (!assignment) {
      res.status(404).json({ error: 'Ödev bulunamadı.' })
      return
    }
    const { data: profil } = await kesin(supabase.from('profiles').select('teacher_id').eq('id', userId).single())
    if (!(profil as any)?.teacher_id || (profil as any).teacher_id !== (assignment as any).teacher_id) {
      res.status(403).json({ error: 'Bu ödev sana atanmamış.' })
      return
    }
    const ids = Array.isArray((assignment as any).question_ids)
      ? (assignment as any).question_ids.map((x: any) => String(x)) : []
    const { data: sorular } = ids.length
      ? await kesin(supabase.from('questions').select('*').in('id', ids))
      : { data: [] as any[] }
    // Ödevdeki sıra korunur
    const byId = new Map(((sorular as any[]) ?? []).map((q: any) => [String(q.id), q]))
    const sirali = ids.map((id: string) => byId.get(id)).filter(Boolean)
    res.json({ id: (assignment as any).id, title: (assignment as any).title ?? 'Ödev', questions: sorulariSoy(sirali) })
  } catch (err) {
    next(err)
  }
})

/** GET /api/v1/assignments/targeted/:id/questions — hedefli setin soruları (cevapsız). */
assignmentsRouter.get('/targeted/:id/questions', validateParams(IdParam), async (req, res, next) => {
  try {
    const userId = req.userId!
    const { id } = ((req as unknown) as { validatedParams: z.infer<typeof IdParam> }).validatedParams
    const { data: ta } = await kesin(supabase
      .from('targeted_assignments').select('id, student_id, question_ids, title')
      .eq('id', id).eq('student_id', userId).maybeSingle())
    if (!ta) {
      res.status(404).json({ error: 'Hedefli set bulunamadı.' })
      return
    }
    const ids = Array.isArray((ta as any).question_ids)
      ? (ta as any).question_ids.map((x: any) => String(x)) : []
    const { data: sorular } = ids.length
      ? await kesin(supabase.from('questions').select('*').in('id', ids))
      : { data: [] as any[] }
    const byId = new Map(((sorular as any[]) ?? []).map((q: any) => [String(q.id), q]))
    const sirali = ids.map((id: string) => byId.get(id)).filter(Boolean)
    res.json({ id: (ta as any).id, title: (ta as any).title ?? 'Hedefli Set', questions: sorulariSoy(sirali) })
  } catch (err) {
    next(err)
  }
})

// POST /api/assignments/submit — küratörlü ödev gönderimi.
assignmentsRouter.post('/submit', validateBody(SubmitSchema), async (req, res, next) => {
  try {
    const userId = req.userId!
    const { assignmentId, answers } =
      ((req as unknown) as { validatedBody: z.infer<typeof SubmitSchema> }).validatedBody

    const { data: assignment } = await kesin(supabase
      .from('assignments')
      .select('*')
      .eq('id', assignmentId)
      .maybeSingle())
    if (!assignment) {
      res.status(404).json({ error: 'Ödev bulunamadı.' })
      return
    }

    // SAHİPLİK: assignments'ta öğrenci kolonu YOK (yalnız teacher_id) → ödev sınıf geneli.
    // Bağ, öğrencinin KENDİ öğretmeni üzerinden kurulur: ödevi ancak o öğretmenin öğrencisi
    // gönderebilir. Bu kontrol olmadan herhangi bir kullanıcı, hiç atanmadığı bir ödeve
    // gönderim yapabiliyordu.
    const { data: profil } = await kesin(supabase
      .from('profiles')
      .select('teacher_id')
      .eq('id', userId)
      .single())
    if (!profil?.teacher_id || profil.teacher_id !== assignment.teacher_id) {
      res.status(403).json({ error: 'Bu ödev sana atanmamış.' })
      return
    }

    // ÖDEV PENCERESİ: son tarih ve durum HİÇ kontrol edilmiyordu — öğretmen due_date
    // yazıyor (teacher.routes), arayüz gösteriyor, ama süresi 3 ay geçmiş ya da arşivlenmiş
    // bir ödev bugün gönderilebiliyordu. Özellik görünürde vardı, fiilen yoktu.
    if (assignment.status && assignment.status !== 'active') {
      res.status(409).json({ error: 'Bu ödev artık açık değil.' })
      return
    }
    if (assignment.due_date && new Date(assignment.due_date).getTime() < Date.now()) {
      res.status(409).json({ error: 'Bu ödevin son tarihi geçti.' })
      return
    }

    // CEVAP KÂHİNİ KAPANIYOR: yanıt gövdesi correctCount döndürüyor. Tekrar tekrar gönderip
    // selectedIndex değiştirerek doğru cevaplar puandan geri okunabiliyordu. Tek gönderim.
    // ⚠️ Bu ön kontrol YARIŞA AÇIK (select→insert atomik değil): iki sekmeden aynı anda
    // gönderim ikisi de `oncekiler=0` okur. Gerçek garanti 0036'daki
    // `unique(assignment_id, student_id)` kısıtıdır; buradaki kontrol yalnız kullanıcıya
    // düzgün mesaj vermek için. Kısıt ihlali aşağıda 23505 → 409 olarak yakalanır.
    const { count: oncekiler } = await kesin(supabase
      .from('assignment_submissions')
      .select('*', { count: 'exact', head: true })
      .eq('assignment_id', assignmentId)
      .eq('student_id', userId))
    if ((oncekiler ?? 0) > 0) {
      res.status(409).json({ error: 'Bu ödevi zaten gönderdin.' })
      return
    }

    const questionIds: string[] = Array.isArray(assignment.question_ids)
      ? assignment.question_ids.map((x: any) => String(x))
      : []
    const byId = await loadQuestionsById(questionIds)
    const correctCount = scoreAnswers(answers, byId)
    // ⚠️ maxScore ÖDEVİN soru sayısıdır, istemcinin gönderdiği cevap sayısı DEĞİL.
    // Eskiden `answers.length || questionIds.length`: 20 soruluk ödevde yalnız bildiği
    // 1 soruyu gönderen öğrenci correctCount=1 / maxScore=1 → panelde %100 görünüyordu.
    // Öğretmenin gördüğü tek somut ölçüt sistematik olarak yanlıştı.
    const maxScore = questionIds.length || answers.length || 0

    const { data: inserted, error: iErr } = await supabase
      .from('assignment_submissions')
      .insert({
        assignment_id: assignmentId,
        student_id: userId,
        teacher_id: assignment.teacher_id || null,
        status: 'submitted',
        answers,
        auto_score: correctCount,
        score: correctCount,
        max_score: maxScore,
        correct_count: correctCount,
      })
      .select('*')
      .single()
    if (iErr) {
      // 23505 = unique_violation → yarışı kaybeden ikinci gönderim (0036 kısıtı).
      if (iErr.code === '23505') {
        res.status(409).json({ error: 'Bu ödevi zaten gönderdin.' })
        return
      }
      throw iErr   // iErr.message dışarı verilmez (şema keşfi)
    }

    res.json({
      success: true,
      autoScore: correctCount,
      score: correctCount,
      maxScore,
      correctCount,
      submissionId: inserted?.id ?? null,
    })
  } catch (err) {
    next(err)
  }
})

// POST /api/assignments/targeted/submit — hedefli set gönderimi (targeted_assignments → completed).
assignmentsRouter.post('/targeted/submit', validateBody(TargetedSubmitSchema), async (req, res, next) => {
  try {
    const userId = req.userId!
    const { targetedAssignmentId, answers } =
      ((req as unknown) as { validatedBody: z.infer<typeof TargetedSubmitSchema> }).validatedBody

    // SAHİPLİK: set BANA mı atanmış? (student_id, targeted_assignments'ta NOT NULL)
    // Bu filtre olmadan herhangi bir öğrenci, herhangi bir kurbanın setini sıfırlayıp
    // "completed" işaretleyebiliyordu — cevaplarını da ezerek.
    const { data: ta } = await kesin(supabase
      .from('targeted_assignments')
      .select('*')
      .eq('id', targetedAssignmentId)
      .eq('student_id', userId)
      .maybeSingle())
    if (!ta) {
      res.status(404).json({ error: 'Hedefli set bulunamadı.' })
      return
    }

    // TEK GÖNDERİM — kardeş uç /submit'te bu kural "cevap kâhinini kapatmanın TEK dayanağı"
    // olarak yazılmıştı, hedefli sette HİÇ YOKTU. Öğrenci aynı seti sonsuz kez gönderip her
    // seferinde yanıttaki `autoScore`'u okuyor; şıkları tek tek deneyip skorun arttığı yeri
    // gözleyerek doğru cevapları birer birer türetebiliyordu. `status:'completed'` ve
    // `completed_at` da her turda yeniden yazılıyordu.
    if (ta.status === 'completed') {
      res.status(409).json({ error: 'Bu seti zaten gönderdin.' })
      return
    }

    const questionIds: string[] = Array.isArray(ta.question_ids) ? ta.question_ids.map((x: any) => String(x)) : []
    const byId = await loadQuestionsById(questionIds)
    const correctCount = scoreAnswers(answers, byId)
    const maxScore = questionIds.length || answers.length || 0   // setin soru sayısı (bkz. /submit notu)

    // Kilit ASIL burada: `.neq('status','completed')` UPDATE koşulunun parçası olduğu için
    // yarışta yalnız BİR istek satırı değiştirebilir. Etkilenen satır 0 ise ikinci gönderimdir.
    const { data: guncellenen, error: uErr } = await supabase
      .from('targeted_assignments')
      .update({
        answers,
        auto_score: correctCount,
        score: correctCount,
        max_score: maxScore,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', targetedAssignmentId)
      .eq('student_id', userId) // SELECT'te kontrol ettik; UPDATE'te de TEKRAR (TOCTOU kapanır)
      .neq('status', 'completed')
      .select('id')
    if (uErr) throw uErr   // uErr.message dışarı verilmez (şema keşfi)
    if (!guncellenen?.length) {
      res.status(409).json({ error: 'Bu seti zaten gönderdin.' })
      return
    }

    res.json({ autoScore: correctCount, maxScore })
  } catch (err) {
    next(err)
  }
})
