import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { toast } from 'sonner'
import { tDelete, tGet, useSinifNav } from '../../lib/sinif-kapsam'
import { useAsync } from '../../lib/useAsync'
import { useSinif } from '../../lib/sinif'
import type { OgrenciRisk, OgrenciSatiri, SinifZayifKazanim, SinifZayifYaniti } from '../../lib/types.teacher'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { HataEkrani, Bolum, Gelmedi, Masa, PanoBas, sart } from '../../components/masa'
import { Icon } from '../../ui'
import '../../components/pano-ekran.css'

/* SINIF PANOSU: her öğrenci bir ada, altında ilgi bekleyenler, zorlanılan konular, liste ve ödevler.
   Kurallar: süzgeç ve sıralama adreste durur; ölçülmeyen "ölçüm yok" der, gelmeyen "gelmedi" der,
   ikisi de 0 gibi gösterilmez; risk rozeti yalnız renkle değil sözle anlatır. */

type SiraAnahtar = 'risk' | 'ad' | 'aktiflik' | 'cozulen' | 'dogruluk'
type Yon = 'asc' | 'desc'
type Filtre = 'tumu' | 'pasif' | 'dusuk'

const SIRA_ANAHTARLARI: readonly SiraAnahtar[] = ['risk', 'ad', 'aktiflik', 'cozulen', 'dogruluk']
const VARSAYILAN_YON: Record<SiraAnahtar, Yon> = {
  risk: 'asc',      // yüksek risk başta (RISK_SIRA küçük = acil)
  ad: 'asc',
  aktiflik: 'desc', // en yeni etkinlik başta
  cozulen: 'desc',  // en çok çözen başta
  dogruluk: 'asc',  // en düşük doğruluk başta — öğretmenin triyaj bakışı
}
const RISK_SIRA: Record<OgrenciRisk, number> = { yuksek: 0, orta: 1, 'veri-yok': 2, dusuk: 3 }
/** KELİMELİ rozet — renk tek başına bilgi taşımaz (renk körlüğü). 'veri-yok' risk DEĞİL: ölçülemedi. */
const RISK_ETIKET: Record<OgrenciRisk, string> = {
  yuksek: 'yüksek risk', orta: 'orta risk', dusuk: 'düşük risk', 'veri-yok': 'ölçüm yok',
}
const RISK_TON: Record<OgrenciRisk, string> = {
  yuksek: 'kotu', orta: 'uyari', dusuk: 'iyi', 'veri-yok': '',
}

/** Düşük doğruluk filtre eşiği — UI kararı, çipte açıkça yazılır (%50 altı). */
const DUSUK_DOGRULUK_ESIK = 0.5
/** Pasiflik eşiği (gün) — kart gereksinimi: "son 7 gün". */
const PASIF_GUN = 7

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/** /teacher/odevler yanıtının bu ekranın kullandığı kesiti (panel.ts aynası — yalnız okunan alanlar). */
interface OdevTakipYaniti {
  assignments: Array<{
    id: string
    subject: string | null
    topic: string | null
    soruSayisi: number
    dueDate: string | null
    status: string
    createdAt: string
    gonderim: { toplam: number; ortalamaYuzde: number | null; bekleyen: number }
  }>
  /**
   * Tek öğrenciye gönderilen setler. Uç bunu HEP döndürüyordu (teacher.routes.ts ·
   * OdevListesiYaniti) ama hiçbir ekran okumuyordu: öğretmen Röntgen'den set gönderiyor
   * — panelin en çok öne çıkarılan eylemi — sonra "kim yaptı?" sorusunun cevabını
   * yalnız öğrenci öğrenci Röntgen açarak bulabiliyordu. Ödev zincirinin geri bildirim
   * ucu, en çok kullanılan yolda kopuktu.
   */
  hedefli: Array<{
    id: string
    studentId: string
    studentName: string | null
    title: string
    status: string
    score: number | null
    maxScore: number | null
    createdAt: string
  }>
  ogrenciSayisi: number
}

const gunOnce = (iso: string | null, simdi: number): number | null =>
  iso == null ? null : Math.max(0, Math.floor((simdi - +new Date(iso)) / 86_400_000))

