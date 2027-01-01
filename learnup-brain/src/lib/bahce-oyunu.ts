/**
 * BAHÇE OYUNU — saf kurallar (docs/design/BAHCE-KURALLARI.md, BAHCE-OYUN-PLANI.md).
 * Veritabanı yalnız sayıları verir (0039: bahce_unite_durumu); ağacın evresi, susaması ve
 * adacık kilidi burada hesaplanır. Saf fonksiyonlar → bahce-oyunu.test.ts.
 */

/** Kuyudan bir kova su. Fiyat otoritesi sunucuda; istemci yalnız gösterir. */
export const SU_FIYAT = 10
export const SU_ITEM = 'su_kovasi'

/** Seçilebilen karakterler (frontend-v2 bahce-oyun/veri.ts ile aynı liste). */
export const KARAKTERLER = ['farmer', 'sailor', 'ranger', 'rogue', 'mage', 'knight', 'barbarian']
/** Sulanan ağaç bu kadar gün canlı kalır; tekrar yapılmadıysa sonra yeniden susar. */
export const SULAMA_SURESI_GUN = 3
/** Ustalık eşikleri: tohum → fidan → ulu ağaç (BAHCE-KURALLARI "Evre eşikleri"). */
export const FIDAN_ESIGI = 0.25
export const ULU_ESIGI = 0.8
/** Oyun dünyasının yarıçapı (m) — harita.json `sinir_r`. Konum doğrulaması için. */
export const DUNYA_YARICAP = 22.5

/**
 * Müfredat dersi (curriculum_nodes / konular.subject) → bahçe adacığı.
 * 9 adacık bütün alanları karşılar: EA ve sözelin dersleri de yakın adacığa düşer.
 * TYT ve AYT aynı adacığı paylaşır. Eşlemesi olmayan ders bahçede yer almaz.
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
export function susuzMu(u: Pick<UniteSayilari, 'calisilan' | 'vadeli' | 'ustalik'>, sulandiAt: string | null, simdi: Date = new Date(), yagmur = false): boolean {
  if (yagmur) return false // yağmurlu günde bütün bahçe sulanmış sayılır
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

/* ── Günün sürprizi ─────────────────────────────────────────────────────────
   Öğrenci + gün'den türetilir: kayıt gerekmez, sayfayı yenileyince değişmez, istemci seçemez.
   Günlerin yaklaşık üçte biri boştur; her gün olsaydı sürpriz olmazdı. */
export type SurprizTur = 'yagmur' | 'tilki' | 'tohum' | 'mantar' | 'kelebek'
export interface Surpriz { tur: SurprizTur; sayi: number }
export interface SurprizOdul { itemId: string | null; kind: string | null; coin: number }

/** FNV-1a + son karıştırma: kısa metinlerde (yalnız günü değişen) düzgün dağılsın. */
function karma(metin: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

export function gununSurprizi(userId: string, gun: string): Surpriz | null {
  const h = karma(`${userId}:${gun}`), r = h % 100, sayi = Math.floor(h / 100) % 100_000
  const tur: SurprizTur | null = r < 14 ? 'yagmur' : r < 32 ? 'tilki' : r < 42 ? 'tohum' : r < 56 ? 'mantar' : r < 70 ? 'kelebek' : null
  return tur ? { tur, sayi } : null
}

/** Alınabilir sürprizin karşılığı; yağmur ve kelebek yalnız yaşanır (null). */
export function surprizOdulu(s: Surpriz): SurprizOdul | null {
  if (s.tur === 'tilki') return { itemId: null, kind: null, coin: 10 }
  if (s.tur === 'tohum') return { itemId: ['mavi_cam_seed', 'egri_agac_seed', 'mavi_cam_seed', 'dev_agac_seed', 'burgu_seed'][s.sayi % 5], kind: 'seed', coin: 0 }
  if (s.tur === 'mantar') return { itemId: ['decor_mushroom_red_sm', 'decor_mushroom_chanterelle_sm', 'decor_mushroom_beige'][s.sayi % 3], kind: 'decor', coin: 0 }
  return null
}

/* ── Yabani otlar ve çiçekler ───────────────────────────────────────────────
   ATLAS'ın teşhis ettiği kavram yanılgısı (user_mastery.misconceptions): düzelmemişse ağacın
   dibinde yabani ot, düzelmişse çiçek. Ot ağacı yavaşlatmaz, coin düşürmez; yalnız gösterir. */
export interface YanilgiKaydi { status?: string; student_facing_hint?: string }
export interface OtBilgisi { konuId: number; konu: string; ipucu: string | null }

export function otVeCicek(kayitlar: YanilgiKaydi[]): { ot: YanilgiKaydi | null; cicek: number } {
  return {
    ot: kayitlar.find((m) => m?.status === 'open' || m?.status === 'persists') ?? null,
    cicek: kayitlar.filter((m) => m?.status === 'resolved').length,
  }
}
