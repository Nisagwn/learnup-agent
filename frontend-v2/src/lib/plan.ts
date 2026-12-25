import type { KonuDersi, KonuOgesi, PlanBlok, ReviewYaniti } from './types'

/** Plan bloğu → /coz oturumu. Bugün'deki fenerler ile Plan'daki tabela aynı yere gider. */
export function blokOturumu(b: PlanBlok, tekrar?: ReviewYaniti | null) {
  if (b.konu_id) return { source: 'konu', konuId: b.konu_id, subject: b.subject, title: b.title, adet: b.count }
  if (b.kazanim_id > 0) return { source: 'ai', kazanimId: b.kazanim_id, subject: b.subject, title: b.title, adet: b.count }
  return { source: 'review', title: 'Tekrar', ...(tekrar?.questions?.length ? { questions: tekrar.questions } : {}) }
}

/** Sunucudaki tavanla aynı (lib/secim-plan.ts GUNLUK_TAVAN). */
export const GUNLUK_TAVAN = 6
export const EN_COK_GUN = 180

/** Bugünden başlayan `gun` günde kaç gün çalışılır? (0 = pazar) */
export function calisilanGun(gun: number, bosGunler: number[], bugun = new Date()): number {
  let n = 0
  for (let i = 0; i < gun; i++) if (!bosGunler.includes((bugun.getDay() + i) % 7)) n++
  return n
}
/** Günde düşen çalışma: her konu iki kez gelir. */
export const gunlukYuk = (konu: number, gun: number, bos: number[], bugun?: Date) => (konu * 2) / Math.max(0.01, calisilanGun(gun, bos, bugun))

/** Günlük yükü `tavan`a indiren en kısa süre; 180 güne sığmıyorsa null. */
export function yeterliGun(konu: number, bos: number[], tavan: number, bugun?: Date): number | null {
  for (let g = 1; g <= EN_COK_GUN; g++) if (gunlukYuk(konu, g, bos, bugun) <= tavan) return g
  return null
}

const konulari = (d: KonuDersi) => d.uniteler.filter((u) => u.sinav === 'TYT').flatMap((u) => u.konular)
export interface HazirPlan { ad: string; konular: number[]; gun: number }

/** Hazır planlar konu listesinden kurulur; sığmayan ya da boş olan sunulmaz. */
export function hazirPlanlar(dersler: KonuDersi[], kalan: number): HazirPlan[] {
  const tyt = dersler.filter((d) => d.tyt)
  const eksik = (k: KonuOgesi) => k.cozulen < k.soruSayisi
  const ikiser = tyt.flatMap((d) => {
    const hepsi = konulari(d), once = hepsi.filter(eksik)
    return [...once, ...hepsi.filter((k) => !once.includes(k))].slice(0, 2).map((k) => k.konuId)
  })
  const hepsi = tyt.flatMap((d) => konulari(d).map((k) => k.konuId))
  return [
    { ad: 'Her dersten iki konu', konular: ikiser, gun: Math.min(14, kalan) },
    { ad: 'TYT, baştan sona', konular: hepsi, gun: Math.min(EN_COK_GUN, kalan - 21) },
  ].filter((p) => p.konular.length && p.gun >= 1 && gunlukYuk(p.konular.length, p.gun, []) <= GUNLUK_TAVAN)
}
