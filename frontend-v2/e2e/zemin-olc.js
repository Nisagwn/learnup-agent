// Sayfanın içinde çalışır: dibi zeminden `pay` metreden fazla yukarıda kalan nesneleri döndürür.
import * as THREE from 'three'
import { yuzeyKur } from '../src/components/bahce-oyun/yuzey'

export function havadakiler(sahne, pay = 0.05) {
  sahne.updateMatrixWorld(true)
  const zeminler = [], suAglari = [], parcalar = []
  const kaplar = (o) => o.isMesh && o.material && !Array.isArray(o.material)
  sahne.traverse((o) => { if (!kaplar(o)) return; if (/^(zemin_mat|tepe_)/.test(o.material.name)) zeminler.push({ ag: o }); if (o.material.name === 'gol_su') suAglari.push({ ag: o }) })
  const yer = yuzeyKur(zeminler), su = yuzeyKur(suAglari)
  // yakın tepe gölün üstünde çizilmez: orada zemin ağının kendisi geçerlidir
  const bahce = yuzeyKur(zeminler.filter((z) => z.ag.material.name === 'zemin_mat'))
  const taban = (x, z) => { const s = su(x, z); return s === null ? yer(x, z) : Math.max(s, bahce(x, z) ?? s) }

  const v = new THREE.Vector3(), m = new THREE.Matrix4()
  const parca = (ad, noktalar) => {
    const p = { ad, kutu: new THREE.Box3(), acik: Infinity, x: 0, z: 0 }
    for (let i = 0; i < noktalar.length; i += 3) p.kutu.expandByPoint(v.set(noktalar[i], noktalar[i + 1], noktalar[i + 2]))
    const esik = p.kutu.min.y + 0.01 + (p.kutu.max.y - p.kutu.min.y) * 0.03
    // parçanın en alttaki köşeleri altındaki zemine göre ölçülür
    for (let i = 0; i < noktalar.length; i += 3) if (noktalar[i + 1] <= esik) { const y = taban(noktalar[i], noktalar[i + 2]), a = y === null ? 99 : noktalar[i + 1] - y; if (a < p.acik) Object.assign(p, { acik: a, x: noktalar[i], z: noktalar[i + 2] }) }
    parcalar.push(p)
  }
  sahne.traverse((o) => {
    // adı olmayan malzemeler gökyüzü, canlılar ve parıltılardır; kilit kalıpları gizlidir, karakterin kendi fiziği vardır
    if (!kaplar(o) || o.isSkinnedMesh || !o.material.name || /^(zemin_mat|tepe_|dag|gol_su|ranger)/.test(o.material.name)) return
    for (let u = o; u; u = u.parent) if (!u.visible && !u.userData.seviye) return
    const poz = o.geometry.attributes.position, n = poz.count
    if (o.isInstancedMesh) {
      // dipteki ve tepedeki köşeler kutuyu ve dibi belirlemeye yeter
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld)
        const k = new Float32Array(n * 3)
        for (let j = 0; j < n; j++) v.fromBufferAttribute(poz, j).applyMatrix4(m).toArray(k, j * 3)
        parca(o.material.name, k)
      }
      return
    }
    // birleşik ağ: aynı yerdeki köşeler tek sayılır, üçgenle bağlı köşeler bir parçadır
    const ust = new Int32Array(n).map((_, i) => i), kok = (i) => { while (ust[i] !== i) i = ust[i] = ust[ust[i]]; return i }, yerler = new Map(), k = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(poz, i).applyMatrix4(o.matrixWorld).toArray(k, i * 3)
      const a = `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`
      if (yerler.has(a)) ust[kok(i)] = kok(yerler.get(a)); else yerler.set(a, i)
    }
    const ix = o.geometry.index
    for (let i = 0; i < (ix?.count ?? n); i += 3) for (const j of [1, 2]) ust[kok(ix ? ix.getX(i + j) : i + j)] = kok(ix ? ix.getX(i) : i)
    const gr = new Map()
    for (let i = 0; i < n; i++) { const r = kok(i); if (!gr.has(r)) gr.set(r, []); gr.get(r).push(k[i * 3], k[i * 3 + 1], k[i * 3 + 2]) }
    for (const l of gr.values()) parca(o.material.name, l)
  })

  /** Birbirine değen parçalar bir nesnedir; nesnenin en yakın dibi sayılır. */
  const kumele = (l) => {
    const ust = l.map((_, i) => i), kok = (i) => { while (ust[i] !== i) i = ust[i] = ust[ust[i]]; return i }, H = 2, kova = new Map()
    l.forEach((p, i) => { p.genis = p.kutu.clone().expandByScalar(0.03); const { min, max } = p.genis
      for (let a = Math.floor(min.x / H); a <= Math.floor(max.x / H); a++) for (let b = Math.floor(min.z / H); b <= Math.floor(max.z / H); b++) {
        const no = a + ',' + b
        if (!kova.has(no)) kova.set(no, [])
        for (const j of kova.get(no)) if (kok(i) !== kok(j) && l[j].genis.intersectsBox(p.genis)) ust[kok(i)] = kok(j)
        kova.get(no).push(i)
      } })
    const en = new Map()
    l.forEach((p, i) => { const r = kok(i); if (!en.has(r) || p.acik < en.get(r).acik) en.set(r, p) })
    return [...en.values()]
  }
  const govde = parcalar.filter((p) => /^Bark/.test(p.ad)), nesne = [...kumele(govde), ...kumele(parcalar)]
  return { parca: parcalar.length, govde: govde.length, nesne: nesne.length, hava: nesne.filter((p) => p.acik > pay).map((p) => `${p.ad} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) ${(p.acik * 100).toFixed(0)} cm`) }
}
