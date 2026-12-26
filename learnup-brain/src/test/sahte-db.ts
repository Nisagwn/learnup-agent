/** Birim testleri için bellek içi Supabase taklidi: yalnız kullanılan sorgular ve cevap RPC'si. */
type Satir = Record<string, any>
type Hata = { code: string; message: string } | null

export function sahteDb() {
  const db = {
    tablolar: {} as Record<string, Satir[]>,
    /** Okunduğunda hata verecek tablolar. */
    bozuk: new Set<string>(),
    /** Veritabanında olmayan (migration'ı basılmamış) fonksiyonlar. */
    yok: new Set<string>(),
    yazimlar: [] as string[],
    /** Her yazımdan önce çağrılır: araya giren başka bir isteği canlandırmak için. */
    araya: null as null | (() => void),
    silinenHesap: null as string | null,
    from: (tablo: string) => sorgu(tablo),
    rpc,
    auth: { admin: { deleteUser: async (id: string) => { db.silinenHesap = id; db.yazimlar.push('auth'); return { error: null } } } },
  }
  const satirlar = (t: string) => (db.tablolar[t] ??= [])

  function sorgu(tablo: string) {
    const suz: ((r: Satir) => boolean)[] = []
    let islem: 'oku' | 'guncelle' | 'sil' | 'ekle' = 'oku', deger: Satir = {}, tek = false, atla = false, cakisma = ''
    const calistir = async (): Promise<{ data: any; error: Hata }> => {
      await Promise.resolve()   // gerçek istemci gibi: paralel istekler araya girebilsin
      if (db.bozuk.has(tablo)) return { data: null, error: { code: '57014', message: 'zaman aşımı' } }
      if (islem === 'guncelle') { db.araya?.(); db.araya = null }
      const uyan = satirlar(tablo).filter((r) => suz.every((f) => f(r)))
      if (islem !== 'oku') db.yazimlar.push(tablo)
      if (islem === 'guncelle') uyan.forEach((r) => Object.assign(r, deger, { updated_at: String(Math.random()) }))
      if (islem === 'sil') db.tablolar[tablo] = satirlar(tablo).filter((r) => !uyan.includes(r))
      if (cakisma) db.tablolar[tablo] = satirlar(tablo).filter((r) => r[cakisma] !== deger[cakisma])
      if (islem === 'ekle' && !(atla && satirlar(tablo).some((r) => r.uid === deger.uid))) satirlar(tablo).push(deger)
      return { data: structuredClone(tek ? uyan[0] ?? null : uyan), error: null }
    }
    const s: Satir = {
      then: (ok: any, red: any) => calistir().then(ok, red),
      single: () => { tek = true; return s }, maybeSingle: () => { tek = true; return s },
      update: (v: Satir) => { islem = 'guncelle'; deger = v; return s },
      delete: () => { islem = 'sil'; return s },
      insert: (v: Satir) => { islem = 'ekle'; deger = v; return s },
      upsert: (v: Satir, o?: { ignoreDuplicates?: boolean; onConflict?: string }) => { islem = 'ekle'; deger = v; atla = o?.ignoreDuplicates === true; if (o?.onConflict === 'user_id' && !atla) cakisma = 'user_id'; return s },
      eq: (k: string, v: unknown) => { suz.push((r) => r[k] === v); return s },
      neq: (k: string, v: unknown) => { suz.push((r) => r[k] !== v); return s },
      in: (k: string, v: unknown[]) => { suz.push((r) => v.includes(r[k])); return s },
      contains: (k: string, v: string) => { suz.push((r) => (JSON.parse(v) as unknown[]).every((x) => r[k].includes(x))); return s },
    }
    for (const ad of ['select', 'gte', 'lte', 'not', 'order', 'limit', 'range']) s[ad] = () => s
    return s
  }

  async function rpc(ad: string, p: Satir): Promise<{ data: unknown; error: Hata }> {
    await Promise.resolve()
    if (db.yok.has(ad)) return { data: null, error: { code: 'PGRST202', message: 'fonksiyon yok' } }
    db.araya?.(); db.araya = null
    const profil = satirlar('profiles').find((r) => r.id === p.p_user_id)!
    if (ad === 'record_answer_kilitli') {
      const ayni = Bun.deepEquals(profil.gamification, p.p_beklenen)
      const tekrar = p.p_ilk && satirlar('user_logs').some((l) => l.question_id === p.p_log.question_id)
      if (!ayni || tekrar) return { data: false, error: null }
    } else if (ad !== 'record_answer_coin') return { data: [], error: null }
    const bakiye = Number(profil.gamification?.coins ?? 0)
    satirlar('user_logs').push({ student_id: p.p_user_id, ...p.p_log })
    profil.gamification = structuredClone(p.p_gamification)
    if (ad === 'record_answer_coin') profil.gamification.coins = bakiye + p.p_coin
    db.yazimlar.push(ad)
    return { data: true, error: null }
  }
  return db
}
