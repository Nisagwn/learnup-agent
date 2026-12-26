import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import * as Dialog from '@radix-ui/react-dialog'
import { tDelete, tGet, tPatch, tPost, useSinifNav } from '../../lib/sinif-kapsam'
import { useAsync } from '../../lib/useAsync'
import { useSinif } from '../../lib/sinif'
import { dersAnahtar, gunEtiketi } from '../../lib/format'
import { NAV_H } from '../../lib/layout'
import type { IsiHaritasiYaniti } from '../../lib/types.teacher'
import { Icon } from '../../ui'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { SubjectName } from '../../components/ui'
import { Sayi } from '../../components/cekirdek'
import { Bolum, Gelmedi, HataEkrani, Masa, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'
import { MathMarkdown } from '../../components/MathMarkdown'

/**
 * ÖDEV ATÖLYESİ: havuzdan soru seç, sınıfa ya da tek öğrenciye gönder. Tek sayfa: solda konu ve
 * sorular, sağda ödevin özeti ve tek ana düğme. Havuzda yeterli soru yoksa sayı olduğu gibi söylenir.
 */

type HavuzSorusu = {
  id: string
  kaynak: 'osym' | 'ai'
  subject: string
  topic: string | null
  kazanimId: number | null
  questionText: string
  difficulty: string | null
  quality: number | null
  examLabel: string | null
  examYear: number | null
}

/** GET /teacher/odevler yanıtının bu ekranın OKUDUĞU kesiti (teacher.routes.ts:534 aynası —
    types.teacher.ts salt-okunur olduğundan ekran-yerel; SinifPanosu `OdevTakipYaniti` emsali). */
type GecmisOdev = {
  id: string
  subject: string | null
  topic: string | null
  soruSayisi: number
  status: string
  createdAt: string
  gonderim: { toplam: number; ortalamaYuzde: number | null; bekleyen: number }
}
type GecmisYaniti = { assignments: GecmisOdev[]; ogrenciSayisi: number; total: number }

/**
 * TELİF KARARI (2026-07-22): çıkmış (ÖSYM) sorular hiçbir kullanıcı yüzüne servis edilmez.
 * Ödev derlemesi YALNIZ AI havuzundan yapılır — kaynak seçici arayüzden kaldırıldı (GOREV-025).
 * Sunucu tarafı reddi GOREV-016'nın işi; buradaki istekler her zaman kaynak:'ai' gönderir.
 */
const KAYNAK_AI = 'ai' as const

const ZORLUK: Array<['', string]> | Array<[string, string]> = [
  ['', 'Hepsi'],
  ['kolay', 'Kolay'],
  ['orta', 'Orta'],
  ['zor', 'Zor'],
]

/** '2026-07-19' → 'dün' / '4 gün önce' / '2 hafta önce'; 30+ günde kısa tarih (gerçek tarih hesabı). */
function goreceliGun(iso: string, simdi: number): string {
  const g = Math.max(0, Math.floor((simdi - +new Date(iso)) / 86_400_000))
  if (g === 0) return 'bugün'
  if (g === 1) return 'dün'
  if (g < 7) return `${g} gün önce`
  if (g < 30) {
    const h = Math.floor(g / 7)
    return h === 1 ? '1 hafta önce' : `${h} hafta önce`
  }
  return gunEtiketi(iso.slice(0, 10))
}


export function OdevAtolyesi() {
  const nav = useSinifNav()
  const [params] = useSearchParams()
  // ⚠️ `loading` DE OKUNUR (panelin diğer ekranları gibi). Yalnız `roster` alınıp
  // yüklenme beklenmediğinde hedefli ödev sessizce SINIFA gidiyordu — bkz. hedefKilitli.
  const { roster, loading: sinifYukleniyor, error: sinifHatasi, reload: sinifYenile } = useSinif()
  const azalt = useReducedMotion()

  // Derin bağlantı ön-dolgusu: röntgendeki "Set gönder" buraya böyle gelir.
  const onDolguOgrenci = params.get('ogrenci')
  const onDolguKazanim = params.get('kazanim')
  const onDolguDers = params.get('ders')

  const [ders, setDers] = useState<string | null>(onDolguDers)
  const [zorluk, setZorluk] = useState('')
  const [adet, setAdet] = useState(10)
  const [hedef, setHedef] = useState<string>(onDolguOgrenci ?? 'sinif')
  const [yayinlaniyor, setYayinlaniyor] = useState(false)
  const [ara, setAra] = useState('')
  const [araGecikmeli, setAraGecikmeli] = useState('')
  const [sayfa, setSayfa] = useState(0)
  /** Son tarih (YYYY-MM-DD, boş = süresiz). Sunucu bunu o günün SONUNA çeker — bkz. sonTarihCoz. */
  const [sonTarih, setSonTarih] = useState('')
  /** Elle seçim. Boşsa filtre + rastgele örnekleme; doluysa TAM OLARAK bunlar gider. */
  const [secili, setSecili] = useState<string[]>([])
  // "Şimdi" mount'ta bir kez: göreli süre metinleri render'lar arasında titremesin (sp deseni).
  const [simdi] = useState(() => Date.now())

  // Aramayı geciktir: her tuşta havuza gitmek geniş havuzda hem yavaş hem gereksiz.
  useEffect(() => {
    const t = setTimeout(() => { setAraGecikmeli(ara.trim()); setSayfa(0) }, 350)
    return () => clearTimeout(t)
  }, [ara])

  const kazanimId = onDolguKazanim ? Number(onDolguKazanim) : null

  // Ders listesi sınıfın ısı haritasından: öğretmene "sınıfının çalıştığı dersler"
  // gösterilir, müfredatın tamamı değil.
  const isi = useAsync<IsiHaritasiYaniti>((signal) => tGet('/teacher/sinif/isi-haritasi', {}, { signal }).then(sart('subjects')), [])
  const dersler = isi.data?.subjects ?? []

  // Geçmiş ödevler (GOREV-037) — GERÇEK uç, mock yok: GET /teacher/odevler (teacher.routes.ts:534).
  const gecmis = useAsync<GecmisYaniti>((signal) => tGet('/teacher/odevler', {}, { signal }).then(sart('assignments')), [])

  // ⚠️ Bağımlılıklar İLKEL: useAsync deps'i effect dizisine yayar (useAsync.ts:19),
  // taze nesne geçmek sonsuz refetch olurdu.
  const SAYFA_BOY = 20
  const havuz = useAsync<{ sorular: HavuzSorusu[]; total: number }>(
    () =>
      tGet('/teacher/soru-havuzu', {
        kaynak: KAYNAK_AI,
        subject: ders ?? '',
        kazanimId: kazanimId ?? '',
        difficulty: zorluk,
        q: araGecikmeli,
        limit: SAYFA_BOY,
        offset: sayfa * SAYFA_BOY,
      }).then(sart('sorular', 'total')),
    [ders, kazanimId, zorluk, araGecikmeli, sayfa],
  )

  // Savunma hattı: sunucu reddi (GOREV-016) inene dek yanıt yine de süzülür —
  // sunucu yanlışlıkla çıkmış sızdırsa bile öğretmen yüzüne çıkmaz.
  const eslesen = (havuz.data?.sorular ?? []).filter((q) => q.kaynak !== 'osym')
  // Havuzda kaç soru VAR (bu sayfada kaç tane değil) — geniş havuzda ayrım kritik.
  const havuzToplam = havuz.data?.total ?? 0
  const gonderilecek = secili.length > 0 ? secili.length : Math.min(adet, havuzToplam)
  const yeterli = secili.length > 0 || havuzToplam >= adet
  const sonSayfa = Math.max(0, Math.ceil(havuzToplam / SAYFA_BOY) - 1)

  const secimCevir = (id: string): void =>
    setSecili((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  /**
   * Filtre (ders/zorluk) değişince ÇAĞRILIR — iki ayrı hatayı birden kapatır.
   *
   * 1) SAYFA SIFIRLANMIYORDU: `sayfa` yalnız arama debounce'unda sıfırlanıyor ama
   *    useAsync bağımlılığında duruyordu. Öğretmen 4. sayfadayken (offset 60) 18 soruluk
   *    bir derse geçince istek `offset=60` ile gidiyor, boş dizi dönüyor ve ekran "Bu
   *    kriterlere uyan soru yok" diyordu — oysa 18 soru var. Üstelik `sonSayfa = 0`
   *    olduğu için sayfalama şeridi tümüyle gizleniyor, kullanıcının 1. sayfaya dönecek
   *    düğmesi bile kalmıyordu.
   * 2) ELLE SEÇİM KORUNUYORDU: Matematik'ten 6 soru işaretleyip Fizik'e geçen öğretmen
   *    "Sınıfa yayınla"ya bastığında istek `subject:'Fizik'` + o 6 MATEMATİK sorusuyla
   *    gidiyordu; sepet "6 soru elle seçildi", özet "Ders: Fizik" diyordu ve sınıfa Fizik
   *    ödevi diye Matematik soruları düşüyordu.
   */
  const filtreDegisti = (): void => { setSayfa(0); setSecili([]) }

  const hedefOgrenci = useMemo(
    () => (hedef === 'sinif' ? null : roster.find((o) => o.studentId === hedef) ?? null),
    [hedef, roster],
  )

  /**
   * ⚠️ HEDEF SEÇİLİ AMA ÖĞRENCİ ÇÖZÜLEMİYOR — YAYIN KİLİTLİ.
   *
   * Buradaki `find` roster boşken `null` döner ve akış SESSİZCE sınıf dalına düşerdi:
   * öğretmen Röntgen'den "Hedefli ödev gönder"e basıp buraya gelir (?ogrenci=<uuid>),
   * ekran anında çizilir, `/teacher/sinif` isteği hâlâ uçuşta ya da hata almıştır ve
   * sepetteki düğmeye basıldığında istek `POST /teacher/odev` olarak gider — ödev
   * SINIFIN TAMAMINA düşer. Düğme o an "Sınıfa yayınla" der ama öğretmen tek öğrenci
   * için geldiği hâlde okumaz; başarı toast'ı da "sınıfa gitti" der ve ekran kapanır.
   * Geri alınamazdı; artık DELETE ucu var ama yine de olmaması gereken bir yayın.
   *
   * Sessiz düşüşün yerine açık kilit: liste gelene kadar bekle, gelmediyse söyle.
   */
  const hedefKilitli = hedef !== 'sinif' && !hedefOgrenci
  const hedefBulunamadi = hedefKilitli && !sinifYukleniyor

  // Ön-dolgu dersi ısı haritasında yoksa çipler arasında karşılığı olmayan bir kapsam
  // kalır: hiçbir çip "aktif" görünmez ama sepet "Ders: Kimya" der ve havuz sorgusu
  // Kimya ile gider. Eski effect bunu düzeltmiyordu — state'i ZATEN sahip olduğu değere
  // yeniden atıyordu (ölü dal). Kapsam korunur, yalnız durum ekranda AÇIKÇA yazılır.
  const dersListeDisi = Boolean(ders && dersler.length && !dersler.includes(ders))

  const yayinla = async (): Promise<void> => {
    // Kilit düğmede de var; burada ikinci kez kontrol edilir çünkü sessiz sınıf yayını
    // geri alınamaz bir hatadır ve tek bir savunma satırına bırakılmamalı.
    if (hedefKilitli) {
      toast.error(
        sinifYukleniyor
          ? 'Öğrenci listesi henüz yüklenmedi, bir saniye.'
          : 'Seçili öğrenci listede bulunamadı. Sayfayı yenile ya da hedefi yeniden seç.',
      )
      return
    }
    setYayinlaniyor(true)
    try {
      if (hedefOgrenci) {
        const y = await tPost('/teacher/hedefli-odev', {
          studentId: hedefOgrenci.studentId,
          soruSayisi: adet,
          kaynak: KAYNAK_AI,
          ...(kazanimId ? { kazanimIds: [kazanimId] } : {}),
          // Zorluk çipi sepette yazıyor ("Zorluk: Zor") ama hedefli dalda İSTEĞE
          // girmiyordu — ekranın söylediği ile gidenin ayrışması.
          ...(zorluk ? { difficulty: zorluk } : {}),
          // ⚠️ ELLE SEÇİM HEDEFLİ DALDA DA TAŞINIR.
          // Sınıf dalı `questionIds`'i gönderiyordu, hedefli dal GÖNDERMİYORDU: öğretmen
          // havuzdan 5 soru işaretleyip tek öğrenciye yolladığında sepet "5 soru gidecek —
          // elle seçildi" derken sunucuya yalnız `soruSayisi: adet` (varsayılan 10) gidiyor,
          // öğrenciye zayıf kazanımlarından derlenmiş RASTGELE 10 soru düşüyordu. Toast da
          // `y.bulunan` bastığı için sayı 5 değil 10 çıkıyor ama öğretmen bunu yuvarlama
          // sanıyordu — arayüzün vaadi ile giden istek sessizce ayrışıyordu.
          ...(secili.length ? { questionIds: secili } : {}),
        })
        toast.success(`${hedefOgrenci.name ?? 'Öğrenciye'} ${y.bulunan} soruluk ödev gönderildi`)
        if (y.uyari) toast.warning(y.uyari)
      } else {
        const y = await tPost('/teacher/odev', {
          subject: ders ?? undefined,
          kaynak: KAYNAK_AI,
          soruSayisi: adet,
          ...(kazanimId ? { kazanimId } : {}),
          ...(zorluk ? { difficulty: zorluk } : {}),
          // Elle seçim varsa filtre yok sayılır — backend tam olarak bunları alır.
          ...(secili.length ? { questionIds: secili } : {}),
          // Boş = süresiz. Gün-yalnız değer sunucuda o günün SONUNA çekilir; ham
          // gönderirsek UTC gece yarısı (TSİ 03:00) olur ve son gün baştan kapanırdı.
          ...(sonTarih ? { dueDate: sonTarih } : {}),
        })
        toast.success(`${y.bulunan} soruluk ödev sınıfa gitti`)
        if (y.uyari) toast.warning(y.uyari)
      }
      nav('/sinif')
    } catch (e: any) {
      toast.error(e?.message ?? 'Ödev gönderilemedi')
    } finally {
      setYayinlaniyor(false)
    }
  }

  /**
   * "Şablon olarak kopyala" (EKRAN-HARITASI [HAZIR]): formu eski ödevin değerleriyle ön-doldurur;
   * yayın AYNI derleme ucuyla yapılır — yeni uç yok. Uç yanıtında `difficulty` YOK →
   * zorluk 'Hepsi'ye döner (bilinmeyen uydurulmaz). Derin-bağ kazanımı şablona sızmasın
   * diye URL temizlenir; elle seçim ve sayfa sıfırlanır.
   */
  const sablonKopyala = (o: GecmisOdev): void => {
    if (o.subject) setDers(o.subject)
    if (o.soruSayisi > 0) setAdet(Math.min(40, Math.max(1, o.soruSayisi)))
    setZorluk('')
    setSecili([])
    setSayfa(0)
    setHedef('sinif')
    // Son tarih ŞABLONA GİRMEZ: eski ödevin tarihi çoktan geçmiş olabilir ve sessizce
    // kopyalanırsa yeni ödev doğduğu anda kapalı olurdu.
    setSonTarih('')
    if (kazanimId || onDolguOgrenci || onDolguDers) nav('/sinif/odev', { replace: true })
    window.scrollTo({ top: 0, behavior: azalt ? 'auto' : 'smooth' })
    toast.success('Eski ödevin ayarları yüklendi, göndermeden önce bak')
  }

  /* ── Ödev yaşam döngüsü (kapat / sil) ─────────────────────────────────────
     Yayınlanmış ödevin geri dönüşü yoktu: `status` `'active'` sabitiyle yazılıp bir
     daha değişmiyordu, silen uç da yoktu. Yanlış yayınlanan ödev kalıcıydı; öğrenciler
     onu görmeye ve göndermeye devam ediyor, puanlar sınıf ortalamasına giriyordu.
     ────────────────────────────────────────────────────────────────────────── */
  const [silinecek, setSilinecek] = useState<GecmisOdev | null>(null)
  const [odevIsleniyor, setOdevIsleniyor] = useState(false)

  const odevDurumu = async (o: GecmisOdev, status: 'archived' | 'active'): Promise<void> => {
    if (odevIsleniyor) return
    setOdevIsleniyor(true)
    try {
      await tPatch(`/teacher/odev/${o.id}`, { status })
      toast.success(status === 'active' ? 'Ödev yeniden açıldı' : 'Ödev kapatıldı, artık gönderilemez')
      gecmis.reload()
    } catch (e: any) {
      toast.error(e?.message ?? 'Ödevin durumu değişmedi')
    } finally {
      setOdevIsleniyor(false)
    }
  }

  const odevSil = async (): Promise<void> => {
    if (!silinecek || odevIsleniyor) return
    setOdevIsleniyor(true)
    try {
      // Sunucu karar verir: gönderim varsa SİLMEZ, arşivler (öğrencinin cevapları
      // `on delete cascade` ile yok olurdu). Yanıt hangisinin olduğunu söyler.
      const y = await tDelete(`/teacher/odev/${silinecek.id}`)
      toast.success(
        y.silindi
          ? 'Ödev silindi'
          : `Ödev kapatıldı. ${y.gonderimSayisi} öğrenci yaptığı için silinmedi`,
      )
      setSilinecek(null)
      gecmis.reload()
    } catch (e: any) {
      toast.error(e?.message ?? 'Ödev kaldırılamadı')
    } finally {
      setOdevIsleniyor(false)
    }
  }

  const kapsamVar = Boolean(ders || kazanimId)

  if (sinifYukleniyor && !roster.length) return <PanoIskeleti sutun={2} />

  if (!roster.length && !sinifHatasi) {
    return (
      <Sayfa>
        <PanoBas baslik="Önce öğrencilerin gelsin." soz="Ödev gönderebilmek için sınıfında en az bir öğrenci olmalı." resim="solved_25" />
        <Masa>
          <section className="pn-kart pn-bos">
            <b>Sınıfında henüz öğrenci yok</b>
            <p>Sınıf kodunu paylaş. Öğrencilerin katıldığında buradan ilk ödevlerini gönderebilirsin.</p>
            <button type="button" className="dugme az" onClick={() => nav('/sinif')}>Sınıf koduna git</button>
          </section>
        </Masa>
      </Sayfa>
    )
  }
  if (!roster.length) return <HataEkrani ne="Öğrenci listen" hata={sinifHatasi} yenile={sinifYenile} />

  const suzgecVar = Boolean(araGecikmeli || zorluk)
  const konudan = kazanimId ? eslesen[0]?.topic : null
  return (
    <Sayfa>
      <PanoBas
        baslik={hedefOgrenci ? `${hedefOgrenci.name ?? 'Öğrencin'} için ödev hazırla.` : 'Yeni bir ödev hazırla.'}
        soz="Dersi seç, soruları belirle, gönder."
        resim="solved_25"
      />
      <Masa>
        <div className="pn-iki">
          <div>
            <section className="pn-kart" aria-label="Ders ve zorluk">
              <h2 className="mb-3">Hangi dersten?</h2>
              {isi.loading && !isi.data ? (
                <div className="pn-iskelet h-11 w-64 max-w-full" />
              ) : isi.error ? (
                <Gelmedi ne="Dersler" hata={isi.error} yenile={isi.reload} />
              ) : dersler.length === 0 && !ders ? (
                <p className="pn-alt">Sınıfın henüz soru çözmedi, o yüzden ders listesi boş. Öğrencilerin çözmeye başladığında dersler burada görünür.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(dersListeDisi ? [ders as string, ...dersler] : dersler.length ? dersler : [ders as string]).map((d) => (
                    <button key={d} type="button" className="pn-cip" aria-pressed={ders === d} onClick={() => { setDers(ders === d ? null : d); filtreDegisti() }}>
                      <SubjectName subject={d} anahtar={dersAnahtar(d)} className="!text-[15px]" />
                    </button>
                  ))}
                </div>
              )}

              {kazanimId && (
                <div className="mt-3 flex flex-wrap items-center gap-x-4">
                  <span>{konudan ? <>Yalnız <b>{konudan}</b> konusundan</> : 'Yalnız seçtiğin konudan'}</span>
                  <button type="button" className="pn-yazi" onClick={() => { filtreDegisti(); nav('/sinif/odev', { replace: true }) }}>Bütün konulara aç</button>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4">
                <div>
                  <span className="pn-etiket" id="oa-zorluk">Zorluk</span>
                  <div className="pn-segment" role="group" aria-labelledby="oa-zorluk">
                    {(ZORLUK as Array<[string, string]>).map(([deger, etiket]) => (
                      <button key={etiket} type="button" aria-pressed={zorluk === deger} onClick={() => { setZorluk(deger); filtreDegisti() }}>{etiket}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="adet" className="pn-etiket">Soru sayısı</label>
                  <input
                    id="adet" type="number" inputMode="numeric" min={1} max={40} value={adet} className="w-24"
                    onChange={(e) => setAdet(Math.min(40, Math.max(1, Number(e.target.value) || 1)))}
                  />
                </div>
              </div>
            </section>

            {kapsamVar && (
              <section className="pn-kart" aria-labelledby="oa-sorular">
                <div className="pn-kbas">
                  <h2 id="oa-sorular">Sorular</h2>
                  {havuz.data && havuzToplam > 0 && <span className="say">{havuzToplam} uygun soru</span>}
                </div>
                <p className="pn-alt mb-3">İstersen tek tek seç. Seçmezsen {adet} soru rastgele gider.</p>
                <label className="pn-ara mb-2">
                  <Icon name="search" size={16} color="currentColor" />
                  <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Soru metninde ara" aria-label="Soru metninde ara" />
                </label>

                {havuz.loading ? (
                  <div>{[0, 1, 2].map((i) => <div key={i} className="pn-iskelet mt-3 h-16" />)}</div>
                ) : havuz.error ? (
                  <div className="mt-4"><Gelmedi ne="Sorular" hata={havuz.error} yenile={havuz.reload} /></div>
                ) : eslesen.length === 0 ? (
                  <div className="pn-bos">
                    <p>{suzgecVar ? 'Buna uyan soru bulunamadı.' : 'Burada henüz hazır soru yok. Başka bir ders ya da konu dene.'}</p>
                    {suzgecVar && <button type="button" className="pn-btn" onClick={() => { setAra(''); setAraGecikmeli(''); setZorluk(''); filtreDegisti() }}>Süzgeci temizle</button>}
                  </div>
                ) : (
                  <ul>
                    {eslesen.map((q) => {
                      const isaretli = secili.includes(q.id)
                      return (
                        <li key={q.id}>
                          <button type="button" className="oa-soru" aria-pressed={isaretli} onClick={() => secimCevir(q.id)}>
                            <span className="oa-tik" aria-hidden>{isaretli && <Icon name="check" size={16} color="currentColor" strokeWidth={3} />}</span>
                            <span className="min-w-0">
                              <span className="line-clamp-3"><MathMarkdown>{q.questionText ?? 'Soru metni gelmedi'}</MathMarkdown></span>
                              {(q.topic || q.difficulty) && <span className="pn-alt">{[q.topic, q.difficulty].filter(Boolean).join(', ')}</span>}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {sonSayfa > 0 && !havuz.loading && (
                  <nav className="pn-sayfa" aria-label="Soru sayfaları">
                    <button type="button" className="pn-btn" disabled={sayfa === 0} onClick={() => setSayfa((s) => Math.max(0, s - 1))}>Önceki</button>
                    <span>{sonSayfa + 1} sayfadan {sayfa + 1}.</span>
                    <button type="button" className="pn-btn" disabled={sayfa >= sonSayfa} onClick={() => setSayfa((s) => Math.min(sonSayfa, s + 1))}>Sonraki</button>
                  </nav>
                )}
              </section>
            )}
          </div>

          {/* ── ödevin özeti: ekranın tek ana düğmesi burada ── */}
          <div>
            <div className="oa-yapiskan" style={{ top: NAV_H + 24 }}>
              <section className="pn-kart" aria-labelledby="oa-ozet">
                <h2 id="oa-ozet">Ödevin özeti</h2>
                <label className="pn-alan">
                  <span>Kime</span>
                  <select value={hedef} onChange={(e) => setHedef(e.target.value)} disabled={sinifYukleniyor}>
                    <option value="sinif">Tüm sınıf ({roster.length} öğrenci)</option>
                    {hedefKilitli && <option value={hedef}>{sinifYukleniyor ? 'Seçili öğrenci yükleniyor' : 'Seçili öğrenci bulunamadı'}</option>}
                    {roster.map((o) => <option key={o.studentId} value={o.studentId}>{o.name ?? 'İsimsiz öğrenci'}</option>)}
                  </select>
                </label>
                {hedefBulunamadi && (
                  <p className="pn-hata mt-2" role="alert">Seçili öğrenci listende yok. Ödev kimseye gitmez, yukarıdan yeniden seç.</p>
                )}

                {/* Tek öğrenciye giden ödevde son tarih sunucuya gitmez; sorulmaz. */}
                {hedef === 'sinif' && (
                  <>
                    <label className="pn-alan">
                      <span>Son tarih</span>
                      <input type="date" value={sonTarih} min={new Date().toLocaleDateString('en-CA')} onChange={(e) => setSonTarih(e.target.value)} />
                    </label>
                    <p className="pn-alt mt-1">{sonTarih ? 'O günün sonuna kadar gönderilebilir.' : 'Boş bırakırsan süresiz olur, istediğinde kapatırsın.'}</p>
                  </>
                )}

                <div className="oa-toplam">
                  {!kapsamVar ? <p>Başlamak için bir ders seç.</p>
                    : havuz.loading ? <p>Sorular aranıyor</p>
                      : havuz.error ? <p>Sorular gelmediği için henüz gönderemezsin.</p>
                        : (
                          <>
                            <b><Sayi value={gonderilecek} /></b>
                            <p>
                              {ders ? `${ders} sorusu` : 'soru'}{secili.length > 0 ? ', elle seçtin' : ', rastgele'}
                              {!yeterli && havuzToplam > 0 && <span className="block text-[var(--uyari)]">{adet} istedin ama uygun {havuzToplam} soru var.</span>}
                            </p>
                          </>
                        )}
                </div>
                {secili.length > 0 && <button type="button" className="pn-yazi" onClick={() => setSecili([])}>Seçimi temizle, rastgele gitsin</button>}

                <button
                  type="button"
                  className="dugme az mt-3 w-full"
                  disabled={yayinlaniyor || !kapsamVar || havuz.loading || gonderilecek === 0 || hedefKilitli}
                  onClick={() => { void yayinla() }}
                >
                  {/* Etiket hedefi söyler: öğretmen kime gönderdiğini düğmede okur. */}
                  {yayinlaniyor ? 'Gönderiliyor' : hedefOgrenci ? `${(hedefOgrenci.name ?? 'Öğrenci').split(' ')[0]} için gönder` : hedefKilitli ? 'Öğrenci seç' : 'Sınıfa gönder'}
                </button>
              </section>
            </div>
          </div>
        </div>

        <Bolum ne="Geçmiş ödevlerin" gerek={[gecmis.loading || gecmis.data]} hata={gecmis.error} yenile={gecmis.reload}>{() => (
          <section className="pn-kart" aria-labelledby="oa-gecmis">
            <div className="pn-kbas">
              <h2 id="oa-gecmis">Geçmiş ödevler</h2>
              {gecmis.data?.total ? <span className="say">{gecmis.data.total} ödev</span> : null}
            </div>
            {!gecmis.data ? (
              <div>{[0, 1].map((i) => <div key={i} className="pn-iskelet mt-3 h-12" />)}</div>
            ) : gecmis.data.assignments.length === 0 ? (
              <p className="pn-alt">Henüz ödev göndermedin. İlk ödevin burada görünecek.</p>
            ) : (
              <ul>
                {gecmis.data.assignments.map((o) => {
                  const acik = o.status === 'active'
                  const sayi = gecmis.data?.ogrenciSayisi
                  return (
                    <li key={o.id} className="oa-odev">
                      <div>
                        <b>{[o.subject, o.topic].filter(Boolean).join(', ') || 'Ödev'}</b>
                        <span className="pn-alt">
                          {[o.soruSayisi != null && `${o.soruSayisi} soru`, o.createdAt && goreceliGun(o.createdAt, simdi), acik ? 'sürüyor' : 'kapandı'].filter(Boolean).join(', ')}
                        </span>
                      </div>
                      {o.gonderim && !!sayi && (
                        <div className="oa-oran">
                          <span>{sayi} öğrenciden {o.gonderim.toplam} yaptı</span>
                          <div className="sp-cubuk"><i style={{ width: `${Math.min(100, Math.round((o.gonderim.toplam / sayi) * 100))}%` }} /></div>
                        </div>
                      )}
                      <div className="oa-isler">
                        <button type="button" className="pn-yazi" onClick={() => sablonKopyala(o)}>Yeniden kullan</button>
                        {/* Kapatma geri açılabilir, onay istemez; silme onay ister. */}
                        <button type="button" className="pn-yazi" disabled={odevIsleniyor} onClick={() => { void odevDurumu(o, acik ? 'archived' : 'active') }}>{acik ? 'Kapat' : 'Yeniden aç'}</button>
                        <button type="button" className="pn-yazi sessiz" disabled={odevIsleniyor} onClick={() => setSilinecek(o)}>Sil</button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}</Bolum>
      </Masa>

      {/* ═══ SİLME ONAYI — yıkıcı eylem daima Radix Dialog ═══ */}
      <Dialog.Root open={!!silinecek} onOpenChange={(a) => { if (!a) setSilinecek(null) }}>
        <Dialog.Portal>
          <Dialog.Overlay className="pn-perde" />
          <Dialog.Content className="pn-pencere">
            <Dialog.Title>
              Ödev silinsin mi?
            </Dialog.Title>
            <Dialog.Description className="aciklama">
              <b>{[silinecek?.subject, silinecek?.topic].filter(Boolean).join(', ') || 'Ödev'}</b> öğrencilerin
              listesinden kalkar. Yapan öğrenci varsa silinmez, kapatılıp saklanır; cevaplar ve puanlar kalır.
            </Dialog.Description>
            <div className="dugmeler">
              <Dialog.Close asChild>
                <button type="button" className="pn-btn">Vazgeç</button>
              </Dialog.Close>
              <button
                type="button"
                className="pn-btn tehlike"
                disabled={odevIsleniyor}
                onClick={() => { void odevSil() }}
              >
                {odevIsleniyor ? 'Siliniyor' : 'Evet, sil'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

    </Sayfa>
  )
}
