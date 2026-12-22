/*
 * Bahçe oyunu — uçtan uca test.  Çalıştır: bun run test:oyun
 * Gerçek Chrome'da (ekran kartı olmadan, yazılımla) sayfayı açar, API'yi taklit eder ve öğrencinin
 * yolunu yürür. Üçgen/çizim bütçesini de denetler: sahneye ağır bir şey eklenirse burada kırılır.
 * Ortam: CHROME=<yol> ile başka Chrome verilebilir. EKRAN=<klasör> verilirse görüntü kaydeder.
 */
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const PORT = 5197, ADRES = `http://127.0.0.1:${PORT}`
const vite = spawn('bunx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
  env: { ...process.env, VITE_SUPABASE_URL: 'https://ornek.supabase.co', VITE_SUPABASE_ANON_KEY: 'ornek' }, stdio: 'ignore', detached: true,
})
const kapat = () => { try { process.kill(-vite.pid) } catch { /* zaten kapalı */ } }
process.on('exit', kapat)

/* ---------- taklit sunucu ---------- */
const unite = (ders, ad, ustalik, acik = true, agacId = null) => ({ ders, subject: ders, sinav: 'TYT', unite: ad, acik, ustalik, evre: ustalik >= 0.8 ? 'ulu' : ustalik >= 0.25 ? 'fidan' : 'tohum', agacId })
const katalog = [
  { itemId: 'sogut_seed', price: 20, kind: 'seed', unlockBadge: null, rarity: 'common' },
  { itemId: 'parilti_seed', price: 100, kind: 'seed', unlockBadge: 'phoenix', rarity: 'legendary' },
  { itemId: 'sogut_mature', price: 100, kind: 'tree', unlockBadge: null, rarity: 'common' },
  { itemId: 'decor_mushroom_beige', price: 15, kind: 'decor', unlockBadge: null, rarity: null },
]
const bahce = {
  coins: 120, kova: 0, suFiyat: 10, catalog: katalog, badges: [],
  envanter: [], acikAdaciklar: ['Matematik', 'Türkçe'],
  nesneler: [{ id: 'agac-1', tur: 'agac', itemId: 'mavi_cam_seed', subject: 'Matematik', sinav: 'TYT', unite: 'Sayılar', ders: 'Matematik', x: 9.6, z: 2.6, yon: 0, sulandiAt: null }],
  uniteler: [{ ...unite('Matematik', 'Sayılar', 0.62, true, 'agac-1'), evre: 'susuz' }, unite('Türkçe', 'Paragraf', 0.3), unite('Fizik', 'Enerji', 0, false)],
}
let dikimReddet = true
const istekler = []
async function api(yol) {
  const u = yol.request().url().replace(/.*\/api\/v1/, ''), g = yol.request().postDataJSON() ?? {}
  if (yol.request().method() === 'POST') istekler.push([u, g])
  const ver = (json, status = 200) => yol.fulfill({ status, json })
  if (u === '/garden/oyun' || u === '/garden') return ver(bahce)
  if (u === '/garden/oyun/su-al') return ver({ coins: 110, kova: 1 })
  if (u === '/garden/oyun/sula') return ver({ sulandiAt: new Date().toISOString(), kova: 0 })
  if (u === '/garden/purchase') return ver({ coins: 90, itemId: g.itemId, newCount: 1 })
  if (u === '/garden/oyun/dik') return dikimReddet ? ver({ error: 'Bu ünitede zaten bir ağaç var.' }, 409) : ver({ nesneId: 'agac-2', evre: 'fidan', ustalik: 0.3 })
  return ver({ error: 'yok' }, 404)
}

