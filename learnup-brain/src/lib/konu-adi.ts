import { supabase } from '../clients/supabase.js'
import { fetchAll } from './pg.js'

/**
 * Kazanım → öğrencinin tanıdığı konu adı ("Olasılık"). Müfredat başlığı ("Olayların olasılığına
 * ilişkin tümevarımsal akıl yürütebilme") öğretmen dilidir; öğrenci ekranına olduğu gibi çıkmaz.
 * Eşlemesi olmayan kazanım haritada bulunmaz, çağıran kendi başlığını kullanır.
 */
export async function konuAdlari(kazanimIdleri: number[]): Promise<Map<number, string>> {
  if (!kazanimIdleri.length) return new Map()
  type Satir = { kazanim_id: number; konular: { ad: string } | null }
  const [eslemeler, sorular] = await Promise.all([
    fetchAll<Satir>(() => supabase.from('kazanim_konu').select('kazanim_id, konular!inner(ad)').returns<Satir[]>()),
    // Soru belli bir konu için yazıldıysa ad ondan gelir (0033: konu_id önceliklidir); yoksa
    // üslü sayı sorusu, kazanımı köklülerle eşlendiği için "Köklü Sayılar" diye görünür.
    fetchAll<Satir>(() => supabase.from('yks_ai_questions').select('kazanim_id, konular!inner(ad)')
      .not('konu_id', 'is', null).eq('verified', true).eq('karantina', false).returns<Satir[]>()),
  ])
  const istenen = new Set(kazanimIdleri)
  const adlar = new Map<number, string>()
  for (const s of [...eslemeler, ...sorular]) if (s.konular?.ad && istenen.has(Number(s.kazanim_id))) adlar.set(Number(s.kazanim_id), s.konular.ad)
  return adlar
}
