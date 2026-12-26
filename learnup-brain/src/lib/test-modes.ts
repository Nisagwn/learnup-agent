import { createHash } from 'node:crypto'
import { supabase } from '../clients/supabase.js'
import { generateVerifiedSet, type TaggedQuestion, type GenerationStrategyOptions } from './generation.js'
import { resolveKazanim, getWeakPaths, osymBlueprint } from './curriculum.js'
import { fetchAll, kesin } from './pg.js'
import { logger } from '../utils/logger.js'

/** Mode-agnostik atom: tek kazanım/segment. */
export type Segment = {
  subject: string
  grade: number
  kazanimId: number
  kazanimCode: string
  path: string
  topic: string
  difficulty: string
  count: number
}

/** Derlenen soru (havuzdan gelen `id` taşır; taze üretilen taşımaz). CEVABI İÇERİR: bkz. cevapsiz. */
export type ServedQuestion = {
  id?: string
  soru: string
  siklar: Record<'A' | 'B' | 'C' | 'D' | 'E', string>
  dogru: string
  cozum: string | null
}

/** Öğrenciye giden biçim: doğru şık ve çözüm yok, onlar cevaptan sonra /answers'tan döner. */
export function cevapsiz({ id, soru, siklar }: ServedQuestion): Omit<ServedQuestion, 'dogru' | 'cozum'> {
  return { id, soru, siklar }
}

function poolRowToServed(row: {
  id: string
  question_text: string
  options: Record<'A' | 'B' | 'C' | 'D' | 'E', string>
  correct_option: string
  solution: string | null
}): ServedQuestion {
  return {
    id: row.id,
    soru: row.question_text,
    siklar: row.options,
    dogru: row.correct_option,
    cozum: row.solution,
  }
}

function taggedToServed(q: TaggedQuestion): ServedQuestion {
  return { soru: q.soru, siklar: q.siklar, dogru: q.dogru, cozum: q.cozum }
}

/**
 * Havuzdan (yks_questions) o kazanımın `verified` sorularını çek; eksiği generateVerifiedSet ile üret.
 * Her Segment tek kazanıma karşılık gelir → kazanim_id ile filtre (ltree alt-ağaç gerekmez).
 */
