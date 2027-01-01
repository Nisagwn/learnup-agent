/*
 * ADACIK KİTİ — ders adacıklarının çit ve süslerini tek dosyada toplar (public/bahce-oyun/ada-kit.glb).
 *   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node ada-kit.mjs <Fantasy Props MegaKit klasörü> <poly.pizza glb klasörü> <çıktı.glb>
 * Paketin Textures/*.png dosyaları önce Exports/glTF içine kopyalanır.
 * Hepsi CC0 (public/bahce-oyun/LISANS.md). Yalnız boy, taban ve renk hazırlanır; modellerin biçimi değişmez.
 * Paketin dört ortak dokusu kalır. Düz renkli modellerin rengi köşelere işlenir: hepsi tek malzeme, tek çizim çağrısı.
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import path from 'node:path'
import fs from 'node:fs/promises'

const [paket, pizza, cikti] = process.argv.slice(2)
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

/** Oyundaki ad → [kaynak, boy (m; çitte uzunluk 1 birim olur), kalan üçgen payı] */
const PARCA = {
  kasa: ['Crate_Wooden', 0.5, 0.5], fici: ['Barrel', 0.72, 1], elma_fici: ['Barrel_Apples', 0.72, 0.6], elma_kasa: ['FarmCrate_Apple', 0.3, 0.5],
  fidanlik: ['FarmCrate_Empty', 0.24, 0.45], kazan: ['Cauldron', 0.78, 0.7], iksir1: ['Potion_1', 0.2, 1], iksir2: ['Potion_2', 0.34, 1], iksir4: ['Potion_4', 0.27, 1],
  siseler: ['SmallBottles_1', 0.2, 1], kitaplik: ['BookStand', 1.2, 1], kitap_yigin: ['Book_Stack_1', 0.26, 1], kitap_yigin2: ['Book_Stack_2', 0.25, 1], kitap_sira: ['BookGroup_Small_1', 0.34, 1], kitap: ['Book_7', 0.09, 1],
  tabure: ['Stool', 0.48, 1], bank: ['Bench', 0.44, 1], ors: ['Anvil_Log', 0.82, 0.45], parsomen: ['Scroll_1', 0.09, 1], parsomen2: ['Scroll_2', 0.09, 1],
  kup: ['Vase_4', 0.82, 1], testi: ['Vase_2', 0.5, 1], kirik: ['Vase_Rubble_Medium', 0.17, 0.7], kalkan: ['Shield_Wooden', 0.72, 0.7],
  kure: ['Y4Dof9b2p5', 0.72, 1], teleskop: ['RjyTCQvA8b', 1.45, 1], sutun: ['n8ZvVFcJhl', 0.95, 1], fener: ['ZSQ65S4lEu', 1.75, 1], pusula: ['LlnxQPETHh', 0.26, 1],
  cit_kazik: ['U7g0Wxpt63', 0], cit_ray: ['e02PFKKhbr', 0], cit_izgara: ['r0n40F7FKx', 0], cit_demir: ['aE3GIx8jIH', 0],
}
const DOKULU = { MI_Trim_Furniture: 'mobilya', MI_Trim_Metal: 'metal', MI_Trim_Metal_Vertex: 'metal', MI_Trim_Props: 'esya', MI_Trim_Props_Vertex: 'esya' }

const d = new Document(), tampon = d.createBuffer(), sahne = d.createScene('ada-kit'), mat = {}
d.createExtension(EXTTextureWebP).setRequired(true)
async function malzeme(ad, kaynak) {
  if (mat[ad]) return mat[ad]
  const m = mat[ad] = d.createMaterial(ad === 'fener_isik' ? ad : 'AK_' + ad).setRoughnessFactor(0.9).setMetallicFactor(0)
  if (ad === 'fener_isik') m.setEmissiveFactor([1, 0.65, 0.2]) // ayrı özellik: dedup() düz malzemeyle birleştirmesin
  if (kaynak) m.setBaseColorTexture(d.createTexture(ad).setMimeType('image/webp').setImage(new Uint8Array(await sharp(kaynak.getImage()).resize(512, 512).removeAlpha().webp({ quality: 84 }).toBuffer())))
  return m
}

