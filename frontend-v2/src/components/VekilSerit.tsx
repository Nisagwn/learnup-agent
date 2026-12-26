import { NavLink } from 'react-router-dom'
import { Icon } from '../ui'
import { kapsamli } from '../lib/sinif-kapsam'
import { useSinif } from '../lib/sinif'

/**
 * VEKİL ŞERİDİ — yönetici bir öğretmenin sınıfında çalışırken (0025).
 *
 * ⚠️ İKİ İŞİ BİRDEN YAPAR ve ikisi de zorunlu:
 *
 * 1) UYARIR. Yöneticinin burada yazdığı her şey (ödev, öğrenci ekleme/çıkarma)
 *    denetim defterine "X öğretmeni adına" olarak işlenir. Bunu ekranda söylemeyen
 *    bir vekil modu, yöneticiye kendi panelindeymiş gibi hissettirir — ve sınıf
 *    ortalaması sebepsiz değişen öğretmen olan biteni asla öğrenemez.
 *
 * 2) GEZDİRİR. Üst navigasyon yöneticide Kule sekmelerini gösterir (nav.ts:
 *    NAV_YONETIM), sınıf sekmelerini DEĞİL. Bu şerit olmasaydı yönetici bir sınıfa
 *    girer ve ısı haritasına geçemezdi: ekran açılır, çıkış yolu yok.
 *
 * Kapsam URL'den taşınır (`kapsamli`) — her bağlantı ?ogretmenId'yi korur, yoksa
 * bir sonraki ekran 403 `ogretmen_secilmedi` alır.
 */
const SEKMELER: Array<{ to: string; label: string; end?: boolean }> = [
  { to: '/sinif', label: 'Sınıf', end: true },
  { to: '/sinif/isi', label: 'Isı Haritası' },
  { to: '/sinif/odev', label: 'Ödev Atölyesi' },
  { to: '/sinif/karsilastir', label: 'Karşılaştır' },
]

export function VekilSerit() {
  const { ozet } = useSinif()
  const ad = ozet?.ogretmen?.name ?? null

  return (
    <div className="vs">
      <nav className="vs-yol" aria-label="Bulunduğun yer">
        <NavLink to="/kule/siniflar" className="pn-geri"><Icon name="chevronLeft" size={16} color="currentColor" />Sınıflar</NavLink>
        <span aria-hidden>/</span>
        <b>{ad ?? 'Öğretmen'}</b>
      </nav>
      <p>Değişikliklerin {ad ? `${ad} adına` : 'öğretmenin adına'} kaydedilir ve denetim defterine yazılır.</p>
      <nav className="vs-sekme" aria-label="Sınıfın ekranları">
        {SEKMELER.map((s) => <NavLink key={s.to} to={kapsamli(s.to)} end={s.end}>{s.label}</NavLink>)}
      </nav>
    </div>
  )
}