export async function assembleSegment(
  seg: Segment,
  userId: string,
  options?: GenerationStrategyOptions,
): Promise<ServedQuestion[]> {
  // Kaynak ayrımı yasası (ürün kuralı #6): adaptif montaj AI havuzunu okur.
  // Ayrım artık FİZİKSEL (0013): AI sorular yks_ai_questions'ta, çıkmış sorular
  // yks_questions'ta — burada çıkmış soru olması imkânsız, source_type filtresi gerekmez.
  // ⚠️ ZORLUK FİLTRESİ EKSİKTİ. seg.difficulty buraya kadar taşınıp yalnızca ÜRETİCİYE
  // veriliyordu; havuz sorgusuna hiç uygulanmıyordu. Yani "zor test istiyorum" diyen öğrenciye,
  // havuz doluysa o kazanımın KOLAY soruları dönüyordu. yaq_serve (kazanim_id, difficulty)
  // kısmi indeksi tam bunun için var.
  //
  // ⚠️ ÇEŞİTLİLİK: `.order('quality') + .limit(seg.count)` "her öğrenci hep aynı ilk N satırı
  // alıyordu" sorununu ÇÖZMÜYORDU — deterministik sıralama + sabit limit tam olarak aynı
  // davranışı üretir. Öğrenci aynı mikro testi ikinci kez açtığında birebir aynı 5 soruyu
  // görüyor, havuzun geri kalanı hiç servis edilmiyordu. Çözüm: kaliteye göre GENİŞ bir
  // pencere çek, içinden rastgele örnekle. Kalite önceliği korunur (pencere en iyilerden
  // kurulur), tekrar eden set biter.
  const PENCERE = Math.max(seg.count * 5, 30)
  const { data, error } = await supabase
    .from('yks_ai_questions')
    .select('id, question_text, options, correct_option, solution')
    .eq('kazanim_id', seg.kazanimId)
    .eq('verified', true)
    .eq('karantina', false) // 0025: yöneticinin düşürdüğü soru ÖĞRENCİYE SERVİS EDİLMEZ
    .eq('difficulty', seg.difficulty)
    .order('quality', { ascending: false })   // en iyi doğrulanmış sorular önce
    .limit(PENCERE)
  if (error) throw error

  const aday = ((data ?? []) as Parameters<typeof poolRowToServed>[0][]).map(poolRowToServed)
  const pool = karistir(aday)
  if (pool.length >= seg.count) return pool.slice(0, seg.count)

  const need = seg.count - pool.length
  const generated = await generateVerifiedSet(
    {
      userId,
      subject: seg.subject,
      paths: [seg.path],
      kazanim: seg.kazanimCode,
      topic: seg.topic,
      difficulty: seg.difficulty,
      options,
    },
    need,
  )

  // ⚠️ ÜRETİLEN SORULAR HAVUZA YAZILMIYORDU — tekrar eden maliyetin TAMAMI buydu.
  // Bir kazanımın havuzu boşsa her istek soruları SIFIRDAN üretiyordu: üret → aday başına
  // bağımsız doğrula → onar. Öğrenciye verilip atılıyordu. Havuz asla ısınmıyordu; aynı
  // kazanım için gelen 100. istek de 1. istek kadar pahalıydı.
  // Artık yazılıyor → ikinci istek havuzdan okur, LLM'e hiç gitmez. Gece demirhanesinin
  // yaptığı işin aynısı, sadece talep anında.
  // Not: fazla üretilenler de yazılır (generateVerifiedSet artık kesmiyor) — parası ödenmiş
  // doğrulanmış soruyu çöpe atmanın anlamı yok; havuz zenginleşir.
  const hashById = new Map<string, string>() // content_hash → yks_ai_questions.id
  if (generated.length) {
    const rows = generated.map((q) => ({
      subject: seg.subject,
      kazanim_id: seg.kazanimId,
      question_text: q.soru,
      options: q.siklar,
      correct_option: q.dogru,
      solution: q.cozum,
      difficulty: q.zorluk || seg.difficulty,
      verified: true,
      quality: q.quality,
      // source_type YOK: yks_ai_questions tablosu zaten AI kaynağını belirtir (0013).
      content_hash: createHash('md5').update(q.soru).digest('hex'),
    }))
    // upsert + ignoreDuplicates: düz insert TEK İFADEDİR, tek çift satır TÜM batch'i düşürür.
    const { error: insErr } = await supabase
      .from('yks_ai_questions')
      .upsert(rows, { onConflict: 'content_hash', ignoreDuplicates: true })
    if (insErr) {
      logger.warn({ err: insErr, kazanimId: seg.kazanimId }, 'havuz yazımı başarısız — soru yine servis edilir')
    } else {
      // ⚠️ SERVİS EDİLEN SORU MUTLAKA id TAŞIMALI. Cevap geldiğinde sunucu doğruluğu
      // questionId ile DB'den doğruluyor (answers.ts). id'siz soru → doğrulanamaz → XP=0.
      // ignoreDuplicates satırları geri döndürmediği için id'leri hash ile ayrıca çekiyoruz.
      const { data: ids } = await kesin(supabase
        .from('yks_ai_questions')
        .select('id, content_hash')
        .in('content_hash', rows.map((r) => r.content_hash)))
      for (const r of (ids ?? []) as Array<{ id: string; content_hash: string }>) {
        hashById.set(r.content_hash, r.id)
      }
    }
  }

  const tazeler = generated.map((q) => {
    const served = taggedToServed(q)
    const id = hashById.get(createHash('md5').update(q.soru).digest('hex'))
    return id ? { ...served, id } : served
  })

  // Servis tarafı istenen sayıda keser (fazlası havuzda kalır, bir sonraki isteğe hazır).
  return [...pool, ...tazeler].slice(0, seg.count)
}

/** Mikro — öğrencinin seçtiği tek kazanım, nokta atışı. */
export async function buildMicroTest(p: {
  userId: string
  kazanimId: number
  difficulty: string
  count: number
  options?: GenerationStrategyOptions
}): Promise<ServedQuestion[]> {
  const k = await resolveKazanim(p.kazanimId)
  if (!k) throw new Error(`kazanım bulunamadı: ${p.kazanimId}`)
  const seg: Segment = {
    subject: k.subject,
    grade: k.grade ?? 0,
    kazanimId: k.id,
    kazanimCode: k.code ?? '',
    path: k.path,
    topic: k.title,
    difficulty: p.difficulty,
    count: p.count,
  }
  return assembleSegment(seg, p.userId, p.options)
}

/** İstenen zorlukta soru kalmadıysa sırayla denenecek komşular. */
const ZORLUK_SIRASI: Record<string, string[]> = {
  kolay: ['kolay', 'orta', 'zor'],
  orta: ['orta', 'kolay', 'zor'],
  zor: ['zor', 'orta', 'kolay'],
}

export type AntrenmanSorusu = {
  id: string
  kazanim_id: number | null
  topic: string | null
  question_text: string
  options: Record<'A' | 'B' | 'C' | 'D' | 'E', string>
  difficulty: string
}

/**
 * Antrenman: havuzdan ÇÖZÜLMEMİŞ bir soru. Önce istenen zorluk, yoksa komşusu.
 * Canlı üretim YOK: öğrenci ekran başında dakikalarca beklerdi. null: çözülmemiş soru kalmadı.
 */
