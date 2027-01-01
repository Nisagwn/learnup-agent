import { gorsel } from './gorsel'

/**
 * Coin harcanınca bakiyeden karaktere, kazanılınca karakterden bakiyeye birkaç sikke uçar.
 * Yalnız görüntüdür; bakiyeyi sunucu yanıtı değiştirir.
 */
export function coinUcur(bakiye: HTMLElement | null | undefined, yon: 'harca' | 'kazan') {
  const kap = bakiye?.closest<HTMLElement>('.bo-kap'), simge = bakiye?.querySelector('img')
  if (!kap || !simge || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const k = kap.getBoundingClientRect(), b = simge.getBoundingClientRect()
  const ust = { x: b.left - k.left + b.width / 2, y: b.top - k.top + b.height / 2 }, kisi = { x: k.width / 2, y: k.height * 0.56 }
  const [a, c] = yon === 'harca' ? [ust, kisi] : [kisi, ust]
  for (let i = 0; i < 5; i++) {
    const s = document.createElement('img')
    s.src = gorsel('sikke'); s.alt = ''; s.className = 'bo-ucan-sikke'
    kap.append(s)
    const yer = (x: number, y: number, o: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${o})`
    const orta = { x: (a.x + c.x) / 2 + (i - 2) * 26, y: Math.min(a.y, c.y) + Math.abs(a.y - c.y) * 0.3 - 30 }
    s.animate([
      { transform: yer(a.x, a.y, 0.5), opacity: 0 },
      { transform: yer(a.x + (i - 2) * 8, a.y, 1), opacity: 1, offset: 0.12 },
      { transform: yer(orta.x, orta.y, 1), opacity: 1, offset: 0.55 },
      { transform: yer(c.x, c.y, 0.45), opacity: 0 },
    ], { duration: 720, delay: i * 65, easing: 'ease-in-out', fill: 'both' }).finished.catch(() => {}).finally(() => s.remove())
  }
}
