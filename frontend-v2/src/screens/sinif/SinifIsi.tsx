import { useMemo, useState } from 'react'
import { tGet, useSinifNav } from '../../lib/sinif-kapsam'
import { useAsync } from '../../lib/useAsync'
import { useSorgu } from '../../lib/sorgu'
import { NAV_H } from '../../lib/layout'
import type {
  IsiHaritasiHucresi,
  IsiHaritasiYaniti,
  IsiOgrenciKirilimiYaniti,
  SinifZayifYaniti,
} from '../../lib/types.teacher'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { ayrintiyaGit, Gelmedi, HataEkrani, Masa, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'

/**
 * ISI HARİTASI: ders ders, her ünite bir kutu; koyu renk sınıfın daha iyi olduğu ünitedir.
 * Kutu seçilince o ünitede zorlanan öğrenciler ve konular yanda açılır, oradan ödev hazırlanır.
 * Harita tek istekte gelir, ders süzgeci burada uygulanır. Sunucu yalnız ölçülen üniteleri gönderir.
 */

/** avgMastery → 4 adaçayı tonu. Skalanın kökü backend eşiği: v1 = zayıf eşiği ALTI,
    kalan [esik..1] aralığı üç eşit banda bölünür (renk skalası tek kaynaktan kurulur). */
function ton(ort: number, zayifEsik: number): 1 | 2 | 3 | 4 {
  if (ort < zayifEsik) return 1
  const adim = Math.max(0.0001, (1 - zayifEsik) / 3)
  if (ort < zayifEsik + adim) return 2
  if (ort < zayifEsik + 2 * adim) return 3
  return 4
}

const yuzde = (x: number): number => Math.round(x * 100)

/** "matematik" → "Matematik" (tr). Görsel başlık — anahtar değeri URL'de ham kalır. */
const dersBaslik = (s: string): string =>
  s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s


/** Yalnız ölçülen kutuların ortalaması; ölçülmeyen 0 sayılmaz. Hiç ölçüm yoksa NaN. */
const ortalama = (h: IsiHaritasiHucresi[]): number => {
  const o = h.map((c) => c.avgMastery).filter((x) => x != null)
  return o.reduce((t, x) => t + x, 0) / o.length
}

export function SinifIsi() {
  const nav = useSinifNav()
  // Drill-down state URL'de (replace:true, varsayılan silinir) — paylaşılabilir bağlantı.
  const [ders, setDers] = useSorgu<string>('ders', '')
  const [unite, setUnite] = useSorgu<string>('unite', '')
  // Panel içi kazanım seçimi GEÇİCİ (akordeon türü) — URL'e yazılmaz.
  const [kazanimSecim, setKazanimSecim] = useState<number | null>(null)

  // ⚠️ Bağımlılıklar İLKEL (useAsync deps'i effect dizisine yayar) — burada sabit [].
  const isi = useAsync<IsiHaritasiYaniti>((signal) => tGet('/teacher/sinif/isi-haritasi', {}, { signal }).then(sart('cells', 'subjects')), [])
  const zayif = useAsync<SinifZayifYaniti>(
    () => tGet('/teacher/sinif/zayif-kazanimlar', { limit: 100 }).then(sart('kazanimlar')),
    [],
  )

  const veri = isi.data

  // Ders blokları: subjects sırası korunur, ders süzgeci istemcide.
  const bloklar = useMemo(() => {
    if (!veri) return []
    const grup = new Map<string, IsiHaritasiHucresi[]>()
    for (const c of veri.cells) {
      if (ders && c.subject !== ders) continue
      const dizi = grup.get(c.subject)
      if (dizi) dizi.push(c)
      else grup.set(c.subject, [c])
    }
    return veri.subjects
      .filter((s) => grup.has(s))
      .map((s) => {
        const hucreler = grup.get(s)!
        return {
          ders: s,
          hucreler,
          // Görünen hücrelerin düz ortalaması — gerçek veriden türetilir, ölçüm uydurulmaz.
          ort: ortalama(hucreler),
        }
      })
  }, [veri, ders])

  /** Başlıktaki ünite: sınıf ortalaması zayıf eşiğinin altındakilerin en düşüğü; yoksa başlık sade kalır. */
  const enZayif = useMemo(() => {
    const alt = (veri?.cells ?? []).filter((c) => (!ders || c.subject === ders) && c.avgMastery != null && c.avgMastery < (veri?.esik?.zayif ?? 0))
    return alt.length ? alt.reduce((a, b) => (b.avgMastery < a.avgMastery ? b : a)) : null
  }, [veri, ders])

  const seciliHucre = useMemo(() => {
    if (!unite) return null
    for (const b of bloklar) {
      const c = b.hucreler.find((h) => h.unitPath === unite)
      if (c) return c
    }
    return null // süzgeç değişti ya da bağlantı eski — panel gizlenir, sahte hücre çizilmez
  }, [bloklar, unite])

  // Seçili hücrenin (ders × ünite) zayıf ÖĞRENCİ kırılımı (GOREV-048 ucu, RPC 0023). Seçim
  // yoksa ağ çağrısı YOK (fn null'a çözülür). Deps İLKEL: subject + unitPath değişince yeniden
  // çekilir. ⚠️ Migration 0023 canlıya inene dek uç 500 isi_kirilim_okunamadi döner — beklenen;
  // hata yolu (aşağıda "kırılım yüklenemedi" + tekrar dene) ekranı çökertmeden karşılar.
  const kirilimSubject = seciliHucre?.subject ?? ''
  const kirilimUnite = seciliHucre?.unitPath ?? ''
  const kirilim = useAsync<IsiOgrenciKirilimiYaniti | null>(
    () =>
      kirilimSubject && kirilimUnite
        ? tGet('/teacher/sinif/isi-haritasi/ogrenciler', {
            subject: kirilimSubject,
            unitPath: kirilimUnite,
          }).then(sart('ogrenciler', 'unitPath'))
        : Promise.resolve(null),
    [kirilimSubject, kirilimUnite],
  )
  // Yanıt yalnız SEÇİLİ üniteye aitse geçerli — dep geçişindeki bir kare bayat veri göstermesin.
  const kirilimData =
    kirilim.data && kirilimUnite && kirilim.data.unitPath === kirilimUnite ? kirilim.data : null

  // Sınıf zayıf listesinin bu üniteye düşen kesişimi (path öneki — ltree).
  const uniteKazanimlari = useMemo(() => {
    if (!seciliHucre || !zayif.data) return []
    const kok = seciliHucre.unitPath
    return zayif.data.kazanimlar.filter((k) => k.path === kok || k.path?.startsWith(kok + '.'))
  }, [seciliHucre, zayif.data])

  // Seçim listede yoksa (ünite değişti) listenin başına — RPC "en zayıf önce" döndürür.
  const seciliKazanim =
    uniteKazanimlari.find((k) => k.kazanimId === kazanimSecim) ?? uniteKazanimlari[0] ?? null

  const hucreSec = (path: string, seciliMi: boolean): void => {
    setUnite(seciliMi ? null : path)
    if (!seciliMi) ayrintiyaGit('si-ayrinti')
    setKazanimSecim(null)
  }

  /**
   * Ders çipi — seçili ÜNİTE de düşürülür.
   *
   * Eskiden yalnız `ders` yazılıyordu: `unite` URL'de kalıyordu ve artık görünmeyen bir
   * bloğa ait oluyordu. Panel gizlendiği için ekran yanlış bir şey GÖSTERMİYORDU ama
   * adres bayat kalıyor, öğretmen eski derse döndüğünde hiç seçmediği bir ünite açılmış
   * geliyordu (ve paylaşılan bağlantı da o hâli taşıyordu).
   */
  const dersSec = (d: string | null): void => {
    setDers(d)
    setUnite(null)
    setKazanimSecim(null)
  }

  const odevDerle = (): void => {
    if (!seciliKazanim) return
    // Mevcut derin-bağlantı sözleşmesi: Ödev Atölyesi ?kazanim= & ?ders= ön-dolgusunu okur.
    nav(`/sinif/odev?kazanim=${seciliKazanim.kazanimId}&ders=${encodeURIComponent(seciliKazanim.subject)}`)
  }

  if (isi.loading && !veri) return <PanoIskeleti sutun={2} />
  if (isi.error || !veri) return <HataEkrani ne="Isı haritası" hata={isi.error} yenile={isi.reload} />
  const esik = veri.esik?.zayif ?? 0.4

  return (
    <Sayfa>
      <PanoBas
        baslik={enZayif ? `Sınıfın en zayıf ünitesi ${enZayif.unitTitle ?? enZayif.unitPath}.` : 'Isı haritası'}
        soz="Her kutu bir ünite. Renk koyulaştıkça sınıf o ünitede daha iyi."
        resim="mastery_80"
      />
      <Masa>
        {veri.subjects.length > 1 && (
          <div className="pn-arac" role="group" aria-label="Ders">
            <button type="button" className="pn-cip" aria-pressed={!ders} onClick={() => dersSec(null)}>Tümü</button>
            {veri.subjects.map((d) => (
              <button key={d} type="button" className="pn-cip" aria-pressed={ders === d} onClick={() => dersSec(ders === d ? null : d)}>{dersBaslik(d)}</button>
            ))}
          </div>
        )}

        {bloklar.length === 0 ? (
          <section className="pn-kart pn-bos">
            <b>{ders && veri.cells.length > 0 ? `${dersBaslik(ders)} için henüz ölçüm yok` : 'Sınıfın henüz soru çözmedi'}</b>
            <p>Öğrencilerin soru çözdükçe harita burada belirir. İlk ödevi göndererek başlatabilirsin.</p>
            {ders
              ? <button type="button" className="pn-btn" onClick={() => dersSec(null)}>Bütün dersleri göster</button>
              : <button type="button" className="dugme az" onClick={() => nav('/sinif/odev')}>Ödev hazırla</button>}
          </section>
        ) : (
          <div className="pn-iki">
            <section className="pn-kart" aria-label="Üniteler">
              {bloklar.map((b) => (
                <div className="si-blok" key={b.ders}>
                  <div className="pn-kbas">
                    <h2>{dersBaslik(b.ders)}</h2>
                    <span className="say">{Number.isFinite(b.ort) ? `ortalama %${yuzde(b.ort)}` : ''}</span>
                  </div>
                  <div className="si-hucreler">
                    {b.hucreler.map((c) => {
                      const seciliMi = c.unitPath === unite
                      const olcum = c.avgMastery != null
                      return (
                        <button
                          key={c.unitPath}
                          type="button"
                          className={`si-hucre t${olcum ? ton(c.avgMastery, esik) : 0}`}
                          aria-pressed={seciliMi}
                          aria-label={`${dersBaslik(b.ders)}, ${c.unitTitle ?? c.unitPath}: ${olcum ? `sınıf ortalaması yüzde ${yuzde(c.avgMastery)}` : 'ölçüm yok'}`}
                          onClick={() => hucreSec(c.unitPath, seciliMi)}
                        >
                          <b>{c.unitTitle ?? c.unitPath}</b>
                          <span>{olcum ? `%${yuzde(c.avgMastery)}` : 'ölçüm yok'}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
              {/* İki sayı birlikte söylenir: harita sınıfın tamamını değil, ölçülenleri gösterir. */}
              <p className="pn-alt mt-5">
                {veri.ogrenciSayisi != null && veri.olculenOgrenci != null && `${veri.ogrenciSayisi} öğrenciden ${veri.olculenOgrenci} tanesi ölçüldü. `}
                {veri.esik?.zayif != null && `%${yuzde(veri.esik.zayif)} altı zayıf sayılır.`}
              </p>
            </section>

            <div>
              <div className="si-yapiskan" style={{ top: NAV_H + 24 }}>
                <aside id="si-ayrinti" className="pn-kart" aria-label="Seçili ünite">
                  {!seciliHucre ? (
                    <>
                      <h2>Bir ünite seç</h2>
                      <p className="pn-alt mt-1">Kimlerin zorlandığını ve hangi konulara çalışmaları gerektiğini burada görürsün.</p>
                    </>
                  ) : (
                    <>
                      <div className="pn-kbas">
                        <h2>{seciliHucre.unitTitle ?? seciliHucre.unitPath}</h2>
                        <button type="button" className="pn-yazi" onClick={() => hucreSec(seciliHucre.unitPath, true)}>Kapat</button>
                      </div>
                      <p className="pn-alt">
                        {dersBaslik(seciliHucre.subject)}{seciliHucre.avgMastery != null && `, sınıf ortalaması %${yuzde(seciliHucre.avgMastery)}`}
                      </p>
                      {seciliHucre.weakStudentCount != null && seciliHucre.studentCount != null && (
                        <div className="mt-4">
                          <DagSatir etiket="zorlanan" adet={seciliHucre.weakStudentCount} toplam={seciliHucre.studentCount} />
                          <DagSatir etiket="iyi giden" adet={Math.max(0, seciliHucre.studentCount - seciliHucre.weakStudentCount)} toplam={seciliHucre.studentCount} />
                        </div>
                      )}

                      <h3 className="mt-6 mb-1">Zorlanan öğrenciler</h3>
                      {kirilim.error ? (
                        <Gelmedi ne="Öğrenciler" hata={kirilim.error} yenile={kirilim.reload} />
                      ) : kirilim.loading || !kirilimData ? (
                        <div className="pn-iskelet h-24" />
                      ) : kirilimData.ogrenciler.length === 0 ? (
                        <p className="pn-alt">Bu ünitede zorlanan öğrenci yok.</p>
                      ) : kirilimData.ogrenciler.map((o) => {
                        const ad = o.ad ?? 'İsimsiz öğrenci'
                        return (
                          <button key={o.studentId} type="button" className="si-satir" aria-label={`${ad}, analizini aç`} onClick={() => nav(`/sinif/ogrenci/${o.studentId}`)}>
                            <b>{ad}</b>
                            <span>{o.mastery == null ? 'ölçüm yok' : `%${yuzde(o.mastery)}`}</span>
                          </button>
                        )
                      })}

                      <h3 className="mt-6 mb-1">Zorlanılan konular</h3>
                      {zayif.error ? (
                        <Gelmedi ne="Konular" hata={zayif.error} yenile={zayif.reload} />
                      ) : zayif.loading && !zayif.data ? (
                        <div className="pn-iskelet h-16" />
                      ) : uniteKazanimlari.length === 0 ? (
                        <p className="pn-alt">Bu ünitede sınıfça zorlanılan bir konu görünmüyor.</p>
                      ) : uniteKazanimlari.map((k) => (
                        <button key={k.kazanimId} type="button" className="si-satir" aria-pressed={seciliKazanim?.kazanimId === k.kazanimId} onClick={() => setKazanimSecim(k.kazanimId)}>
                          <b>{k.title}</b>
                          {k.avgWrongRate != null && <span>%{yuzde(k.avgWrongRate)} yanlış</span>}
                        </button>
                      ))}

                      {seciliKazanim ? (
                        <>
                          {seciliKazanim.havuzdaSoru?.ai === 0 && <p className="pn-uyari mt-3">Bu konuda henüz hazır soru yok. Başka bir konu seç.</p>}
                          <button type="button" className="dugme az mt-5 w-full" disabled={seciliKazanim.havuzdaSoru?.ai === 0} onClick={odevDerle}>Bu konudan ödev hazırla</button>
                        </>
                      ) : !zayif.loading && (
                        <button type="button" className="dugme az mt-5 w-full" onClick={() => nav(`/sinif/odev?ders=${encodeURIComponent(seciliHucre.subject)}`)}>Bu dersten ödev hazırla</button>
                      )}
                    </>
                  )}
                </aside>
              </div>
            </div>
          </div>
        )}
      </Masa>
    </Sayfa>
  )
}

/** Kelimeli dağılım bandı — asla yalnız renk: etiket + çubuk + adet birlikte. */
function DagSatir({ etiket, adet, toplam }: { etiket: string; adet: number; toplam: number }) {
  const oran = toplam > 0 ? Math.round((adet / toplam) * 100) : 0
  return (
    <div className="si-dag">
      <b>{etiket}</b>
      <div className="sp-cubuk" aria-hidden><i style={{ width: `${oran}%` }} /></div>
      <span>{adet} öğrenci</span>
    </div>
  )
}
