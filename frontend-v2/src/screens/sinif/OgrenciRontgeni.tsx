import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiGet } from '../../lib/api'
import { tGet, useSinifNav } from '../../lib/sinif-kapsam'
import { useAsync } from '../../lib/useAsync'
import { useSinif } from '../../lib/sinif'
import { dersAnahtar, gunEtiketi } from '../../lib/format'
import type {
  OgrenciDetayYaniti, OgrenciLoglarYaniti, OgretmenRontgenYaniti, YanilgiAyrinti,
} from '../../lib/types.teacher'
import type { RontgenNode } from '../../lib/types'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { Sparkline } from '../../components/cekirdek'
import { Bolum, Masa, Say, sart } from '../../components/masa'
import '../../components/pano-ekran.css'
import {
  HizPaneli, OncelikRadari, TakvimIsi, TrendPaneli, TuzakPaneli, UstalikMatrisi,
  type DersGrubu,
} from '../../components/rontgen'
import { OgrenciBaslik, OgrenciGezinme } from '../../components/sinif'

/* ÖĞRENCİ ANALİZİ: öğretmenin bir öğrencide görmek istediği her şey, tek kâğıtta.
   Her bölüm kendi verisine bağlıdır; biri gelmezse yalnız o "gelmedi" der. */

const GUN_MS = 86_400_000
const LOG_LIMIT = 20

/**
 * GÜN ANAHTARI — ÖĞRENCİNİN SAATİ (Europe/Istanbul), tarayıcının değil.
 *
 * Bu ekrandaki günler sunucudan `lib/rontgen.ts:175` ile üretiliyor ve o dosya anahtarı
 * AÇIKÇA 'Europe/Istanbul' ile kuruyor. İstemci tarafında tarayıcı yereli kullanmak, iki
 * ucu farklı takvimlere bağlıyordu: yurt dışındaki (ya da saati kaymış cihazdaki) bir
 * öğretmende "bugün" bir gün öteleniyor, kıvılcım çizgisi trend verisiyle hizasını
 * kaybediyor ve "bu hafta N soru" yanlış pencereden toplanıyordu.
 *
 * 'en-CA' biçimi YYYY-MM-DD verir — uçtan gelen `trend[].date` ile aynı biçim.
 */
const TR = 'Europe/Istanbul'
const gunAnahtari = (t: number | Date): string =>
  new Date(t).toLocaleDateString('en-CA', { timeZone: TR })

/** Tarih-YALNIZ dizgiler için gün farkı (UTC kayması yemesin). */
// ⚠️ Math.max(0, …): öğlen çıpası, saat 12:00'den önce BUGÜNÜN farkını -1 yapıyordu ve
// `f >= 0` koşullu pencereler bugünü tamamen düşürüyordu ("bu hafta N soru" öğleden önce
// eksik gösteriyordu). Harita.tsx'te aynı hata, aynı çare.
const gunF = (isoGun: string): number =>
  Math.max(0, Math.floor((Date.now() - +new Date(isoGun + 'T12:00:00+03:00')) / GUN_MS))

/** ISO zaman → "bugün 14:20" · "dün 19:41" · "19 Tem 14:20". */
const zamanEtiketi = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(+d)) return iso
  const saat = d.toLocaleTimeString('tr-TR', { timeZone: TR, hour: '2-digit', minute: '2-digit' })
  const key = gunAnahtari(d)
  const bugun = gunAnahtari(Date.now())
  const dun = gunAnahtari(Date.now() - GUN_MS)
  if (key === bugun) return `bugün ${saat}`
  if (key === dun) return `dün ${saat}`
  return `${gunEtiketi(key)} ${saat}`
}

/** ms → "58 sn" · "1 dk 42 sn" · yoksa "—". */
const sureEtiketi = (ms: number | null): string => {
  if (ms == null || ms <= 0) return 'bilinmiyor'
  const sn = Math.round(ms / 1000)
  if (sn < 60) return `${sn} sn`
  return `${Math.floor(sn / 60)} dk ${String(sn % 60).padStart(2, '0')} sn`
}

