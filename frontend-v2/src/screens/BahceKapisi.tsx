import { lazy, Suspense, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { bahceOzetiYenile, useBahceOzeti } from '../lib/bahceOzet'
import { webglVarMi } from '../lib/webgl'
import { NAV_H } from '../lib/layout'

const Bahce = lazy(() => import('./Bahce').then((m) => ({ default: m.Bahce })))
const BahceOyun = lazy(() => import('./BahceOyun').then((m) => ({ default: m.BahceOyun })))

/** Menüde Bahçem'in üstüne gelince/dokununca: oyunun kodu ve modelleri tıklamadan inmeye başlar. */
export const bahceOnYukle = () => { if (webglVarMi()) { void import('./BahceOyun').catch(() => {}); void import('../components/bahce-oyun/OyunTuvali').catch(() => {}) } }

// Oyunun ilk gökyüzü rengi: açılışta açık renkli sayfa bir an görünüp kaybolmasın.
const Bekle = () => <div className="grid place-items-center" role="status" style={{ minHeight: `calc(100dvh - ${NAV_H}px)`, background: '#1b4a52', color: '#fff6e6' }}>Bahçen açılıyor…</div>

/**
 * /bahce — oyun yayındaysa oyun, değilse eski Bahçem. Karar sunucuda (BAHCE_OYUNU);
 * 3B çizemeyen cihaz da eski sayfada kalır (orada düz görünüm yedeği var).
 */
export function BahceKapisi() {
  const ozet = useBahceOzeti()
  // oyundan çıkınca menüdeki sayı güncellensin
  useEffect(() => () => bahceOzetiYenile(), [])
  if (!ozet) return <Bekle />
  return <Suspense fallback={<Bekle />}>{ozet.acik && webglVarMi() ? <BahceOyun kaynak="bahcem" /> : <Bahce />}</Suspense>
}

/** /bahce/:kod — arkadaşın paylaştığı bahçe, salt okunur. */
export function BahceZiyareti() {
  const { kod = '' } = useParams()
  const git = useNavigate()
  return <Suspense fallback={<Bekle />}><BahceOyun key={kod} kaynak="ziyaret" kod={kod} onDon={() => git('/bahce')} /></Suspense>
}
