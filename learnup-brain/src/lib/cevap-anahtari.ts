import { supabase } from '../clients/supabase.js'

/** `verilen` şık metni ya da harfi olabilir; metin eşleşmesi önceliklidir ("A" bir şıkkın metni de olabilir). */
const secilenMetin = (siklar: Record<string, unknown>, verilen: string): string | null => {
  if (Object.values(siklar).map(String).includes(verilen)) return verilen
  return /^[A-E]$/.test(verilen) && siklar[verilen] != null ? String(siklar[verilen]) : null
}

/**
 * Cevabın doğruluğu, veritabanındaki cevap anahtarından. İstemcinin iddiası kullanılmaz.
 * null: hesaplanamadı (soru yok, cevap şıklardan biri değil).
 */
export async function cevabiDenetle(
  questionId: unknown, verilen: unknown,
): Promise<{ id: string; dogru: boolean; soru: string } | null> {
  if (!questionId || verilen == null) return null
  const id = String(questionId), cevap = String(verilen)

  const { data: yks, error: yksHata } = await supabase.from('cevaplanabilir_sorular')
    .select('id, question_text, options, correct_option').eq('id', id).maybeSingle()
  if (yksHata?.code === '22P02') return null // uuid olmayan kimlik: havuzda olamaz
  if (yksHata) throw yksHata
  if (yks?.correct_option) {
    const siklar = (yks.options ?? {}) as Record<string, unknown>
    const secilen = secilenMetin(siklar, cevap)
    return secilen === null ? null
      : { id: String(yks.id), dogru: secilen === String(siklar[yks.correct_option]), soru: String(yks.question_text) }
  }

  // Eski/öğretmen havuzu: şıklar dizi, doğru cevap metin.
  const { data: q, error } = await supabase.from('questions')
    .select('id, question_text, options, correct_answer').eq('id', id).maybeSingle()
  if (error) throw error
  if (q?.correct_answer == null || !Array.isArray(q.options)) return null
  const secilen = secilenMetin(Object.fromEntries(q.options.map((o: unknown, i: number) => ['ABCDE'[i] ?? String(i), o])), cevap)
  return secilen === null ? null
    : { id: String(q.id), dogru: secilen === String(q.correct_answer), soru: String(q.question_text) }
}
