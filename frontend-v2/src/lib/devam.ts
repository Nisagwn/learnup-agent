/*
 * YARIM KALAN SET: her cevaptan sonra yazılır. Bugün'deki "Yarım kalan teste dön" ve sayfa
 * yenileme buradan sürer. Sorular ve o ana kadarki sonuç birlikte saklanır; `idx` ilk
 * CEVAPLANMAMIŞ sorudur. (Soru doğru şıkkı taşımaz, saklamak güvenli.)
 */
import type { CozIlerleme, CozSpec, HavuzSoru } from './types'

const ANAHTAR = 'learnup.devam'

/** `yer`: gezinmenin anahtarı (location.key). Sayfa yenilenince aynı kalır. */
export function devamYaz(yer: string, spec: CozSpec, sorular: HavuzSoru[], biten: number, ilerleme: CozIlerleme): void {
  try {
    if (!sorular.length || biten <= 0) return
    if (biten >= sorular.length) { localStorage.removeItem(ANAHTAR); return }
    localStorage.setItem(ANAHTAR, JSON.stringify({
      yer, spec: { ...spec, startIndex: undefined, questions: sorular, ilerleme },
      idx: biten, toplam: sorular.length, zaman: Date.now(),
    }))
  } catch { /* kota dolabilir; devam kaydı kritik değil */ }
}

/** Bu gezinmede yarım kalan set varsa kaldığı yerden açılacak hâli. */
export function yarimKalan(yer: string): CozSpec | null {
  try {
    const d = JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null')
    return d?.yer === yer && d.spec?.questions?.length ? { ...d.spec, startIndex: d.idx } : null
  } catch { return null }
}
