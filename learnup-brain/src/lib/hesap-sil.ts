import { redisTry } from '../clients/redis.js'
import { supabase } from '../clients/supabase.js'
import { kimligiUnut, sinifiUnut } from './yetki.js'
import { tumOturumlariIptalEt } from './oturum.js'

/** auth.users'a bağı olmayan (0045 öncesi) ya da bilerek bağlanmayan (agent_tasks) tablolar. */
const BAGSIZ_TABLOLAR = [
  'chat_messages', 'student_memory', 'session_summaries', 'nudges',
  'user_mastery', 'roadmaps', 'question_states',
] as const

/**
 * Hesabı ve kişisel verinin tamamını siler. Kalan tablolar cascade ile gider.
 * Satırlar hesaptan ÖNCE silinir: biri başarısız olursa hesap durur, kullanıcı yeniden dener.
 * Hesap önce silinseydi yarım kalan veriyi silecek kimse kalmazdı.
 */
export async function hesabiSil(userId: string): Promise<void> {
  const { data: gorevler, error: gorevHata } = await supabase
    .from('agent_tasks').delete().eq('user_id', userId).select('id')
  if (gorevHata) throw gorevHata
  for (const tablo of BAGSIZ_TABLOLAR) {
    const { error } = await supabase.from(tablo).delete().eq('user_id', userId)
    if (error) throw error
  }

  const { error } = await supabase.auth.admin.deleteUser(userId)
  if (error) throw error

  // Oturum defteri de kapanır: silinmiş hesabın cihazları Redis'te "aktif" görünmesin.
  await tumOturumlariIptalEt(userId)
  await kimligiUnut(userId)
  await sinifiUnut(userId)
  await redisiTemizle(userId, (gorevler ?? []).map((g) => String(g.id)))
}

async function redisiTemizle(userId: string, gorevIdleri: string[]): Promise<void> {
  await redisTry(async (r) => {
    // Kâtip'in tarama kümesi: kalırsa silinen hesap için yeni özet üretilirdi.
    await r.srem('lb:active:compact', userId)
    const anahtarlar = [
      ...['desk', 'chatwin', 'affect', 'signals', 'lastseen'].map((ad) => `lb:${ad}:${userId}`),
      ...['std', 'llm', 'ipucu', 'chat', 'chat-gun', 'plan-gun'].map((ad) => `lb:rl:${ad}:${userId}`),
      `user:${userId}:context`,
      ...gorevIdleri.map((id) => `agent:events:${id}`),
    ]
    // Kazanım numarası taşıyan anahtarlar (atlas.ts) taranarak bulunur.
    for (const desen of [`lb:closure:${userId}:*`, `lb:diagnose:${userId}:*`, `lb:uretim:${userId}:*`]) {
      let imlec = '0'
      do {
        const [sonraki, bulunan] = await r.scan(imlec, 'MATCH', desen, 'COUNT', 500)
        imlec = sonraki
        anahtarlar.push(...bulunan)
      } while (imlec !== '0')
    }
    await r.del(...anahtarlar)
    return null
  }, null)
}
