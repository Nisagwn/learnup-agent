/**
 * BAHÇE OYUNU — saf kurallar (docs/design/BAHCE-KURALLARI.md, BAHCE-OYUN-PLANI.md).
 * Veritabanı yalnız sayıları verir (0039: bahce_unite_durumu); ağacın evresi, susaması ve
 * adacık kilidi burada hesaplanır. Saf fonksiyonlar → bahce-oyunu.test.ts.
 */

/** Kuyudan bir kova su. Fiyat otoritesi sunucuda; istemci yalnız gösterir. */
export const SU_FIYAT = 10
export const SU_ITEM = 'su_kovasi'
/** Sulanan ağaç bu kadar gün canlı kalır; tekrar yapılmadıysa sonra yeniden susar. */
export const SULAMA_SURESI_GUN = 3
/** Ustalık eşikleri: tohum → fidan → ulu ağaç (BAHCE-KURALLARI "Evre eşikleri"). */
export const FIDAN_ESIGI = 0.25
export const ULU_ESIGI = 0.8
/** Oyun dünyasının yarıçapı (m) — harita.json `sinir_r`. Konum doğrulaması için. */
export const DUNYA_YARICAP = 22.5

/**
 * Müfredat dersi (curriculum_nodes / konular.subject) → bahçe adacığı.
 * Adacıklar sayısal örnek düzenine göre kurulu (9 adacık). TYT ve AYT aynı adacığı paylaşır.
 * Eşlemesi olmayan ders (ör. sözel/EA'ya özgü) şimdilik bahçede yer almaz.
 */
export const DERS_ADACIK: Record<string, string> = {
  Matematik: 'Matematik',
  Fizik: 'Fizik',
  Kimya: 'Kimya',
  Biyoloji: 'Biyoloji',
  'Türkçe': 'Türkçe',
  'Türk Dili ve Edebiyatı': 'Türkçe',
  Tarih: 'Tarih',
  'Coğrafya': 'Coğrafya',
  Felsefe: 'Felsefe',
  'Mantık': 'Felsefe',
  Psikoloji: 'Felsefe',
  Sosyoloji: 'Felsefe',
  'Din Kültürü ve Ahlak Bilgisi': 'Din Kültürü',
}

export type Evre = 'tohum' | 'fidan' | 'ulu' | 'susuz'

export interface UniteSayilari {
  subject: string
  sinav: string
  unite: string
  unite_sira: number
  kazanim_sayisi: number
  calisilan: number
  acik: boolean
  ustalik: number
  vadeli: number
}

/** Ustalığa göre evre (susama hariç). */
export function evreHesapla(ustalik: number): Exclude<Evre, 'susuz'> {
  if (ustalik >= ULU_ESIGI) return 'ulu'
  if (ustalik >= FIDAN_ESIGI) return 'fidan'
  return 'tohum'
}

/**
 * Ağaç susadı mı? Çalışılan kazanımların en az üçte biri (en az 1) tekrar vaktindeyse
 * ağaç susar — tek kazanım yetseydi ağaçlar hep susamış görünürdü (BAHCE-KURALLARI açık
 * sorusu). Tohum susamaz. Son SULAMA_SURESI_GUN içinde sulandıysa canlı kalır.
 */
export function susuzMu(u: Pick<UniteSayilari, 'calisilan' | 'vadeli' | 'ustalik'>, sulandiAt: string | null, simdi: Date = new Date()): boolean {
  if (evreHesapla(u.ustalik) === 'tohum') return false
  const esik = Math.max(1, Math.ceil(u.calisilan / 3))
  if (u.vadeli < esik) return false
  if (sulandiAt) {
    const gecen = (simdi.getTime() - new Date(sulandiAt).getTime()) / 86_400_000
    if (gecen >= 0 && gecen < SULAMA_SURESI_GUN) return false
  }
  return true
}

/** Konum makul mü (sonlu sayı, dünya içinde)? Yerleşim kuralları istemcide; burada sahtecilik kalkanı. */
export function konumGecerli(x: unknown, z: unknown): x is number {
  return typeof x === 'number' && typeof z === 'number' && Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x, z) <= DUNYA_YARICAP
}

/** Açık dersler → kilitsiz adacık adları. */
export function acikAdaciklar(acikDersler: string[]): string[] {
  return [...new Set(acikDersler.map((d) => DERS_ADACIK[d]).filter((a): a is string => !!a))]
}
