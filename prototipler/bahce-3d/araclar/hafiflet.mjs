/*
 * GLB HAFİFLETME — Blender'dan çıkan modelleri web'e hazırlar.  Konumlara dokunmaz (düğüm adları ve
 * yerleri aynı kalır); yalnız üçgen sayısını ve dokuları küçültür.
 *   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node hafiflet.mjs <girdi klasörü> <çıktı klasörü>     (girdi her zaman ham dışa aktarım olsun)
 */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { compactPrimitive, prune } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import path from 'node:path'

const [girdi, cikti] = process.argv.slice(2)
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

/** Ağ adı ya da malzeme → kalan üçgen payı ve izin verilen sapma (modelin boyuna oranla). */
const KURAL = {
  'bahce.glb': [
    [/^KM_patika/, 0.2, 0.035, 'tas'],   // yere gömülü yol taşı: 1100 üçgen, ekranda 20 piksel
    [/^zemin_mat$/, 0.3, 0.01, 'renk'],  // yolların kenarı köşe renginde: renk de korunur
    [/^(tepe_|dag)/, 0.5, 0.01, 'renk'],
    [/^Bark_/, 0.4, 0.02],
    [/^kulube_tas$/, 0.6, 0.03],
    [/^Mushrooms/, 0.5, 0.02],
    [/_cit$/, 0.55, 0, 'yaprak'],        // çevre çalısı: yaprakların yarısı, biraz daha iri
  ],
  'agac-kit.glb': [[/^Bark_/, 0.35, 0.02], [/^Mushrooms/, 0.4, 0.02]],
  'ornek-kit.glb': [[/^Bark_/, 0.5, 0.02]],
  'tilki.glb': [],
}
/** En uzun kenar (px). Yaprak ve çiçek atlası büyük kalır, gerisi ekranda zaten küçülüyor. */
const DOKU = (ad, dosya) => (/^karakter/.test(dosya) ? 256 : /^(Leaves|Flowers)$/.test(ad) && dosya !== 'agac-kit.glb' ? 1024 : dosya === 'tilki.glb' ? 256 : 512)

function sadelestir(p, pay, hata, tur) {
  const poz = p.getAttribute('POSITION'), n = poz.getCount(), ix = new Uint32Array(p.getIndices().getArray()), P = new Float32Array(n * 3), e = []
  for (let i = 0; i < n; i++) { poz.getElement(i, e); P.set(e.slice(0, 3), i * 3) }
  if (tur === 'yaprak') {
    // her yaprak ayrı dörtgen (4 köşe, 2 üçgen): düzenli aralıkla atılır, kalan büyütülür
    const kalan = [], buyut = 1.24
    for (let k = 0, sira = 0; k < ix.length; k += 6, sira++) {
      if ((sira * 0.618034) % 1 >= pay) continue
      const uc = [...new Set(ix.slice(k, k + 6))], o = [0, 0, 0]
      for (const i of uc) for (let a = 0; a < 3; a++) o[a] += P[i * 3 + a] / uc.length
      for (const i of uc) { poz.getElement(i, e); poz.setElement(i, e.map((v, a) => Math.max(-1, Math.min(1, o[a] + (v - o[a]) * buyut)))) }
      kalan.push(...ix.slice(k, k + 6))
    }
    return kalan
  }
  const hedef = Math.floor((ix.length * pay) / 3) * 3
  if (tur === 'renk') {
    const r = p.getAttribute('COLOR_0'), C = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { r.getElement(i, e); C.set(e.slice(0, 3), i * 3) }
    return [...MeshoptSimplifier.simplifyWithAttributes(ix, P, 3, C, 3, [1.5, 1.5, 1.5], null, hedef, hata, ['LockBorder'])[0]]
  }
  // Permissive: bu modellerde hemen her kenar doku/normal dikişi; dikişler kilitli kalırsa hiç sadeleşmez
  const y = MeshoptSimplifier.simplify(ix, P, 3, hedef, hata, ['Permissive'])[0]
  if (tur !== 'tas') return [...y]
  // taş: köşeler birleşti, ışık kırıkları kalmasın diye normaller konuma göre yeniden ortalanır
  const nrm = p.getAttribute('NORMAL'), N = new Map(), ad = (i) => `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]}`
  for (let k = 0; k < y.length; k += 3) {
    const [a, b, c] = [y[k] * 3, y[k + 1] * 3, y[k + 2] * 3], u = [0, 1, 2].map((q) => P[b + q] - P[a + q]), v = [0, 1, 2].map((q) => P[c + q] - P[a + q])
    const nx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const i of [y[k], y[k + 1], y[k + 2]]) { const t = N.get(ad(i)) ?? [0, 0, 0]; for (let q = 0; q < 3; q++) t[q] += nx[q]; N.set(ad(i), t) }
  }
  for (const i of new Set(y)) { const t = N.get(ad(i)), L = Math.hypot(...t) || 1; nrm.setElement(i, t.map((q) => q / L)) }
  return [...y]
}

for (const dosya of [...Object.keys(KURAL), ...['barbarian', 'knight', 'mage', 'ranger', 'rogue'].map((k) => `karakter-${k}.glb`)]) {
  const d = await io.read(path.join(girdi, dosya)), kok = d.getRoot(), adlar = new Map()
  for (const n of kok.listNodes()) if (n.getMesh() && !adlar.has(n.getMesh())) adlar.set(n.getMesh(), n.getName())
  let once = 0, sonra = 0
  for (const m of kok.listMeshes()) for (const p of m.listPrimitives()) {
    if (!p.getIndices()) p.setIndices(d.createAccessor().setType('SCALAR').setArray(Uint32Array.from({ length: p.getAttribute('POSITION').getCount() }, (_, i) => i)))
    const u = p.getIndices().getCount() / 3, k = (KURAL[dosya] ?? []).find(([r]) => r.test(adlar.get(m) ?? '') || r.test(p.getMaterial()?.getName() ?? ''))
    once += u
    if (k && u > 60) { p.setIndices(p.getIndices().clone().setArray(new Uint32Array(sadelestir(p, ...k.slice(1))))); compactPrimitive(p) }
    sonra += p.getIndices().getCount() / 3
  }
  for (const m of kok.listMaterials()) m.setNormalTexture(null) // gövdede bile fark edilmiyor; belleğin beşte biri
  await d.transform(prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }))
  for (const t of kok.listTextures()) {
    const px = DOKU(t.getName(), dosya), kayipsiz = /karakter|tilki/.test(dosya)
    t.setImage(new Uint8Array(await sharp(t.getImage()).resize(px, px, { fit: 'fill', withoutEnlargement: true }).webp(kayipsiz ? { lossless: true } : { quality: 82, alphaQuality: 90 }).toBuffer())).setMimeType('image/webp')
  }
  if (kok.listTextures().length) d.createExtension(ALL_EXTENSIONS.find((x) => x.EXTENSION_NAME === 'EXT_texture_webp')).setRequired(true)
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const b = await io.writeBinary(d)
  await (await import('node:fs/promises')).writeFile(path.join(cikti, dosya), b)
  console.log(dosya, `üçgen (tekil) ${once} → ${sonra}, ${(b.length / 1024).toFixed(0)} KB`)
}
