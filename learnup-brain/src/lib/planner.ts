import { konuAdlari } from './konu-adi.js'
import { redis } from '../clients/redis.js'
import { supabase } from '../clients/supabase.js'
import { logger } from '../utils/logger.js'
import { effectiveMastery } from './mastery.js'
import { todayISO, gunBaslangiciISO } from './gamification.js'
import { fetchAll, kesin } from './pg.js'
import { poolTopics } from '../routes/aiquestions.routes.js'

/**
 * PUSULA'nın deterministik optimizer'ı (§2.3) — 8-turlu LLM tool-loop'un halefi.
 *   skor(kazanım) = blueprint_ağırlığı × (1 − m_eff) × aciliyet × srs_vade_katsayısı
 * Günler haftayiKur'da dizilir: tekrar destesi, zayıf konular, günde bir hiç çözülmemiş konu.
 * SIFIR LLM — anlatım (pusula_brief) tek çağrıyla agents/pusula.ts'te yapılır.
 */

export type PlanBlock = {
  kazanim_id: number
  title: string
  subject: string
  /** yeni: hiç soru çözülmemiş · zayif: ustalığı düşük · remediation: açık yanılgı · tekrar: pekiştirme */
  kind: 'yeni' | 'zayif' | 'tekrar' | 'srs' | 'remediation' | 'ikinci'
  count: number
  difficulty: 'kolay' | 'orta' | 'zor'
  /** Seçmeli plan (lib/secim-plan.ts): blok bir KONUYA bağlıdır, konu iki tur gelir. */
  konu_id?: number
  tur?: 1 | 2
}
export type PlanDay = { day: string; blocks: PlanBlock[]; tactic_notes: string[] }
export type Plan = { days: PlanDay[]; generated_at: string; inputs: Record<string, unknown>
  /** Öğrencinin "çalıştım" dediği işler (iş anahtarı → an). Çözümle ölçülmez, beyandır. */
  isaretler?: Record<string, string> }

export type YeniKonu = { nodeId: number; title: string; subject: string }

export type ScoredNode = {
  nodeId: number
  title: string
  subject: string
  mEff: number
  score: number
  remediation: boolean
}

const GUN_MS = 86_400_000
/** Sınava bu kadar gün kala yeni konu açılmaz, hafta tekrar ve zayıf konulara kalır. */
const SON_DONEMEC = 60

/**
 * Haftanın günlerini dizer (saf). Aynı güne aynı dersten iki konu, başka ders varken konmaz.
 * Pekişmemiş konu üç gün sonra bir kez daha gelir. `havuz`: konudaki soru sayısı; blok, olandan
 * fazla soru istemez, yoksa "bitti" hiç denemezdi.
 */
export function haftayiKur(p: {
  bugun: string; konular: ScoredNode[]; yeniler: YeniKonu[]; srsAdet: number
  hafif: boolean; sinavaGun: number; havuz: Map<number, number>
}): PlanDay[] {
  const gunluk = p.hafif ? 2 : 4
  const hedefAdet = p.hafif ? 4 : 6
  const adet = (id: number) => Math.min(hedefAdet, p.havuz.get(id) || hedefAdet)
  const sira = p.konular.map((n) => ({ n, gun: 0, ikinci: false }))
  const yeniler = [...p.yeniler]
  const days: PlanDay[] = []
  if (!sira.length && !p.srsAdet) return [{ day: p.bugun, blocks: [], tactic_notes: [] }]

  for (let d = 0; d < 7; d++) {
    const blocks: PlanBlock[] = []
    const farkliDers = <T>(liste: T[], ders: (t: T) => string, uygun: (t: T) => boolean): T | undefined => {
      const i = liste.findIndex((t) => uygun(t) && !blocks.some((b) => b.subject === ders(t)))
      const j = i >= 0 ? i : liste.findIndex(uygun)
      return j < 0 ? undefined : liste.splice(j, 1)[0]
    }
    // ⚠️ `title` ÖĞRENCİYE GÖRÜNEN METİNDİR (Koç da aynen söyler): teknik terim yazılmaz.
    if (p.srsAdet > 0 && d < p.srsAdet / 5 + 1) {
      blocks.push({ kazanim_id: 0, title: 'Tekrar destesi', subject: 'tekrar', kind: 'srs', count: Math.min(10, p.srsAdet), difficulty: 'orta' })
    }
    const yeniYeri = !p.hafif && p.sinavaGun >= SON_DONEMEC && yeniler.length ? 1 : 0
    while (blocks.length < gunluk - yeniYeri) {
      const s = farkliDers(sira, (x) => x.n.subject, (x) => x.gun <= d)
      if (!s) break
      const { n } = s
      blocks.push({
        kazanim_id: n.nodeId, title: n.title, subject: n.subject,
        kind: n.remediation ? 'remediation' : n.mEff < 0.4 ? 'zayif' : 'tekrar',
        count: adet(n.nodeId),
        difficulty: n.mEff < 0.3 ? 'kolay' : n.mEff < 0.6 ? 'orta' : 'zor',
      })
      if (!s.ikinci && n.mEff < 0.6) sira.push({ n, gun: d + 3, ikinci: true })
    }
    // Az konu çözmüş öğrencinin günü boş kalmasın: yeni konu ikiye kadar çıkar.
    for (let y = 0; yeniYeri && y < 2 && (y === 0 || blocks.length < 3); y++) {
      const k = farkliDers(yeniler, (x) => x.subject, () => true)
      if (!k) break
      blocks.push({ kazanim_id: k.nodeId, title: k.title, subject: k.subject, kind: 'yeni', count: adet(k.nodeId), difficulty: 'kolay' })
    }
    const notes: string[] = []
    if (p.hafif) notes.push('Bugün hafif gün: kısa bloklar, yeni konu yok.')
    if (p.sinavaGun < SON_DONEMEC) notes.push('Sınav yaklaşıyor: süre tut, soru başına 90 saniye kuralı.')
    days.push({ day: new Date(+new Date(`${p.bugun}T12:00:00Z`) + d * GUN_MS).toISOString().slice(0, 10), blocks, tactic_notes: notes })
  }
  while (days.length > 1 && !days[days.length - 1].blocks.length) days.pop()
  return days
}

