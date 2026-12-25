import { useEffect, useState } from 'react'

/**
 * Odak zamanlayıcısı: 25 dakikalık seans, yalnız bu cihazda tutulur (sunucu ucu yok).
 * Görünüşü bugun.css'te (.oz-*).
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

/** Bugün biriken odak süresi (dakika). */
export function bugunkuOdakDk(): number {
  return Math.floor(oku('learnup.odak.sn.' + bugunKey()) / 60)
}
/** Bugün tamamlanan odak seansı sayısı. */
export function bugunkuOdakSeans(): number {
  return oku('learnup.odak.seans.' + bugunKey())
}

/**
 * Süren seans. `son`: sayılan son an (ms); duruyorsa null. Süre saatten hesaplanır, tık sayısından değil:
 * arka plandaki sekmede tarayıcı saniye saymayı yavaşlatır, öğrenci soru çözmeye geçince de bileşen kalkar.
 */
interface Seans { kalan: number; son: number | null }
const ANAHTAR = 'learnup.odak.suren'
const BOS: Seans = { kalan: SEANS_SN, son: null }

function seansOku(): Seans {
  try {
    const s = JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null') as Seans | null
    if (!s || !(s.kalan > 0 && s.kalan <= SEANS_SN)) return BOS
    // Seans çoktan bitmiş olmalıydı (sekme kapatılıp unutuldu): o süre çalışılmış sayılmaz.
    if (s.son != null && Date.now() - s.son > 2 * SEANS_SN * 1000) return BOS
    return s
  } catch { return BOS }
}
function seansYaz(s: Seans) {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(s)) } catch { /* localStorage kapalı olabilir */ }
}

export function OdakZamanlayici() {
  const [s, setS] = useState(seansOku)
  const [bitti, setBitti] = useState(false)
  const calisiyor = s.son != null
  const kur = (y: Seans) => { seansYaz(y); setS(y) }

  // Geçen saniyeleri say; süre dolduysa seansı günün sayacına ekle.
  useEffect(() => {
    if (s.son == null) return
    const son = s.son
    const say = () => {
      const gecen = Math.min(s.kalan, Math.floor((Date.now() - son) / 1000))
      if (gecen < 1) return
      yaz('learnup.odak.sn.' + bugunKey(), oku('learnup.odak.sn.' + bugunKey()) + gecen)
      if (gecen < s.kalan) { kur({ kalan: s.kalan - gecen, son: son + gecen * 1000 }); return }
      yaz('learnup.odak.seans.' + bugunKey(), bugunkuOdakSeans() + 1)
      setBitti(true)
      kur(BOS)
    }
    const id = setInterval(say, 250)
    return () => clearInterval(id)
  }, [s])

  const dk = String(Math.floor(s.kalan / 60)).padStart(2, '0')
  const sn = String(s.kalan % 60).padStart(2, '0')
  const seans = bugunkuOdakSeans(), toplam = bugunkuOdakDk()

  return (
    <div>
      <div className="oz-sure" role="timer" aria-label={`Kalan süre ${dk} dakika ${sn} saniye`}>{dk}:{sn}</div>
      <div className="oz-cizgi" aria-hidden><i style={{ transform: `scaleX(${1 - s.kalan / SEANS_SN})` }} /></div>
      <div className="oz-eylem">
        <button type="button" className="bd-tahta" onClick={() => { setBitti(false); kur({ kalan: s.kalan, son: calisiyor ? null : Date.now() }) }}>
          {calisiyor ? 'Duraklat' : s.kalan < SEANS_SN ? 'Sürdür' : 'Başlat'}
        </button>
        {s.kalan < SEANS_SN && <button type="button" onClick={() => kur(BOS)} className="yazi-dugme">Sıfırla</button>}
      </div>
      <p>
        <span role="status">{bitti ? 'Seans bitti. Kısa bir mola ver.' : ''}</span>
        {bitti ? '' : seans > 0 ? `Bugün ${seans} seans tamamladın, ${toplam} dakika odaklandın.`
          : toplam > 0 ? `Bugün ${toplam} dakika odaklandın.` : 'Bir seans 25 dakika sürer.'}
      </p>
    </div>
  )
}

export default OdakZamanlayici
