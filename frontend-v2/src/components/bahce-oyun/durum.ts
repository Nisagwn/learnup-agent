import { create } from 'zustand'
import type { Agac, Adacik, Dikili, Harita, KarakterId, Ot, Yer } from './veri'
import { ACIK_UNITELER, citCizgisi, SU_FIYAT, VARSAYILAN_KARAKTER } from './veri'
import type { OyunDurumu, ZiyaretDurumu } from './sunucu'
import { anGoruldu, type An } from './anlar'
import { seciliKademe, type Kademe } from './kademe'
import type { Cukur } from './cukur'
import type { Surpriz } from './surpriz'
import { hesapAyarla, karakterEsitle, karakterOku, karakterYaz } from './karakter'
import { kayitliMevsim, mevsimBul, mevsimKaydet, type Mevsim } from './mevsim'
import { kayitliSaat, saatBul, saatKaydet, type Saat } from './saat'

/*
 * Oyun durumu (zustand). Sahne (R3F) ile arayüz (DOM) arasındaki tek köprü.
 * Coin şimdilik ÖRNEK bakiye; gerçek bakiye ve harcama sunucuya bağlanınca
 * `suAl` bir API çağrısına dönüşür (fiyat otoritesi sunucuda).
 */

export type Secim =
  | { tur: 'agac'; v: Agac }
  | { tur: 'yer'; v: Yer }
  | { tur: 'ada'; v: Adacik }
  | { tur: 'sus'; v: Dikili }
  | { tur: 'surpriz'; v: Surpriz }
  | { tur: 'cukur'; v: Cukur }
  | null

export type Sahne =
  | { tur: 'cek'; t: number }
  /** 'dok': su basılı tutuldukça akar · 'bekle': ağaç doydu, sunucu onayı bekleniyor · 'yeser': yapraklar canlanıyor. */
  | { tur: 'sula'; t: number; asama: 'dok' | 'bekle' | 'yeser'; agac: Agac; digerleri: Agac[] }
  | DikimSahne
  | null

/** Dikim adımları: yerine yürü → kaz → tohumu bırak → toprağı ört → bitti (ağaç dikilir). */
export interface DikimSahne {
  tur: 'dik'
  t: number
  adim: 'git' | 'kaz' | 'tohum' | 'ort' | 'bitti'
  y: Yerlestirme
  x: number
  z: number
  yon: number
  /** Yer önceden kazılmış çukursa kazma adımı atlanır. */
  hazir: boolean
  dolum: number
}

/** Basılı tutulan iş: 'oto' ekran okuyucu ve düğme üstünde Enter içindir, kendiliğinden tamamlanır. */
export type Tutus = { oto: boolean; birakildi: boolean; t: number } | null
/** Bir ağacı doyurmak ve bir kazma/örtme adımı için gereken süre (sn). */
export const SULAMA_SURESI = 2.2, TOPRAK_SURESI = 0.9
/** Kısa dokunuş da bir miktar iş yapar: uzun basamayan, art arda dokunarak bitirir. */
const EN_AZ_TUTUS = 0.3
/** Karakter bir işle meşgul, yerinden kıpırdamaz (dikeceği yere yürürken değil). */
export const yerindeMi = (s: Sahne) => s !== null && !(s.tur === 'dik' && s.adim === 'git')

/** Yerleştirme modu: ne konuyor, nereye (tohumsa hangi ünite ve ders), taşınıyorsa hangi nesne. */
export interface Yerlestirme {
  itemId: string
  tur: 'agac' | 'sus'
  ders?: string
  unite?: string
  /** Gerçek veride ünitenin kimliği: konular.subject + sınav (ders = adacık adı). */
  subject?: string
  sinav?: 'TYT' | 'AYT'
  tasiId?: string
  /** Önizlemenin başlayacağı yer (çukurdan dikerken). */
  yer?: [number, number]
}

/** Tohumu açık, henüz dikilmemiş ünite. */
export interface AcikUnite { ders: string; unite: string; subject: string; sinav: 'TYT' | 'AYT'; otlar?: Ot[]; cicek?: number }

