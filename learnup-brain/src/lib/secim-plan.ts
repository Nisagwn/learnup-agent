import { supabase } from '../clients/supabase.js'
import { cozulenSorular } from './cozulenler.js'
import { gunBaslangiciISO, todayISO } from './gamification.js'
import { gecersizIstek } from './hata.js'
import { fetchAll } from './pg.js'
import type { Plan, PlanBlock, PlanDay } from './planner.js'

/**
 * KONU SEÇEREK PLAN: öğrenci konuları ve süreyi verir, günlere burada dağıtılır (LLM yok).
 *  · Her konu iki kez gelir; aradaki boşluk sınava kalan süreyle uzar (Cepeda 2008: kalan sürenin
 *    %5-20'si en iyi hatırlatan aralık).
 *  · Aynı dersin konuları art arda dizilmez (karışık çalışma, Rohrer 2020).
 *  · Her yedi günde bir ve son gün yeni konu konmaz: aksayan işe pay kalır.
 * Tarif plan satırının içinde durur (roadmaps.steps.inputs.tarif), ayrı tablo gerekmez.
 */
export type Tarif = { ad: string; baslangic: string; bitis: string; bosGunler: number[]; konular: number[] }
export type Konu = { konuId: number; ad: string; subject: string; soru: number; kind: PlanBlock['kind'] }
export type Is = { konu: Konu; tur: 1 | 2 }

export const GUNLUK_TAVAN = 6
const GUN_MS = 86_400_000
const ekle = (gun: string, n: number) => new Date(+new Date(`${gun}T12:00:00Z`) + n * GUN_MS).toISOString().slice(0, 10)
const haftaGunu = (gun: string) => new Date(`${gun}T12:00:00Z`).getUTCDay()
export const isAnahtari = (konuId: number, tur: 1 | 2) => `${konuId}:${tur}`

/** `bas` dahil `bit`e kadar çalışılabilir günler (0 = pazar). */
export function calismaGunleri(bas: string, bit: string, bosGunler: number[]): string[] {
  const sonuc: string[] = []
  for (let g = bas; g <= bit; g = ekle(g, 1)) if (!bosGunler.includes(haftaGunu(g))) sonuc.push(g)
  return sonuc
}

/** Dersleri sırayla karıştırır; ders içi sıra korunur. */
export function karistir<T extends { subject: string }>(liste: T[]): T[] {
  const ders = new Map<string, T[]>()
  for (const k of liste) ders.set(k.subject, [...(ders.get(k.subject) ?? []), k])
  const sonuc: T[] = []
  for (let i = 0; sonuc.length < liste.length; i++) for (const l of ders.values()) if (l[i]) sonuc.push(l[i])
  return sonuc
}

/** İki tur arasındaki gün sayısı. */
export const turArasi = (sinavaGun: number) => Math.min(14, Math.max(2, Math.round(sinavaGun * 0.1)))

/** İlk turları ve ikinci turları günlere dağıtır (saf). `sadeceIkinci`: ilk turu bitmiş konular. */
export function dagit(p: { ilkler: Konu[]; sadeceIkinci: Konu[]; gunler: string[]; ara: number }): Is[][] {
  const U = p.gunler.length
  const gun: Is[][] = Array.from({ length: U }, () => [])
  if (!U) return gun
  const pay = (i: number) => U >= 5 && (i === U - 1 || i % 7 === 6)
  const ilkGunler = [...Array(Math.max(1, Math.ceil(U * 0.75))).keys()].filter((i) => !pay(i) && (U === 1 || i < U - 1))
  const yer = new Map<Konu, number>()
  p.ilkler.forEach((konu, i) => {
    const g = ilkGunler[Math.floor((i * ilkGunler.length) / Math.max(p.ilkler.length, 1))]
    gun[g].push({ konu, tur: 1 }); yer.set(konu, g)
  })
  for (const konu of [...p.sadeceIkinci, ...p.ilkler]) {
    const ilk = yer.get(konu) ?? -1
    if (ilk >= U - 1) continue // tek günlük planda ikinci tura yer yok
    const hedef = Math.min(U - 1, ilk + p.ara)
    let en = ilk + 1, bedel = Infinity
    for (let j = ilk + 1; j < U; j++) {
      const b = gun[j].length + Math.abs(j - hedef) * 0.3
      if (b < bedel) { bedel = b; en = j }
    }
    gun[en].push({ konu, tur: 2 })
  }
  return gun
}

const blok = ({ konu, tur }: Is): PlanBlock => ({
  kazanim_id: 0, konu_id: konu.konuId, tur, title: konu.ad, subject: konu.subject,
  kind: tur === 2 ? 'ikinci' : konu.kind, count: Math.min(6, konu.soru), difficulty: 'orta',
})

export type CozumSatiri = { konuId: number; gun: string; soru: string }