/** Hiç çözülmemiş havuz konuları, dersler sırayla (sınavda ağırlığı çok olan ders önce). */
export function yeniKonular(
  havuz: { kazanimId: number; title: string; subject: string }[],
  cozulen: Set<number>, dersler: Set<string>, agirlik: (ders: string) => number,
): YeniKonu[] {
  const ders = new Map<string, YeniKonu[]>()
  // Birkaç kazanım aynı konu adını taşıyabilir: öğrenci için hepsi tek konudur.
  const ad = (t: { title: string; subject: string }) => `${t.subject}|${t.title}`
  const bilinen = new Set(havuz.filter((t) => cozulen.has(t.kazanimId)).map(ad))
  for (const t of havuz) {
    if (bilinen.has(ad(t)) || !dersler.has(t.subject)) continue
    bilinen.add(ad(t))
    ders.set(t.subject, [...(ders.get(t.subject) ?? []), { nodeId: t.kazanimId, title: t.title, subject: t.subject }])
  }
  const kuyruk = [...ders].sort((a, b) => agirlik(b[0]) - agirlik(a[0])).map(([, l]) => l)
  const sonuc: YeniKonu[] = []
  for (let i = 0; kuyruk.some((l) => i < l.length); i++) for (const l of kuyruk) if (l[i]) sonuc.push(l[i])
  return sonuc
}

/** Otomatik planın bloklarına ilerleme: o gün çözülen farklı soru. Okunamazsa `cozulen: null`. */
export async function otomatikIlerleme(userId: string, plan: Plan) {
  const y = plan.days[0] ? await planYapilan(userId, plan.days[0].day).catch((err) => { logger.warn({ err }, 'plan ilerlemesi okunamadı'); return null }) : null
  return plan.days.map((d) => ({
    ...d,
    blocks: d.blocks.map((b) => {
      const anahtar = b.kazanim_id > 0 ? `${d.day}:${b.kazanim_id}` : null
      const cozulen = anahtar && y ? y[d.day]?.[b.kazanim_id] ?? 0 : null
      return { ...b, anahtar, cozulen, bitti: (cozulen ?? 0) >= b.count && !!anahtar || !!(anahtar && plan.isaretler?.[anahtar]) }
    }),
  }))
}

/** Planın günlerinde konu başına kaç FARKLI soru çözüldü: { gün: { kazanım: adet } }. */
export function yapilanlar(satirlar: { kazanim_id: number | null; question_id: string | null; created_at: string }[]): Record<string, Record<number, number>> {
  const gorulen = new Set<string>()
  const sonuc: Record<string, Record<number, number>> = {}
  for (const r of satirlar) {
    if (r.kazanim_id == null || !r.question_id) continue
    const gun = todayISO(new Date(r.created_at)), anahtar = `${gun}|${r.question_id}`
    if (gorulen.has(anahtar)) continue
    gorulen.add(anahtar)
    const g = (sonuc[gun] ??= {})
    g[r.kazanim_id] = (g[r.kazanim_id] ?? 0) + 1
  }
  return sonuc
}