/** Ustalığa göre evre — sunucudaki kuralın aynası (learnup-brain/src/lib/bahce-oyunu.ts). */
export function evreHesapla(ustalik: number): 'tohum' | 'fidan' | 'ulu' {
  return ustalik >= 0.8 ? 'ulu' : ustalik >= 0.25 ? 'fidan' : 'tohum'
}

const TUR_KAYIT = 'bahce_turu'
function turGoruldu() { try { return localStorage.getItem(TUR_KAYIT) === '1' } catch { return true } }

interface Durum {
  coin: number
  kova: boolean
  /** Sahnedeki karakter; seçim ekranında gezerken değişir. */
  karakter: KarakterId
  /** Hesabın onaylanmış karakteri; null: seçilmedi ya da henüz bilinmiyor. */
  kayitli: KarakterId | null
  secimAcik: boolean
  secim: Secim
  sahne: Sahne
  tutus: Tutus
  /** Yarım bırakılan sulama: aynı ağaca dönünce kaldığı yerden sürer. */
  sulama: { agac: Agac; dolum: number } | null
  /** Kulübeden alınanlar (örnek bakiye ile; dikme ve yerleştirme sonraki adım). */
  envanter: Record<string, number>
  /** 'gercek': learnup-brain'den yüklendi · 'ornek': sunucu yoksa prototip verisi · 'ziyaret': arkadaşın bahçesi, salt okunur. */
  mod: 'ornek' | 'gercek' | 'ziyaret'
  /** Gezilen bahçenin sahibi (yalnız ziyaret). */
  sahip: string | null
  acikUniteler: AcikUnite[]
  /** Çukurdan "tohum al" deyip kulübeye gidilen ünite: kulübede yeniden sorulmaz. */
  hedef: Cukur | null
  /** Adacık adı → soru çözülecek ders ve o derste ünite sayısı (kart metni ve "çalış" düğmesi). */
  dersler: Record<string, { subject: string; unite: number }>
  dikili: Dikili[]
  /** Dikilmiş üniteler (açık ünite listesinden düşer). */
  dikilenUniteler: string[]
  yerlestirme: Yerlestirme | null
  /** Önizleme uygun mu ve uygun değilse neden — arayüz bu ikisini gösterir. */
  uygun: { tamam: boolean; neden: string }
  /** Ağacın evresi değişince (sulama) sahne bu sayaçla yeniden okur. */
  surum: number
  /** Elle seçilen saat; null ise bahçe gerçek saati izler. */
  saat: Saat | null
  simdikiSaat: Saat
  /** Elle seçilen mevsim; null ise takvimi izler. */
  mevsim: Mevsim | null
  simdikiMevsim: Mevsim
  fotoAcik: boolean
  /** Elle seçilen görüntü kademesi; null: otomatik. */
  kademe: Kademe | null
  /** İlk giriş turu: 1 yürü · 2 kulübeye git · 3 tohumunu al ve dik · null: yok. */
  tur: 1 | 2 | 3 | null
  /** Oynatılacak anlar (kilit açıldı, ağaç büyüdü); ilk eleman şu an gösterilen. */
  anlar: An[]
  /** 'git': kamera yolda · 'oynat': animasyon oynuyor. */
  anAsama: 'git' | 'oynat'
  /** Anı bekleyen ağaçlar eski ustalığıyla çizilir (dikili id → ustalık). */
  eskiUstalik: Record<string, number>
  /** Çiçek anı bekleyen ağaçlar eski çiçek sayısıyla çizilir (yerlerinde ot durur). */
  eskiCicek: Record<string, number>
  /** Bugün bahçede olan küçük şey; çoğu gün vardır, yoksa null. */
  surpriz: Surpriz | null
  setSecim: (s: Secim) => void
  karakterSec: (id: KarakterId) => void
  secimiAc: () => void
  secimiKapat: () => void
  /** Oturum değişti: ekranda önceki hesabın karakteri kalmaz. */
  hesapDegisti: (kimlik: string | null) => void
  /** Profil geldi (null: okunamadı): hesaptaki karakter geçerli olur, yoksa seçim ekranı açılır. */
  profilGeldi: (profil: { role?: unknown; karakter?: unknown } | null) => void
  suAl: () => 'tamam' | 'dolu' | 'yetersiz'
  satinAl: (itemId: string, fiyat: number) => 'tamam' | 'yetersiz'
  /** Bir kova, adacığındaki bütün susamış ağaçlara yeter. */
  sulamaBasla: (a: Agac, digerleri?: Agac[]) => void
  suDok: (a: Agac, oto: boolean) => void
  /** Sunucu sulamayı reddetti: su kovada kalır, ağaç susamış haline döner. */
  sulamaGeriAl: () => void
  dikimBasla: (x: number, z: number, yon: number, hazir: boolean) => void
  /** Yürüme bitti, karakter dikeceği yerin başında. */
  dikimVardi: () => void
  dikimIptal: () => void
  tutBasla: (oto: boolean) => void
  tutBirak: () => void
  turDegistir: (id: string, itemId: string, kalan: number) => void
  yerlestirmeBaslat: (y: Yerlestirme) => void
  yerlestirmeIptal: () => void
  setUygun: (tamam: boolean, neden: string) => void
  yerlestir: (x: number, z: number, yon: number, agac?: Agac, yer?: Yerlestirme) => Dikili | null
  kaldir: (id: string) => void
  /** Sunucudan gelen bahçeyi yükler; haritadaki örnek ağaçları ve kilitleri gerçek duruma çevirir. */
  gercekYukle: (d: OyunDurumu, har: Harita) => void
  ziyaretYukle: (d: ZiyaretDurumu, har: Harita) => void
  /** Sayfaya girerken: önceki bahçeden (örnek, kendi, arkadaş) hiçbir şey kalmasın. */
  bosalt: () => void
  sahneIlerle: (dt: number) => void
  saatSec: (s: Saat | null) => void
  mevsimSec: (m: Mevsim | null) => void
  turGec: (t: 1 | 2 | 3 | null) => void
  anlariBaslat: (anlar: An[]) => void
  anOynat: () => void
  anBitir: () => void
  anlariAtla: () => void
}

