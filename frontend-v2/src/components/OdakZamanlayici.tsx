import { useEffect, useState } from 'react'

/**
 * Odak Zamanlayıcısı — FİDAN, FRONTEND-ONLY (backend ucu YOK; localStorage seans sayacı).
 * 25 dk odak seansı; çizgi dolar, tamamlanınca günün seans sayacı + odak süresi artar.
 * Bugün KPI'sı `bugunkuOdakDk()` ile bugünkü toplam odak dakikasını okur.
 */

const SEANS_SN = 25 * 60

function bugunKey(): string {
  return new Date().toLocaleDateString('en-CA')
}
function oku(anahtar: string): number {
  try { return Number(localStorage.getItem(anahtar)) || 0 } catch { return 0 }
}
function yaz(anahtar: string, deger: number) {
  try { localStorage.setItem(anahtar, String(deger)) } catch { /* localStorage kapalı olabilir */ }
}

/** Bugün biriken odak süresi (dakika) — Bugün ekranı "Çalışma Süresi" KPI'sı. */
export function bugunkuOdakDk(): number {
  return Math.floor(oku('learnup.odak.sn.' + bugunKey()) / 60)
}
/** Bugün tamamlanan odak seansı sayısı. */
export function bugunkuOdakSeans(): number {
  return oku('learnup.odak.seans.' + bugunKey())
}

export function OdakZamanlayici() {
  const [kalan, setKalan] = useState(SEANS_SN)
  const [calisiyor, setCalisiyor] = useState(false)
  const [seans, setSeans] = useState(() => bugunkuOdakSeans())

  // Saniye tik'i — çalışırken kalanı azalt + bugünkü odak saniyesini biriktir.
  useEffect(() => {
    if (!calisiyor) return
    const id = setInterval(() => {
      yaz('learnup.odak.sn.' + bugunKey(), oku('learnup.odak.sn.' + bugunKey()) + 1)
      setKalan((k) => Math.max(0, k - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [calisiyor])

  // Seans tamamlandı → sayaç + sıfırla (yan etki kalan===0'da, updater içinde değil).
  useEffect(() => {
    if (kalan !== 0) return
    yaz('learnup.odak.seans.' + bugunKey(), bugunkuOdakSeans() + 1)
    setSeans(bugunkuOdakSeans())
    setCalisiyor(false)
    setKalan(SEANS_SN)
  }, [kalan])

  const dk = String(Math.floor(kalan / 60)).padStart(2, '0')
  const sn = String(kalan % 60).padStart(2, '0')

  return (
    <div>
      <style>{`
        .oz-sure { font: 700 76px/1 Bricolage, Outfit, sans-serif; letter-spacing: -.03em; font-variant-numeric: tabular-nums; margin: 14px 0 8px; }
        .oz-cizgi { height: 5px; border-radius: 9px; background: color-mix(in srgb, currentColor 22%, transparent); overflow: hidden; margin-bottom: 18px; }
        .oz-cizgi i { display: block; height: 100%; background: currentColor; border-radius: 9px; transform-origin: 0 50%; }
      `}</style>
      <div className="oz-sure" role="timer">{dk}:{sn}</div>
      <div className="oz-cizgi" aria-hidden><i style={{ transform: `scaleX(${1 - kalan / SEANS_SN})` }} /></div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
        <button type="button" onClick={() => setCalisiyor((c) => !c)} className="bd-koyu">{calisiyor ? 'Duraklat' : 'Başlat'}</button>
        {kalan < SEANS_SN && <button type="button" onClick={() => { setCalisiyor(false); setKalan(SEANS_SN) }} className="bd-ikinci">Sıfırla</button>}
      </div>
      <p style={{ marginTop: 14 }}>{seans > 0 ? `Bugün ${seans} seans tamamladın.` : 'Bir seans 25 dakika sürer.'}</p>
    </div>
  )
}

export default OdakZamanlayici
