import { karakterKaydet } from './sunucu'
import { KARAKTERLER, type KarakterId } from './veri'

/*
 * Seçilen karakter hesapta durur (profiles.karakter, 0044). Tarayıcıdaki kopya hızlı ilk görüntü
 * içindir ve hesap kimliğiyle ayrılır. Hesaba yazılamayan seçim "bekliyor" diye işaretlenir,
 * sonraki girişte yeniden denenir.
 */
const KAYIT = 'bahcem_karakter' // kimliksiz hali: girişsiz deneme ve eski sürümün kaydı
const BEKLIYOR = 'bahcem_karakter_bekliyor:'
let hesap: string | null = null

const anahtar = () => (hesap ? `${KAYIT}:${hesap}` : KAYIT)
const gecerli = (k: unknown) => KARAKTERLER.find((c) => c.id === k)?.id ?? null
const oku = (a: string) => { try { return localStorage.getItem(a) } catch { return null } }
const yaz = (a: string, v: string | null) => {
  try { if (v === null) localStorage.removeItem(a); else localStorage.setItem(a, v) } catch { /* gizli sekme: hatırlanmaz */ }
}

export function hesapAyarla(kimlik: string | null) { hesap = kimlik }
export const karakterOku = (): KarakterId | null => gecerli(oku(anahtar()))

async function hesabaYaz(k: KarakterId) {
  const kayit = anahtar(), isaret = BEKLIYOR + hesap
  yaz(isaret, '1')
  try {
    // bu arada başka karakter seçildiyse işaret onundur
    if ((await karakterKaydet(k)).kayitli && oku(kayit) === k) yaz(isaret, null)
  } catch { /* işaret kalır, sonraki girişte yeniden denenir */ }
}

export function karakterYaz(k: KarakterId) {
  yaz(anahtar(), k)
  if (hesap) void hesabaYaz(k)
}

/** Profil gelince: hesaptaki karakter geçerlidir; hesapta yoksa ya da yazılamamış seçim varsa buradaki gönderilir. */
export function karakterEsitle(profil: { role?: unknown; karakter?: unknown } | null): KarakterId | null {
  const uzak = gecerli(profil?.karakter)
  let yerel = karakterOku()
  if (!hesap) return yerel
  // eski kayıt ilk giren öğrenciye taşınır
  if (profil?.role === 'student') {
    yerel ??= gecerli(oku(KAYIT))
    yaz(KAYIT, null)
  }
  const bekliyor = oku(BEKLIYOR + hesap) !== null
  const k = uzak && !(yerel && bekliyor) ? uzak : yerel
  if (k) yaz(anahtar(), k)
  // kolon henüz yoksa (undefined) istek atılmaz
  if (k && k !== uzak && profil?.karakter !== undefined) void hesabaYaz(k)
  return k
}
