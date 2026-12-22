// Bahçe oyunu için uzak mesafe (LOD) modelleri üretir.
// ornek-kit.glb içindeki çam ve çim kalıplarının (P_<ad>) sadeleştirilmiş kopyasını
// P_<ad>__uzak adıyla aynı dosyaya ekler. Sahne yakında tam, uzakta sade modeli çizer.
//
// Kurulum:  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
// Kullanım: node lod.mjs ornek-kit.glb ornek-kit-lod.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { simplifyPrimitive, weld, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [,, giris, cikis] = process.argv;
await MeshoptSimplifier.ready; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(giris);
await doc.transform(weld());
const root = doc.getRoot();
const ORAN = { Pine: [0.1, 0.05], Grass: [0.5, 0.02] };
const sayac = (n) => { let t = 0; const m = n.getMesh(); if (m) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; for (const c of n.listChildren()) t += sayac(c); return t; };
function kopya(n, ratio, error) {
  const k = doc.createNode(n.getName() + '__uzak').setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
  const m = n.getMesh();
  if (m) {
    const mm = doc.createMesh(m.getName() + '__uzak');
    for (const p of m.listPrimitives()) {
      const pp = doc.createPrimitive().setMaterial(p.getMaterial()).setMode(p.getMode());
      for (const sem of p.listSemantics()) pp.setAttribute(sem, p.getAttribute(sem).clone());
      if (p.getIndices()) pp.setIndices(p.getIndices().clone());
      simplifyPrimitive(pp, { simplifier: MeshoptSimplifier, ratio, error });
      mm.addPrimitive(pp);
    }
    k.setMesh(mm);
  }
  for (const c of n.listChildren()) k.addChild(kopya(c, ratio, error));
  return k;
}
for (const node of [...root.listNodes()]) {
  const ad = node.getName(); if (!ad.startsWith('P_') || ad.endsWith('__uzak')) continue;
  const tur = Object.keys(ORAN).find(k => ad.slice(2).startsWith(k)); if (!tur) continue;
  const k = kopya(node, ...ORAN[tur]);
  const ust = node.getParentNode(); if (ust) ust.addChild(k); else (root.listScenes().find(sc => sc.listChildren().includes(node)) ?? root.getDefaultScene()).addChild(k);
  console.log(ad, Math.round(sayac(node)), '→', Math.round(sayac(k)));
}
await doc.transform(prune({ keepAttributes: true }));
await io.write(cikis, doc);
