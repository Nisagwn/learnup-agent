import { toast } from 'sonner'
import { apiGet, apiPost } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import type {
  AdminEvalYaniti, AdminGorevlerYaniti, AdminHavuzYaniti, GorevYenidenYanit,
} from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { AjanSagligi, EvalTrendi } from '../../components/kule'
import { Bolum, HataEkrani, Masa, PanoBas, Say } from '../../components/masa'
import '../../components/pano-ekran.css'

/**
 * YÖNETİM: sistemin durumu tek bakışta. Sayılar üç uçtan gelir (/admin/havuz, /admin/eval,
 * /admin/gorevler); biri gelmezse yalnız onun bölümü "gelmedi" der, ölçülmeyen 0 yazılmaz.
 */
export function Kule() {
  const havuz = useAsync<AdminHavuzYaniti>(() => apiGet('/admin/havuz'), [])
  const ev = useAsync<AdminEvalYaniti>(() => apiGet('/admin/eval'), [])
  const gorev = useAsync<AdminGorevlerYaniti>(() => apiGet('/admin/gorevler'), [])

  /**
   * Takılan/başarısız görevi kuyruğa geri koy.
   *
   * ⚠️ Sunucu `attempts`'i sıfırlıyor — yoksa bekçi (attempts >= 3) görevi 5 dakika
   * içinde sessizce FAILED'a geri çevirirdi. `akisaItildi: false` ise görev
   * kaybolmaz ama HEMEN de başlamaz; bunu yazmak, yöneticinin "çalışmadı" sanıp
   * arka arkaya tıklamasını engelliyor.
   */
  const gorevYeniden = async (id: string): Promise<void> => {
    try {
      const y: GorevYenidenYanit = await apiPost(`/admin/gorev/${id}/yeniden`, {})
      toast.success(
        y.akisaItildi
          ? 'İş yeniden sıraya alındı.'
          : 'İş sıraya alındı, en geç 5 dakika içinde başlar.',
        { duration: y.akisaItildi ? 4000 : 8000 },
      )
      if (!y.denetimYazildi) {
        toast.warning('İşlem tamam ama denetim defterine yazılamadı.', { duration: 9000 })
      }
      gorev.reload()
    } catch (e: any) {
      toast.error(e?.message ?? 'Görev yeniden kuyruklanamadı', { duration: 7000 })
    }
  }

  if (havuz.loading && gorev.loading && ev.loading) return <PanoIskeleti sutun={2} />
  if (havuz.error && gorev.error && ev.error) return <HataEkrani ne="Sistem verisi" hata={havuz.error} yenile={() => { havuz.reload(); ev.reload(); gorev.reload() }} />

  const h = havuz.data
  const topla = (x?: number, y?: number) => (x == null || y == null ? null : x + y)
  const toplamHavuz = topla(h?.ai?.toplam, h?.osym?.toplam)
  const dogrulanmis = topla(h?.ai?.verified, h?.osym?.verified)
  const oran = toplamHavuz && dogrulanmis != null ? dogrulanmis / toplamHavuz : null
  const kapsama = h?.kapsama

  const saglikIyi = gorev.data?.saglik === 'iyi'
  const yasSaat = ev.data?.sonKosumYasiSaat ?? null
  const durumMetin = ev.loading ? '' : ev.error || ev.data?.sonuncu === undefined ? 'Kalite ölçümü gelmedi' : ev.data.sonuncu === null ? 'Kalite hiç ölçülmedi' : yasSaat == null ? '' : `Kalite ${Math.round(yasSaat)} saat önce ölçüldü`

  // Başlık durumu söyler; ölçülmeyen şeye "iyi" denmez.
  const takilan = gorev.data?.takilanlar?.length ?? 0
  const baslik = !gorev.data?.saglik ? 'Yönetim' : takilan > 0 ? `${takilan} iş takılmış.` : saglikIyi ? 'Her şey çalışıyor.' : 'Bakman gereken bir şey var.'

  // ── Şık sızıntısı: değer + DELTA (ters ölçüt: ▲ = kötü). Delta gerçek trendden
  // türetilir; iki ölçüm yoksa gösterilmez (uydurma yön çizilmez). ──
  const sizSon = ev.data?.sonuncu?.ai?.sizintiOrani ?? null
  const sizNokta = (ev.data?.trend ?? [])
    .filter((t) => t.ai?.sizintiOrani != null)
    .map((t) => ({ tarih: t.tarih, v: Math.round((t.ai.sizintiOrani as number) * 100) }))
    .sort((a, b) => String(a.tarih).localeCompare(String(b.tarih)))
  const sizDelta = sizNokta.length >= 2 ? sizNokta[sizNokta.length - 1].v - sizNokta[sizNokta.length - 2].v : null

  return (
    <Sayfa>
      <PanoBas baslik={baslik} soz="Soru havuzu, kalite ölçümleri ve arka plandaki işler." yan={durumMetin && <span>{durumMetin}</span>} resim="streak_30" />
      <Masa>
        <Bolum ne="Soru havuzunun sayıları" gerek={[havuz.loading || (h?.ai ?? h?.osym ?? h?.kapsama)]} hata={havuz.error} yenile={havuz.reload}>{() => (
          <div className="pn-serit">
            <div className="pn-stat">
              <div className="etiket">Doğrulanan soru</div>
              <div className="deger">{toplamHavuz === 0 ? <span className="pn-yok">soru yok</span> : <Say v={oran == null ? null : Math.round(oran * 100)} on="%" />}</div>
              {!!dogrulanmis && <div className="alt">{dogrulanmis.toLocaleString('tr-TR')} soru kontrolden geçti</div>}
            </div>
            <div className="pn-stat">
              <div className="etiket">Havuzdaki soru</div>
              <div className="deger"><Say v={toplamHavuz} /></div>
              {/* Çıkmış soru sayısını yalnız yönetici görür; öğrenciye ve öğretmene yayınlanmaz. */}
              {toplamHavuz != null && <div className="alt">{h?.osym.toplam} çıkmış, {h?.ai.toplam} üretilen</div>}
            </div>
            <div className="pn-stat">
              <div className="etiket">Sorusu olan konu</div>
              <div className="deger"><Say v={kapsama?.kapsamaOrani == null ? null : Math.round(kapsama.kapsamaOrani * 100)} on="%" /></div>
              {kapsama?.kazanimToplam != null && <div className="alt">{kapsama.kazanimToplam} konudan {kapsama.herhangiKapsanan} tanesi</div>}
            </div>
            <div className="pn-stat">
              <div className="etiket">Uzunluğundan belli olan şık</div>
              <div className="deger">
                {sizSon != null ? <Say v={Math.round(sizSon * 100)} on="%" /> : <span className="pn-yok">{ev.data?.sonuncu === null ? 'ölçülmedi' : ev.loading ? '' : 'gelmedi'}</span>}
              </div>
              {/* Ters ölçüt: yükselirse kötü. Yön sözle yazılır. */}
              {sizDelta != null && sizDelta !== 0 && <div className={sizDelta > 0 ? 'alt uyari' : 'alt'}>önceki ölçümden {Math.abs(sizDelta)} puan {sizDelta > 0 ? 'yüksek, kötüleşti' : 'düşük, iyileşti'}</div>}
            </div>
          </div>
        )}</Bolum>

        <div className="pn-iki">
          <div>
            <Bolum ne="Kalite ölçümleri" gerek={[ev.loading || ev.data?.trend]} hata={ev.error} yenile={ev.reload}>{() => (
              ev.data ? <EvalTrendi trend={ev.data.trend} uyari={ev.data.uyari} /> : <Bekler />
            )}</Bolum>
          </div>
          <div>
            <Bolum ne="Arka plan işleri" gerek={[gorev.loading || (gorev.data?.durum && gorev.data.takilanlar && gorev.data.sonHatalar)]} hata={gorev.error} yenile={gorev.reload}>{() => (
              gorev.data ? <AjanSagligi veri={gorev.data} onYeniden={gorevYeniden} /> : <Bekler />
            )}</Bolum>
          </div>
        </div>
      </Masa>
    </Sayfa>
  )
}

const Bekler = () => <section className="pn-kart"><div className="pn-iskelet h-40" /></section>
