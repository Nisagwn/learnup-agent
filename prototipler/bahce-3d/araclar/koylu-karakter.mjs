/*
 * ÇİFTÇİ ve DENİZCİ — Cozy Chibi ücretsiz örneklerinden oyunun karakterlerini hazırlar.
 * Gövde, saç, kıyafet tek modele ve tek dokuya iner (bir çizim çağrısı); sulama kabı sağ elde ayrı durur.
 *   npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
 *   node koylu-karakter.mjs <Farm & Fishing örneği> <Modular örneği> <çıktı klasörü>
 * Lisans ham modellerin paylaşılmasını yasaklar: indirilen dosyalar repoya konmaz (LISANS.md).
 */
import { NodeIO, Document } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions'
import { prune, quantize, resample } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import path from 'node:path'

const [CIFTLIK, MODULER, CIKTI] = process.argv.slice(2)
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const oku = (kok, y) => io.read(path.join(kok, y))

const ciftci = await oku(CIFTLIK, 'Farmer_Sunbloom.glb'), beden = await oku(MODULER, '01_BaseBody/GLB/CozyChibi_BaseBody.glb')
const parca = (y) => oku(MODULER, y)
const KISILER = {
  farmer: [[ciftci, /./]],
  sailor: [
    [beden, /^(body_skin|head_skin|mouth|nose_default|socks)/],
    [await parca('02_Appearance/Hair_Normal/GLB/Hair_Bob.glb'), /./], [await parca('02_Appearance/Eyes/GLB/Eyes_Button.glb'), /./],
    [await parca('03_Outfits/Tops/GLB/Top_TideSailorKnit.glb'), /./], [await parca('03_Outfits/Bottoms/GLB/Bottom_IndigoDenimShorts.glb'), /./],
    [await parca('03_Outfits/Shoes/GLB/Shoes_IvoryStrapSneakers.glb'), /./],
  ],
}
const SAC = [0.102, 0.03, 0.014] // denizcinin saçı gri gelir, rengi biz veririz (doğrusal)
/** Ağ adı → kalan üçgen payı. Yüz parçalarına dokunulmaz. */
const PAY = [[/^body_skin/, 0.36], [/^head_skin/, 0.6], [/^socks/, 0.5], [/^Hair/, 0.6], [/skimmer/, 0.75], [/dungarees/, 0.7], [/boots|Shoes/, 0.55], [/^(Top|Bottom)/, 0.55], [/^WateringCan/, 0.5]]
const HUCRE = 512, IZGARA = { farmer: [2, 2], sailor: [3, 2] } // dokuların yan yana dizilişi; son hücre beyaz