/** Hangi iş kaç soruyla ne durumda? Gün değil konu esastır: erken ya da geç çözülen de sayılır. */
export function isDurumu(soruSayisi: number, konuId: number, cozumler: CozumSatiri[], isaretler: Record<string, unknown>) {
  const gunluk = new Map<string, Set<string>>()
  for (const c of cozumler) if (c.konuId === konuId) gunluk.set(c.gun, (gunluk.get(c.gun) ?? new Set()).add(c.soru))
  let toplam = 0, ikinciToplam = 0, bittigiGun: string | null = null
  for (const [g, s] of [...gunluk].sort((a, b) => a[0].localeCompare(b[0]))) {
    if (bittigiGun) { ikinciToplam += s.size; continue }
    toplam += s.size
    if (soruSayisi > 0 && toplam >= soruSayisi) bittigiGun = g
  }
  return {
    1: { cozulen: toplam, bitti: !!bittigiGun || !!isaretler[isAnahtari(konuId, 1)] },
    2: { cozulen: ikinciToplam, bitti: (soruSayisi > 0 && ikinciToplam >= soruSayisi) || !!isaretler[isAnahtari(konuId, 2)] },
  }
}

async function konulariOku(userId: string, idler: number[]): Promise<Konu[]> {
  const [havuz, sorular, cozulen] = await Promise.all([
    fetchAll<{ konu_id: number; subject: string; ad: string; soru_sayisi: number; sinav: string; sira: number; unite_sira: number }>(() =>
      supabase.from('konu_havuz').select('konu_id, subject, ad, soru_sayisi, sinav, sira, unite_sira').order('konu_id')),
    soruKonulari(), cozulenSorular(userId),
  ])
  const gecmis = new Map<number, { n: number; d: number }>()
  for (const [soru, dogru] of cozulen) {
    const k = sorular.get(soru)
    if (!k) continue
    const g = gecmis.get(k) ?? { n: 0, d: 0 }
    gecmis.set(k, { n: g.n + 1, d: g.d + (dogru ? 1 : 0) })
  }
  const istenen = new Set(idler)
  return havuz.filter((k) => istenen.has(Number(k.konu_id)))
    .sort((a, b) => (a.sinav === b.sinav ? 0 : a.sinav === 'TYT' ? -1 : 1) || a.unite_sira - b.unite_sira || a.sira - b.sira)
    .map((k) => {
      const g = gecmis.get(Number(k.konu_id))
      return { konuId: Number(k.konu_id), ad: k.ad, subject: k.subject, soru: Number(k.soru_sayisi), kind: !g ? 'yeni' : g.d / g.n < 0.6 ? 'zayif' : 'tekrar' }
    })
}

/** Soru → konu. Doğrudan bağ önceliklidir, yoksa kazanım eşlemesi (konu_havuz görünümüyle aynı kural). */
async function soruKonulari(): Promise<Map<string, number>> {
  const [sorular, eslemeler] = await Promise.all([
    fetchAll<{ id: string; kazanim_id: number | null; konu_id: number | null }>(() => supabase.from('yks_ai_questions').select('id, kazanim_id, konu_id').order('id')),
    fetchAll<{ kazanim_id: number; konu_id: number }>(() => supabase.from('kazanim_konu').select('kazanim_id, konu_id').order('kazanim_id')),
  ])
  const kk = new Map(eslemeler.map((e) => [Number(e.kazanim_id), Number(e.konu_id)]))
  const sonuc = new Map<string, number>()
  for (const s of sorular) {
    const k = s.konu_id ?? (s.kazanim_id == null ? undefined : kk.get(Number(s.kazanim_id)))
    if (k) sonuc.set(String(s.id), Number(k))
  }
  return sonuc
}

async function cozumleriOku(userId: string, bas: string): Promise<CozumSatiri[]> {
  const [satirlar, harita] = await Promise.all([
    fetchAll<{ question_id: string | null; created_at: string }>(() =>
      supabase.from('user_logs').select('question_id, created_at').eq('student_id', userId).eq('is_skipped', false)
        .gte('created_at', gunBaslangiciISO(bas)).order('id', { ascending: true })),
    soruKonulari(),
  ])
  return satirlar.flatMap((s) => {
    const konuId = s.question_id ? harita.get(String(s.question_id)) : undefined
    return konuId ? [{ konuId, soru: String(s.question_id), gun: todayISO(new Date(s.created_at)) }] : []
  })
}

export const tarifOku = (plan: Plan | null | undefined): Tarif | null => (plan?.inputs?.tarif as Tarif | undefined) ?? null
/** Bitiş günü geçmemiş seçmeli plan: Koç'un ya da teşhisin tetiklediği yenileme onu silemez. */
export const suruyorMu = (plan: Plan | null | undefined, bugun = todayISO()) => { const t = tarifOku(plan); return !!t && t.bitis >= bugun }

