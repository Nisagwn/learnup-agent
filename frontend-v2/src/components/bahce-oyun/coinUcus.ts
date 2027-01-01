import { gorsel } from './gorsel'
import { oyuncuKonum } from './kamera'
import { coinSesi, sikkeSesi } from './sesler'
import { savur } from './tanecik'

const SIKKE = 7
const azHareket = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Coin harcanınca bakiyeden karaktere, kazanılınca karakterden bakiyeye birkaç sikke uçar; sesi de buradadır.
 * Yalnız görüntüdür; bakiyeyi sunucu yanıtı değiştirir. `miktar` kazanılan coin: bakiyenin yanında "+10" diye yükselir.
 */
export function coinUcur(bakiye: HTMLElement | null | undefined, yon: 'harca' | 'kazan', miktar = 0) {
  const kap = bakiye?.closest<HTMLElement>('.bo-kap'), simge = bakiye?.querySelector('img')
  if (!kap || !simge || azHareket()) { coinSesi(); return }
  const k = kap.getBoundingClientRect(), b = simge.getBoundingClientRect()
  const ust = { x: b.left - k.left + b.width / 2, y: b.top - k.top + b.height / 2 }, kisi = { x: k.width / 2, y: k.height * 0.56 }
  const kazan = yon === 'kazan', [a, c] = kazan ? [kisi, ust] : [ust, kisi]
  const parla = (adet: number, gec = 0) => savur({ tur: 'isilti', x: oyuncuKonum.x, y: oyuncuKonum.y + 0.9, z: oyuncuKonum.z, adet, yaricap: 0.3, renkler: ['#ffd65e', '#fff3c4'], boy: 0.24, omur: 0.9, disari: 1.1, yukari: 1.9, agirlik: 2.6, gec })
  if (kazan) parla(22); else { coinSesi(); parla(10, 0.75) }
  const ekle = (sinif: string) => { const s = document.createElement('span'); s.className = sinif; s.setAttribute('aria-hidden', 'true'); kap.append(s); return s }
  for (let i = 0; i < SIKKE; i++) {
    const s = ekle('bo-ucan-sikke'), ic = document.createElement('img')
    ic.src = gorsel('sikke'); ic.alt = ''; s.append(ic)
    const yan = i - (SIKKE - 1) / 2, yer = (x: number, y: number, o: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${o})`
    // kazanırken önce havaya saçılır, sonra hepsi bakiyeye akar
    const sac = { x: a.x + yan * (kazan ? 30 : 9), y: a.y + (kazan ? -70 - 34 * Math.cos(yan * 0.8) : 14) }
    const sure = kazan ? 900 : 720, gec = i * (kazan ? 70 : 55)
    ic.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${i % 2 ? 720 : -720}deg)` }], { duration: sure, delay: gec, easing: 'linear' })
    s.animate([
      { transform: yer(a.x, a.y, 0.4), opacity: 0, easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' },
      { transform: yer(sac.x, sac.y, 1.1), opacity: 1, offset: 0.38, easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)' },
      { transform: yer(c.x, c.y, 0.6), opacity: 1, offset: 0.97 },
      { transform: yer(c.x, c.y, 0.5), opacity: 0 },
    ], { duration: sure, delay: gec, fill: 'both' }).finished.then(() => {
      if (!kazan) return
      sikkeSesi(i)
      simge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 190, easing: 'ease-out' })
    }).catch(() => {}).finally(() => s.remove())
  }
  if (!miktar) return
  const y = ekle('bo-coin-arti')
  y.textContent = `+${miktar}`
  // tahtanın sağında durur, kovayı örtmez
  y.style.left = `${(bakiye!.closest('.bo-bakiye') ?? bakiye!).getBoundingClientRect().right - k.left + 10}px`; y.style.top = `${ust.y - 12}px`
  y.animate([
    { transform: 'translateY(12px) scale(0.6)', opacity: 0 }, { transform: 'translateY(0) scale(1.15)', opacity: 1, offset: 0.2 },
    { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.75 }, { transform: 'translateY(-14px) scale(1)', opacity: 0 },
  ], { duration: 1500, delay: 850, fill: 'both', easing: 'ease-out' }).finished.catch(() => {}).finally(() => y.remove())
}
