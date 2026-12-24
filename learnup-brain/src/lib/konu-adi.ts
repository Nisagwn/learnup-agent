import { supabase } from '../clients/supabase.js'
import { fetchAll } from './pg.js'

/**
 * Kazanım → öğrencinin tanıdığı konu adı ("Olasılık"). Müfredat başlığı ("Olayların olasılığına
 * ilişkin tümevarımsal akıl yürütebilme") öğretmen dilidir; öğrenci ekranına olduğu gibi çıkmaz.
 * Eşlemesi olmayan kazanım haritada bulunmaz, çağıran kendi başlığını kullanır.
 */
export async function konuAdlari(kazanimIdleri: number[]): Promise<Map<number, string>> {
  if (!kazanimIdleri.length) return new Map()
  const satirlar = await fetchAll<{ kazanim_id: number; konular: { ad: string } | null }>(() =>
    supabase.from('kazanim_konu').select('kazanim_id, konular!inner(ad)').returns<{ kazanim_id: number; konular: { ad: string } | null }[]>(),
  )
  const istenen = new Set(kazanimIdleri)
  const adlar = new Map<number, string>()
  for (const s of satirlar) if (s.konular?.ad && istenen.has(Number(s.kazanim_id))) adlar.set(Number(s.kazanim_id), s.konular.ad)
  return adlar
}
