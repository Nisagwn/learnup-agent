/**
 * Kalıplardan soru dosyası yazar: data/kalip-sorulari.json. Model çağırmaz, veritabanına YAZMAZ;
 * havuza almak ayrı ve onaylı bir adımdır.   bun src/scripts/kalip-soru-yaz.ts [kalıp başına adet]
 */
import { FEN } from '../soru-kalip/fen.js'
import { MATEMATIK } from '../soru-kalip/matematik.js'
import { setKur } from '../soru-kalip/motor.js'

const sorular = setKur([...MATEMATIK, ...FEN], Number(process.argv[2] ?? 6), 2026)
await Bun.write(new URL('../../data/kalip-sorulari.json', import.meta.url), JSON.stringify(sorular, null, 1) + '\n')
const harf: Record<string, number> = {}
for (const s of sorular) harf[s.dogru] = (harf[s.dogru] ?? 0) + 1
console.log(`${sorular.length} soru, ${new Set(sorular.map((s) => s.konu)).size} konu`, harf)