for (const [ad, [kaynak, boy, pay = 1]] of Object.entries(PARCA)) {
  const k = await io.read(!/^\w{10}$/.test(kaynak) || /_|^[A-Z][a-z]+$/.test(kaynak) ? path.join(paket, 'Exports/glTF', kaynak + '.gltf') : path.join(pizza, kaynak + '.glb'))
  const ucgenler = {} // malzeme → { p, n, u, c } (açık üçgen listesi)
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]
  for (const dugum of k.getRoot().listNodes()) {
    if (!dugum.getMesh()) continue
    const M = dugum.getWorldMatrix(), ters = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) < 0
    for (const pr of dugum.getMesh().listPrimitives()) {
      const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), U = pr.getAttribute('TEXCOORD_0'), C = pr.getAttribute('COLOR_0'), m = pr.getMaterial()
      const grup = DOKULU[m.getName()] ?? 'duz', doku = m.getBaseColorTexture(), f = m.getBaseColorFactor()
      let px = null
      if (grup === 'duz' && doku) px = await sharp(doku.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true })
      const ix = pr.getIndices() ? [...pr.getIndices().getArray()] : Array.from({ length: P.getCount() }, (_, i) => i)
      for (let i = 0; i < ix.length; i += 3) {
        const u3 = ters ? [ix[i], ix[i + 2], ix[i + 1]] : [ix[i], ix[i + 1], ix[i + 2]]
        let yer = grup, renk = null
        if (grup === 'duz') {
          const c = [0, 0, 0]
          for (const v of u3) {
            if (px) { const q = U.getElement(v, []), x = Math.floor((((q[0] % 1) + 1) % 1) * px.info.width), y = Math.floor((((q[1] % 1) + 1) % 1) * px.info.height), o = (Math.min(y, px.info.height - 1) * px.info.width + Math.min(x, px.info.width - 1)) * 3; for (let j = 0; j < 3; j++) c[j] += ((px.data[o + j] / 255) ** 2.2) / 3 }
            else for (let j = 0; j < 3; j++) c[j] += f[j] / 3
          }
          renk = c
          // fenerin camı ayrı malzeme: gece diğer fenerlerle birlikte parlar
          if (ad === 'fener' && c[0] > 0.3 && c[0] > c[2] * 1.8) yer = 'fener_isik'
        }
        const g = ucgenler[yer] ??= { p: [], n: [], u: [], c: [], doku }
        for (const v of u3) {
          const a = P.getElement(v, []), b = N.getElement(v, []), p = [0, 1, 2].map((j) => M[j] * a[0] + M[4 + j] * a[1] + M[8 + j] * a[2] + M[12 + j]), n = [0, 1, 2].map((j) => M[j] * b[0] + M[4 + j] * b[1] + M[8 + j] * b[2]), L = Math.hypot(...n) || 1
          p.forEach((x, j) => { min[j] = Math.min(min[j], x); max[j] = Math.max(max[j], x) })
          g.p.push(...p); g.n.push(...n.map((x) => x / L)); g.u.push(...(U ? U.getElement(v, []).slice(0, 2) : [0, 0]))
          g.c.push(...(renk ?? (C ? C.getElement(v, []).slice(0, 3) : [1, 1, 1])))
        }
      }
    }
  }
  const cit = ad.startsWith('cit_'), s = cit ? 1 / (max[0] - min[0]) : boy / (max[1] - min[1]), sy = cit ? 1 / max[1] : s, sz = cit ? 0.1 / (max[2] - min[2]) * (ad === 'cit_demir' ? 2 : 1) : s
  const o = [(min[0] + max[0]) / 2, cit ? 0 : min[1], (min[2] + max[2]) / 2], mesh = d.createMesh(ad)
  for (const [yer, g] of Object.entries(ucgenler)) {
    for (let i = 0; i < g.p.length; i += 3) { g.p[i] = (g.p[i] - o[0]) * s; g.p[i + 1] = (g.p[i + 1] - o[1]) * sy; g.p[i + 2] = (g.p[i + 2] - o[2]) * sz }
    const al = (tip, dizi) => d.createAccessor().setType(tip).setArray(new Float32Array(dizi)).setBuffer(tampon)
    const pr = d.createPrimitive().setMaterial(await malzeme(yer, DOKULU[Object.keys(DOKULU).find((x) => DOKULU[x] === yer)] ? g.doku : null)).setAttribute('POSITION', al('VEC3', g.p)).setAttribute('NORMAL', al('VEC3', g.n)).setAttribute('COLOR_0', al('VEC3', g.c))
    pr.setAttribute('TEXCOORD_0', al('VEC2', g.u))
    pr.setExtras({ pay })
    mesh.addPrimitive(pr)
  }
  sahne.addChild(d.createNode(ad).setMesh(mesh))
}
await d.transform(weld())
let once = 0, sonra = 0
for (const pr of d.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
  const { pay } = pr.getExtras(), ix = new Uint32Array(pr.getIndices().getArray()), P = new Float32Array(pr.getAttribute('POSITION').getArray())
  once += ix.length / 3
  pr.setExtras({})
  if (pay < 1 && ix.length > 900) pr.getIndices().setArray(new Uint32Array(MeshoptSimplifier.simplify(ix, P, 3, Math.floor((ix.length * pay) / 3) * 3, 0.03, ['Permissive'])[0]))
  sonra += pr.getIndices().getCount() / 3
}
await d.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizeColor: 8 }))
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const b = await io.writeBinary(d)
await fs.writeFile(cikti, b)
console.log(`üçgen ${once} → ${sonra}, ${(b.length / 1024).toFixed(0)} KB, malzeme ${Object.keys(mat).join(' ')}`)
