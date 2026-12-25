import { supabase } from '../clients/supabase.js'
import { fetchAll } from './pg.js'

/**
 * Öğrencinin henüz teslim etmediği AÇIK ödevlerdeki soru kimlikleri. Antrenman bunları vermez:
 * cevaptan sonra doğru şık ve çözüm döndüğü için ödevin cevap anahtarı olurdu.
 *
 * Ölçüt lib/answers.ts `acikOdevdeMi` (409 odev_sorusu) ile AYNI kalmalı: tamamlanmamış hedefli
 * set, ya da süresi geçmemiş, gönderilmemiş aktif sınıf ödevi. Öğrencinin sınıfına BAKILMAZ:
 * sınıftan çıkıp cevabı öğrenip dönmek mümkün olurdu. Okuma hatası fırlatılır, soru sızdırılmaz.
 */
export async function acikOdevSorulari(userId: string): Promise<Set<string>> {
  const [hedefli, sinif, gonderilen] = await Promise.all([
    fetchAll<{ question_ids: unknown }>(() =>
      supabase.from('targeted_assignments').select('question_ids')
        .eq('student_id', userId).neq('status', 'completed').order('id', { ascending: true })),
    fetchAll<{ id: string; due_date: string | null; question_ids: unknown }>(() =>
      supabase.from('assignments').select('id, due_date, question_ids').eq('status', 'active').order('id', { ascending: true })),
    fetchAll<{ assignment_id: string }>(() =>
      supabase.from('assignment_submissions').select('assignment_id').eq('student_id', userId).order('assignment_id', { ascending: true })),
  ])
  const bitti = new Set(gonderilen.map((g) => g.assignment_id))
  const acik = sinif.filter((o) => (!o.due_date || +new Date(o.due_date) >= Date.now()) && !bitti.has(o.id))
  return new Set([...hedefli, ...acik].flatMap((o) => (Array.isArray(o.question_ids) ? o.question_ids.map(String) : [])))
}
