import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { apiGet } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { EYLEM_ADI, type AdminDenetimYaniti, type YonetimEylemi } from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { HataEkrani, Masa, PanoBas, sart } from '../../components/masa'
import '../../components/pano-ekran.css'
import { detayOzeti, tarihSaat } from '../../components/yonetim'

/**
 * DENETİM: yönetim işlemlerinin süzülebilen, değiştirilemeyen kaydı.
 */
const SAYFA = 50

/** Filtre menüsündeki gruplama — 20 eylemi düz liste yapmak seçilemez hâle getirirdi. */
const GRUPLAR: Array<{ baslik: string; eylemler: YonetimEylemi[] }> = [
  { baslik: 'Hesap', eylemler: ['hesap_olustur', 'rol_degis', 'ogretmen_onay', 'sinif_ata', 'profil_duzelt', 'sifre_sifirla', 'hesap_askiya', 'hesap_geri_al', 'basvuru_reddet'] },
  { baslik: 'Soru havuzu', eylemler: ['soru_dogrulama', 'soru_karantina', 'soru_etiket', 'uretim_tetik'] },
  { baslik: 'Sistem', eylemler: ['esik_degis', 'eval_tetik', 'onbellek_dus', 'gorev_yeniden', 'gorev_iptal'] },
  { baslik: 'Öğretmen adına', eylemler: ['ogretmen_adina_odev', 'ogretmen_adina_ogrenci'] },
]