interface Konu { kazanimId: number; title: string; subject: string }

export function OgrenciRontgeni() {
  const nav = useSinifNav()
  const { ogrenciId = '' } = useParams()
  const { ozet, ogrenciBul, siradaki } = useSinif()

  const rontgen = useAsync<OgretmenRontgenYaniti>(
    (signal) => tGet(`/teacher/ogrenci/${ogrenciId}/rontgen`, {}, { signal }).then(sart('nodes')),
    [ogrenciId],
  )
  const konular = useAsync<{ subjects: Array<{ subject: string; topics: Konu[] }> }>(
    (signal) => apiGet('/questions/ai/topics', {}, { signal }),
    [],
  )
  // Ödev geçmişi: öğrenci-bazlı `sonOdevler` bu uçta SUNUCUDA süzülü döner.
  const detay = useAsync<OgrenciDetayYaniti>(
    (signal) => tGet(`/teacher/ogrenci/${ogrenciId}`, {}, { signal }).then(sart('sonOdevler')),
    [ogrenciId],
  )
  const [logSayfa, setLogSayfa] = useState(0)
  useEffect(() => { setLogSayfa(0) }, [ogrenciId])
  // ⚠️ SORGU DİZİSİ YOLA GÖMÜLMEZ — parametreler ikinci argümandan geçer.
  // Eskiden yol zaten `?limit=…&offset=…` içeriyordu; `tGet` ise yönetici vekil kapsamını
  // (`ogretmenId`) sorgu parametresi olarak EKLİYOR ve `apiGet` yolun sonuna `?${qs}`
  // yapıştırıyordu. Üretilen URL `…/loglar?limit=20&offset=0?ogretmenId=<uuid>` oluyordu:
  // `ogretmenId` ayrı bir parametre olarak parse edilmiyor (offset'in İÇİNE gömülüyor),
  // `requireOgretmenKapsami` yöneticide kapsam bulamıyor → 403 ogretmen_secilmedi.
  // Ekranın diğer panelleri düz `tGet(yol, {})` kullandığı için çalışıyor, yalnız "Cevap
  // Logları" paneli "yüklenemedi" diyordu — üstelik yalnız YÖNETİCİDE (öğretmende kapsam
  // null olduğu için hata görünmüyordu). Ayrıca offset NaN oluyordu.
  const loglar = useAsync<OgrenciLoglarYaniti>(
    (signal) => tGet(`/teacher/ogrenci/${ogrenciId}/loglar`, { limit: LOG_LIMIT, offset: logSayfa * LOG_LIMIT }, { signal }).then(sart('logs', 'total')),
    [ogrenciId, logSayfa],
  )

  const satir = ogrenciBul(ogrenciId)
  const nodes = useMemo(() => rontgen.data?.nodes ?? [], [rontgen.data])
  const trend = useMemo(() => rontgen.data?.trend ?? [], [rontgen.data])

  const onceki = siradaki(ogrenciId, -1)
  const sonraki = siradaki(ogrenciId, 1)

  const git = useCallback((id: string | null) => { if (id) nav(`/sinif/ogrenci/${id}`) }, [nav])

  // ← / → roster sırasında gezinir, Esc panoya döner.
  // Girdi alanındayken devre dışı: arama yazan öğretmen sayfa değiştirmemeli.
  useEffect(() => {
    const tus = (e: KeyboardEvent): void => {
      const hedef = e.target
      if (hedef instanceof HTMLInputElement || hedef instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowLeft') git(onceki)
      else if (e.key === 'ArrowRight') git(sonraki)
      else if (e.key === 'Escape') nav('/sinif')
    }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [onceki, sonraki, git, nav])

  /* ── Türetimler — Harita.tsx ile birebir ── */

  const genelUstalik = useMemo(
    () => (nodes.length ? nodes.reduce((s, n) => s + (n.mastery ?? 0), 0) / nodes.length : null),
    [nodes],
  )
  const toplamKazanim = useMemo(
    () => (rontgen.data?.curriculum ?? []).reduce((s, c) => s + c.total, 0),
    [rontgen.data],
  )
  const dogruluk = useMemo(() => {
    const s7 = { c: 0, n: 0 }
    const o7 = { c: 0, n: 0 }
    for (const g of trend) {
      const f = gunF(g.date)
      if (f < 7) { s7.c += g.correct; s7.n += g.solved }
      else if (f < 14) { o7.c += g.correct; o7.n += g.solved }
    }
    const son = s7.n ? Math.round((s7.c / s7.n) * 100) : null
    const once = o7.n ? Math.round((o7.c / o7.n) * 100) : null
    return { son, delta: son != null && once != null ? son - once : null, n7: s7.n }
  }, [trend])

  const kivilcim = useMemo(() => {
    const map = new Map(trend.map((g) => [g.date, g.solved]))
    const dizi: number[] = []
    for (let i = 11; i >= 0; i--) {
      // Anahtar TSİ ile kurulur — `trend[].date` da öyle üretiliyor (lib/rontgen.ts).
      dizi.push(map.get(gunAnahtari(Date.now() - i * GUN_MS)) ?? 0)
    }
    return dizi
  }, [trend])

  const buHafta = useMemo(
    () => trend.reduce((s, g) => {
      const f = gunF(g.date)
      return f >= 0 && f < 7 ? s + g.solved : s
    }, 0),
    [trend],
  )

  // Sınıf doğruluk ortalaması — sağlayıcının zaten çektiği /teacher/ozet trend'i
  // (⚠️ 84 GÜNLÜK pencere; yorum eskiden "30 günlük" diyordu ve uçla uyuşmuyordu:
  // teacher.routes.ts trendi 84 günden kuruyor. Sayı doğru hesaplanıyordu ama grafikteki
  // referans çizgisinin NE olduğunu okuyan kişi yanlış öğreniyordu.)
  // Veri yoksa null → referans çizgisi hiç çizilmez.
  const sinifOrt = useMemo(() => {
    let s = 0, c = 0
    for (const g of ozet?.trend ?? []) { s += g.solved; c += g.correct }
    return s ? (c / s) * 100 : null
  }, [ozet])

  // Müfredat toplamları — matristeki kesikli "ölçüm yok" hücreleri
  const mufredat = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of rontgen.data?.curriculum ?? []) {
      const k = dersAnahtar(c.subject)
      map.set(k, (map.get(k) ?? 0) + c.total)
    }
    return map
  }, [rontgen.data])

  const gruplar = useMemo<DersGrubu[]>(() => {
    const map = new Map<string, RontgenNode[]>()
    for (const n of nodes) {
      const dizi = map.get(n.subject)
      if (dizi) dizi.push(n)
      else map.set(n.subject, [n])
    }
    return [...map.entries()].map(([subject, ns]) => ({
      subject,
      nodes: ns,
      ortalama: ns.reduce((s, n) => s + n.mastery, 0) / ns.length,
      toplam: mufredat.get(dersAnahtar(subject)),
    }))
  }, [nodes, mufredat])

  const havuzKonulari = useMemo(
    () => (konular.data?.subjects ?? []).flatMap((s) => s.topics ?? []),
    [konular.data],
  )
  const havuzda = useMemo(() => new Set(havuzKonulari.map((k) => k.kazanimId)), [havuzKonulari])

  const zayiflar = useMemo(
    () => [...nodes].filter((n) => n.attempts >= 2).sort((a, b) => a.mastery - b.mastery).slice(0, 5),
    [nodes],
  )
  const kesfedilmemis = useMemo(() => {
    const bilinen = new Set(nodes.map((n) => n.kazanimId))
    return havuzKonulari.filter((k) => !bilinen.has(k.kazanimId)).slice(0, 2)
  }, [nodes, havuzKonulari])

  const yavaslar = useMemo(
    () => [...nodes]
      .filter((n) => (n.avgLatencyMs ?? 0) > 40_000 && n.attempts >= 3)
      .sort((a, b) => (b.avgLatencyMs ?? 0) - (a.avgLatencyMs ?? 0))
      .slice(0, 3),
    [nodes],
  )

  // Log tablosunda kazanım adı: rontgen düğümlerinden GERÇEK başlık eşlemesi
  const kazanimAdlari = useMemo(() => new Map(nodes.map((n) => [n.kazanimId, n.title])), [nodes])
  const kazanimAdi = useCallback(
    (id: number | null): string | null => (id == null ? null : kazanimAdlari.get(id) ?? null),
    [kazanimAdlari],
  )

  /** Öğrencide "Çöz" /coz'e giderdi; öğretmende atölyeye ÖN-DOLU gider. */
  const setGonder = (n: { kazanimId: number; subject: string }): void => {
    void nav(`/sinif/odev?ogrenci=${ogrenciId}&kazanim=${n.kazanimId}&ders=${encodeURIComponent(n.subject)}`)
  }

  if (rontgen.loading) return <PanoIskeleti sutun={2} />

  const veri = rontgen.data
  const bos = veri != null && nodes.length === 0
  const yenile = rontgen.reload

  return (
    <Sayfa>
      <OgrenciBaslik
        ad={veri?.student?.name ?? satir?.name ?? (veri?.student || satir ? null : 'Öğrenci analizi')}
        grade={veri?.student?.grade ?? satir?.grade ?? null}
        ustalik={bos ? 0 : satir?.avgMastery ?? undefined}
        onGeri={() => nav('/sinif')}
        altBilgi={
          <>
            {satir?.lastActive && <span>son çalışma {zamanEtiketi(satir.lastActive)}</span>}
            {buHafta > 0 && <span>bu hafta {buHafta} soru</span>}
          </>
        }
        sag={
          <>
            <OgrenciGezinme onOnceki={onceki ? () => git(onceki) : null} onSonraki={sonraki ? () => git(sonraki) : null} />
            {!bos && <button type="button" className="dugme az" onClick={() => nav(`/sinif/odev?ogrenci=${ogrenciId}`)}>Ona ödev gönder</button>}
          </>
        }
      />
      <Masa>
        {bos ? (
          <section className="pn-kart pn-bos">
            <b>Henüz ölçüm yok</b>
            <p>Bu öğrenci soru çözdükçe hangi konularda iyi, hangilerinde zorlandığı burada belirir. Kısa bir tanışma ödevi yeter.</p>
            <button type="button" className="dugme az" onClick={() => nav(`/sinif/odev?ogrenci=${ogrenciId}`)}>Tanışma ödevi gönder</button>
          </section>
        ) : (
          <>
            {veri && (
              <div className="pn-serit">
                <div className="pn-stat">
                  <div className="etiket">Genel ustalık</div>
                  <div className="deger"><Say v={genelUstalik == null ? null : Math.round(genelUstalik * 100)} on="%" /></div>
                  <div className="alt">çalıştığı konuların ortalaması</div>
                </div>
                <div className="pn-stat">
                  <div className="etiket">Çalıştığı konu</div>
                  <div className="deger"><Say v={nodes.length} /></div>
                  {toplamKazanim > 0 && <div className="alt">{toplamKazanim} konu içinden</div>}
                </div>
                <div className="pn-stat">
                  <div className="etiket">Son 7 günde doğruluk</div>
                  <div className="deger">
                    {veri.trend && dogruluk.son == null ? <span className="pn-yok">soru çözmedi</span> : <Say v={dogruluk.son} on="%" />}
                    {trend.length > 0 && <Sparkline veri={kivilcim} genislik={64} yukseklik={22} />}
                  </div>
                  <div className="alt">
                    {dogruluk.n7 > 0 && `${dogruluk.n7} soru`}
                    {dogruluk.delta != null && dogruluk.delta !== 0 && `, önceki haftadan ${Math.abs(dogruluk.delta)} puan ${dogruluk.delta > 0 ? 'yüksek' : 'düşük'}`}
                  </div>
                </div>
                <div className="pn-stat">
                  <div className="etiket">Açık yanılgı</div>
                  <div className="deger"><Say v={veri.misconceptions?.length} /></div>
                  <div className="alt">{zayiflar.length} konu öncelikli</div>
                </div>
              </div>
            )}

            <div className="pn-iki">
              <div>
                <Bolum ne="Konu haritası" gerek={[veri]} hata={rontgen.error} yenile={yenile}>{() => (
                  <UstalikMatrisi gruplar={gruplar} havuzda={havuzda} onCalis={setGonder} />
                )}</Bolum>
                {veri && (
                  <Bolum ne="Günlük çalışma" gerek={[veri.trend]} yenile={yenile}>{() => (
                    <>
                      {trend.length > 1 && <TrendPaneli trend={trend} sinifOrt={sinifOrt} />}
                      <TakvimIsi trend={trend} />
                    </>
                  )}</Bolum>
                )}
                <Bolum ne="Son cevaplar" gerek={[loglar.loading || loglar.data]} hata={loglar.error} yenile={loglar.reload}>{() => (
                  <CevapLoglari veri={loglar.data} yukleniyor={loglar.loading} sayfa={logSayfa} onSayfa={setLogSayfa} kazanimAdi={kazanimAdi} />
                )}</Bolum>
              </div>
              <div>
                {veri && <OncelikRadari zayiflar={zayiflar} kesfedilmemis={kesfedilmemis} onCalis={setGonder} />}
                {veri && (
                  <Bolum ne="Yanılgıları" gerek={[veri.misconceptions]} yenile={yenile}>{() => (
                    veri.misconceptions!.length > 0 && <YanilgiTeshisi yanilgilar={veri.misconceptions!} />
                  )}</Bolum>
                )}
                {veri && (
                  <Bolum ne="Tekrarlanan yanlışları" gerek={[veri.traps]} yenile={yenile}>{() => <TuzakPaneli traps={veri.traps} />}</Bolum>
                )}
                {yavaslar.length > 0 && <HizPaneli yavaslar={yavaslar} />}
                <Bolum ne="Geçmiş ödevleri" gerek={[detay.loading || detay.data]} hata={detay.error} yenile={detay.reload}>{() => (
                  <OdevGecmisi odevler={detay.data?.sonOdevler ?? []} yukleniyor={detay.loading} />
                )}</Bolum>
              </div>
            </div>
          </>
        )}
      </Masa>
    </Sayfa>
  )
}

