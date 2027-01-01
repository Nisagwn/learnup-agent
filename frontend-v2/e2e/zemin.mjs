/*
 * Bahçe — havada duran nesne testi.  Çalıştır: bun run test:zemin
 * Gerçek sahneyi açar; her ağaç, çalı, kaya, çit ve süsün dibini ekranda çizilen zeminle karşılaştırır.
 * Ortam: CHROME=<yol> başka Chrome, EKRAN=<klasör> bahçenin içinden sekiz yöne bakan görüntüler.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

Object.assign(process.env, { VITE_SUPABASE_URL: 'https://ornek.supabase.co', VITE_SUPABASE_ANON_KEY: 'ornek' })
const sunucu = await createServer({ server: { port: 5198, host: '127.0.0.1' }, logLevel: 'error' })
let tarayici
try {
  await sunucu.listen()
  tarayici = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: process.env.EKRAN ? ['--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
  })
  const c = await tarayici.newContext({ viewport: process.env.EKRAN ? { width: 1280, height: 720 } : { width: 200, height: 200 } })
  // Zengin kademe bütün çim ve ağaçları çizer: ötekiler bunun alt kümesidir
  await c.addInitScript(() => { for (const [a, v] of Object.entries({ bahcem_karakter: 'ranger', bahce_turu: '1', bahce_saat: 'ogle', bahce_mevsim: 'yaz', 'learnup.ses': 'kapali', bahce_kademe: 'zengin' })) localStorage.setItem(a, v) })
  const s = await c.newPage()
  s.setDefaultTimeout(120_000)
  await s.route('**/api/v1/**', (r) => r.abort())
  await s.route(/accounts\.google|fonts\.g|ornek\.supabase/, (r) => r.abort())
  await s.goto(`${sunucu.resolvedUrls.local[0]}e2e/oyun.html?yol=/bahce-oyun`)
  await s.waitForFunction(() => !document.querySelector('.bo-yukle') && globalThis.bahceOyuncu?.current?.group && globalThis.bahceSahne)
  const r = await s.evaluate(async () => (await import('/e2e/zemin-olc.js')).havadakiler(bahceSahne))
  console.log(`${r.parca} parça, ${r.govde} gövde ölçüldü`)
  assert.ok(r.govde > 1000 && r.parca > 5000, 'sahne eksik ölçüldü')
  assert.deepEqual(r.hava, [], `${r.hava.length} nesne havada`)
  console.log('✓ hiçbir nesnenin dibi zeminden 5 cm\'den fazla yukarıda değil')
  if (process.env.EKRAN) {
    await s.addStyleTag({ content: '[class^="bo-"]:not(:has(canvas)){visibility:hidden!important}' })
    for (let i = 0; i < 8; i++) {
      await s.evaluate((i) => { kamera.kamera.giris = false; bahceOyuncu.current.group.position.set(0, 1.4, 0); kamera.kamera.yawH = (i * Math.PI) / 4; kamera.kamera.zoomH = -0.3 }, i)
      await s.waitForTimeout(2000)
      await s.screenshot({ path: `${process.env.EKRAN}/yon-${i * 45}.png` })
    }
  }
} catch (e) {
  console.error('✗', e.message ?? e)
  process.exitCode = 1
} finally {
  await tarayici?.close()
  await sunucu.close()
}
process.exit()
