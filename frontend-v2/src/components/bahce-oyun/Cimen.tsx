import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { cukurlar, yatakYonu } from './cukur'
import { useBahce } from './durum'
import { FIDANLIK } from './fidanlik'
import type { KademeAyari } from './kademe'
import { oyuncuKonum } from './kamera'
import { ortuMalzemesi } from './malzeme'
import { temasHaritasi, yerHaritasi, ZEMIN_TEMAS, ZEMIN_YER, type Bos } from './temas'
import type { Harita } from './veri'
import type { Yuzey } from './yuzey'

/*
 * ÇİM ÖRTÜSÜ — kısa ve sık çim, tek çizim çağrısı.
 * Tutamlar kameranın önünde duran bir karede döşelidir; kare ilerledikçe arkada kalan tutam öne geçer, yeri
 * dünyada sabit kaldığı için bu seçilmez. Yükseklik, renk ve seyrelme gölgelendiricide hesaplanır (malzeme.ts):
 * kök zeminle aynı renktedir, uzakta tutamlar kısalıp zemine karışır.
 */
function tutam(yaprak: number, dilim: number): THREE.BufferGeometry {
  const p: number[] = [], ix: number[] = []
  for (let i = 0; i < yaprak; i++) {
    const a = i * 2.4, r = 0.035 + 0.05 * ((i * 0.618) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r, yon = a + 1.1, c = Math.cos(yon) * 0.0085, s = Math.sin(yon) * 0.0085, boy = 0.7 + 0.5 * ((i * 0.37) % 1), ilk = p.length / 3
    // dışa doğru hafifçe yatan, uca doğru incelen yaprak
    const nokta = (t: number, en: number) => p.push(x * (1 + t * t * 0.9) + c * en, t * boy, z * (1 + t * t * 0.9) + s * en)
    for (let d = 0; d < dilim; d++) { const t = d / dilim; nokta(t, 1 - t * 0.45); nokta(t, -(1 - t * 0.45)) }
    nokta(1, 0)
    for (let d = 0; d < dilim; d++) { const b = ilk + d * 2; if (d < dilim - 1) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else ix.push(b, b + 1, b + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(ix)
  return g
}

export default function Cimen({ har, kalite, zemin, golde }: {
  har: Harita; kalite: KademeAyari; golde: (x: number, z: number) => number
  zemin: { ag: THREE.Mesh; yuzey: Yuzey }
}) {
  const { scene } = useThree()
  const { adet, yaricap, yaprak, dilim } = kalite.ortu
  const { ag, merkez } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry(), t = tutam(yaprak, dilim), yer = new Float32Array(adet * 4)
    g.index = t.index
    g.setAttribute('position', t.attributes.position); g.setAttribute('normal', t.attributes.normal)
    // altın oranlı dizi: her yere eşit dağılır, sıra sıra dizilmez
    for (let i = 0; i < adet; i++) yer.set([((i * 0.7548776662) % 1) * yaricap * 2, ((i * 0.5698402909) % 1) * yaricap * 2, (i * 0.618034) % 1, (i * 0.381966 * 7.3) % 1], i * 4)
    g.setAttribute('yer', new THREE.InstancedBufferAttribute(yer, 4))
    g.instanceCount = adet
    const merkez = { value: new THREE.Vector2() }
    const ag = new THREE.Mesh(g, ortuMalzemesi(merkez, yaricap))
    ag.name = 'cim-ortusu'
    ag.frustumCulled = false; ag.receiveShadow = true; ag.raycast = () => {}
    // gölge alan nesne yumuşak gölgede haritaya da çizilir; çimde buna gerek yok
    ag.onBeforeShadow = () => { g.instanceCount = 0 }
    ag.onAfterShadow = () => { g.instanceCount = adet }
    return { ag, merkez }
  }, [adet, yaricap, yaprak, dilim])
  useEffect(() => () => { ag.geometry.dispose(); (ag.material as THREE.Material).dispose() }, [ag])

  useEffect(() => {
    const t = yerHaritasi(zemin.ag, zemin.yuzey)
    ZEMIN_YER.value = t
    return () => t.dispose()
  }, [zemin])

  // bir şey dikilince, büyüyünce ya da çit açılınca temas gölgesi ve çimin boşlukları tazelenir
  useEffect(() => {
    let doku: THREE.DataTexture | null = null, sira = 0
    const kur = () => {
      const { dikili, mod } = useBahce.getState(), yatak = (x: number, z: number): Bos => ({ x, z, en: FIDANLIK.en + 0.06, boy: FIDANLIK.boy + 0.06, yon: yatakYonu({ x, z }) })
      const bos = [...cukurlar.liste.map((c) => yatak(c.x, c.z)), ...dikili.filter((d) => d.agac?.evre === 'tohum').map((d) => yatak(d.x, d.z))]
      if (mod === 'ornek') for (const a of har.agac) bos.push({ x: a.p[0], z: a.p[1], en: 1, boy: 1, yon: 0 })
      doku = temasHaritasi(scene, har, golde, bos, doku)
      ZEMIN_TEMAS.value = doku
    }
    const bekle = (ms: number) => { window.clearTimeout(sira); sira = window.setTimeout(kur, ms) }
    kur()
    bekle(1200) // kulübe ve süsler ilk karelerden sonra yerine oturur
    const birak = useBahce.subscribe((a, b) => { if (a.dikili !== b.dikili || a.surum !== b.surum || a.acikUniteler !== b.acikUniteler || a.anlar !== b.anlar) bekle(900) })
    return () => { window.clearTimeout(sira); birak(); doku?.dispose() }
  }, [scene, har, golde])

  useFrame(({ camera }) => {
    // kare, kameranın baktığı yöne doğru kaydırılır; kuşbakışında örtü zaten seçilmez
    const e = camera.matrixWorld.elements, L = Math.hypot(e[8], e[10]) || 1, ileri = yaricap * 0.86
    const d = Math.hypot(camera.position.x - oyuncuKonum.x, camera.position.z - oyuncuKonum.z), geri = Math.max(0, Math.min(d, 12) - yaricap * 0.55)
    merkez.value.set(camera.position.x - (e[8] / L) * (ileri + geri), camera.position.z - (e[10] / L) * (ileri + geri))
    ag.visible = camera.position.y < 22
  })
  return <primitive object={ag} />
}