/** Roster penceresi 30 gün: lastActive null = "son 30 günde etkinlik yok", "hiç" değil. */
function sonAktifMetin(iso: string | null, simdi: number): string {
  if (iso == null) return '30+ gün önce'
  const ms = simdi - +new Date(iso)
  if (ms < 3_600_000) return 'az önce'
  if (ms < 86_400_000) return `${Math.max(1, Math.floor(ms / 3_600_000))} saat önce`
  const g = Math.floor(ms / 86_400_000)
  return g === 1 ? 'dün' : `${g} gün önce`
}

const tarihMetni = (iso: string): string => {
  const d = new Date(iso)
  return `${d.getDate()} ${AYLAR[d.getMonth()]}`
}

/** null her yönde SONA — "ölçüm yok" sıralamada asla "en iyi/en kötü" gibi davranmaz. */
function sayisalNullSon(a: number | null, b: number | null, k: number): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return k * (a - b)
}

function karsilastir(a: OgrenciSatiri, b: OgrenciSatiri, anahtar: SiraAnahtar, yon: Yon): number {
  const k = yon === 'asc' ? 1 : -1
  switch (anahtar) {
    case 'ad':
      return k * (a.name ?? '').localeCompare(b.name ?? '', 'tr')
    case 'cozulen':
      return k * (a.solved - b.solved)
    case 'aktiflik':
      return sayisalNullSon(
        a.lastActive ? +new Date(a.lastActive) : null,
        b.lastActive ? +new Date(b.lastActive) : null,
        k,
      )
    case 'dogruluk':
      return sayisalNullSon(a.basariOrani, b.basariOrani, k)
    case 'risk': {
      const fark = RISK_SIRA[a.risk] - RISK_SIRA[b.risk]
      return fark !== 0 ? k * fark : sayisalNullSon(a.avgMastery, b.avgMastery, 1)
    }
  }
}


