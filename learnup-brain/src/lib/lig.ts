import { supabase } from '../clients/supabase.js'
import { ensureGamification, resolveTierWeek, type Gamification, type LeagueEntry } from './gamification.js'
import { fetchAll } from './pg.js'

/**
 * Oyunlaştırma durumunu bugüne getirir; hafta döndüyse öğrencinin YENİ LİGİNİ de hesaplar.
 *
 * Zamanlanmış iş yok: sonuç, geçen haftanın değişmeyen tablosundan öğrenci bu hafta ilk kez
 * geldiğinde çıkar. Eşit XP kimliğe göre sıralanır, yani herkes aynı tabloyu görür.
 */
export async function guncelGamification(userId: string, ham: unknown, bugun: string, hafta: string): Promise<Gamification> {
  const lig = (ham as Partial<Gamification> | null)?.league
  if (!lig?.weekId || lig.weekId === hafta) return ensureGamification(ham, bugun, hafta)

  const kademe = lig.tier || 'bronze'
  const tablo = await fetchAll<LeagueEntry>(() =>
    supabase.from('league_entries').select('uid, weekly_xp')
      .eq('week_id', lig.weekId).eq('tier', kademe).eq('role', 'student').order('uid', { ascending: true }))
  const sonuc = resolveTierWeek(tablo, kademe).find((s) => s.uid === userId)
  return ensureGamification(ham, bugun, hafta, sonuc?.newTier)
}
