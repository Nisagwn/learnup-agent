import { supabase } from '../clients/supabase.js'
import { logger } from '../utils/logger.js'
import { HttpHatasi } from './hata.js'
import type { Gamification } from './gamification.js'

/**
 * Oyunlaştırma yazmadan önce profili okur. Okunamazsa HATA verir: eskiden boş profille
 * devam ediliyor, öğrencinin XP'si ve coini sıfırlanıp geri yazılıyordu.
 */
export async function profilOku(userId: string): Promise<any> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error || !data) {
    logger.error({ err: error, userId }, 'profil okunamadı, yazım yapılmadı')
    throw new HttpHatasi(503, 'profil_okunamadi', 'Profilin okunamadı. Birazdan tekrar dene.')
  }
  return data
}

/**
 * Yalnız profil okunduğundan beri değişmediyse yazar (updated_at her güncellemede ilerler).
 * false: araya başka bir yazım girdi, çağıran taze profille yeniden hesaplamalı.
 */
export async function gamificationYaz(profil: any, g: Gamification): Promise<boolean> {
  const { data, error } = await supabase.from('profiles')
    .update({ gamification: g }).eq('id', profil.id).eq('updated_at', profil.updated_at).select('id')
  if (error) throw error
  return (data ?? []).length > 0
}

/** Çakışmada iş baştan yapılır; `is` null dönerse araya başka yazım girmiştir. */
export async function cakisirsaTekrarla<T>(is: () => Promise<T | null>, deneme = 10): Promise<T> {
  for (let i = 0; i < deneme; i++) {
    if (i) await new Promise((r) => setTimeout(r, Math.random() * 20 * i))
    const sonuc = await is()
    if (sonuc !== null) return sonuc
  }
  throw new HttpHatasi(503, 'cok_yogun', 'Aynı anda çok fazla istek geldi. Birazdan tekrar dene.')
}