export function SinifPanosu() {
  const nav = useSinifNav()
  const { ozet, roster, loading, error, reload } = useSinif()
  // Zayıf kazanımlar ilk 5 — N+1'siz RPC ucu (M§10); v_mastery_rollup KULLANILMAZ.
  const zayif = useAsync<SinifZayifYaniti>((signal) => tGet('/teacher/sinif/zayif-kazanimlar', { limit: 5 }, { signal }).then(sart('kazanimlar')), [])
  const odevler = useAsync<OdevTakipYaniti>((signal) => tGet('/teacher/odevler', {}, { signal }).then(sart('assignments')), [])

  // "Şimdi" mount'ta bir kez: göreli süre metinleri render'lar arasında titremesin.
  const [simdi] = useState(() => Date.now())

  /* ── Filtre/sıralama URL'DE (paylaşılabilir görünüm) — replace:true, geçmiş şişmez ── */
  const [params, setParams] = useSearchParams()
  const arama = params.get('q') ?? ''
  const filtreHam = params.get('filtre')
  const filtre: Filtre = filtreHam === 'pasif' || filtreHam === 'dusuk' ? filtreHam : 'tumu'
  const siralaHam = params.get('sirala')
  const sirala: SiraAnahtar = SIRA_ANAHTARLARI.includes(siralaHam as SiraAnahtar)
    ? (siralaHam as SiraAnahtar)
    : 'risk'
  const yonHam = params.get('yon')
  const yon: Yon = yonHam === 'asc' || yonHam === 'desc' ? yonHam : VARSAYILAN_YON[sirala]

  const paramGuncelle = (degisen: Record<string, string | null>): void => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(degisen)) {
      if (v == null || v === '') p.delete(k)
      else p.set(k, v)
    }
    setParams(p, { replace: true })
  }

  const basligaTikla = (k: SiraAnahtar): void => {
    if (sirala === k) paramGuncelle({ yon: yon === 'asc' ? 'desc' : 'asc' })
    // Varsayılan anahtar (risk) URL'de gösterilmez — temiz, paylaşılabilir adres.
    else paramGuncelle({ sirala: k === 'risk' ? null : k, yon: null })
  }

  /* ── Yerel durum: kazanım seçimi + öğrenci yönetimi ── */
  const [secilenKazanim, setSecilenKazanim] = useState<number | null>(null)
  const [cikarilacak, setCikarilacak] = useState<OgrenciSatiri | null>(null)
  const [cikariliyor, setCikariliyor] = useState(false)

  const pasifMi = (og: OgrenciSatiri): boolean => {
    const g = gunOnce(og.lastActive, simdi)
    return g == null || g >= PASIF_GUN
  }

  /* ── Triyaj: motorun risk işareti (roster.risk) + pasiflik. Gerekçeler GERÇEK
     alanlardan kurulur (teşhis dili öğretmende açık; sayı uydurulmaz). ── */
  const triaj = useMemo(() => {
    type Satir = { og: OgrenciSatiri; rozet: string; ton: 'yuksek' | 'notr'; neden: string }
    const yuksekler: Satir[] = []
    const pasifler: Array<Satir & { g: number }> = []
    for (const og of roster) {
      if (og.risk === 'yuksek') {
        const parca: string[] = []
        if (og.openMisconceptions > 0) parca.push(`${og.openMisconceptions} açık kavram yanılgısı`)
        if (og.basariOrani != null) parca.push(`doğruluk %${Math.round(og.basariOrani * 100)} (son 30 gün)`)
        if (og.avgMastery != null) parca.push(`ortalama ustalık %${Math.round(og.avgMastery * 100)}`)
        yuksekler.push({
          og, rozet: 'yüksek risk', ton: 'yuksek',
          neden: parca.join(', ') || 'Son çalışmaları yüksek risk gösteriyor',
        })
      } else {
        const g = gunOnce(og.lastActive, simdi)
        if (g == null) {
          pasifler.push({
            og, ton: 'notr', g: 999,
            rozet: og.solved === 0 ? 'hiç başlamadı' : '30 gündür yok',
            neden: og.solved === 0 ? 'Son 30 günde hiç soru çözmedi' : 'Son 30 günde etkinlik görünmüyor',
          })
        } else if (g >= PASIF_GUN) {
          pasifler.push({ og, ton: 'notr', g, rozet: `${g} gündür yok`, neden: `${g} gündür soru çözmedi` })
        }
      }
    }
    pasifler.sort((a, b) => b.g - a.g)
    return [...yuksekler, ...pasifler]
  }, [roster, simdi])
  const triajGoster = triaj.slice(0, 6)
  /** Bahçede ilgi bekleyenler önde; kalabalık sınıfta ilk 24, gerisi tabloda. */
  const bahce = useMemo(() => {
    const oncelik = new Set(triaj.map((t) => t.og.studentId))
    return [...triaj.map((t) => t.og), ...roster.filter((og) => !oncelik.has(og.studentId))].slice(0, 24)
  }, [triaj, roster])

  /* ── Tablo görünümü: arama + filtre + sıralama (hepsi URL'den türetilir) ── */
  const gorunum = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let liste = roster
    if (q) liste = liste.filter((og) => (og.name ?? '').toLocaleLowerCase('tr-TR').includes(q))
    if (filtre === 'pasif') liste = liste.filter(pasifMi)
    else if (filtre === 'dusuk') {
      liste = liste.filter((og) => og.basariOrani != null && og.basariOrani < DUSUK_DOGRULUK_ESIK)
    }
    return [...liste].sort((a, b) => karsilastir(a, b, sirala, yon))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roster, arama, filtre, sirala, yon, simdi])

  const pasifSayi = useMemo(() => roster.filter(pasifMi).length, [roster, simdi]) // eslint-disable-line react-hooks/exhaustive-deps
  const dusukSayi = useMemo(
    () => roster.filter((og) => og.basariOrani != null && og.basariOrani < DUSUK_DOGRULUK_ESIK).length,
    [roster],
  )

  /* ── 84 günlük aktivite: /teacher/ozet trendi → 42 adet 2 günlük kova.
     Hiç çözüm yoksa kart HİÇ ÇİZİLMEZ (null≠0 — boş grafik "düz çizgi" yalanı olur). ── */
  const trendKova = useMemo(() => {
    const t = ozet?.trend ?? []
    if (!t.length) return []
    const harita = new Map(t.map((g) => [g.date, g.solved]))
    const gunler: number[] = []
    for (let i = 83; i >= 0; i--) {
      const anahtar = new Date(simdi - i * 86_400_000)
        .toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' })
      gunler.push(harita.get(anahtar) ?? 0)
    }
    const kova: number[] = []
    for (let i = 0; i < 42; i++) kova.push((gunler[i * 2] ?? 0) + (gunler[i * 2 + 1] ?? 0))
    const max = Math.max(...kova)
    if (max === 0) return []
    return kova.map((v) => v / max)
  }, [ozet?.trend, simdi])

  /* ── Aktif ödevler — tamamlanma çubukları (/teacher/odevler gönderim sayıları) ── */
  const aktifOdevler = useMemo(
    () => (odevler.data?.assignments ?? []).filter((od) => od.status === 'active').slice(0, 4),
    [odevler.data],
  )
  // Sınıf ödevleriyle aynı panelde ama ayrı şeritte; uç zaten tarihe göre sıralı veriyor.
  const hedefliSetler = useMemo(() => (odevler.data?.hedefli ?? []).slice(0, 5), [odevler.data])

  if (loading && !roster.length) return <PanoIskeleti sutun={2} />

  if (error && !roster.length) return <HataEkrani ne="Sınıf listen" hata={error} yenile={reload} />

  const o = ozet
  const kod = o?.ogretmen?.classCode ?? null
  const ogrenciSayisi = o?.sinif?.ogrenciSayisi ?? roster.length
  const sinifBos = roster.length === 0

  const kazanimlar = zayif.data?.kazanimlar ?? []
  const seciliKazanim: SinifZayifKazanim | null =
    kazanimlar.find((k) => k.kazanimId === secilenKazanim) ?? kazanimlar[0] ?? null
  /**
   * ⚠️ YALNIZ `ai` SAYILIR — ÖSYM stoğu ödeve DERLENEMEZ.
   *
   * Telif kararı (2026-07-22) gereği çıkmış ÖSYM sorusu ödev yüzeyine giremiyor:
   * `havuzdanSec` açık 'osym' isteğini 400 ile reddediyor, `tablodanOrnekle` tabloyu
   * `yks_ai_questions` olarak sabitlemiş. `osym` sayacı yalnızca bilgi amaçlı.
   *
   * Toplamı saymak, "çıkmışta 14 / AI'da 0" olan bir kazanımda (etiketli 1695 çıkmış
   * soru yüzünden bu durum yaygın) kapıyı AÇIK gösteriyordu: öğretmen sayfanın tek
   * birincil eylemine basıyor, Atölye "0 doğrulanmış soru" diyerek açılıyor ve yayın
   * düğmesi kapalı buluyordu — boş bir gezinti. Isı Haritası aynı kapıyı zaten doğru
   * kuruyordu (SinifIsi.tsx · `havuzdaSoru.ai === 0`); iki ekran aynı soruya iki
   * farklı cevap veriyordu.
   */
  const havuzBos = seciliKazanim != null && seciliKazanim.havuzdaSoru?.ai === 0

  /**
   * SINIF MEVCUDU DEĞİŞTİ → EKRANIN ÜÇÜ DE YENİLENİR.
   *
   * `reload` yalnız sağlayıcının `ozet` + `roster`'ını tazeliyor; `zayif` ve `odevler`
   * ayrı `useAsync` örnekleri ve bu çağrıdan haber almıyorlardı. Sonuç: iki öğrenci
   * çıkarıldıktan sonra tablo 10 satıra iniyor ve üst şerit "10 öğrenci kayıtlı" derken
   * "Aktif Ödev Takibi" hâlâ "5/12 tamamladı · henüz yapmayan 7 öğrenci" yazıyordu.
   * Aynı ekranda iki farklı mevcut: öğretmen hangisinin doğru olduğunu bilemiyordu.
   */
  const sinifTazele = (): void => {
    reload()
    zayif.reload()
    odevler.reload()
  }

  const kopyala = async (): Promise<void> => {
    if (!kod) return
    try {
      await navigator.clipboard.writeText(kod)
      toast.success('Sınıf kodu kopyalandı')
    } catch {
      toast.error('Kopyalanamadı, kodu elle seçebilirsin')
    }
  }

  const ogrenciCikar = async (): Promise<void> => {
    if (!cikarilacak || cikariliyor) return
    setCikariliyor(true)
    try {
      const y = await tDelete(`/teacher/ogrenci/${cikarilacak.studentId}`)
      toast.success(`${y.student?.name ?? cikarilacak.name ?? 'Öğrenci'} sınıftan çıkarıldı`)
      setCikarilacak(null)
      sinifTazele() // iyimser güncelleme YOK — sunucu hakikati tek gerçek
    } catch (hata) {
      toast.error(hata instanceof Error && hata.message ? hata.message : 'Öğrenci çıkarılamadı')
    } finally {
      setCikariliyor(false)
    }
  }

  // Gövde bloklu: react-router 7'de nav() `void | Promise<void>` döner.
  const rontgeneGit = (id: string): void => { void nav(`/sinif/ogrenci/${id}`) }
  const odevDerle = (): void => {
    if (!seciliKazanim) return
    void nav(`/sinif/odev?kazanim=${seciliKazanim.kazanimId}&ders=${encodeURIComponent(seciliKazanim.subject)}`)
  }

  /* ── CSV: görünümdeki (filtre+sıralama uygulanmış) liste, istemci tarafında.
     Ayraç `;` (TR Excel), BOM'lu UTF-8; null "ölçüm yok" diye yazılır — 0 DEĞİL. ── */
  const csvIndir = (): void => {
    const kacir = (s: string): string => `"${s.replace(/"/g, '""')}"`
    const baslik = ['Ad', 'Sınıf', 'Son aktivite', 'Çözülen (30 gün)', 'Doğru', 'Doğruluk (%)', 'Ustalık (%)', 'Açık yanılgı', 'XP', 'Risk']
    const satirlar = gorunum.map((og) => [
      og.name ?? 'İsimsiz',
      og.studentClass ?? '',
      og.lastActive ?? 'son 30 günde yok',
      String(og.solved),
      String(og.correct),
      og.basariOrani == null ? 'ölçüm yok' : String(Math.round(og.basariOrani * 100)),
      og.avgMastery == null ? 'ölçüm yok' : String(Math.round(og.avgMastery * 100)),
      String(og.openMisconceptions),
      String(og.xp),
      RISK_ETIKET[og.risk],
    ].map(kacir).join(';'))
    // BOM (U+FEFF) başa eklenir — Excel'in UTF-8'i doğru açması için.
    const bom = String.fromCharCode(0xfeff)
    const blob = new Blob(
      [bom + [baslik.map(kacir).join(';'), ...satirlar].join('\r\n')],
      { type: 'text/csv;charset=utf-8' },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sinif-ogrenciler.csv'
    a.click()
    /**
     * ⚠️ SERBEST BIRAKMA BİR SONRAKİ TIK'A ERTELENİR. `click()` indirmeyi SENKRON
     * başlatmaz; tarayıcı işi bir sonraki tura kuyruklar. Hemen `revokeObjectURL`
     * çağırmak, indirme daha okumaya başlamadan kaynağı geçersiz kılabiliyor ve
     * dosya kimi tarayıcıda boş/başarısız iniyordu. Sızıntı yok: iptal yine yapılır,
     * yalnız bir turluk gecikmeyle.
     */
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const sinif = o?.sinif, hafta = o?.hafta
  const haftaSozu = sinif?.aktif7Gun != null && hafta?.cozulen != null
    ? `Bu hafta ${ogrenciSayisi} öğrencinin ${sinif.aktif7Gun} tanesi çalıştı, birlikte ${hafta.cozulen} soru çözdüler${hafta.basariOrani != null ? ` ve %${Math.round(hafta.basariOrani * 100)} doğruluk tutturdular` : ''}.`
    : 'Bu haftanın özeti gelmedi.'
  const suzulu = Boolean(arama || filtre !== 'tumu')
  const odevVar = aktifOdevler.length > 0 || hedefliSetler.length > 0
  const kopyalaDugmesi = <button type="button" className="yazi-dugme" onClick={() => { void kopyala() }}>Kopyala</button>

  return (
    <Sayfa>
      {sinifBos ? (
        <>
          <PanoBas baslik="Sınıfın seni bekliyor." soz="Her öğrencin burada bir ada olarak belirecek." />
          <Masa>
            <section className="pn-kart pn-bos" aria-label="Sınıf kurulumu">
              <b>Sınıf kodunu öğrencilerinle paylaş</b>
              <p>Kodu kayıt olurken ya da sonradan profillerinden yazarlar. İlk katılan öğrenciyle sınıfın açılır.</p>
              {kod ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-6">
                  <span className="sp-kod">{kod}</span>
                  <button type="button" className="dugme az" onClick={() => { void kopyala() }}>Kodu kopyala</button>
                </div>
              ) : o?.ogretmen ? (
                <p>Sınıf kodun henüz oluşmamış. Okul yöneticine haber ver.</p>
              ) : (
                <div className="mt-5"><Gelmedi ne="Sınıf kodun" yenile={reload} /></div>
              )}
            </section>
          </Masa>
        </>
      ) : (
        <>
          {/* ═══ SINIF BAHÇESİ: her öğrenci bir ada; ada ustalıkla büyür (null = soluk, "ölçüm yok") ═══ */}
          <header className="pn-bas sb">
            <div>
              <h1>{triaj.length > 0 ? `${triaj.length} öğrencin seni bekliyor.` : 'Bahçende her şey yolunda.'}</h1>
              <p>{haftaSozu}</p>
            </div>
            {kod && <div className="sb-kod pn-yan"><span>Sınıf kodu</span><b>{kod}</b>{kopyalaDugmesi}</div>}
            <div className={`sb-adalar${bahce.length > 14 ? ' cok' : ''}`}>
              {bahce.map((og, i) => {
                const neden = triaj.find((t) => t.og.studentId === og.studentId)
                const u = og.avgMastery
                return (
                  <button key={og.studentId} type="button" className={`sb-ada${neden ? ' bekler' : ''}${u == null ? ' yok' : ''}`} onClick={() => { rontgeneGit(og.studentId) }}>
                    <img src={`/dunya/ada/u${i % 3}${u == null || u < 0.25 ? 0 : u < 0.45 ? 1 : u < 0.65 ? 2 : 3}.webp?v=1`} alt="" width={92} height={92} />
                    <b>{og.name ?? 'İsimsiz'}</b>
                    <span>{neden ? neden.rozet : u == null ? 'ölçüm yok' : `%${Math.round(u * 100)} ustalık`}</span>
                  </button>
                )
              })}
            </div>
          </header>

          <Masa>
            <div className="pn-iki">
              <section className="pn-kart" aria-labelledby="sp-ilgi">
                <h2 id="sp-ilgi">İlgi bekleyenler</h2>
                <p className="pn-alt mb-2">Bu notları yalnız sen görürsün.</p>
                {triajGoster.length === 0 ? (
                  <p className="pn-bos">Şu an ilgi bekleyen öğrenci yok.</p>
                ) : (
                  <ul>
                    {triajGoster.map(({ og, rozet, ton, neden }) => (
                      <li key={og.studentId} className="sp-triaj">
                        <div>
                          <b>{og.name ?? 'İsimsiz öğrenci'}</b>
                          <p>{neden}</p>
                        </div>
                        <span className={`pn-rozet${ton === 'yuksek' ? ' kotu' : ''}`}>{rozet}</span>
                        <button type="button" className="pn-yazi" aria-label={`${og.name ?? 'Öğrenci'}, analizini aç`} onClick={() => { rontgeneGit(og.studentId) }}>Analizini aç</button>
                      </li>
                    ))}
                  </ul>
                )}
                {triaj.length > triajGoster.length && (
                  <p className="pn-alt mt-2">{triaj.length - triajGoster.length} öğrenci daha var. Aşağıdaki listede risk sırasıyla görebilirsin.</p>
                )}
              </section>

              <section className="pn-kart" aria-labelledby="sp-zor">
                <h2 id="sp-zor">Sınıfın zorlandığı konular</h2>
                {zayif.loading && !zayif.data ? (
                  <div className="pn-iskelet mt-4 h-52" />
                ) : zayif.error ? (
                  <div className="mt-3"><Gelmedi ne="Zorlanılan konular" hata={zayif.error} yenile={zayif.reload} /></div>
                ) : kazanimlar.length === 0 ? (
                  <p className="pn-bos">Henüz ölçecek kadar soru çözülmedi. Öğrenciler çözdükçe konular burada belirir.</p>
                ) : (
                  <>
                    <p className="pn-alt mb-2">Birini seç, o konudan ödev hazırla.</p>
                    <div role="group" aria-label="Ödev hazırlanacak konu">
                      {kazanimlar.map((k) => (
                        <button
                          key={k.kazanimId}
                          type="button"
                          className="sp-zayif"
                          aria-pressed={seciliKazanim?.kazanimId === k.kazanimId}
                          onClick={() => { setSecilenKazanim(k.kazanimId) }}
                        >
                          <span><b>{k.title}</b>{k.subject}</span>
                          {k.weakStudentCount != null && k.studentCount != null && <span>{k.studentCount} öğrenciden {k.weakStudentCount}</span>}
                        </button>
                      ))}
                    </div>
                    {havuzBos && <p className="pn-uyari mt-3">Bu konuda henüz hazır soru yok. Başka bir konu seç.</p>}
                    <button type="button" className="dugme az mt-4 w-full" onClick={odevDerle} disabled={!seciliKazanim || havuzBos}>
                      Seçili konudan ödev hazırla
                    </button>
                  </>
                )}
              </section>
            </div>

            <section className="pn-kart" aria-labelledby="sp-ogr">
              <div className="pn-kbas">
                <h2 id="sp-ogr">Öğrenciler</h2>
                <button type="button" className="pn-yazi" onClick={csvIndir} disabled={gorunum.length === 0}>Listeyi indir (CSV)</button>
              </div>
              <div className="pn-arac">
                <label className="pn-ara">
                  <Icon name="search" size={16} color="currentColor" />
                  <input value={arama} onChange={(e) => { paramGuncelle({ q: e.target.value || null }) }} placeholder="Öğrenci ara" aria-label="Öğrenci ara" />
                </label>
                {([['tumu', `Tümü (${roster.length})`], ['pasif', `7 gündür çalışmayan (${pasifSayi})`], ['dusuk', `Doğruluğu %${DUSUK_DOGRULUK_ESIK * 100} altında (${dusukSayi})`]] as Array<[Filtre, string]>).map(([v, etiket]) => (
                  <button key={v} type="button" className="pn-cip" aria-pressed={filtre === v} onClick={() => { paramGuncelle({ filtre: v === 'tumu' || filtre === v ? null : v }) }}>{etiket}</button>
                ))}
              </div>

              {gorunum.length === 0 ? (
                <div className="pn-bos">
                  <p>Bu aramaya uyan öğrenci yok.</p>
                  {suzulu && <button type="button" className="pn-btn" onClick={() => { paramGuncelle({ q: null, filtre: null }) }}>Süzgeci temizle</button>}
                </div>
              ) : (
                <div className="pn-kay">
                  <table className="pn-tablo" style={{ minWidth: 680 }}>
                    <thead>
                      <tr>
                        {([['ad', 'Ad'], ['aktiflik', 'Son çalışma'], ['cozulen', '30 günde çözülen'], ['dogruluk', 'Doğruluk'], ['risk', 'Risk']] as Array<[SiraAnahtar, string]>).map(([anahtar, etiket]) => {
                          const aktif = sirala === anahtar
                          return (
                            <th key={anahtar} scope="col" aria-sort={aktif ? (yon === 'asc' ? 'ascending' : 'descending') : undefined}>
                              <button type="button" onClick={() => { basligaTikla(anahtar) }}>
                                {etiket}
                                {aktif && <Icon name="chevronDown" size={14} color="currentColor" style={yon === 'asc' ? { transform: 'rotate(180deg)' } : undefined} />}
                              </button>
                            </th>
                          )
                        })}
                        <th scope="col"><span className="sr-only">İşlem</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {gorunum.map((og) => (
                        <tr key={og.studentId} className="cursor-pointer" onClick={() => { rontgeneGit(og.studentId) }}>
                          <td>
                            <button type="button" className="pn-yazi" aria-label={`${og.name ?? 'İsimsiz öğrenci'}, analizini aç`} onClick={(e) => { e.stopPropagation(); rontgeneGit(og.studentId) }}>{og.name ?? 'İsimsiz'}</button>
                          </td>
                          <td>{sonAktifMetin(og.lastActive, simdi)}</td>
                          <td>{og.solved == null ? 'gelmedi' : `${og.solved} soru`}</td>
                          <td>{og.basariOrani == null ? 'ölçüm yok' : `%${Math.round(og.basariOrani * 100)}`}</td>
                          <td><span className={`pn-rozet ${RISK_TON[og.risk] ?? ''}`}>{RISK_ETIKET[og.risk] ?? 'ölçüm yok'}</span></td>
                          <td className="sag" onClick={(e) => { e.stopPropagation() }}>
                            <button type="button" className="pn-yazi sessiz" onClick={() => { setCikarilacak(og) }} aria-label={`${og.name ?? 'Öğrenciyi'} sınıftan çıkar`}>Çıkar</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="pn-iki esit">
              <section className="pn-kart" aria-labelledby="sp-odev">
                <h2 id="sp-odev" className="mb-3">Süren ödevler</h2>
                {odevler.loading && !odevler.data ? (
                  <div className="pn-iskelet h-24" />
                ) : odevler.error ? (
                  <Gelmedi ne="Ödevler" hata={odevler.error} yenile={odevler.reload} />
                ) : !odevVar ? (
                  <div className="pn-bos">
                    <p>Şu an süren ödev yok.</p>
                    <button type="button" className="pn-btn" onClick={() => nav('/sinif/odev')}>Ödev hazırla</button>
                  </div>
                ) : aktifOdevler.map((od) => {
                  const mevcut = odevler.data?.ogrenciSayisi ?? ogrenciSayisi
                  const g = od.gonderim
                  return (
                    <div key={od.id} className="mb-4">
                      <div className="flex items-baseline justify-between gap-3">
                        <b className="min-w-0 truncate">{[od.subject, od.topic].filter(Boolean).join(', ') || 'Ödev'}</b>
                        {g && <span className="shrink-0">{mevcut} öğrenciden {g.toplam}</span>}
                      </div>
                      {g && mevcut > 0 && <div className="sp-cubuk"><i style={{ width: `${Math.round(Math.min(1, g.toplam / mevcut) * 100)}%` }} /></div>}
                      <p className="pn-alt">
                        {!g ? 'Kimin yaptığı bilgisi gelmedi' : g.bekleyen > 0 ? `${g.bekleyen} öğrenci henüz yapmadı` : 'Herkes tamamladı'}
                        {od.dueDate ? `, son tarih ${tarihMetni(od.dueDate)}` : ''}
                      </p>
                    </div>
                  )
                })}

                {/* Tek öğrenciye gidenler AYRI: ölçüsü "kaç kişi" değil "o öğrenci yaptı mı". */}
                {hedefliSetler.length > 0 && (
                  <>
                    <h3 className="mt-6">Tek öğrenciye gönderdiklerin</h3>
                    {hedefliSetler.map((h) => (
                      <div key={h.id} className="flex items-center gap-3">
                        <button type="button" className="pn-yazi shrink-0" onClick={() => { rontgeneGit(h.studentId) }} aria-label={`${h.studentName ?? 'Öğrenci'}, analizini aç`}>{h.studentName ?? 'İsimsiz öğrenci'}</button>
                        <span className="min-w-0 flex-1 truncate">{h.title}</span>
                        <span className="shrink-0">{h.status !== 'completed' ? 'bekliyor' : h.score != null && h.maxScore ? `${h.maxScore} üzerinden ${h.score}` : 'tamamlandı'}</span>
                      </div>
                    ))}
                  </>
                )}
              </section>

              <Bolum ne="Son 12 haftanın dökümü" gerek={[o?.trend]} yenile={reload}>{() => (
                <section className="pn-kart" aria-labelledby="sp-hafta">
                  <h2 id="sp-hafta">Son 12 hafta</h2>
                  {trendKova.length > 0 ? (
                    <>
                      <p className="pn-alt mb-4">Sınıfın çözdüğü soru, soldan sağa bugüne.</p>
                      <div className="sp-trend" aria-hidden>
                        {trendKova.map((oran, i) => <i key={i} className={oran === 0 ? 'sifir' : undefined} style={{ height: oran === 0 ? 2 : `${Math.max(10, Math.round(oran * 100))}%` }} />)}
                      </div>
                    </>
                  ) : <p className="pn-bos">Son 12 haftada çözülen soru yok.</p>}
                </section>
              )}</Bolum>
            </div>
          </Masa>
        </>
      )}

      {/* ═══ ÇIKARMA ONAYI — yıkıcı eylem daima Radix Dialog (window.confirm asla) ═══ */}
      <Dialog.Root
        open={cikarilacak != null}
        onOpenChange={(acik) => { if (!acik && !cikariliyor) setCikarilacak(null) }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="pn-perde" />
          <Dialog.Content className="pn-pencere">
            <Dialog.Title>
              Öğrenciyi sınıftan çıkar?
            </Dialog.Title>
            <Dialog.Description className="aciklama">
              {cikarilacak?.name ?? 'Öğrenci'} sınıftan çıkarılacak. Kayıtlı verisi silinmez,
              yalnız sınıf bağı kalkar; istediğinde kodla yeniden katılabilir.
            </Dialog.Description>
            <div className="dugmeler">
              <button
                className="pn-btn"
                onClick={() => { setCikarilacak(null) }}
                disabled={cikariliyor}
              >
                Vazgeç
              </button>
              <button
                className="pn-btn tehlike"
                onClick={() => { void ogrenciCikar() }}
                disabled={cikariliyor}
              >
                {cikariliyor ? 'Çıkarılıyor' : 'Evet, çıkar'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Sayfa>
  )
}