/* ── Yanılgılar: yalnız öğretmen görür, öğrenci ucu bu alanı hiç göndermez ── */
function YanilgiTeshisi({ yanilgilar }: { yanilgilar: YanilgiAyrinti[] }) {
  return (
    <section className="pn-kart" aria-labelledby="or-yanilgi">
      <h2 id="or-yanilgi">Yanılgıları</h2>
      <p className="pn-alt">Bunları yalnız sen görürsün.</p>
      <ul className="or-liste">
        {yanilgilar.slice(0, 5).map((y, i) => (
          <li key={`${y.kazanimId}-${i}`}>
            <b>{y.title}</b>
            <span className="pn-alt">{[y.subject, y.taxonomy].filter(Boolean).join(', ')}{y.selectedOption && `, en çok ${y.selectedOption} şıkkını seçiyor`}</span>
            {y.evidence && <p>{y.evidence}</p>}
            {y.prereqHypothesis && <p className="pn-alt">Önce şunu gözden geçirmesi iyi olur: {y.prereqHypothesis}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ── Son cevaplar: doğru şık sunucudan gelmez, bu yüzden yalnız seçilen şık yazılır ── */
function CevapLoglari({ veri, yukleniyor, sayfa, onSayfa, kazanimAdi }: {
  veri: OgrenciLoglarYaniti | null
  yukleniyor: boolean
  sayfa: number
  onSayfa: (s: number) => void
  kazanimAdi: (id: number | null) => string | null
}) {
  if (!veri) return <section className="pn-kart"><div className="pn-iskelet h-40" /></section>
  const toplamSayfa = Math.max(1, Math.ceil(veri.total / (veri.limit || LOG_LIMIT)))
  return (
    <section className="pn-kart" aria-labelledby="or-cevap" aria-busy={yukleniyor}>
      <div className="pn-kbas">
        <h2 id="or-cevap">Son cevapları</h2>
        {veri.total > 0 && <span className="say">{veri.gunAraligi != null && `son ${veri.gunAraligi} günde `}{veri.total} cevap</span>}
      </div>
      {veri.total === 0 ? <p className="pn-alt">Bu aralıkta cevap yok.</p> : (
        <div className="pn-kay">
          <table className="pn-tablo" style={{ minWidth: 560 }}>
            <thead><tr>{['Zaman', 'Konu', 'Sonuç', 'Süre', 'Seçtiği'].map((b) => <th key={b} scope="col">{b}</th>)}</tr></thead>
            <tbody>
              {veri.logs.map((l, i) => {
                const ad = kazanimAdi(l.kazanimId) ?? l.subTopic
                const [soz, ton] = l.isSkipped ? ['boş', ''] : l.isCorrect == null ? ['bilinmiyor', ''] : l.isCorrect ? ['doğru', 'iyi'] : ['yanlış', 'kotu']
                return (
                  <tr key={`${l.createdAt}-${i}`}>
                    <td className="whitespace-nowrap">{zamanEtiketi(l.createdAt)}</td>
                    <td>{ad ? <><b>{ad}</b>{l.subject && `, ${l.subject}`}</> : l.subject ?? 'konu bilinmiyor'}</td>
                    <td><span className={`pn-rozet ${ton}`}>{soz}</span></td>
                    <td className="whitespace-nowrap">{sureEtiketi(l.durationMs)}</td>
                    <td>{l.selectedOption ?? 'yok'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {toplamSayfa > 1 && (
        <nav className="pn-sayfa" aria-label="Cevap sayfaları">
          <button type="button" className="pn-btn" disabled={sayfa === 0} onClick={() => onSayfa(sayfa - 1)}>Önceki</button>
          <span>{toplamSayfa} sayfadan {sayfa + 1}.</span>
          <button type="button" className="pn-btn" disabled={sayfa >= toplamSayfa - 1} onClick={() => onSayfa(sayfa + 1)}>Sonraki</button>
        </nav>
      )}
    </section>
  )
}

function OdevGecmisi({ odevler, yukleniyor }: {
  odevler: OgrenciDetayYaniti['sonOdevler']
  yukleniyor: boolean
}) {
  return (
    <section className="pn-kart" aria-labelledby="or-odev">
      <h2 id="or-odev">Geçmiş ödevleri</h2>
      {!odevler.length
        ? yukleniyor ? <div className="pn-iskelet mt-3 h-16" /> : <p className="pn-alt">Henüz ödev almadı.</p>
        : (
          <ul className="or-liste">
            {odevler.map((o) => (
              <li key={o.id}>
                <b>{o.title}</b>
                <span className="pn-alt">
                  {o.tur === 'hedefli' ? 'yalnız ona' : 'sınıf ödevi'}, {o.submittedAt == null ? 'sürüyor' : o.score != null && o.maxScore ? `${o.maxScore} üzerinden ${o.score}` : 'tamamlandı'}
                </span>
              </li>
            ))}
          </ul>
        )}
    </section>
  )
}
