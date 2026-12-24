import { Link } from 'react-router-dom'
import { kayitliKarakter } from '../components/bahce-oyun/durum'
import './kapi.css'

/** Bilinmeyen adres. */
export function NotFound() {
  return (
    <div className="kp kp-yok">
      <img src={`/dunya/koc/${kayitliKarakter() ?? 'ranger'}-dusun.webp?v=1`} alt="" />
      <div>
        <h1>Burada bir sayfa yok.</h1>
        <p>Bağlantı eskimiş ya da adres yanlış yazılmış olabilir.</p>
        <Link className="kp-dugme" to="/">Ana sayfaya dön</Link>
      </div>
    </div>
  )
}
