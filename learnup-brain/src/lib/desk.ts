import { redisTry } from '../clients/redis.js'
import { supabase } from '../clients/supabase.js'
import { logger } from '../utils/logger.js'
import { embed } from './rag.js'
import { buildStudentContext } from './generation.js'

/**
 * KOÇ MASASI + Kaptan'ın 4 halkalı sohbet bağlamı (§3, §4.3).
 * Uzmanlar brief yazar (student_memory.briefs) → masa Redis'te sıcak tutulur →
 * Kaptan tek system prompt'la okur. Halka 4 = episodik anı çağırma (pgvector).
 */

const DESK_KEY = (uid: string): string => `lb:desk:${uid}`
const CHATWIN_KEY = (uid: string): string => `lb:chatwin:${uid}`
const DESK_TTL = 48 * 3600
const WINDOW_TURNS = 12 // 12 tur = 24 mesaj

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

/** Masayı oku — Redis miss'te PG'den derle + cache'le. Boş masada legacy bağlama düşer.
 *  Redis erişilemezse cache SOĞUK sayılır ve Postgres'ten derlenir; istek ÖLMEZ.
 *  (composeChatContext her sohbet isteğinin ilk await'i — burada patlamak = sohbet tamamen ölü.) */
export async function composeDesk(userId: string): Promise<string> {
  const hot = await redisTry((r) => r.get(DESK_KEY(userId)), null)
  if (hot) return hot

  const { data, error } = await supabase
    .from('student_memory')
    .select('semantic, briefs')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) logger.warn({ err: error, userId }, 'koç masası okunamadı, canlı bağlamla devam')

  const briefs = (data?.briefs ?? {}) as Record<string, string>
  const semantic = (data?.semantic ?? {}) as Record<string, unknown>
  const parts: string[] = []

  const sem = Object.entries(semantic)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `- ${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
  if (sem.length) parts.push(`### ÖĞRENCİ GERÇEKLERİ (kalıcı)\n${sem.join('\n')}`)
  for (const [agent, brief] of Object.entries(briefs)) {
    if (brief) parts.push(`### ${agent.toUpperCase()} BRİEF\n${brief}`)
  }

  // Masa boşsa (yeni öğrenci / Kâtip henüz yazmadı) → canlı legacy bağlam (RPC'ler).
  const desk = parts.length
    ? parts.join('\n\n')
    : await buildStudentContext(userId).catch(() => 'Öğrenci bağlamı henüz oluşmadı (ONBOARDING).')

  // Canlı bağlam saklanmaz: ilk sorularını yeni çözen öğrenciye iki gün "verin yok" denirdi.
  if (parts.length) await redisTry((r) => r.set(DESK_KEY(userId), desk, 'EX', DESK_TTL), null)
  return desk
}

/** Öğrencinin şu ana kadarki çözümleri. Masa saatlerce eski kalabilir; bu her mesajda taze okunur. */
export async function cozumOzeti(userId: string): Promise<string> {
  const { data, error } = await supabase
    .from('user_logs')
    .select('subject, is_correct')
    .eq('student_id', userId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error || !data) return ''   // bilinmiyorsa "çözmedi" denmez
  const olculen = data.filter((l) => l.is_correct != null)
  if (!olculen.length) return '### GÜNCEL ÇÖZÜMLER\nHenüz soru çözmedi.'
  const dersler = new Map<string, { dogru: number; toplam: number }>()
  for (const l of olculen) {
    const d = dersler.get(l.subject ?? 'Diğer') ?? { dogru: 0, toplam: 0 }
    d.toplam++; if (l.is_correct) d.dogru++
    dersler.set(l.subject ?? 'Diğer', d)
  }
  return [`### GÜNCEL ÇÖZÜMLER (son ${olculen.length} cevap; yukarıdaki bilgilerle çelişirse BU geçerli)`,
    ...[...dersler].map(([ders, d]) => `- ${ders}: ${d.toplam} soruda ${d.dogru} doğru`)].join('\n')
}

/** Brief yazımından sonra masayı tazele (uzmanlar çağırır).
 *  Redis yoksa cache zaten yok → geçersizleştirecek bir şey de yok. Ajanı ÖLDÜRME. */
export async function invalidateDesk(userId: string): Promise<void> {
  await redisTry((r) => r.del(DESK_KEY(userId)), 0)
}

/** Sohbet penceresi: son 12 tur ham (Redis) — restart'ta chat_messages'tan yeniden kurulabilir. */
export async function pushChatTurn(userId: string, turn: ChatTurn): Promise<void> {
  const key = CHATWIN_KEY(userId)
  await redisTry(
    (r) => r.multi()
      .lpush(key, JSON.stringify(turn))
      .ltrim(key, 0, WINDOW_TURNS * 2 - 1)
      .expire(key, 86_400)
      .exec(),
    null,
  )
}

export async function readChatWindow(userId: string): Promise<ChatTurn[]> {
  const raw = await redisTry((r) => r.lrange(CHATWIN_KEY(userId), 0, WINDOW_TURNS * 2 - 1), [] as string[])
  const out: ChatTurn[] = []
  for (const item of raw) {
    try {
      out.push(JSON.parse(item) as ChatTurn)
    } catch { /* bozuk kayıt atlanır */ }
  }
  return out.reverse() // kronolojik sıra (eski → yeni)
}

/** Halka 4 — episodik anı çağırma: mesajı embed'le, geçmiş oturum özetlerinde ara. */
export async function recallMemories(userId: string, query: string, k = 3): Promise<string> {
  try {
    const [qe] = await embed([query.slice(0, 500)])
    const { data, error } = await supabase.rpc('match_session_memories', {
      p_user_id: userId,
      query_embedding: qe,
      match_count: k,
    })
    if (error) throw error
    const rows = (data ?? []) as Array<{ summary: string; created_at: string; similarity: number }>
    const relevant = rows.filter((r) => r.similarity > 0.35)
    if (!relevant.length) return ''
    return relevant
      .map((r) => `- [${new Date(r.created_at).toLocaleDateString('tr-TR')}] ${r.summary}`)
      .join('\n')
  } catch (err) {
    logger.debug({ err }, 'recall atlandı (0005 uygulanmamış olabilir)')
    return ''
  }
}

/**
 * Kaptan'ın 4 halkalı bağlamı:
 *  [1] masa (stabil prefix — charter'ın hemen ardına)   [2] semantik masada gömülü
 *  [3] pencere (son 12 tur)                             [4] recall (ilgili geçmiş anılar)
 */
export async function composeChatContext(userId: string, userMsg: string): Promise<{
  desk: string
  recall: string
  window: ChatTurn[]
}> {
  const [desk, cozumler, recall, window] = await Promise.all([
    composeDesk(userId),
    cozumOzeti(userId),
    recallMemories(userId, userMsg),
    readChatWindow(userId),
  ])
  return { desk: [desk, cozumler].filter(Boolean).join('\n\n'), recall, window }
}
