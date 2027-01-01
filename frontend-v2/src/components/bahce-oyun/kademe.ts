/*
 * GÖRÜNTÜ KADEMELERİ — bahçe her cihazda akıcı kalsın.
 * Otomatik seçim cihazın gücüne bakar; oyun buna rağmen yavaşlarsa bir sonraki girişte
 * kademe kendiliğinden iner. Öğrenci "Ses ve saat" tabelasından elle de seçebilir.
 */
export type Kademe = 'hafif' | 'dengeli' | 'zengin'
export const KADEME_AD: Record<Kademe, string> = { hafif: 'Hafif', dengeli: 'Dengeli', zengin: 'Zengin' }
export const KADEMELER = Object.keys(KADEME_AD) as Kademe[]

export interface KademeAyari {
  /** Çizilen çim ve çam oranı (dosyadaki listenin payı). */
  cim: number
  cam: number
  /** Çimin göründüğü en uzak mesafe ve tam modelin sınırı (m). */
  cimSinir: number
  cimYakin: number
  /** Çim kümelerinin kenarı (m): büyük küme az çizim çağrısı, küçük küme daha iyi ayıklama. */
  cimHucre: number
  dpr: number
  golge: number
  /** Gölge haritası kaç karede bir yenilenir. */
  golgeAra: number
  golgeYumusak: number
  /** true: gölge sürekli tazelenir, karakterin gerçek gölgesi olur. false: durağan gölge + yumuşak leke. */
  golgeCanli: boolean
  fener: boolean
  atesbocegi: number
  /** Havada uçuşan yaprak ve kar için ayrılan nokta. */
  ucusan: number
  alfaKapsama: boolean
}
export const KADEME: Record<Kademe, KademeAyari> = {
  hafif: { cim: 0.3, cam: 0.5, cimSinir: 15, cimYakin: 5, cimHucre: 12, dpr: 1, golge: 1024, golgeAra: 4, golgeYumusak: 3, golgeCanli: false, fener: false, atesbocegi: 36, ucusan: 350, alfaKapsama: false },
  dengeli: { cim: 0.5, cam: 0.6, cimSinir: 20, cimYakin: 6, cimHucre: 12, dpr: 1.5, golge: 2048, golgeAra: 3, golgeYumusak: 4, golgeCanli: false, fener: true, atesbocegi: 64, ucusan: 700, alfaKapsama: false },
  zengin: { cim: 1, cam: 1, cimSinir: 34, cimYakin: 9, cimHucre: 8, dpr: 2, golge: 2048, golgeAra: 2, golgeYumusak: 7, golgeCanli: true, fener: true, atesbocegi: 90, ucusan: 1300, alfaKapsama: true },
}

export interface Cihaz { dokunmatik: boolean; cekirdek?: number; bellek?: number; kart?: string }
/** İşlemciye gömülü ekran kartları: işlemci güçlü olsa da Zengin'i taşımaz (Intel UHD'de Zengin 47, Dengeli 85 kare). */
const GOMULU = /Intel(?!.*\bArc\b)|Radeon(\(TM\))? (Vega \d+ )?Graphics/i
const YAZILIM = /SwiftShader|llvmpipe|Basic Render/i
/** Tarayıcı söylemiyorsa (Safari bellek bilgisini vermez) orta varsayılır. */
export function kademeBul({ dokunmatik, cekirdek = 6, bellek = 4, kart = '' }: Cihaz): Kademe {
  if (YAZILIM.test(kart)) return 'hafif'
  if (dokunmatik) return cekirdek <= 4 || bellek <= 3 ? 'hafif' : 'dengeli'
  return cekirdek <= 4 || bellek <= 4 || GOMULU.test(kart) ? 'dengeli' : 'zengin'
}

const SECIM = 'bahce_kademe', TAVAN = 'bahce_kademe_tavan'
const oku = (k: string): Kademe | null => {
  try { const v = localStorage.getItem(k); return KADEMELER.includes(v as Kademe) ? (v as Kademe) : null } catch { return null }
}
const yaz = (k: string, v: Kademe | null) => {
  try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k) } catch { /* gizli sekme */ }
}

export const seciliKademe = () => oku(SECIM)
/** Elle seçim; null otomatiğe döner ve eski yavaşlama kaydını da siler. */
export function kademeSec(k: Kademe | null) { yaz(SECIM, k); yaz(TAVAN, null) }

export function otomatikKademe(c: Cihaz): Kademe {
  const k = kademeBul(c), t = oku(TAVAN)
  return t && KADEMELER.indexOf(t) < KADEMELER.indexOf(k) ? t : k
}
export const simdikiKademe = (c: Cihaz): Kademe => seciliKademe() ?? otomatikKademe(c)

/** Çözünürlük en alta indiği halde kare hızı düşükse sonraki giriş bir kademe hafif açılır. */
export function yavasladi(simdiki: Kademe) {
  const i = KADEMELER.indexOf(simdiki)
  if (!seciliKademe() && i > 0) yaz(TAVAN, KADEMELER[i - 1])
}