export async function planOku(userId: string): Promise<Plan | null> {
  const { data, error } = await supabase.from('roadmaps').select('steps').eq('user_id', userId).maybeSingle()
  if (error) throw error
  return (data?.steps as Plan | null) ?? null
}
export async function planYaz(userId: string, plan: Plan): Promise<Plan> {
  const { error } = await supabase.from('roadmaps').upsert(
    { user_id: userId, steps: plan as unknown as Record<string, unknown>, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
  if (error) throw error
  return plan
}

const sinavaGun = (tarih: unknown, bugun: string) =>
  typeof tarih === 'string' ? Math.max(0, Math.round((+new Date(tarih) - +new Date(bugun)) / GUN_MS)) : 200

const gunlereYaz = (gunler: string[], bas: string, bit: string, isler: Is[][]): PlanDay[] => {
  const sonuc: PlanDay[] = []
  for (let g = bas; g <= bit; g = ekle(g, 1)) {
    const i = gunler.indexOf(g)
    sonuc.push({ day: g, blocks: i < 0 ? [] : isler[i].map(blok), tactic_notes: [] })
  }
  return sonuc
}

export async function secimPlaniKur(userId: string, p: { ad: string; konular: number[]; gun: number; bosGunler: number[]; sinavTarihi?: string }): Promise<Plan> {
  const bugun = todayISO(), bitis = ekle(bugun, p.gun - 1)
  const gunler = calismaGunleri(bugun, bitis, p.bosGunler)
  const [konular, onceki] = await Promise.all([konulariOku(userId, p.konular), planOku(userId)])
  if (!konular.length) throw gecersizIstek('konu_yok', 'Seçtiğin konular bulunamadı.')
  if (!gunler.length) throw gecersizIstek('gun_yok', 'Seçtiğin sürede çalışabileceğin gün kalmadı.')
  if ((konular.length * 2) / gunler.length > GUNLUK_TAVAN) throw gecersizIstek('sure_az', 'Bu kadar konu bu süreye sığmıyor. Gün ekle ya da konu azalt.')
  const sinavTarihi = p.sinavTarihi ?? onceki?.inputs?.sinavTarihi
  const isler = dagit({ ilkler: karistir(konular), sadeceIkinci: [], gunler, ara: turArasi(sinavaGun(sinavTarihi, bugun)) })
  return planYaz(userId, {
    days: gunlereYaz(gunler, bugun, bitis, isler), generated_at: new Date().toISOString(),
    inputs: { ...(sinavTarihi ? { sinavTarihi } : {}), tarif: { ad: p.ad, baslangic: bugun, bitis, bosGunler: p.bosGunler, konular: konular.map((k) => k.konuId) } satisfies Tarif },
  })
}

/** Bitmeyenleri bugünden sona yeniden dağıtır. Geçmiş günler yerinde kalır; sığmazsa bitiş uzar. */
export async function kalanlariDagit(userId: string, plan: Plan, sinavTarihi?: string): Promise<Plan> {
  const t = tarifOku(plan)!
  const bugun = todayISO()
  const [konular, cozumler] = await Promise.all([konulariOku(userId, t.konular), cozumleriOku(userId, t.baslangic)])
  const durum = (k: Konu) => isDurumu(Math.min(6, k.soru), k.konuId, cozumler, plan.isaretler ?? {})
  const ilkler = karistir(konular.filter((k) => !durum(k)[1].bitti))
  const sadeceIkinci = konular.filter((k) => durum(k)[1].bitti && !durum(k)[2].bitti)
  let bitis = t.bitis > bugun ? t.bitis : bugun
  let gunler = calismaGunleri(bugun, bitis, t.bosGunler)
  while (!gunler.length || (ilkler.length * 2 + sadeceIkinci.length) / gunler.length > GUNLUK_TAVAN) {
    bitis = ekle(bitis, 1); gunler = calismaGunleri(bugun, bitis, t.bosGunler)
  }
  const tarih = sinavTarihi ?? plan.inputs.sinavTarihi
  const isler = dagit({ ilkler, sadeceIkinci, gunler, ara: turArasi(sinavaGun(tarih, bugun)) })
  // Bugün biten iş bugünün tabelasında kalır, "ne yaptım" kaybolmasın.
  const bugunBiten = (plan.days.find((d) => d.day === bugun)?.blocks ?? []).filter((b) => {
    const k = konular.find((x) => x.konuId === b.konu_id); return k && b.tur && durum(k)[b.tur].bitti
  })
  const yeni = gunlereYaz(gunler, bugun, bitis, isler)
  yeni[0].blocks = [...bugunBiten, ...yeni[0].blocks]
  return planYaz(userId, {
    ...plan, days: [...plan.days.filter((d) => d.day < bugun), ...yeni], generated_at: new Date().toISOString(),
    inputs: { ...plan.inputs, ...(tarih ? { sinavTarihi: tarih } : {}), tarif: { ...t, bitis } },
  })
}

/** Bloklara ilerlemeyi yazar. `cozulen: null` okunamadı demektir, çözülmedi DEĞİL. */
export async function ilerlemeEkle(userId: string, plan: Plan) {
  const t = tarifOku(plan)!
  const cozumler = await cozumleriOku(userId, t.baslangic).catch(() => null)
  return plan.days.map((d) => ({
    ...d,
    blocks: d.blocks.map((b) => {
      const s = isDurumu(b.count, b.konu_id!, cozumler ?? [], plan.isaretler ?? {})[b.tur ?? 1]
      return { ...b, anahtar: isAnahtari(b.konu_id!, b.tur ?? 1), cozulen: cozumler ? s.cozulen : null, bitti: s.bitti }
    }),
  }))
}
