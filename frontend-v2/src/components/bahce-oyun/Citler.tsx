import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { kapaliCit, TEMA } from './adacik'
import { Birlesikler, citMalzemesi, useAdaKit } from './Adaciklar'
import { citKur, takimlariKur, type Serit } from './adaParca'
import { useBahce } from './durum'
import { golgeTazele } from './hafif'
import { patlat } from './Parcacik'
import { varlik, yukseklik, type Adacik, type Harita } from './veri'

/*
 * ÇİTLER VE KİLİTLER — veriye göre kurulur (eskiden Blender sahnesinde üç adacığa gömülüydü).
 * · Kilitli adacık kendi dersinin çitiyle çepeçevre çevrilidir; hepsi tek çizim çağrısı.
 * · Kilidi yeni açılan adacık kendi parçalarıyla durur ve "an" oynayınca çit kapıdan başlayarak iner,
 *   kapının yanındaki süsler ve kısa çitler yerden yükselir.
 * Çarpışma ve yol bulma aynı çizgiyi harita.engel.cit'ten okur (durum.ts → gercekYukle).
 */
function kapaliSerit(har: Harita, a: Adacik): Serit {
  const { c } = kapaliCit(har, a)
  return { tur: TEMA[a.ad]?.cit ?? 'cit_ray', renk: TEMA[a.ad]?.citRenk ?? '#a8784c', c, s0: -c.toplam / 2, s1: c.toplam / 2, merkez: a.merkez }
}

/** Asma kilit modeli sahneden (KL_Din) kopyalanır. */
function useKilit() {
  const { scene } = useGLTF(varlik('bahce.glb'))
  return useMemo(() => {
    const k = (scene.getObjectByName('KL_Din') ?? new THREE.Group()).clone(true)
    k.position.set(0, 0, 0)
    k.rotation.set(0, 0, 0)
    k.traverse((o) => { o.visible = true; o.matrixAutoUpdate = true })
    return k
  }, [scene])
}

function KilitliCitler({ har, adaciklar, kilit }: { har: Harita; adaciklar: Adacik[]; kilit: THREE.Object3D }) {
  const kit = useAdaKit()
  const { cit, kilitler } = useMemo(() => {
    const g = citKur(kit, har, adaciklar.map((a) => kapaliSerit(har, a)))
    return {
      cit: g ? [{ g, m: citMalzemesi() }] : [],
      kilitler: adaciklar.map((a) => {
        const n = kilit.clone(true), { kapi } = kapaliCit(har, a)
        n.position.set(kapi.x, yukseklik(har.yukseklik, kapi.x, kapi.z) + 0.36, kapi.z)
        n.rotation.y = kapi.yon
        return { id: a.id, n }
      }),
    }
  }, [kit, har, adaciklar, kilit])
  return <>
    <Birlesikler liste={cit} />
    {kilitler.map((k) => <primitive key={k.id} object={k.n} />)}
  </>
}