async function topla(liste, [SUTUN, SATIR]) {
  const BEYAZ = SUTUN * SATIR - 1
  const dokular = [], V = { poz: [], nor: [], uv: [], renk: [], ek: [], ag: [], ix: [] }, kap = { poz: [], nor: [], uv: [], renk: [], ix: [] }
  let eklemler = null, ters = null
  for (const [d, r] of liste) {
    const ters2 = d.getRoot().listSkins()[0], ad2 = ters2.listJoints().map((j) => j.getName()), m2 = [...ters2.getInverseBindMatrices().getArray()]
    if (!eklemler) { eklemler = ad2; ters = m2 }
    if (ad2.join() !== eklemler.join() || m2.some((x, i) => Math.abs(x - ters[i]) > 1e-3)) throw Error('iskeletler uyuşmuyor')
    for (const dugum of d.getRoot().listNodes()) {
      const ag = dugum.getMesh()
      if (!ag || !(r.test(dugum.getName()) || r.test(ag.getName()))) continue
      const H = ag.getName() === 'WateringCan' ? kap : V
      for (const p of ag.listPrimitives()) {
        const mat = p.getMaterial(), doku = mat.getBaseColorTexture()
        let hucre = BEYAZ, doseme = null
        // kendini tekrarlayan doku (saç) atlasa giremez: rengi köşelere işlenir
        if (doku && [...p.getAttribute('TEXCOORD_0').getArray()].some((t) => t < -0.001 || t > 1.001)) {
          const { data, info } = await sharp(Buffer.from(doku.getImage())).removeAlpha().blur(3).raw().toBuffer({ resolveWithObject: true })
          doseme = (u, v) => { const x = Math.floor((u - Math.floor(u)) * info.width), y = Math.floor((v - Math.floor(v)) * info.height); return [0, 1, 2].map((a) => (data[(y * info.width + x) * info.channels + a] / 255) ** 2.2) }
        } else if (doku) {
          const ham = Buffer.from(doku.getImage())
          hucre = dokular.findIndex((x) => x.equals(ham))
          if (hucre < 0) hucre = dokular.push(ham) - 1
          if (hucre >= BEYAZ) throw Error('atlas doldu')
        }
        const al = (s) => p.getAttribute(s), poz = al('POSITION'), n = poz.getCount(), c = al('COLOR_0'), uv = al('TEXCOORD_0'), e = []
        const f = /hair|brow/.test(mat.getName()) && liste.length > 1 ? SAC : mat.getBaseColorFactor()
        const P = new Float32Array(poz.getArray()), pay = PAY.find(([q]) => q.test(ag.getName()))?.[1]
        let ix = new Uint32Array(p.getIndices().getArray())
        const hedef = Math.floor((ix.length * pay) / 3) * 3
        if (pay && c && !doku) { // rengi köşede duran parça: kurdele, düğme ve çiçeğin sınırı da korunur
          const C = new Float32Array(n * 3)
          for (let i = 0; i < n; i++) C.set(c.getElement(i, e).slice(0, 3), i * 3)
          ix = MeshoptSimplifier.simplifyWithAttributes(ix, P, 3, C, 3, [1, 1, 1], null, hedef, 0.02, ['Permissive'])[0]
        } else if (pay) ix = MeshoptSimplifier.simplify(ix, P, 3, hedef, 0.02, ['Permissive'])[0]
        const yeni = new Map()
        for (const i of ix) {
          if (!yeni.has(i)) {
            yeni.set(i, H.poz.length / 3)
            H.poz.push(...poz.getElement(i, e).slice(0, 3)); H.nor.push(...al('NORMAL').getElement(i, e).slice(0, 3))
            const [u, v] = doku && !doseme ? uv.getElement(i, e) : [0.5, 0.5], b = doseme ? doseme(...uv.getElement(i, e)) : [1, 1, 1]
            const k = 2 / HUCRE, s = (t) => k + Math.min(1, Math.max(0, t)) * (1 - 2 * k) // kenardan komşu hücre sızmasın
            H.uv.push(((hucre % SUTUN) + s(u)) / SUTUN, (Math.floor(hucre / SUTUN) + s(v)) / SATIR)
            const q = c ? c.getElement(i, e) : [1, 1, 1]
            H.renk.push(...[0, 1, 2].map((a) => Math.min(1, q[a] * f[a] * b[a])), 1)
            if (H === V) { V.ek.push(...al('JOINTS_0').getElement(i, e)); V.ag.push(...al('WEIGHTS_0').getElement(i, e)) }
          }
          H.ix.push(yeni.get(i))
        }
      }
    }
  }
  const atlas = await sharp({ create: { width: HUCRE * SUTUN, height: HUCRE * SATIR, channels: 3, background: '#fff' } })
    .composite(await Promise.all(dokular.map(async (b, i) => ({ input: await sharp(b).resize(HUCRE, HUCRE, { fit: 'fill' }).png().toBuffer(), left: (i % SUTUN) * HUCRE, top: Math.floor(i / SUTUN) * HUCRE }))))
    .webp({ quality: 88 }).toBuffer()
  return { V, kap, eklemler, ters, atlas }
}

/** Örnekteki iskeleti aynı ad ve duruşla yeni belgeye kurar. */
function iskelet(d, kaynak) {
  const E = new Map(), kur = (n) => {
    const y = d.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale())
    E.set(n.getName(), y)
    for (const c of n.listChildren()) if (!c.getMesh()) y.addChild(kur(c))
    return y
  }
  const rig = d.createNode('ChibiRig').addChild(kur(kaynak.getRoot().listNodes().find((n) => n.getName() === 'root')))
  d.createScene('s').addChild(rig)
  return { rig, E }
}
async function yaz(d, ad) {
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  const b = await io.writeBinary(d)
  await import('node:fs/promises').then((f) => f.writeFile(path.join(CIKTI, ad), b))
  console.log(ad, Math.round(b.length / 1024) + ' KB')
}

