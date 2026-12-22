// Bahçe oyununun yükünü azaltır (Faz 5):
//  · ornek-kit.glb: çim ve çamlara P_<ad>__seyrek ekler (en uzak seviye).
//    Çimde yaprakların beşte biri kalır ama genişler: örtü aynı görünür, üçgen beşte bire iner.
//  · bahce.glb: yol ve kenar taşlarını sadeleştirir.
//  · agac-kit, karakter ve animasyon dosyalarını sıkıştırır; kullanılmayan animasyonları atar.
//
// Kurulum:  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
// Kullanım: node hafiflet.mjs <girdi klasörü> <çıktı klasörü> <kullanılan animasyonlar, virgüllü>
import { readdirSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, dequantize, meshopt, prune, resample, simplifyPrimitive, weld, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const [,, G, C, anim] = process.argv;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const ucgen = (m) => m.listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0);

/** Bağlı parçaları (çim yaprakları) bulur, her `n`incisini bırakıp kendi ekseni çevresinde genişletir. */
function seyrelt(doc, p, n, en) {
  const pos = p.getAttribute('POSITION'), I = Array.from(p.getIndices().getArray()), v = [0, 0, 0];
  const kimlik = new Map(), kok = [];
  const kose = (i) => { pos.getElement(i, v); const k = v.map((x) => x.toFixed(4)).join(); if (!kimlik.has(k)) { kimlik.set(k, kok.length); kok.push(kok.length); } return kimlik.get(k); };
  const bul = (a) => { while (kok[a] !== a) a = kok[a] = kok[kok[a]]; return a; };
  for (let t = 0; t < I.length; t += 3) { const a = bul(kose(I[t])); for (const q of [1, 2]) kok[bul(kose(I[t + q]))] = bul(a); }
  const parca = new Map();
  for (let t = 0; t < I.length; t += 3) { const k = bul(kose(I[t])); if (!parca.has(k)) parca.set(k, []); parca.get(k).push(I[t], I[t + 1], I[t + 2]); }
  // boya göre sırala: uzun ve kısa yapraklar eşit oranda kalsın
  const boy = (l) => Math.max(...l.map((i) => pos.getElement(i, v)[1]));
  const sirali = [...parca.values()].sort((a, b) => boy(b) - boy(a));
  const kalan = sirali.filter((_, i) => i % n === 0), yeni = [], islendi = new Set();
  for (const l of kalan) {
    const kume = [...new Set(l)], o = [0, 0];
    for (const i of kume) { pos.getElement(i, v); o[0] += v[0] / kume.length; o[1] += v[2] / kume.length; }
    // yaprağın yatayda en geniş ekseni
    let xx = 0, zz = 0, xz = 0;
    for (const i of kume) { pos.getElement(i, v); const x = v[0] - o[0], z = v[2] - o[1]; xx += x * x; zz += z * z; xz += x * z; }
    const a = 0.5 * Math.atan2(2 * xz, xx - zz), dx = Math.cos(a), dz = Math.sin(a);
    for (const i of kume) { if (islendi.has(i)) continue; islendi.add(i); pos.getElement(i, v); const u = ((v[0] - o[0]) * dx + (v[2] - o[1]) * dz) * (en - 1); pos.setElement(i, [v[0] + u * dx, v[1], v[2] + u * dz]); }
    yeni.push(...l);
  }
  p.getIndices().setArray(new Uint16Array(yeni));
  return [sirali.length, kalan.length];
}

for (const f of readdirSync(G).filter((x) => x.endsWith('.glb'))) {
  const doc = await io.read(`${G}/${f}`), root = doc.getRoot(), once = statSync(`${G}/${f}`).size;
  if (f === 'ornek-kit.glb') {
    await doc.transform(dequantize(), weld());
    for (const node of [...root.listNodes()]) {
      const ad = node.getName(), cim = /^P_Grass/.test(ad), cam = /^P_Pine/.test(ad);
      if (!(cim || cam) || /__/.test(ad)) continue;
      const kopya = (n) => {
        const k = doc.createNode(n === node ? ad + '__seyrek' : n.getName() + '__seyrek').setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
        if (n.getMesh()) {
          const mm = doc.createMesh(n.getMesh().getName() + '__seyrek');
          for (const p of n.getMesh().listPrimitives()) {
            const pp = doc.createPrimitive().setMaterial(p.getMaterial());
            for (const s of p.listSemantics()) pp.setAttribute(s, p.getAttribute(s).clone());
            pp.setIndices(p.getIndices().clone());
            if (cim) { const r = seyrelt(doc, pp, 4, 2.1); console.log('  ', ad, 'yaprak', ...r); simplifyPrimitive(pp, { simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.05 }); }
            else simplifyPrimitive(pp, { simplifier: MeshoptSimplifier, ratio: /Bark/.test(p.getMaterial().getName()) ? 0.02 : 0.3, error: 0.2 });
            mm.addPrimitive(pp);
          }
          console.log('  ', ad, ucgen(n.getMesh()), '→', ucgen(mm)); k.setMesh(mm);
        }
        for (const c of n.listChildren()) k.addChild(kopya(c));
        return k;
      };
      const k = kopya(node), ust = node.getParentNode();
      if (ust) ust.addChild(k); else (root.listScenes().find((s) => s.listChildren().includes(node)) ?? root.getDefaultScene()).addChild(k);
    }
  }
  if (f === 'bahce.glb') {
    await doc.transform(dequantize());
    for (const n of root.listNodes()) {
      const m = n.getMesh(); if (!m || m.getExtras().ok || !/^(RockPath|KM_patika|AD_kenar|Bark|Pine|Bush)/.test(n.getName())) continue;
      m.setExtras({ ok: 1 }); const a = ucgen(m);
      for (const p of m.listPrimitives()) {
        if (/Leaves/.test(p.getMaterial().getName())) continue;
        weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: /^RockPath/.test(n.getName()) ? 0.28 : 0.4, error: 0.02 });
      }
      console.log('  ', n.getName(), a, '→', ucgen(m));
    }
    for (const m of root.listMeshes()) m.setExtras({});
  }
  if (f.startsWith('anim-')) {
    const tut = new Set(anim.split(','));
    for (const a of root.listAnimations()) if (!tut.has(a.getName())) { a.listChannels().forEach((c) => c.dispose()); a.listSamplers().forEach((s) => s.dispose()); a.dispose(); }
    for (const n of root.listNodes()) { n.setMesh(null); n.setSkin(null); }
    await doc.transform(resample());
  }
  // köşe renkleri yalnız zemin ve tepelerde kullanılır; ötekilerde yer kaplar
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    if (!/^(zemin_mat|tepe_|dag)/.test(p.getMaterial()?.getName() ?? '')) for (const r of p.listSemantics().filter((x) => x.startsWith('COLOR'))) p.setAttribute(r, null);
  }
  // malzemeler birleştirilmez: oyun renk ve gölge ayarını malzeme adından okur
  await doc.transform(dedup({ propertyTypes: ['Accessor', 'Texture', 'Mesh'] }), prune({ keepLeaves: true, keepAttributes: true }));
  // meshopt() yeniden örnekleme ve nicemleme de yapar; ilk hâl dosyada zaten sıkışıksa kayıp eklenmez
  for (const e of root.listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14 }));
  await io.write(`${C}/${f}`, doc);
  console.log(f, (once / 1024) | 0, '→', (statSync(`${C}/${f}`).size / 1024) | 0, 'KB');
}
