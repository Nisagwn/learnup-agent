// Bahçe sahnesindeki KAPI_<ders> parçalarına gömülü çitleri ayıklar: her parçada yalnız
// iki tabela direği (en yüksek iki kutu) kalır. Çitler artık oyunda veriye göre kurulur
// (frontend-v2/src/components/bahce-oyun/Citler.tsx).
//
// Kurulum:  npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
// Kullanım: node cit-ayikla.mjs bahce.glb bahce-citsiz.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [,, giris, cikis] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(giris);
for (const n of doc.getRoot().listNodes()) {
  if (!/^KAPI_(?!tabela)/.test(n.getName())) continue;
  for (const p of n.getMesh().listPrimitives()) {
    const pos = p.getAttribute('POSITION'), idx = p.getIndices(), I = Array.from(idx.getArray());
    if (I.length / 3 <= 24) continue;
    // konuma göre kaynaşmış köşelerle bağlı bileşenler
    const kimlik = new Map(), kok = [], v = [0, 0, 0];
    const kose = (i) => { pos.getElement(i, v); const k = v.map((x) => x.toFixed(5)).join(); if (!kimlik.has(k)) { kimlik.set(k, kok.length); kok.push(kok.length); } return kimlik.get(k); };
    const bul = (a) => { while (kok[a] !== a) a = kok[a] = kok[kok[a]]; return a; };
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => bul(kose(I[t + k]))); kok[a] = kok[c]; kok[bul(b)] = kok[c]; }
    const boy = new Map();
    for (let t = 0; t < I.length; t++) { pos.getElement(I[t], v); const k = bul(kose(I[t])); boy.set(k, Math.max(boy.get(k) ?? -1e9, v[1])); }
    const sirali = [...boy.entries()].sort((a, b) => b[1] - a[1]);
    const kal = new Set(sirali.slice(0, 2).map((x) => x[0]));
    const yeni = []; for (let t = 0; t < I.length; t += 3) if (kal.has(bul(kose(I[t])))) yeni.push(I[t], I[t + 1], I[t + 2]);
    console.log(n.getName(), 'bileşen', boy.size, 'boylar', sirali.slice(0, 4).map((x) => x[1].toFixed(2)).join(' '), 'üçgen', I.length / 3, '→', yeni.length / 3);
    idx.setArray(new Uint16Array(yeni));
  }
}
await io.write(cikis, doc);
