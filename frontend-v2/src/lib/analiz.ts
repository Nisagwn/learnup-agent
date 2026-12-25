/* ANALİZ HESABI: ekranda yazan sayılarla aynı şeyi söyler (doğru / çözülen), gizli puan kullanmaz. */
import type { RontgenNode } from './types'
import { dersAnahtar } from './format'

/** Bundan az soruyla bir konuya "zor" ya da "iyi" denmez: bir soruluk tahmin yanıltır. */
export const YETERLI = 3
export type Durum = 'az' | 'zor' | 'orta' | 'iyi'

export const durum = (n: { attempts: number; correct: number }): Durum => {
  if (n.attempts < YETERLI) return 'az'
  const o = n.correct / n.attempts
  return o < 0.5 ? 'zor' : o < 0.8 ? 'orta' : 'iyi'
}

export interface AnalizDersi { key: string; ad: string; nodes: RontgenNode[]; attempts: number; correct: number }

/** Ders toplamları, en çok çözülenden aza. */
export function dersleriKur(nodes: RontgenNode[]): AnalizDersi[] {
  const m = new Map<string, AnalizDersi>()
  for (const n of nodes) {
    if (!n.attempts) continue
    const key = dersAnahtar(n.subject), d = m.get(key) ?? { key, ad: n.subject, nodes: [], attempts: 0, correct: 0 }
    d.nodes.push(n); d.attempts += n.attempts; d.correct += n.correct
    m.set(key, d)
  }
  return [...m.values()].sort((a, b) => b.attempts - a.attempts || a.ad.localeCompare(b.ad, 'tr'))
}

const oran = (n: RontgenNode) => n.correct / n.attempts
/** Sıradaki konu: önce en çok zorlanan, yoksa yarım kalan, o da yoksa az çözülen. `var`: sorusu hazır mı? */
export function siradakiKonu(nodes: RontgenNode[], varMi: (id: number) => boolean): RontgenNode | null {
  const sira: Durum[] = ['zor', 'orta', 'az', 'iyi']
  return nodes.filter((n) => n.attempts > 0)
    .sort((a, b) => +varMi(b.kazanimId) - +varMi(a.kazanimId) || sira.indexOf(durum(a)) - sira.indexOf(durum(b)) || oran(a) - oran(b) || b.attempts - a.attempts)[0] ?? null
}

/** Türkçe bulunma eki: "Matematik’te", "Kimya’da". */
export function bulunma(ad: string): string {
  const unlu = ad.toLocaleLowerCase('tr-TR').match(/[aıoueiöü]/g)?.pop() ?? 'e'
  return `${ad}’${/[fstkçşhp]$/i.test(ad) ? 't' : 'd'}${'aıou'.includes(unlu) ? 'a' : 'e'}`
}