/* ---------- test ---------- */
const BUTCE = { zengin: { ucgen: 5e6, cagri: 500 }, dengeli: { ucgen: 2e6, cagri: 350 } }
const adim = (ad) => console.log(`✓ ${ad}`)
let tarayici
try {
  for (let i = 0; ; i++) { try { if ((await fetch(ADRES + '/e2e/oyun.html')).ok) break } catch { if (i > 60) throw new Error('vite açılmadı') } await new Promise((r) => setTimeout(r, 500)) }
  tarayici = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
  })
  const hatalar = []
  const ac = async (kademe) => {
    const c = await tarayici.newContext({ viewport: { width: 460, height: 500 } })
    await c.addInitScript((k) => {
      if (localStorage.getItem('kuruldu')) return
      for (const [a, v] of Object.entries({ kuruldu: '1', bahcem_karakter: 'ranger', bahce_turu: '1', bahce_saat: 'ogle', 'learnup.ses': 'kapali', bahce_kademe: k })) localStorage.setItem(a, v)
    }, kademe)
    const s = await c.newPage()
    s.setDefaultTimeout(90_000)
    s.on('pageerror', (e) => hatalar.push(String(e)))
    s.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) hatalar.push(m.text()) })
    await s.route('**/api/v1/**', api)
    await s.route(/accounts\.google|fonts\.g|ornek\.supabase/, (r) => r.abort())
    await s.goto(ADRES + '/e2e/oyun.html')
    await hazir(s)
    return s
  }
  const hazir = (s) => s.waitForFunction(() => !document.querySelector('.bo-yukle') && globalThis.bahceOyuncu?.current?.group)
  // düğmeler sayfa içinden basılır: yazılımla çizimde fare olayı kareler arasında bekleyebiliyor
  const bas = (s, secici, metin) => s.waitForFunction(([q, m]) => {
    const d = [...document.querySelectorAll(q)].find((x) => !x.disabled && (!m || x.textContent.includes(m)))
    if (d) d.click()
    return !!d
  }, [secici, metin])
  const bekle = (s, f, a) => s.waitForFunction(f, a)
  const git = (s, x, z) => s.evaluate(([a, b]) => bahceOyuncu.current.group.position.set(a, 0.95, b), [x, z])
  const goruntu = (s, ad) => (process.env.EKRAN ? s.screenshot({ path: `${process.env.EKRAN}/${ad}.png` }) : null)

  if (!process.env.HIZLI) for (const [kademe, b] of Object.entries(BUTCE)) {
    const s = await ac(kademe)
    let ucgen = 0, cagri = 0
    for (const [zoom, yaw, x, z] of [[0, 0, -0.6, 15.5], [-0.62, 5.89, -0.5, 15.5], [0.85, 0.4, 1, 3]]) {
      await git(s, x, z)
      await s.evaluate(([a, y]) => { kamera.kamera.zoomH = a; kamera.kamera.yawH = y }, [zoom, yaw])
      await s.waitForTimeout(6000)
      // gölgeli kareyi de yakala: birkaç karenin en ağırı
      const [t, c] = await s.evaluate(async () => {
        let t = 0, c = 0, son = -1
        for (let n = 0; n < 6;) { await new Promise(requestAnimationFrame); const r = bahceGl.info.render; if (r.frame !== son) { son = r.frame; n++; t = Math.max(t, r.triangles); c = Math.max(c, r.calls) } }
        return [t, c]
      })
      ucgen = Math.max(ucgen, t); cagri = Math.max(cagri, c)
    }
    assert.ok(ucgen <= b.ucgen, `${kademe}: ${ucgen} üçgen, bütçe ${b.ucgen}`)
    assert.ok(cagri <= b.cagri, `${kademe}: ${cagri} çizim çağrısı, bütçe ${b.cagri}`)
    adim(`${kademe} bütçe içinde: en ağır karede ${(ucgen / 1e6).toFixed(2)} M üçgen, ${cagri} çağrı`)
    await goruntu(s, 'butce-' + kademe)
    await s.context().close()
  }

  const s = await ac('hafif')
  assert.equal(await s.evaluate(() => durum.getState().mod), 'gercek')
  assert.match(await s.textContent('.bo-susuz'), /1 ağaç susadı/)
  adim('bahçe sunucudan açıldı, susayan ağaç bildirildi')

  await git(s, ...(await s.evaluate(async () => (await (await fetch('/bahce-oyun/harita.json')).json()).yer.find((y) => y.id === 'kuyu').p)))
  await bas(s, '.bo-kart button', 'Su al')
  await bekle(s, () => durum.getState().coin === 110 && durum.getState().kova && !durum.getState().sahne)
  adim('kuyudan su alındı')

  await git(s, 9.4, 4.2)
  await bas(s, '.bo-kart button', 'Ağacı sula')
  await bekle(s, () => !durum.getState().sahne && durum.getState().dikili[0].agac.evre === 'fidan')
  await bekle(s, () => !document.querySelector('.bo-susuz'))
  adim('susamış ağaç sulandı ve yeşerdi')

  await git(s, ...(await s.evaluate(async () => (await (await fetch('/bahce-oyun/harita.json')).json()).yer.find((y) => y.id === 'kulube').p)))
  await bas(s, '.bo-kart button', 'Kulübeye gir')
  await bekle(s, () => document.querySelectorAll('.ku-urun').length === 2)
  assert.equal(await s.locator('.ku-urun.kilitli').count(), 1)
  await goruntu(s, 'kulube')
  await bas(s, '.ku-tezgah .islem button', 'Al')
  await bekle(s, () => durum.getState().envanter.sogut_seed === 1 && durum.getState().coin === 90)
  adim('kulübede yetişkin ağaç satılmıyor, tohum alındı')

  const dik = async () => {
    await bekle(s, () => durum.getState().yerlestirme)
    await s.evaluate(() => { kamera.onizleme.x = 4.6; kamera.onizleme.z = 11.2 })
    await bekle(s, () => durum.getState().uygun?.tamam)
    await bas(s, '.bo-yerlestir button', 'Dik')
  }
  await bas(s, '.ku-tezgah .islem button', 'Dik')
  await bas(s, '.uniteler button', 'Paragraf')
  await dik()
  await bekle(s, () => !durum.getState().yerlestirme && durum.getState().dikili.length === 1 && durum.getState().envanter.sogut_seed === 1)
  adim('sunucu reddedince dikim geri alındı, tohum çantaya döndü')

  dikimReddet = false
  await s.evaluate(() => durum.getState().yerlestirmeBaslat({ itemId: 'sogut_seed', tur: 'agac', ders: 'Türkçe', subject: 'Türkçe', sinav: 'TYT', unite: 'Paragraf' }))
  await dik()
  await bekle(s, () => durum.getState().dikili.some((d) => d.id === 'agac-2'))
  const son = istekler.filter(([u]) => u.endsWith('/dik')).at(-1)[1]
  assert.deepEqual([son.itemId, son.subject, son.sinav, son.unite], ['sogut_seed', 'Türkçe', 'TYT', 'Paragraf'])
  adim('ağaç dikildi')

  await bas(s, '[title="Bahçe ayarları"]')
  await bas(s, '.bo-kademe button', 'Dengeli')
  await goruntu(s, 'ayar')
  await bekle(s, () => !!document.querySelector('.bo-yukle'))
  await hazir(s)
  assert.equal(await s.evaluate(() => durum.getState().dikili.length), 2)
  await s.waitForTimeout(3000)
  await bas(s, '.bo-kapat')
  await s.waitForTimeout(1500)
  await goruntu(s, 'kademe')
  adim('görüntü kademesi oyun içinde değişti, bahçe korundu')

  assert.deepEqual(hatalar, [])
  adim('tarayıcıda hata yok')
} catch (e) {
  console.error('✗', e)
  // son görünen durum: CI kaydından neden kırıldığı anlaşılsın
  for (const c of tarayici?.contexts() ?? []) for (const p of c.pages()) {
    console.error(await p.evaluate(() => { const { sahne, secim, kova, coin, uygun, yerlestirme, anlar, dikili } = durum.getState(); return JSON.stringify({ sahne, secim: secim?.tur, kova, coin, uygun, yerlestirme, anlar, dikili, konum: bahceOyuncu.current?.group?.position, kart: document.querySelector('.bo-kart')?.textContent }) }).catch(String))
    if (process.env.EKRAN) await p.screenshot({ path: `${process.env.EKRAN}/hata.png` }).catch(() => {})
  }
  process.exitCode = 1
} finally {
  await tarayici?.close()
  kapat()
}
process.exit()