export async function planYapilan(userId: string, ilkGun: string) {
  return yapilanlar(await fetchAll<{ kazanim_id: number | null; question_id: string | null; created_at: string }>(() =>
    supabase.from('user_logs').select('kazanim_id, question_id, created_at')
      .eq('student_id', userId).eq('is_skipped', false).gte('created_at', gunBaslangiciISO(ilkGun)).order('id', { ascending: true })))
}

/** `sinavTarihi`: öğrencinin Plan ekranında seçtiği gün. Verilmezse son planda kullanılan geçerlidir. */
export async function buildPlan(userId: string, sinavTarihi?: string): Promise<Plan> {
  // ── Girdiler ──
  const [{ data: mastery, error: masteryHata }, { data: blueprint }, { data: mem }, srsDue, loadCap, havuz, { data: kapsam }, { data: onceki }, { data: profil }] = await Promise.all([
    supabase
      .from('user_mastery')
      .select('node_id, mastery, stability, attempts, misconceptions, updated_at, curriculum_nodes(id, title, subject, path)')
      .eq('user_id', userId)
      .gte('attempts', 1)
      .limit(300),
    kesin(supabase.from('osym_blueprint').select('exam_type, subject, question_count')),
    kesin(supabase.from('student_memory').select('semantic').eq('user_id', userId).maybeSingle()),
    countSrsDue(userId),
    readLoadCap(userId),
    poolTopics(),
    kesin(supabase.from('ders_kapsam').select('subject, tyt, ayt_alanlar')),
    kesin(supabase.from('roadmaps').select('steps').eq('user_id', userId).maybeSingle()),
    kesin(supabase.from('profiles').select('alan').eq('id', userId).maybeSingle()),
  ])

  // ⚠️ ustalık okumasının HATASI YUTULMAZ. Promise.all yalnız `{ data }` destructure ediyordu:
  // `user_mastery` okuması geçici olarak düşerse mastery=null → scored=[] → BOŞ PLAN üretilip
  // `roadmaps`'e UPSERT ediliyordu, yani öğrencinin mevcut sağlam planının üzerine yazılıyordu.
  // Bir okuma arızası kalıcı veri kaybına dönüşmemeli: hatalı girdiyle plan YAZILMAZ.
  if (masteryHata) throw masteryHata
  const adlar = await konuAdlari((mastery ?? []).map((m: any) => Number(m.node_id)))

  // Blueprint ağırlığı (TYT+AYT toplamı, ders bazında normalize)
  const bpBySubject = new Map<string, number>()
  let bpTotal = 0
  for (const b of blueprint ?? []) {
    bpBySubject.set(b.subject, (bpBySubject.get(b.subject) ?? 0) + b.question_count)
    bpTotal += b.question_count
  }
  const weightOf = (subject: string): number =>
    bpTotal > 0 ? ((bpBySubject.get(subject) ?? bpTotal / Math.max(1, bpBySubject.size)) / bpTotal) : 1

  // Sınava kalan gün: öğrencinin seçtiği tarih, yoksa sohbette söylediği, o da yoksa 200
  const semantic = (mem?.semantic ?? {}) as Record<string, unknown>
  const secilen = sinavTarihi ?? ((onceki?.steps as Plan | null)?.inputs?.sinavTarihi as string | undefined)
  const examDays = parseExamDays(secilen ? { exam_date: secilen } : semantic) ?? 200
  const urgency = Math.min(2, Math.max(0.5, 1 + (180 - examDays) / 180))

  // ── Skorlama ──
  const scored: ScoredNode[] = []
  for (const row of (mastery ?? []) as any[]) {
    const node = row.curriculum_nodes
    if (!node) continue
    const mEff = effectiveMastery(row.mastery, row.stability ?? 0, row.updated_at)
    const misconceptions = Array.isArray(row.misconceptions) ? row.misconceptions : []
    const hasOpenMisconception = misconceptions.some((m: any) => m?.status === 'open')
    const srsBoost = srsDue.subjects.has(String(node.subject).toLowerCase()) ? 1.2 : 1
    scored.push({
      nodeId: node.id,
      title: adlar.get(Number(node.id)) ?? node.title,
      subject: node.subject,
      mEff,
      score: weightOf(node.subject) * (1 - mEff) * urgency * srsBoost * (hasOpenMisconception ? 1.5 : 1),
      remediation: hasOpenMisconception,
    })
  }
  scored.sort((a, b) => b.score - a.score)

  // Yeni konu: ortak sınav dersleri, öğrencinin alan dersleri ve zaten çözdüğü dersler.
  const alan = profil?.alan as string | null | undefined
  const kapsamda = (kapsam ?? []).filter((d) => d.tyt || (alan && ((d.ayt_alanlar as string[] | null) ?? []).includes(alan)))
  const dersler = new Set([...kapsamda.map((d) => String(d.subject)), ...scored.map((n) => n.subject)])
  // "Çalıştım" denen konu bir ay boyunca yeniden "hiç çözmedin" diye önüne konmaz.
  const isaretler = Object.fromEntries(Object.entries((onceki?.steps as Plan | null)?.isaretler ?? {})
    .filter(([k, an]) => /^\d{4}-/.test(k) && Date.now() - +new Date(an) < 30 * GUN_MS))
  const isaretli = Object.keys(isaretler).map((k) => Number(k.split(':')[1]))
  const yeniler = yeniKonular(havuz, new Set([...scored.map((n) => n.nodeId), ...isaretli]), dersler, weightOf)
  const days = haftayiKur({
    bugun: todayISO(), konular: scored, yeniler, srsAdet: srsDue.count, hafif: loadCap === 'micro',
    sinavaGun: examDays, havuz: new Map(havuz.map((h) => [h.kazanimId, h.count])),
  })

  const plan: Plan = {
    days, isaretler,
    generated_at: new Date().toISOString(),
    inputs: { examDays, urgency, loadCap, srsDue: srsDue.count, scoredNodes: scored.length, yeniKonu: yeniler.length, ...(secilen ? { sinavTarihi: secilen } : {}) },
  }

  const { error } = await supabase.from('roadmaps').upsert(
    { user_id: userId, steps: plan as unknown as Record<string, unknown>, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  )
  if (error) throw error
  return plan
}

async function countSrsDue(userId: string): Promise<{ count: number; subjects: Set<string> }> {
  // count:'exact' → gerçek vadeli kart sayısı, limit'ten BAĞIMSIZ. Eskiden `.limit(100)`
  // sonrası `data.length` sayılıyordu: sayı 100'de DOYUYOR ve plan bunu gerçek sanıyordu
  // (`d < srsDue.count / 5 + 1` ve `Math.min(10, srsDue.count)` bu doymuş sayıyla çalışır).
  // Ders kümesi için satırlar hâlâ gerekli, o yüzden limit kalıyor — yalnız SAYI ayrıldı.
  const { data, count } = await kesin(supabase
    .from('srs_cards')
    .select('subject', { count: 'exact' })
    .eq('user_id', userId)
    .lte('next_review_at', new Date().toISOString())
    .limit(100))
  const subjects = new Set((data ?? []).map((r) => String(r.subject ?? '').toLowerCase()).filter(Boolean))
  return { count: count ?? (data ?? []).length, subjects }
}

async function readLoadCap(userId: string): Promise<'micro' | 'normal'> {
  if (!redis) return 'normal'
  try {
    const raw = await redis.get(`lb:affect:${userId}`)
    if (!raw) return 'normal'
    const affect = JSON.parse(raw) as { load_cap?: string }
    return affect.load_cap === 'micro' ? 'micro' : 'normal'
  } catch {
    return 'normal'
  }
}

/**
 * Sınava kalan gün. `null` = "veri yok" (çağıran 200 varsayar).
 *
 * ⚠️ SINIR KOŞULU TERSTİ. Eskiden yalnız `days > 0` iken değer dönüyordu: sınav BUGÜN ya da
 * GEÇMİŞSE null dönüyor → çağıran `examDays = 200` varsayıyor → `urgency = 1 + (180-200)/180
 * ≈ 0.89`, yani mümkün olan EN DÜŞÜK aciliyete yakın. Sınava 0 gün kalan öğrenci, sınava
 * 200 gün kalandan daha düşük aciliyet katsayısı alıyordu — aciliyet mantığı tam da en çok
 * gerektiği yerde ters çalışıyordu. Artık geçmiş/bugün → 0 gün (maksimum aciliyet).
 */
function parseExamDays(semantic: Record<string, unknown>): number | null {
  for (const key of ['sinav_tarihi', 'exam_date', 'sinava_kalan_gun']) {
    const v = semantic[key]
    if (typeof v === 'number') return Math.max(0, Math.round(v))
    if (typeof v === 'string') {
      const d = new Date(v)
      if (!Number.isNaN(+d)) return Math.max(0, Math.round((+d - Date.now()) / 86_400_000))
    }
  }
  logger.debug('sınav tarihi semantikte yok — 200 gün varsayıldı')
  return null
}
