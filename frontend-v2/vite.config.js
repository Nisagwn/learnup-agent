import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const dosyalar = (kok) => readdirSync(kok, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => join(x.parentPath, x.name)).sort()

/** dist içindeki metin ve modellerin .gz kopyası: nginx (gzip_static) hazır verir, istek başına sıkıştırmaz. */
const onSikistir = () => ({
  name: 'on-sikistir',
  apply: 'build',
  closeBundle() {
    for (const d of dosyalar(join(import.meta.dirname, 'dist'))) {
      if (!/\.(js|css|svg|json|bin|glb)$/.test(d)) continue
      const b = readFileSync(d)
      if (b.length > 1024) writeFileSync(d + '.gz', gzipSync(b, { level: 9 }))
    }
  },
})

/** public/bahce-oyun içeriğinin özeti: adreslere ?v= olarak eklenir, nginx o adresleri bir yıl önbellekte tutar. */
function varlikSurumu(kok = join(import.meta.dirname, 'public/bahce-oyun')) {
  const h = createHash('sha1')
  for (const d of dosyalar(kok)) h.update(d.slice(kok.length).replaceAll('\\', '/')).update(readFileSync(d))
  return h.digest('hex').slice(0, 10)
}

// frontend-v2 — YENİ arayüz. Eski `frontend/` ile aynı anda çalışabilsin diye port 5174.
// '/api' → learnup-brain (Bun, :8080) proxy'lenir → tarayıcı için same-origin, CORS derdi yok.
export default defineConfig({
  plugins: [react(), onSikistir()],
  define: { __VARLIK_SURUM__: JSON.stringify(varlikSurumu()) },
  build: {
    sourcemap: 'hidden', // haritalar üretilir ama sayfa onlara işaret etmez; nginx .map vermez
    // Sınırı aşan tek parça three.js: yalnız bahçe açılınca iner, sayfalar onu beklemez.
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        // Ağır kütüphaneler ayrı vendor chunk'larında: ana bundle küçülür, cache isabeti artar.
        // Atama tek FONKSİYONLA yapılır (aşağıdaki `name(id)`) — tarihçe ve NEDEN'ler:
        // · GOREV-005: atama Object değil FONKSİYON (Object formu vite 8/rolldown'da kırıktı).
        // · GOREV-030: `scheduler` react-dom↔fiber paylaşımı yüzünden vendor-three'ye hoist
        //   ediliyordu → kabuk 900 kB three'yi eager çekiyordu; açık atamayla sabitlendi.
        // · GOREV-033 (ÖLÇÜLDÜ, kanıt kartta): deprecated manualChunks-COMPAT, grup üyelerinin
        //   bağımlılıklarını ÖZYİNELEMELİ yakalıyor ve fonksiyonun dönüşünü eziyordu — react
        //   çekirdeği recharts'ın bağımlılığı diye vendor-charts'a, jsx-runtime react-markdown'ın
        //   bağımlılığı diye vendor-katex'e gidiyor, EAGER kabuk jsx için 390 kB katex + createRoot
        //   için 397 kB charts indiriyordu. manualChunks + advancedChunks birlikte verilince de
        //   manualChunks TAMAMEN yok sayılıyor (vendor split çöküyor). Bu yüzden AYNI atama
        //   fonksiyonu rolldown-native advancedChunks grubunun `name` fonksiyonu olarak taşındı:
        //   kapsam birebir; react ailesi artık küçük eager vendor-react'te. Object formuna DÖNME.
        codeSplitting: {
          groups: [
            // GRUP 1 — ÖNCELİKLİ (dizi sırası = öncelik): çekirdek react ailesi + ekosistem
            // şimleri tek küçük EAGER vendor'da. Ayrı ve ÖNDE olması şart: tek grupta
            // birleşince aşağıdaki grupların özyinelemeli bağımlılık yakalaması react'i
            // kendine çekiyor (ölçüldü — kanıt kartta).
            {
              name(id) {
                if (/node_modules[/\\](react|react-dom|scheduler|react-is|use-sync-external-store)[/\\]/.test(id)) return 'vendor-react'
                // EAGER kod ile lazy vendor'ların PAYLAŞTIĞI mikro yardımcılar. Grup 2'ye
                // yakalanırlarsa eager kabuk o vendor'ı ilk boyada indirir (ölçüldü: clsx
                // recharts'ın bağımlılığı diye vendor-charts'a gitti → eager cn 384 kB
                // charts'ı çekti). Küçük ortak chunk bu zinciri kırar.
                if (/node_modules[/\\]clsx[/\\]/.test(id)) return 'vendor-shared'
                return undefined
              },
            },
            // GRUP 2 — ağır kütüphane aileleri (üye bağımlılıkları grup semantiğiyle birlikte gelir:
            // d3/victory recharts'la, unified/micromark ailesi react-markdown'la aynı chunk'ta kalır).
            {
              name(id) {
                if (!id.includes('node_modules')) return undefined
                if (/node_modules[/\\](three|@react-three)[/\\]/.test(id)) return 'vendor-three'
                if (/node_modules[/\\](katex|react-markdown|remark-math|rehype-katex)[/\\]/.test(id)) return 'vendor-katex'
                if (/node_modules[/\\]recharts[/\\]/.test(id)) return 'vendor-charts'
                if (/node_modules[/\\]framer-motion[/\\]/.test(id)) return 'vendor-motion'
                return undefined
              },
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
})