export const useBahce = create<Durum>((set, get) => ({
  coin: 340,
  kova: false,
  karakter: karakterOku() ?? VARSAYILAN_KARAKTER,
  kayitli: karakterOku(),
  secimAcik: karakterOku() === null,
  secim: null,
  sahne: null,
  tutus: null,
  sulama: null,
  surum: 0,
  saat: kayitliSaat(),
  simdikiSaat: saatBul(new Date()),
  mevsim: kayitliMevsim(),
  simdikiMevsim: mevsimBul(new Date()),
  fotoAcik: false,
  kademe: seciliKademe(),
  tur: null,
  anlar: [],
  anAsama: 'git',
  eskiUstalik: {},
  eskiCicek: {},
  surpriz: null,
  envanter: {},
  mod: 'ornek',
  sahip: null,
  acikUniteler: ACIK_UNITELER.map((u) => ({ ...u, subject: u.ders, sinav: 'TYT' as const })),
  hedef: null,
  dersler: {},
  dikili: [],
  dikilenUniteler: [],
  yerlestirme: null,
  uygun: { tamam: false, neden: '' },
  setSecim: (secim) => set({ secim }),
  karakterSec: (karakter) => set({ karakter }),
  secimiAc: () => set({ secimAcik: true }),
  secimiKapat: () => {
    const { karakter, kayitli } = get()
    if (karakter !== kayitli) karakterYaz(karakter)
    set({ secimAcik: false, kayitli: karakter, tur: turGoruldu() ? null : 1 })
  },
  hesapDegisti: (kimlik) => {
    hesapAyarla(kimlik)
    const k = karakterOku()
    // girişte seçim ekranı profil gelene kadar bekler: karakter hesapta kayıtlı olabilir
    set({ kayitli: k, karakter: k ?? VARSAYILAN_KARAKTER, secimAcik: !kimlik && !k })
  },
  profilGeldi: (profil) => {
    const k = karakterEsitle(profil)
    set((s) => (s.secimAcik ? { kayitli: k } : { kayitli: k, karakter: k ?? VARSAYILAN_KARAKTER, secimAcik: !k }))
  },
  suAl: () => {
    const { kova, coin } = get()
    if (kova) return 'dolu'
    if (coin < SU_FIYAT) return 'yetersiz'
    set({ coin: coin - SU_FIYAT, kova: true, sahne: { tur: 'cek', t: 0 } })
    return 'tamam'
  },
  satinAl: (itemId, fiyat) => {
    const { coin, envanter } = get()
    if (coin < fiyat) return 'yetersiz'
    set({ coin: coin - fiyat, envanter: { ...envanter, [itemId]: (envanter[itemId] ?? 0) + 1 } })
    return 'tamam'
  },
  yerlestirmeBaslat: (yerlestirme) => set({ yerlestirme, secim: null, uygun: { tamam: false, neden: '' } }),
  yerlestirmeIptal: () => set({ yerlestirme: null }),
  setUygun: (tamam, neden) => {
    const u = get().uygun
    if (u.tamam !== tamam || u.neden !== neden) set({ uygun: { tamam, neden } })
  },
  yerlestir: (x, z, yon, agac, yer) => {
    const y = yer ?? get().yerlestirme, { dikili, envanter, dikilenUniteler } = get()
    if (!y) return null
    if (y.tasiId) {
      const yeni = dikili.map((d) => (d.id === y.tasiId ? { ...d, x, z, yon } : d))
      const tasinan = yeni.find((d) => d.id === y.tasiId) ?? null
      if (tasinan?.agac) tasinan.agac.p = [x, z]
      set({ dikili: yeni, yerlestirme: null })
      return tasinan
    }
    if ((envanter[y.itemId] ?? 0) < 1) return null
    const d: Dikili = { id: 'dikili-' + Date.now().toString(36), itemId: y.itemId, tur: y.tur, x, z, yon, agac }
    set({
      dikili: [...dikili, d],
      envanter: { ...envanter, [y.itemId]: envanter[y.itemId] - 1 },
      dikilenUniteler: y.unite ? [...dikilenUniteler, y.unite] : dikilenUniteler,
      acikUniteler: get().acikUniteler.filter((u) => !(u.unite === y.unite && u.ders === y.ders)),
      yerlestirme: null,
    })
    return d
  },
  kaldir: (id) => {
    const { dikili, envanter } = get()
    const d = dikili.find((x) => x.id === id)
    if (!d || d.tur !== 'sus') return
    set({ dikili: dikili.filter((x) => x.id !== id), envanter: { ...envanter, [d.itemId]: (envanter[d.itemId] ?? 0) + 1 }, secim: null })
  },
  gercekYukle: (d, har) => {
    const uniteBul = (n: OyunDurumu['nesneler'][number]) => d.uniteler.find((u) => u.agacId === n.id)
    const dikili: Dikili[] = d.nesneler.map((n) => {
      const u = n.tur === 'agac' ? uniteBul(n) : undefined
      const agac: Agac | undefined = n.tur === 'agac'
        ? { obj: 'dikili-' + n.id, ders: n.ders ?? u?.ders ?? '', unite: n.unite ?? '', evre: u?.evre ?? 'tohum', ustalik: u?.ustalik ?? 0, p: [n.x, n.z], subject: n.subject ?? u?.subject, sinav: n.sinav ?? u?.sinav, otlar: u?.otlar ?? [], cicek: u?.cicek ?? 0 }
        : undefined
      return { id: n.id, itemId: n.itemId, tur: n.tur, x: n.x, z: n.z, yon: n.yon, agac }
    })
    // Harita: Blender sahnesindeki örnek ağaçlar yerine gerçek ağaçlar; kilitler gerçek duruma göre
    har.agac.length = 0
    for (const dk of dikili) if (dk.agac) har.agac.push(dk.agac)
    for (const a of har.adacik) a.kilitli = !d.acikAdaciklar.includes(a.ad)
    // her kilitli adacığın çiti olur (sahnede baştan çitli olmayanlar için sınırdan türetilir)
    har.engel.cit = har.adacik.filter((a) => a.kilitli).map((a) => har.engel.cit.find((c) => c.ad === a.id) ?? { ad: a.id, n: citCizgisi(a) })
    // örnek ağaçların gövde engelleri de kalkar (yerlerine gerçek ağaçlar dikilebilir)
    har.engel.daire = har.engel.daire.filter((c) => !/^(U3_|SusamisAgac)/.test(c.ad))
    const envanter: Record<string, number> = {}
    for (const e of d.envanter) envanter[e.item_id] = e.count
    set({
      mod: 'gercek',
      coin: d.coins,
      kova: d.kova > 0,
      envanter,
      dikili,
      surpriz: d.surpriz ?? null,
      hedef: null,
      dersler: Object.fromEntries([...d.uniteler].reverse().map((u) => [u.ders, { subject: d.uniteler.find((x) => x.ders === u.ders && x.subject === u.ders)?.subject ?? u.subject, unite: d.uniteler.filter((x) => x.ders === u.ders).length }])),
      dikilenUniteler: [],
      acikUniteler: d.uniteler.filter((u) => u.acik && !u.agacId && d.acikAdaciklar.includes(u.ders))
        .map((u) => ({ ders: u.ders, unite: u.unite, subject: u.subject, sinav: u.sinav, otlar: u.otlar, cicek: u.cicek })),
    })
  },
  bosalt: () => set({
    mod: 'ornek', sahip: null, coin: 340, kova: false, secim: null, sahne: null, tutus: null, sulama: null, envanter: {}, dikili: [], dikilenUniteler: [],
    yerlestirme: null, anlar: [], eskiUstalik: {}, eskiCicek: {}, surpriz: null, hedef: null, dersler: {}, fotoAcik: false,
    acikUniteler: ACIK_UNITELER.map((u) => ({ ...u, subject: u.ders, sinav: 'TYT' as const })),
  }),
  ziyaretYukle: (d, har) => {
    // evreye karşılık gelen temsili boy: gerçek ustalık bilinmez, bilinmemeli
    const BOY = { tohum: 0, fidan: 0.5, ulu: 0.9 } as const
    const nesneler = d.nesneler.map((n, i) => ({ ...n, id: 'z' + i, subject: n.ders, sinav: null, unite: null, sulandiAt: null }))
    get().gercekYukle({
      coins: 0, kova: 0, envanter: [], suFiyat: SU_FIYAT, catalog: [], badges: [], acikAdaciklar: d.acikAdaciklar, nesneler,
      uniteler: nesneler.flatMap((n) => (n.tur === 'agac' ? [{ ders: n.ders ?? '', subject: n.ders ?? '', sinav: 'TYT' as const, unite: '', acik: true, evre: n.evre ?? 'tohum', ustalik: BOY[n.evre ?? 'tohum'], agacId: n.id }] : [])),
    }, har)
    set({ mod: 'ziyaret', sahip: d.ad, acikUniteler: [] })
  },
  mevsimSec: (mevsim) => { mevsimKaydet(mevsim); set({ mevsim }) },
  saatSec: (saat) => { saatKaydet(saat); set({ saat }) },
  turGec: (tur) => {
    if (tur === null) { try { localStorage.setItem(TUR_KAYIT, '1') } catch { /* gizli sekme */ } }
    set({ tur })
  },
  anlariBaslat: (anlar) => set({
    anlar,
    anAsama: 'git',
    eskiUstalik: Object.fromEntries(anlar.flatMap((a) => (a.tur === 'evre' ? [[a.id, a.onceki]] : []))),
    eskiCicek: Object.fromEntries(anlar.flatMap((a) => (a.tur === 'cicek' ? [[a.id, a.onceki]] : []))),
  }),
  anOynat: () => {
    const { anlar, eskiUstalik, eskiCicek } = get()
    const a = anlar[0]
    if (!a) return
    const kalan = { ...eskiUstalik }, cicek = { ...eskiCicek }
    if (a.tur === 'evre') delete kalan[a.id]
    if (a.tur === 'cicek') delete cicek[a.id]
    set({ anAsama: 'oynat', eskiUstalik: kalan, eskiCicek: cicek })
  },
  anBitir: () => {
    const { anlar } = get()
    if (anlar[0]) anGoruldu(anlar[0])
    set({ anlar: anlar.slice(1), anAsama: 'git' })
  },
  anlariAtla: () => {
    get().anlar.forEach(anGoruldu)
    set({ anlar: [], anAsama: 'git', eskiUstalik: {}, eskiCicek: {} })
  },
  sulamaBasla: (agac, digerleri = []) => set({ sahne: { tur: 'sula', t: 0, asama: 'yeser', agac, digerleri }, tutus: null, sulama: null, secim: null }),
  suDok: (agac, oto) => set((d) => d.sahne ? {} : {
    sahne: { tur: 'sula', t: 0, asama: 'dok', agac, digerleri: [] },
    tutus: { oto, birakildi: false, t: 0 },
    sulama: d.sulama?.agac === agac ? d.sulama : { agac, dolum: 0 },
  }),
  sulamaGeriAl: () => set((d) => ({ sahne: null, tutus: null, sulama: null, surum: d.surum + 1 })),
  dikimBasla: (x, z, yon, hazir) => set((d) => (d.yerlestirme ? { sahne: { tur: 'dik', t: 0, adim: 'git', y: d.yerlestirme, x, z, yon, hazir, dolum: 0 }, yerlestirme: null, tutus: null } : {})),
  dikimVardi: () => set((d) => (d.sahne?.tur === 'dik' && d.sahne.adim === 'git' ? { sahne: { ...d.sahne, t: 0, adim: d.sahne.hazir ? 'tohum' : 'kaz' } } : {})),
  dikimIptal: () => set((d) => (d.sahne?.tur === 'dik' && d.sahne.adim !== 'bitti' ? { sahne: null, tutus: null } : {})),
  tutBasla: (oto) => set((d) => (d.sahne?.tur === 'dik' && ['kaz', 'tohum', 'ort'].includes(d.sahne.adim) && !(d.tutus && !d.tutus.birakildi) ? { tutus: { oto, birakildi: false, t: 0 } } : {})),
  tutBirak: () => set((d) => (d.tutus && !d.tutus.oto && !d.tutus.birakildi ? { tutus: { ...d.tutus, birakildi: true } } : {})),
  turDegistir: (id, itemId, kalan) => set((d) => ({
    dikili: d.dikili.map((x) => (x.id === id ? { ...x, itemId } : x)),
    envanter: { ...d.envanter, [itemId]: kalan },
    surum: d.surum + 1,
  })),
  sahneIlerle: (dt) => {
    const { sahne: s, tutus, sulama } = get()
    if (!s) return
    const t = s.t + dt
    // basılı tutuluyor mu; kısa dokunuş en az bir miktar sayılır
    const tut = tutus && !(tutus.birakildi && tutus.t >= EN_AZ_TUTUS) ? { ...tutus, t: tutus.t + dt } : null
    if (s.tur === 'dik') {
      if (!tut) { set({ sahne: { ...s, t }, tutus: null }); return }
      // tohum tek dokunuşla düşer, düşüşü kısa sürer
      const dolum = s.dolum + dt / (s.adim === 'tohum' ? 0.55 : TOPRAK_SURESI)
      if (s.adim === 'tohum') tut.birakildi = false
      if (dolum < 1) { set({ sahne: { ...s, t, dolum }, tutus: tut }); return }
      const sonraki = { kaz: 'tohum', tohum: 'ort', ort: 'bitti', git: 'git', bitti: 'bitti' } as const
      set({ sahne: { ...s, t: 0, dolum: 0, adim: sonraki[s.adim] }, tutus: null })
      return
    }
    if (s.tur === 'sula' && s.asama === 'dok') {
      if (!tut) { set({ sahne: null, tutus: null }); return }
      const dolum = Math.min(1, (sulama?.dolum ?? 0) + dt / SULAMA_SURESI)
      set({ sahne: { ...s, t, asama: dolum >= 1 ? 'bekle' : 'dok' }, sulama: { agac: s.agac, dolum }, tutus: dolum >= 1 ? null : tut })
      return
    }
    if (s.tur === 'sula' && s.asama === 'bekle') { set({ sahne: { ...s, t } }); return }
    if (s.tur === 'cek') { set({ sahne: t > 1.2 ? null : { ...s, t } }); return }
    if (t > 2.8) {
      // örnek sahnedeki susamış ağaç zaten ulu; dikili ağacın evresi ustalığından gelir (tohum susamaz)
      for (const a of [s.agac, ...s.digerleri]) a.evre = a.obj === 'SusamisAgac' ? 'ulu' : evreHesapla(a.ustalik) === 'tohum' ? 'fidan' : evreHesapla(a.ustalik)
      set((d) => ({ sahne: null, kova: false, surum: d.surum + 1 }))
      return
    }
    set({ sahne: { ...s, t } })
  },
}))