export async function antrenmanSorusu(p: {
  subject: string
  kazanimId?: number
  zorluk: string
  haric: ReadonlySet<string>
}): Promise<AntrenmanSorusu | null> {
  const havuz = await fetchAll<{ id: string; difficulty: string }>(() => {
    const q = supabase.from('yks_ai_questions').select('id, difficulty')
      .eq('verified', true).eq('karantina', false)
      .eq(p.kazanimId ? 'kazanim_id' : 'subject', p.kazanimId ?? p.subject)
    return q.order('id', { ascending: true })
  })
  const kalan = havuz.filter((q) => !p.haric.has(String(q.id)))
  const zorluk = (ZORLUK_SIRASI[p.zorluk] ?? ZORLUK_SIRASI.orta!).find((z) => kalan.some((q) => q.difficulty === z))
  if (!zorluk) return null
  const secilen = karistir(kalan.filter((q) => q.difficulty === zorluk))[0]!
  const { data, error } = await supabase.from('yks_ai_questions')
    .select('id, kazanim_id, topic, question_text, options, difficulty').eq('id', secilen.id).single()
  if (error) throw error
  return data as AntrenmanSorusu
}

/** Mezo — ajanın belirlediği N zayıf kazanım, sarmal (interleave). */
export async function buildMesoTest(p: { userId: string; totalCount: number }): Promise<ServedQuestion[]> {
  const weak = await getWeakPaths(p.userId, 4)
  if (weak.length === 0) return []
  const per = Math.max(1, Math.floor(p.totalCount / weak.length))

  // resolveKazanim gereksiz: getWeakPaths zaten path, code, title, subject döndürür.
  // grade bilgisi weakPaths'te yok; varsayılan 0 kabul edilir (havuz sorgusuna grade ile filtre verilmiyor).
  const groups = await Promise.all(
    weak.map((w) =>
      assembleSegment(
        {
          subject: w.subject,
          grade: 0,
          kazanimId: w.kazanimId,
          kazanimCode: w.code ?? '',
          path: w.path,
          topic: w.title,
          difficulty: 'orta',
          count: per,
        },
        p.userId,
      ),
    ),
  )
  return interleave(groups).slice(0, p.totalCount)
}

/** Makro — ÖSYM blueprint ders dağılımı; çoğunlukla havuzdan servis (top-up arka-plan job'ı). */
export async function buildMacroTest(p: {
  userId: string
  examType: 'TYT' | 'AYT'
}): Promise<{ questions: ServedQuestion[]; timeLimitSec: number }> {
  const blueprint = await osymBlueprint(p.examType)
  const groups = await Promise.all(
    blueprint.map((b) => assembleBySubjectFromPool(b.subject, b.questionCount)),
  )
  const timeLimitSec = p.examType === 'TYT' ? 165 * 60 : 180 * 60
  return { questions: groups.flat(), timeLimitSec }
}

/** Makro için: bir dersin AI havuzundaki verified sorulardan çek (kazanım-agnostik). */
async function assembleBySubjectFromPool(subject: string, count: number): Promise<ServedQuestion[]> {
  // Fiziksel ayrım (0013): yks_ai_questions yalnız AI içerir → çıkmış soru sızamaz.
  // ⚠️ Burada hiç sıralama yoktu ve `.limit(count)` sabit bir ÖNEK döndürüyordu: makro deneme
  // her koşuda birebir aynı sorularla kuruluyordu. assembleSegment'teki ile aynı çare —
  // geniş pencere + rastgele örnekleme.
  const PENCERE = Math.max(count * 4, 60)
  const { data, error } = await supabase
    .from('yks_ai_questions')
    .select('id, question_text, options, correct_option, solution')
    .eq('subject', subject)
    .eq('verified', true)
    .eq('karantina', false) // 0025
    .order('quality', { ascending: false })
    .limit(PENCERE)
  if (error) throw error
  const aday = ((data ?? []) as Parameters<typeof poolRowToServed>[0][]).map(poolRowToServed)
  return karistir(aday).slice(0, count)
}

/** Fisher-Yates — girdi dizisini DEĞİŞTİRMEZ (çağıranlar aynı diziyi paylaşabiliyor). */
function karistir<T>(dizi: T[]): T[] {
  const out = [...dizi]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const a = out[i]!, b = out[j]!
    out[i] = b; out[j] = a
  }
  return out
}

function interleave<T>(groups: T[][]): T[] {
  const out: T[] = []
  const max = groups.reduce((m, g) => Math.max(m, g.length), 0)
  for (let i = 0; i < max; i++) {
    for (const g of groups) {
      const item = g[i]
      if (item !== undefined) out.push(item)
    }
  }
  return out
}
