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
  surpriz: { tur: 'tilki', sayi: 3, alinabilir: true },
  uniteler: [{ ...unite('Matematik', 'Sayılar', 0.62, true, 'agac-1'), evre: 'susuz', otlar: [{ konuId: 7, konu: 'Üslü Sayılar', ipucu: null }], cicek: 2 }, unite('Türkçe', 'Paragraf', 0.3), unite('Fizik', 'Enerji', 0, false)],
}
let dikimReddet = true
const KOD = 'abcdefghjk'
let kod = null, ozet = { acik: true, susuz: 1 }
const istekler = []
async function api(yol) {
  const u = yol.request().url().replace(/.*\/api\/v1/, ''), g = yol.request().postDataJSON() ?? {}
  if (yol.request().method() === 'POST') istekler.push([u, g])
  const ver = (json, status = 200) => yol.fulfill({ status, json })
  if (u === '/garden/oyun/ozet') return ozet ? ver(ozet) : ver({ error: 'function does not exist' }, 500)
  if (u === '/garden/oyun/tasin') { bahce.eskiBitki = 0; bahce.envanter = [{ item_id: 'sogut_mature', kind: 'tree', count: 2 }, { item_id: 'decor_idol_deer', kind: 'decor', count: 1 }]; return ver({ tasinan: 3 }) }
  if (u === '/garden/oyun/paylasim') return ver({ kod: yol.request().method() === 'POST' ? (kod = KOD) : kod })
  if (u === '/garden/oyun/paylasim/kapat') return ver({ kod: (kod = null) })
  if (u === '/garden/oyun/ziyaret/' + KOD) return ver({ ad: 'Ayşe', benim: false, acikAdaciklar: ['Matematik', 'Fizik'], nesneler: [
    { tur: 'agac', itemId: 'parilti_seed', ders: 'Matematik', evre: 'ulu', x: 9.6, z: 2.6, yon: 0 },
    { tur: 'agac', itemId: 'dev_agac_seed', ders: 'Fizik', evre: 'fidan', x: 7.4, z: -7.6, yon: 0 },
    { tur: 'sus', itemId: 'decor_mushroom_red_lg', ders: null, evre: null, x: 1.6, z: 17.2, yon: 0 }] })
  if (u.startsWith('/garden/oyun/ziyaret/')) return ver({ error: 'Bu bahçe paylaşımda değil.' }, 404)
  if (u === '/garden/oyun' || u === '/garden') return ver({ ...bahce, inventory: bahce.envanter, plants: [] })
  if (u === '/garden/oyun/su-al') return ver({ coins: 110, kova: 1 })
  if (u === '/garden/oyun/sula') return ver({ sulandiAt: new Date().toISOString(), kova: 0, sulananlar: [g.nesneId] })
  if (u === '/garden/oyun/surpriz') return ver({ tur: 'tilki', itemId: null, coin: 10, coins: 100, yeniSayi: 0 })
  if (u === '/garden/oyun/tur-degistir') return ver({ itemId: g.itemId, kalan: 0 })
  if (u === '/garden/purchase') return ver({ coins: 90, itemId: g.itemId, newCount: 1 })
  if (u === '/garden/oyun/dik') return dikimReddet ? ver({ error: 'Bu ünitede zaten bir ağaç var.' }, 409) : ver({ nesneId: 'agac-2', evre: 'fidan', ustalik: 0.3 })
  return ver({ error: 'yok' }, 404)
}

