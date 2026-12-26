import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSinif } from '../../lib/sinif'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { HataEkrani, Masa, PanoBas } from '../../components/masa'
import '../../components/pano-ekran.css'
import { useSinifNav } from '../../lib/sinif-kapsam'
import {
  KarsilastirmaIzgarasi, OgrenciSecici, SonAktiflikSeridi,
} from '../../components/sinif'

const EN_FAZLA = 4

/**
 * ÖĞRENCİ KARŞILAŞTIRMA. Seçim adreste durur (?ogrenci=a,b,c): yenilemeye, paylaşmaya ve geri
 * tuşuna dayanır. Ölçek satır başınadır; sınıf ortalaması bütün listeden hesaplanır.
 */
export function Karsilastir() {
  const { roster, loading, error, reload } = useSinif()
  const nav = useSinifNav()
  const [params, setParams] = useSearchParams()

  /**
   * ⚠️ TEKİLLEŞTİRME ŞART. Adres elle de kurulabiliyor (`?ogrenci=a,a`) ve o hâlde aynı
   * öğrenci iki özdeş sütun olarak çiziliyordu — üstelik React `key`'leri de yineleniyordu.
   * `Set` hem sütunu hem uyarıyı kapatır; dilim tekilleştirmeden SONRA alınır ki
   * "4 seçili" tavanı yinelenenlerle dolmasın.
   */
  const secili = useMemo(
    () => [...new Set((params.get('ogrenci') ?? '').split(',').filter(Boolean))].slice(0, EN_FAZLA),
    [params],
  )

  const ayarla = (ids: string[]): void => {
    const p = new URLSearchParams(params)
    if (ids.length) p.set('ogrenci', ids.join(','))
    else p.delete('ogrenci')
    // replace: filtre kurcalamak geçmişi doldurmasın.
    setParams(p, { replace: true })
  }

  const secilenler = useMemo(
    () => secili.map((id) => roster.find((o) => o.studentId === id)).filter((o): o is NonNullable<typeof o> => !!o),
    [secili, roster],
  )

  if (loading && !roster.length) return <PanoIskeleti sutun={1} />
  if (error && !roster.length) return <HataEkrani ne="Öğrenciler" hata={error} yenile={reload} />

  const az = secilenler.length < 2
  return (
    <Sayfa>
      <PanoBas
        baslik={az ? 'Kimi karşılaştıralım?' : secilenler.map((o) => (o.name ?? 'İsimsiz').split(' ')[0]).join(secilenler.length === 2 ? ' ve ' : ', ')}
        soz="Öğrencileri aynı ölçütlerle yan yana gör."
        yan={roster.length >= 2 && <span>{secilenler.length} seçili, en fazla {EN_FAZLA}</span>}
        resim="level_5"
      />
      <Masa>
        {roster.length < 2 ? (
          <section className="pn-kart pn-bos">
            <b>{roster.length ? 'Karşılaştırmak için en az iki öğrenci gerek' : 'Sınıfında henüz öğrenci yok'}</b>
            <p>Sınıf kodunu paylaş, öğrencilerin katıldıkça burada seçebilirsin.</p>
            <button type="button" className="dugme az" onClick={() => nav('/sinif')}>Sınıf koduna git</button>
          </section>
        ) : (
          <>
            <section className="pn-kart" aria-label="Öğrenci seçimi">
              <div className="pn-kbas">
                <h2>{az ? 'En az iki öğrenci seç' : 'Öğrenciler'}</h2>
                {secili.length > 0 && <button type="button" className="pn-yazi" onClick={() => ayarla([])}>Seçimi temizle</button>}
              </div>
              <OgrenciSecici ogrenciler={roster} secili={secili} enFazla={EN_FAZLA} onDegis={ayarla} />
            </section>
            {!az && (
              <>
                {/* Sınıf ortalaması seçilenlerden değil bütün sınıftan hesaplanır. */}
                <KarsilastirmaIzgarasi ogrenciler={secilenler} sinifOrtalama={roster} />
                <SonAktiflikSeridi ogrenciler={secilenler} />
              </>
            )}
          </>
        )}
      </Masa>
    </Sayfa>
  )
}
