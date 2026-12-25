import { supabase } from '../clients/supabase.js'
import { fetchAll } from './pg.js'

/**
 * Öğrencinin çözdüğü sorular → son cevabı doğru mu. Kaynak `user_logs`: bütün çözüm yolları
 * /answers üzerinden oraya yazar (`user_answers`'a yalnız antrenman yazıyor). Aynı soru bir kez
 * sayılır, atlanan soru çözülmüş sayılmaz. Sıralama şart: sayfalama onsuz satır atlayabilir.
 */
export async function cozulenSorular(userId: string): Promise<Map<string, boolean>> {
  const satirlar = await fetchAll<{ question_id: string | null; is_correct: boolean | null }>(() =>
    supabase.from('user_logs').select('question_id, is_correct')
      .eq('student_id', userId).eq('is_skipped', false).not('question_id', 'is', null)
      .order('created_at', { ascending: true }).order('id', { ascending: true }),
  )
  return new Map(satirlar.map((s) => [String(s.question_id), s.is_correct === true]))
}
