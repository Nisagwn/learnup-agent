import { Link } from 'react-router-dom'
import { useBahce } from '../components/bahce-oyun/durum'
import { VARSAYILAN_KARAKTER } from '../components/bahce-oyun/veri'
import './kapi.css'

/** Bilinmeyen adres. */
export function NotFound() {
  const kim = useBahce((s) => s.kayitli)
  return (
    <div className="kp kp-yok">
      <img src={`/dunya/koc/${kim ?? VARSAYILAN_KARAKTER}-dusun.webp?v=1`} alt="" />
      <div>
        <h1>Burada bir sayfa yok.</h1>
        <p>Bağlantı eskimiş ya da adres yanlış yazılmış olabilir.</p>
        <Link className="dugme" to="/">Ana sayfaya dön</Link>
      </div>
    </div>
  )
}