export function Denetim() {
  const [eylem, setEylem] = useState<YonetimEylemi | ''>('')
  const [adminId, setAdminId] = useState('')
  const [baslangic, setBaslangic] = useState('')
  const [bitis, setBitis] = useState('')
  const [sayfa, setSayfa] = useState(0)

  const defter = useAsync<AdminDenetimYaniti>(
    () => apiGet('/admin/denetim', {
      limit: SAYFA,
      offset: sayfa * SAYFA,
      ...(eylem ? { eylem } : {}),
      ...(adminId ? { adminId } : {}),
      ...(baslangic ? { baslangic } : {}),
      ...(bitis ? { bitis } : {}),
    }).then((v: AdminDenetimYaniti) => (v?.defterYok ? v : sart('kayitlar')(v))),
    // ⚠️ İLKEL bağımlılıklar — nesne geçmek sonsuz refetch üretir (useAsync.ts:19).
    [eylem, adminId, baslangic, bitis, sayfa],
  )

  const filtreVar = Boolean(eylem || adminId || baslangic || bitis)
  const sifirla = (): void => {
    setEylem(''); setAdminId(''); setBaslangic(''); setBitis(''); setSayfa(0)
  }

  const d = defter.data
  const sayfaSayisi = useMemo(() => Math.max(1, Math.ceil((d?.total ?? 0) / SAYFA)), [d?.total])

  /**
   * CSV indir — YALNIZ GÖRÜNEN SAYFA. Bunu söylemek şart: "denetim kaydını dışa
   * aktardım" sanıp 50 satırla yetinen bir yönetici, olmayan bir tamlık varsayar.
   */
  const csvIndir = (): void => {
    if (!d?.kayitlar.length) return
    const kacis = (v: unknown): string => `"${String(v ?? '').replace(/"/g, '""')}"`
    const satirlar = [
      ['tarih', 'eylem', 'yonetici', 'hedef', 'hedefTur', 'ozet', 'detay'].join(','),
      ...d.kayitlar.map((k) => [
        kacis(k.createdAt),
        kacis(EYLEM_ADI[k.eylem] ?? k.eylem),
        kacis(k.adminAdi ?? k.adminId),
        kacis(k.hedefAdi ?? k.hedefId ?? ''),
        kacis(k.hedefTur ?? ''),
        kacis(detayOzeti(k) ?? ''),
        kacis(JSON.stringify(k.detay ?? {})),
      ].join(',')),
    ].join('\n')

    // BOM: Excel UTF-8'i BOM'suz açtığında Türkçe karakterler bozuluyor.
    const blob = new Blob([String.fromCharCode(0xfeff) + satirlar], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `denetim-sayfa-${sayfa + 1}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
    toast.success(`${d.kayitlar.length} kayıt indirildi (yalnız bu sayfa)`)
  }

  if (defter.loading && !d) return <PanoIskeleti sutun={1} />

  if (defter.error || !d) return <HataEkrani ne="Denetim defteri" hata={defter.error} yenile={defter.reload} />
  const kayitlar = d.kayitlar ?? []

  return (
    <Sayfa>
      <PanoBas
        baslik={d.defterYok ? 'İşlemler kaydedilmiyor.' : filtreVar || d.total == null ? 'Denetim defteri' : d.total ? `${d.total.toLocaleString('tr-TR')} işlem kayıtlı.` : 'Henüz kayıt yok.'}
        soz="Yöneticilerin yaptığı her işin kaydı. Satırlar değiştirilemez ve silinemez."
        resim="streak_3"
      />
      <Masa>
        {d.defterYok ? (
          <section className="pn-kart">
            <p className="pn-uyari">Denetim defteri henüz kurulmamış. Bu, hiç işlem yapılmadı demek değil: rol değişimleri, askılar ve havuz müdahaleleri yapılıyor ama izi kalmıyor. Yazılım ekibine haber ver.</p>
          </section>
        ) : (
          <section className="pn-kart" aria-label="Kayıtlar">
            <div className="dn-suz">
              <label className="pn-alan"><span>İşlem</span>
                <select value={eylem} onChange={(e) => { setEylem(e.target.value as YonetimEylemi | ''); setSayfa(0) }}>
                  <option value="">Hepsi</option>
                  {GRUPLAR.map((g) => <optgroup key={g.baslik} label={g.baslik}>{g.eylemler.map((ey) => <option key={ey} value={ey}>{EYLEM_ADI[ey]}</option>)}</optgroup>)}
                </select>
              </label>
              <label className="pn-alan"><span>Yönetici</span>
                <select value={adminId} onChange={(e) => { setAdminId(e.target.value); setSayfa(0) }}>
                  <option value="">Hepsi</option>
                  {(d.yoneticiler ?? []).map((y) => <option key={y.id} value={y.id}>{y.ad ?? 'İsimsiz yönetici'}</option>)}
                </select>
              </label>
              <label className="pn-alan"><span>Başlangıç</span><input type="date" value={baslangic} max={bitis || undefined} onChange={(e) => { setBaslangic(e.target.value); setSayfa(0) }} /></label>
              <label className="pn-alan"><span>Bitiş</span><input type="date" value={bitis} min={baslangic || undefined} onChange={(e) => { setBitis(e.target.value); setSayfa(0) }} /></label>
            </div>

            <div className="pn-kbas mt-5">
              <span>{filtreVar && d.total != null ? `${d.total} kayıt uyuyor` : ''}</span>
              {/* Yalnız görünen sayfa iner; adı bunu söyler, kimse tamamını aldığını sanmasın. */}
              <button type="button" className="pn-yazi" disabled={!kayitlar.length} onClick={csvIndir}>Bu sayfayı indir (CSV)</button>
            </div>

            {!kayitlar.length ? (
              <div className="pn-bos">
                <p>{filtreVar ? 'Buna uyan kayıt yok.' : 'Henüz bir işlem yapılmadı. İlk işlemle birlikte kayıtlar burada birikir.'}</p>
                {filtreVar && <button type="button" className="pn-btn" onClick={sifirla}>Süzgeci temizle</button>}
              </div>
            ) : (
              <div className="pn-kay" aria-busy={defter.loading}>
                <table className="pn-tablo" style={{ minWidth: 720 }}>
                  <thead><tr>{['Zaman', 'İşlem', 'Kime ya da neye', 'Ayrıntı', 'Yönetici'].map((b) => <th key={b} scope="col">{b}</th>)}</tr></thead>
                  <tbody>
                    {kayitlar.map((k) => (
                      <tr key={k.id}>
                        <td className="whitespace-nowrap">{tarihSaat(k.createdAt) ?? 'bilinmiyor'}</td>
                        <td><b>{EYLEM_ADI[k.eylem] ?? k.eylem}</b></td>
                        <td>{k.hedefAdi ?? (k.hedefTur === 'sistem' ? 'sistem' : 'adı bilinmiyor')}</td>
                        <td>{detayOzeti(k)}</td>
                        <td>{k.adminAdi ?? 'yönetici'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {sayfaSayisi > 1 && (
              <nav className="pn-sayfa" aria-label="Kayıt sayfaları">
                <button type="button" className="pn-btn" disabled={sayfa === 0} onClick={() => setSayfa((s) => Math.max(0, s - 1))}>Önceki</button>
                <span>{sayfaSayisi} sayfadan {sayfa + 1}.</span>
                <button type="button" className="pn-btn" disabled={sayfa + 1 >= sayfaSayisi} onClick={() => setSayfa((s) => s + 1)}>Sonraki</button>
              </nav>
            )}
          </section>
        )}
      </Masa>
    </Sayfa>
  )
}