/* ---------- test ---------- */
const BUTCE = { zengin: { ucgen: 3e6, cagri: 420 }, dengeli: { ucgen: 1.5e6, cagri: 350 }, hafif: { ucgen: 1.1e6, cagri: 340 } }
const adim = (ad) => console.log(`✓ ${ad}`)
let tarayici
try {
  for (let i = 0; ; i++) { try { if ((await fetch(ADRES + '/e2e/oyun.html')).ok) break } catch { if (i > 60) throw new Error('vite açılmadı') } await new Promise((r) => setTimeout(r, 500)) }
  tarayici = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : [])],
  })
  const hatalar = []
  const ac = async (kademe, yol = '/bahce-oyun', ornek = false) => {
    const c = await tarayici.newContext({ viewport: { width: 460, height: 500 } })
    await c.addInitScript((k) => {
      if (localStorage.getItem('kuruldu')) return
      for (const [a, v] of Object.entries({ kuruldu: '1', bahcem_karakter: 'ranger', bahce_turu: '1', bahce_saat: 'ogle', bahce_mevsim: 'yaz', 'learnup.ses': 'kapali', bahce_kademe: k })) localStorage.setItem(a, v)
    }, kademe)
    const s = await c.newPage()
    s.setDefaultTimeout(90_000)
    s.on('pageerror', (e) => hatalar.push(String(e)))
    s.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) hatalar.push(m.text()) })
    await s.route('**/api/v1/**', ornek ? (r) => r.abort() : api)
    await s.route(/accounts\.google|fonts\.g|ornek\.supabase/, (r) => r.abort())
    await s.goto(ADRES + '/e2e/oyun.html?yol=' + yol)
    if (yol !== '/bahce-oyun') return s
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
  // sağ üstteki menüden bir satır (Radix gerçek tuş ister)
  const menu = async (s, metin) => {
    await s.focus('[title="Menü"]')
    await s.keyboard.press('Enter')
    await bas(s, '.bo-menu .satir', metin)
    await bekle(s, () => !document.querySelector('.bo-menu'))
  }
  const bekle = (s, f, a) => s.waitForFunction(f, a)
  const git = (s, x, z) => s.evaluate(([a, b]) => bahceOyuncu.current.group.position.set(a, 0.95, b), [x, z])
  const goruntu = (s, ad) => (process.env.EKRAN ? s.screenshot({ path: `${process.env.EKRAN}/${ad}.png` }) : null)

  if (!process.env.HIZLI) for (const [kademe, b] of Object.entries(BUTCE)) {
    // sunucusuz açılan örnek bahçe: dokuz ada da ağaçlı, en kalabalık hal
    const s = await ac(kademe, '/bahce-oyun', true)
    let ucgen = 0, cagri = 0
    for (const [zoom, yaw, x, z] of [[0, 0, -0.6, 15.5], [-0.62, 5.89, -0.5, 15.5], [0.85, 0.4, 1, 3]]) {
      await git(s, x, z)
      await s.evaluate(([a, y]) => { kamera.kamera.zoomH = a; kamera.kamera.yawH = y }, [zoom, yaw])
      // kamera yerine otursun: geçişin ortasında ölçülürse sonuç makinenin hızına göre değişir
      await s.evaluate(async () => { let son = -1; const t0 = performance.now(); for (let n = 0; n < 40 || performance.now() - t0 < 2500;) { await new Promise(requestAnimationFrame); const f = bahceGl.info.render.frame; if (f !== son) { son = f; n++ } } })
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

  // sabit kamerada görüntü dönmez; kamera izliyorsa ileri tuşu karakterin baktığı yöne götürür
  const yuru = async (tus) => {
    const yer = () => s.evaluate(() => { const p = bahceOyuncu.current.group.position; return [p.x, p.z] })
    const a = await yer()
    await s.keyboard.down(tus)
    await bekle(s, ([x, z]) => { const p = bahceOyuncu.current.group.position; return Math.hypot(p.x - x, p.z - z) > 1.2 }, a)
    await s.keyboard.up(tus)
    const b = await yer()
    return Math.atan2(b[0] - a[0], b[1] - a[1])
  }
  const fark = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  await git(s, -0.6, 15.5)
  await s.evaluate(() => { kamera.kamera.yawH = 0; kamera.kamera.zoomH = -0.3 })
  const sag = await yuru('KeyD'), yukari = await yuru('KeyW')
  assert.ok(fark(sag, Math.PI / 2) < 0.35 && fark(yukari, Math.PI) < 0.35, `sabit kamerada yönler: sağ ${sag}, ileri ${yukari}`)
  assert.equal(await s.evaluate(() => kamera.kamera.yawH), 0)
  adim('sabit kamerada karakter yürürken görüntü dönmedi')

  const izle = (x) => s.evaluate(async (x) => { (await import('/src/components/bahce-oyun/yon.ts')).kameraSec(x) }, x)
  await izle(true)
  await git(s, -1.5, 17)
  await s.keyboard.down('KeyD')
  await bekle(s, () => kamera.kamera.yawH < -1)
  await s.keyboard.up('KeyD')
  const baktigi = await s.evaluate(() => kamera.oyuncuKonum.yon), ileri = await yuru('KeyW')
  assert.ok(fark(baktigi, Math.PI) > 0.6, `sağ tuşu karakteri döndürmedi: ${baktigi}`)
  assert.ok(fark(ileri, baktigi) < 0.4, `sağa döndükten sonra ileri: ${ileri}, beklenen ${baktigi}`)
  await izle(false)
  adim('kamera izlerken ileri tuşu karakterin baktığı yöne götürdü')

  await git(s, ...(await s.evaluate(async () => (await (await fetch('/bahce-oyun/harita.json')).json()).yer.find((y) => y.id === 'kuyu').p)))
  await bas(s, '.bo-kart button', 'Su al')
  await bekle(s, () => durum.getState().coin === 110 && durum.getState().kova && !durum.getState().sahne)
  adim('kuyudan su alındı')

  await git(s, 9.4, 3.5)
  // yarıda bırakılan sulama kovayı harcamaz, kaldığı yerden sürer
  await bekle(s, () => !!document.querySelector('.bo-kart .tut'))
  await s.keyboard.down('Space')
  await bekle(s, () => durum.getState().sulama?.dolum > 0.3)
  await s.keyboard.up('Space')
  await bekle(s, () => !durum.getState().sahne)
  const yarim = await s.evaluate(() => durum.getState().sulama.dolum)
  assert.ok(yarim > 0.3 && yarim < 1, `yarım sulama: ${yarim}`)
  assert.ok(await s.evaluate(() => durum.getState().kova && durum.getState().dikili[0].agac.evre === 'susuz'))
  assert.equal(istekler.filter(([u]) => u.endsWith('/sula')).length, 0)
  adim('sulama yarıda bırakıldı, su kovada kaldı')
  await bas(s, '.bo-kart button', 'Sula')
  await bekle(s, () => !durum.getState().sahne && durum.getState().dikili[0].agac.evre === 'fidan')
  await bekle(s, () => !document.querySelector('.bo-susuz'))
  adim('susamış ağaç sulandı ve yeşerdi')

  await git(s, 9.4, 3.5)
  await bekle(s, () => /1 yabani ot/.test(document.querySelector('.bo-kart')?.textContent ?? ''))
  await bas(s, '.bo-kart button', 'Künyeyi aç')
  await bekle(s, () => /Üslü Sayılar/.test(document.querySelector('.bo-kunye .dip')?.textContent ?? ''))
  await goruntu(s, 'kunye')
  await bas(s, '.bo-kunye .bo-kapat')
  adim('yabani ot kartta ve künyede konusuyla göründü')

  await git(s, ...(await s.evaluate(async () => (await (await fetch('/bahce-oyun/harita.json')).json()).yer.find((y) => y.id === 'kuyu').p)))
  await bekle(s, () => /susamış ağacın yok/.test(document.querySelector('.bo-kart')?.textContent ?? ''))
  assert.equal(await s.locator('.bo-kart button').count(), 0)
  adim('susamış ağaç yokken kuyu su satmıyor')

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
    const once = istekler.length
    await bas(s, '.bo-dikim button', 'kaz')
    await bas(s, '.bo-dikim button', 'Tohumu bırak')
    await bekle(s, () => durum.getState().sahne?.adim === 'ort')
    assert.equal(istekler.length, once) // toprak örtülmeden tohum harcanmaz
    await bas(s, '.bo-dikim button', 'ört')
    await bekle(s, () => !durum.getState().sahne)
  }
  await bas(s, '.ku-tezgah .islem button', 'Dik')
  assert.equal(await s.evaluate(() => durum.getState().yerlestirme?.unite), 'Paragraf') // tek ünite varsa yeniden sorulmaz
  await dik()
  assert.equal(istekler.filter(([u]) => u.endsWith('/dik')).length, 1)
  await bekle(s, () => !durum.getState().yerlestirme && durum.getState().dikili.length === 1 && durum.getState().envanter.sogut_seed === 1)
  adim('sunucu reddedince dikim geri alındı, tohum çantaya döndü')

  dikimReddet = false
  await s.evaluate(() => durum.getState().yerlestirmeBaslat({ itemId: 'sogut_seed', tur: 'agac', ders: 'Türkçe', subject: 'Türkçe', sinav: 'TYT', unite: 'Paragraf' }))
  await dik()
  await bekle(s, () => durum.getState().dikili.some((d) => d.id === 'agac-2'))
  const son = istekler.filter(([u]) => u.endsWith('/dik')).at(-1)[1]
  assert.deepEqual([son.itemId, son.subject, son.sinav, son.unite], ['sogut_seed', 'Türkçe', 'TYT', 'Paragraf'])
  adim('ağaç dikildi')

  await bas(s, '.bo-haber-satir', 'tilki')
  await s.evaluate(async () => { const { surprizKonum: k } = await import('/src/components/bahce-oyun/surpriz.ts'); bahceOyuncu.current.group.position.set(k.x + 1, 0.95, k.z + 1) })
  await bas(s, '.bo-kart button', 'Selam ver')
  await bekle(s, () => durum.getState().coin === 100 && !document.querySelector('.bo-haber-satir'))
  adim('günün sürprizi alındı')

  await menu(s, 'Bahçe ayarları')
  await bas(s, '.bo-mevsim button', 'Kış')
  await bekle(s, () => durum.getState().mevsim === 'kis' && localStorage.getItem('bahce_mevsim') === 'kis')
  await bas(s, '.bo-mevsim button', 'Takvim')
  await bekle(s, () => durum.getState().mevsim === null && localStorage.getItem('bahce_mevsim') === null)
  adim('mevsim seçildi, sonra takvime dönüldü')
  await bas(s, '.bo-kademe button', 'Karakteri izler')
  await bekle(s, () => localStorage.getItem('bahce_kamera') === 'izler')
  await bas(s, '.bo-kademe button', 'Sabit')
  await bekle(s, () => localStorage.getItem('bahce_kamera') === null)
  await goruntu(s, 'ayar-kamera')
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

  await s.context().close()

  // ── yayın: Bahçem'in yerine oyun, taşınma, paylaşım, ziyaret ──
  bahce.eskiBitki = 3
  const y = await ac('hafif', '/bahce')
  await hazir(y)
  await bekle(y, () => durum.getState().mod === 'gercek' && durum.getState().envanter.sogut_mature === 2)
  await y.evaluate(() => durum.getState().yerlestirmeBaslat({ itemId: 'sogut_mature', tur: 'sus' }))
  await y.evaluate(() => { kamera.onizleme.x = -0.6; kamera.onizleme.z = 12.5 })
  await y.waitForTimeout(2500)
  await goruntu(y, 'sus-agaci')
  await y.evaluate(() => durum.getState().yerlestirmeIptal())
  adim('Bahçem oyunu açtı, eski bitkiler çantaya geçti')

  await menu(y, 'Bahçeni göster')
  await bas(y, '.bo-paylas button', 'Paylaşımı aç')
  await bekle(y, () => document.querySelector('.bo-paylas .link')?.textContent.endsWith('/bahce/abcdefghjk'))
  await goruntu(y, 'paylas')
  await y.fill('#bahce-kodu', 'merhaba')
  await bas(y, '.bo-paylas form button', 'Git')
  await bekle(y, () => !!document.querySelector('.bo-paylas .hata'))
  await y.fill('#bahce-kodu', 'https://learnup.app/bahce/abcdefghjk')
  await bas(y, '.bo-paylas form button', 'Git')
  await bekle(y, () => durum.getState().mod === 'ziyaret')
  await hazir(y)
  assert.match(await y.textContent('.bo-ziyaret'), /Ayşe’nin bahçesi/)
  assert.equal(await y.locator('.bo-bakiye, .bo-susuz').count(), 0)
  await y.focus('[title="Menü"]')
  await y.keyboard.press('Enter')
  await bekle(y, () => !!document.querySelector('.bo-menu .satir'))
  assert.ok(!/Bahçeni göster/.test(await y.textContent('.bo-menu')))
  await y.keyboard.press('Escape')
  await bekle(y, () => !document.querySelector('.bo-menu'))
  // ziyaret sahnesi kurulurken karakter başlangıca dönebilir: ağacın yanında değilse yeniden konur
  await bekle(y, () => {
    const p = bahceOyuncu.current?.group?.position
    if (p && Math.hypot(p.x - 9.4, p.z - 4.4) > 1) p.set(9.4, 0.95, 4.4)
    return /Parıltı/.test(document.querySelector('.bo-kart')?.textContent ?? '')
  })
  assert.equal(await y.locator('.bo-kart button').count(), 0)
  const once = istekler.length
  await y.keyboard.press('Space')
  await y.waitForTimeout(1500)
  assert.equal(istekler.length, once)
  await goruntu(y, 'ziyaret')
  adim('link paylaşıldı, arkadaşın bahçesi gezildi, hiçbir şey değiştirilemedi')
  await bas(y, '.bo-ziyaret button', 'Kendi bahçene dön')
  await bekle(y, () => durum.getState().mod === 'gercek' && durum.getState().sahip === null)
  await y.context().close()

  const k = await ac('hafif', '/bahce/zzzzzzzzzz')
  await bekle(k, () => /paylaşımda değil/.test(document.querySelector('.bo-yukle')?.textContent ?? ''))
  await k.context().close()
  for (const [ad, o] of [['ayar kapalı', { acik: false, susuz: 0 }], ['migration eksik', null]]) {
    ozet = o
    const e = await ac('hafif', '/bahce')
    await bekle(e, () => [...document.querySelectorAll('h2')].some((h) => h.textContent === 'Market'))
    assert.equal(await e.locator('.bo-kap').count(), 0)
    await e.context().close()
    adim(`${ad}: eski Bahçem açılıyor`)
  }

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