/** Açılan adacık: kilit titrer ve düşer, çit kapıdan iki yana doğru toprağa iner, süsler yükselir. */
function AcilanCit({ har, a, kilit }: { har: Harita; a: Adacik; kilit: THREE.Object3D }) {
  const kit = useAdaKit()
  const { cit, asil, enUzak, orta, yeni, kapi } = useMemo(() => {
    const g = citKur(kit, har, [kapaliSerit(har, a)]), d = har.ada?.find((x) => x.id === a.id), t = TEMA[a.ad]
    const kisa = d && t ? citKur(kit, har, d.seritler.map((s) => ({ ...s, tur: t.cit, renk: t.citRenk, dis: true, merkez: a.merkez }))) : null
    return {
      cit: g ? [{ g, m: citMalzemesi() }] : [], asil: g ? (g.attributes.position.array as Float32Array).slice() : null,
      enUzak: g ? Math.max(...(g.attributes.uzak.array as Float32Array)) : 1,
      orta: d ? takimlariKur(kit, har, [d.orta], 1.25) : [],
      yeni: [...(d ? takimlariKur(kit, har, d.takimlar) : []), ...(kisa ? [{ g: kisa, m: citMalzemesi() }] : [])],
      kapi: kapaliCit(har, a).kapi,
    }
  }, [kit, har, a])
  const asma = useMemo(() => kilit.clone(true), [kilit])
  const oynuyor = useBahce((s) => s.anAsama === 'oynat' && s.anlar[0]?.tur === 'kilit' && s.anlar[0].adaId === a.id)
  const t = useRef(0)
  const patladi = useRef(0)
  const ortaRef = useRef<THREE.Group>(null), yeniRef = useRef<THREE.Group>(null)
  const y0 = yukseklik(har.yukseklik, kapi.x, kapi.z) + 0.36, yOrta = yukseklik(har.yukseklik, a.merkez[0], a.merkez[1])
  useEffect(() => { yeniRef.current?.position.setY(-1.6) }, [])
  useFrame((_, dt) => {
    if (oynuyor) { t.current += Math.min(0.05, dt); golgeTazele(0.4) }
    const s = t.current
    const titre = s > 0 && s < 0.55 ? Math.sin(s * 55) * 0.22 * (s / 0.55) : 0
    const dus = Math.max(0, s - 0.55)
    asma.position.set(kapi.x + Math.sin(kapi.yon) * dus * 0.5, Math.max(y0 - 0.3, y0 + dus * 0.9 - 6 * dus * dus), kapi.z + Math.cos(kapi.yon) * dus * 0.5)
    asma.rotation.set(Math.min(1.5, dus * 4), kapi.yon, titre)
    asma.scale.setScalar(Math.max(0.001, 1 - Math.max(0, dus - 0.9) * 2))
    if (s > 0.55 && patladi.current < 1) {
      patladi.current = 1
      patlat({ x: kapi.x, y: y0 + 0.3, z: kapi.z, adet: 36, yaricap: 0.25, guc: 1.8, renkler: ['#f3d270', '#D4A373', '#fff1c9'] })
    }
    if (s > 1.1 && patladi.current < 2) {
      patladi.current = 2
      patlat({ x: a.merkez[0], y: yOrta + 0.5, z: a.merkez[1], adet: 40, yaricap: 0.5, guc: 1.6, renkler: [TEMA[a.ad]?.cicek ?? '#fff1c9', '#fff1c9', '#b5e08c'] })
    }
    if (ortaRef.current) { const k = Math.min(1, Math.max(0, (s - 1) / 0.5)); ortaRef.current.position.y = -2.4 * k * k; ortaRef.current.visible = k < 1 }
    if (yeniRef.current) { const p = Math.min(1, Math.max(0, (s - 1.7) / 0.8)) - 1; yeniRef.current.position.y = -1.6 * (1 - (1 + 2.2 * p * p * p + 1.2 * p * p)) }
    if (s <= 0.6 || !asil || !cit[0]) return
    const P = cit[0].g.attributes.position as THREE.BufferAttribute, U = cit[0].g.attributes.uzak as THREE.BufferAttribute
    for (let i = 0; i < P.count; i++) {
      const k = Math.min(1, Math.max(0, s - 0.7 - (U.getX(i) / enUzak) * 1.1) / 0.55)
      P.setY(i, asil[i * 3 + 1] - k * k * 1.25)
    }
    P.needsUpdate = true
  })
  return <>
    <Birlesikler liste={cit} />
    <group ref={ortaRef}><Birlesikler liste={orta} /></group>
    <group ref={yeniRef}><Birlesikler liste={yeni} /></group>
    <primitive object={asma} />
  </>
}

export default function Citler({ har }: { har: Harita }) {
  const kilit = useKilit()
  const anlar = useBahce((s) => s.anlar)
  const kilitli = useMemo(() => har.adacik.filter((a) => a.kilitli), [har])
  return <>
    <KilitliCitler har={har} adaciklar={kilitli} kilit={kilit} />
    {anlar.map((an) => {
      const a = an.tur === 'kilit' ? har.adacik.find((x) => x.id === an.adaId) : undefined
      return a ? <AcilanCit key={a.id} har={har} a={a} kilit={kilit} /> : null
    })}
  </>
}