for (const [ad, liste] of Object.entries(KISILER)) {
  const { V, kap, eklemler, ters, atlas } = await topla(liste, IZGARA[ad]), d = new Document(), tampon = d.createBuffer()
  if (!kap.ix.length) Object.assign(kap, (await topla([[ciftci, /^WateringCan$/]], IZGARA[ad])).kap)
  const ek = (tur, dizi, norm = false) => d.createAccessor().setType(tur).setArray(dizi).setNormalized(norm).setBuffer(tampon)
  d.createExtension(EXTTextureWebP).setRequired(true)
  const mat = d.createMaterial('koylu').setMetallicFactor(0).setRoughnessFactor(0.85).setBaseColorTexture(d.createTexture('koylu').setImage(new Uint8Array(atlas)).setMimeType('image/webp'))
  const agYap = (isim, H) => {
    const p = d.createPrimitive().setMaterial(mat).setIndices(ek('SCALAR', new Uint16Array(H.ix)))
      .setAttribute('POSITION', ek('VEC3', new Float32Array(H.poz))).setAttribute('NORMAL', ek('VEC3', new Float32Array(H.nor)))
      .setAttribute('TEXCOORD_0', ek('VEC2', new Float32Array(H.uv))).setAttribute('COLOR_0', ek('VEC4', new Uint16Array(H.renk.map((x) => Math.round(x * 65535))), true))
    if (H.ek) p.setAttribute('JOINTS_0', ek('VEC4', new Uint8Array(H.ek))).setAttribute('WEIGHTS_0', ek('VEC4', new Float32Array(H.ag)))
    return d.createMesh(isim).addPrimitive(p)
  }
  const { rig, E } = iskelet(d, liste[0][0])
  const deri = d.createSkin('deri').setInverseBindMatrices(ek('MAT4', new Float32Array(ters))).setSkeleton(E.get('root'))
  for (const j of eklemler) deri.addJoint(E.get(j))
  rig.addChild(d.createNode('govde').setMesh(agYap('govde', V)).setSkin(deri))
  E.get('hand_r').addChild(d.createNode('SulamaKabi').setMesh(agYap('SulamaKabi', kap)))
  await d.transform(quantize({ pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0)$/ }))
  console.log(ad, 'gövde', V.ix.length / 3, 'kap', kap.ix.length / 3, 'üçgen')
  await yaz(d, `karakter-${ad}.glb`)
}

/* Hareketler: adlar KayKit dosyalarıyla aynı, oyun hepsini aynı yerden bulur. */
{
  const d = new Document(), tampon = d.createBuffer(), { E } = iskelet(d, beden)
  E.get('hand_r').addChild(d.createNode('SulamaKabi')); E.set('WateringCan', E.get('hand_r').listChildren().at(-1))
  const klip = (kaynak, kn, ad, an) => {
    const a = d.createAnimation(ad), k = kaynak.getRoot().listAnimations().find((x) => x.getName() === kn)
    for (const c of k.listChannels()) {
      const h = c.getTargetNode().getName(), y = c.getTargetPath()
      if (!E.has(h) || y === 'weights' || (h === 'WateringCan' && y === 'scale')) continue
      let g = c.getSampler().getInput().getArray(), o = c.getSampler().getOutput().getArray()
      const b = o.length / g.length
      if (an !== undefined) { // tek duruş: havadaki an
        let i = g.findIndex((t) => t >= an); if (i < 0) i = g.length - 1
        o = (h === 'root' || h === 'hips') && y === 'translation' ? E.get(h).getTranslation() : o.slice(i * b, i * b + b)
        o = new Float32Array([...o, ...o]); g = new Float32Array([0, 0.5])
      }
      const s = d.createAnimationSampler().setInterpolation(c.getSampler().getInterpolation())
        .setInput(d.createAccessor().setType('SCALAR').setArray(new Float32Array(g)).setBuffer(tampon))
        .setOutput(d.createAccessor().setType(b === 4 ? 'VEC4' : 'VEC3').setArray(new Float32Array(o)).setBuffer(tampon))
      a.addSampler(s).addChannel(d.createAnimationChannel().setTargetNode(E.get(h)).setTargetPath(y).setSampler(s))
    }
  }
  // zıplamanın tepe anı: kalçanın ya da kökün en yüksek olduğu kare
  let tepe = [0, -1]
  for (const c of beden.getRoot().listAnimations().find((x) => x.getName() === 'jump').listChannels()) {
    if (c.getTargetPath() !== 'translation' || !/^(root|hips)$/.test(c.getTargetNode().getName())) continue
    const g = c.getSampler().getInput().getArray(), o = c.getSampler().getOutput().getArray()
    for (let i = 0; i < g.length; i++) { const y = o[i * 3 + 1] - c.getTargetNode().getTranslation()[1]; if (y > tepe[1]) tepe = [g[i], y] }
  }
  console.log('zıplama tepesi', tepe)
  klip(beden, 'idle', 'Idle_A'); klip(beden, 'walk', 'Walking_A'); klip(beden, 'run', 'Running_A'); klip(beden, 'jump', 'Jump_Idle', tepe[0])
  klip(beden, 'poke', 'Interact'); klip(ciftci, 'water', 'Water')
  await d.transform(resample(), prune({ keepLeaves: true }))
  await yaz(d, 'anim-koylu.glb')
}
