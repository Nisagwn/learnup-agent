/*
 * GİZLİLİK SAYFASININ BİLİNMEYENLERİ — koddan çıkarılamayan her bilgi yalnız burada durur.
 *
 * Değeri null olan cümle ya da bölüm sayfada HİÇ çizilmez; yer tutucu gösterilmez.
 * ⚠️ `sorumlu` ve `basvuru` dolmadan sayfa Kanun'un istediği aydınlatma metni sayılmaz
 * (kimlik, amaç, aktarım, toplama yöntemi ve hukuki sebep, haklar). O yüzden metin kendine
 * "aydınlatma metni" demeyi de ancak bu alanlar dolunca başlar.
 */
interface GizlilikBilgisi {
  /** Verilerden sorumlu kişi ya da şirket: ad ve açık adres. */
  sorumlu: { ad: string; adres: string } | null
  /** Veri başvurularının geldiği e-posta. */
  basvuru: string | null
  /** İşlemenin hukuki sebebi, sade cümleyle (KVKK md. 5). Hukukçuya danışılarak yazılır. */
  hukukiSebep: string | null
  /** Kayıtların durduğu ülke ve yurt dışına aktarım, sade cümleyle (KVKK md. 9). */
  ulke: string | null
  /** Kullanılmayan hesap ve sunucu günlükleri için saklama süresi, sade cümleyle. */
  saklamaSuresi: string | null
  /** 18 yaş altı için veli onayının nasıl alındığı, sade cümleyle. */
  veliOnayi: string | null
  /**
   * "Hesabımı sil" bütün kayıtları gerçekten siliyor mu? 0045 (hesap bağları) ve
   * learnup-brain/src/lib/hesap-sil.ts ile evet; sayfadaki cümle buna göre değişir.
   */
  silmeTam: boolean
  /** Metnin son değiştiği gün. */
  tarih: string
}

export const GIZLILIK: GizlilikBilgisi = {
  sorumlu: null,
  basvuru: null,
  hukukiSebep: null,
  ulke: 'Bu kayıtlar Supabase’in İrlanda’daki sunucularında, yani Türkiye dışında durur.',
  saklamaSuresi: null,
  veliOnayi: null,
  silmeTam: true,
  tarih: '25 Aralık 2026',
}
