import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { adaCicekleri, TEMA } from './adacik'
import { citKur, kitHazirla, takimlariKur, type Birlesik } from './adaParca'
import { useBahce } from './durum'
import { golgeTazele, lambertle } from './hafif'
import { ISIK } from './Isik'
import { dersCicegi, malzemeDuzelt, salla, ZAMAN } from './malzeme'
import type { SahneAyar } from './Sahne'
import { varlik, yukseklik, type Harita } from './veri'

/*
 * DERS ADACIKLARI — çitler, kapı önü süsleri, ders renginde çiçekler ve tabeladaki ders adı.
 * Yerleri adacik.ts belirler. Süsler malzeme başına, çitler tek parça birleştirilir: dokuz adacık ~8 çizim çağrısı.
 * Kilitli adacığın kapalı çiti ve açılma anı Citler.tsx'tedir.
 */

/** Kit sahnesi; bütün bileşenler aynı hazırlanmış kopyayı kullanır. */
export function useAdaKit(): THREE.Object3D {
  const { scene } = useGLTF(varlik('ada-kit.glb'))
  const { gl } = useThree()
  return useMemo(() => { kitHazirla(scene, Math.min(8, gl.capabilities.getMaxAnisotropy())); return scene }, [scene, gl])
}

export function Birlesikler({ liste }: { liste: Birlesik[] }) {
  useEffect(() => { golgeTazele(1); return () => liste.forEach((x) => x.g.dispose()) }, [liste])
  return <>{liste.map((x) => <mesh key={x.g.uuid} geometry={x.g} material={x.m} castShadow receiveShadow dispose={null} />)}</>
}

/** Çitlerin ortak malzemesi: rengi köşelerdedir. */
let citMat: THREE.Material | null = null
export function citMalzemesi() {
  if (!citMat) { const m = new THREE.MeshLambertMaterial({ name: 'AK_cit' }); malzemeDuzelt(m, { anizotropi: 1, alfaKapsama: false }); m.vertexColors = true; citMat = m }
  return citMat
}

/* ---------------- çiçekler ---------------- */
function Cicekler({ har, ayar }: { har: Harita; ayar: SahneAyar }) {
  const kit = useGLTF(varlik('ornek-kit.glb'))
  const ornekler = useMemo(() => {
    lambertle(kit.scene)
    const hepsi = adaCicekleri(har), pay = ayar.kalite.cim >= 1 ? 1 : ayar.kalite.cim >= 0.5 ? 0.75 : 0.45
    const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), c = new THREE.Color()
    return ['P_Flower_3_Single', 'P_Flower_4_Single'].flatMap((ad, tur) => {
      const liste = hepsi.filter((x, i) => x.tur === tur && (i * 0.618034) % 1 < pay), kalip = kit.scene.getObjectByName(ad), l: THREE.InstancedMesh[] = []
      if (!kalip) return l
      const kutu = new THREE.Box3().setFromObject(kalip), olcek = 0.46 / Math.max(0.01, kutu.max.y - kutu.min.y)
      const ters = new THREE.Matrix4().makeTranslation(-kalip.matrixWorld.elements[12], -kutu.min.y, -kalip.matrixWorld.elements[14])
      kalip.traverse((o) => {
        const n = o as THREE.Mesh
        if (!n.isMesh) return
        const tac = /^Flowers/.test((n.material as THREE.Material).name)
        let mat = malzemeDuzelt(n.material as THREE.Material, { anizotropi: 4, alfaKapsama: ayar.kalite.alfaKapsama })
        if (tac) mat = dersCicegi(mat)
        if (!ayar.azHareket) mat = salla(mat, true)
        const im = new THREE.InstancedMesh(n.geometry, mat, liste.length), yerel = ters.clone().multiply(n.matrixWorld)
        liste.forEach((x, i) => {
          im.setMatrixAt(i, m4.compose(new THREE.Vector3(x.x, yukseklik(har.yukseklik, x.x, x.z) - 0.02, x.z), q.setFromAxisAngle(Y, x.yon), new THREE.Vector3().setScalar(x.olcek * olcek)).multiply(yerel))
          if (tac) im.setColorAt(i, c.set(TEMA[x.ada]?.cicek ?? '#fff'))
        })
        im.computeBoundingSphere()
        im.matrixAutoUpdate = false
        l.push(im)
      })
      return l
    })
  }, [kit, har, ayar])
  useEffect(() => () => ornekler.forEach((x) => x.dispose()), [ornekler])
  return <>{ornekler.map((x) => <primitive key={x.uuid} object={x} />)}</>
}

/* ---------------- tabela ---------------- */
const SATIR = 128, EN = 640
/** Ders adları kapı tabelasının iki yüzüne boyanır; dokuz tabela tek doku ve tek çizim çağrısı. */
function Tabelalar({ har }: { har: Harita }) {
  const bahce = useGLTF(varlik('bahce.glb'))
  const { g, doku, mat, ciz } = useMemo(() => {
    const yerler = (bahce.scene.userData.tabela ?? {}) as Record<string, THREE.Matrix4>, n = har.adacik.length
    const c = document.createElement('canvas'); c.width = EN; c.height = SATIR * n
    const doku = new THREE.CanvasTexture(c)
    doku.colorSpace = THREE.SRGBColorSpace; doku.anisotropy = 8
    const ciz = () => {
      const x = c.getContext('2d')!
      x.clearRect(0, 0, c.width, c.height)
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff6df'
      har.adacik.forEach((a, i) => {
        let boy = 96
        do { x.font = `800 ${boy}px "Bricolage Grotesque", system-ui, sans-serif`; boy -= 4 } while (x.measureText(a.ad).width > EN - 70)
        x.fillText(a.ad, EN / 2, SATIR * (i + 0.53))
      })
      doku.needsUpdate = true
    }
    const poz: number[] = [], nor: number[] = [], uv: number[] = [], v = new THREE.Vector3(), N = new THREE.Vector3()
    har.adacik.forEach((a, i) => {
      const m = yerler[a.id]
      if (!m) return
      // tabela modeli −1…1 arası sıkıştırılmıştır: yüzey z = ±0,046, yazı bunun hemen önünde
      const e = Math.hypot(m.elements[0], m.elements[1], m.elements[2]), h = 0.148 / e
      for (const on of [1, -1]) {
        N.set(0, 0, on).transformDirection(m)
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
          v.set(x * on * ((h * EN) / SATIR), y * h, (on * 0.04) / e).applyMatrix4(m)
          poz.push(v.x, v.y, v.z); nor.push(N.x, N.y, N.z); uv.push((x + 1) / 2, 1 - (i + (1 - y) / 2) / n)
        }
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    return { g, doku, ciz, mat: new THREE.MeshLambertMaterial({ map: doku, emissive: '#fff6df', emissiveMap: doku, emissiveIntensity: 0.22, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) }
  }, [bahce, har])
  useEffect(() => {
    let iptal = false
    ciz()
    void document.fonts?.load('800 96px "Bricolage Grotesque"', 'Çğışö').then(() => { if (!iptal) ciz() }).catch(() => {})
    return () => { iptal = true; g.dispose(); doku.dispose(); mat.dispose() }
  }, [g, doku, mat, ciz])
  return <mesh geometry={g} material={mat} />
}

/* ---------------- kilitli adacığın ışıltısı ---------------- */
const TANE = 16
/** Kilitli adacığın ortasından ağır ağır yükselen ışık taneleri; hareket azaltmada yerlerinde durur. */
function Isiltilar({ har, azHareket }: { har: Harita; azHareket: boolean }) {
  const { g, m } = useMemo(() => {
    const l = har.adacik.filter((a) => a.kilitli), p: number[] = [], f: number[] = []
    for (const a of l) for (let i = 0; i < TANE; i++) { const aci = i * 2.4, r = 0.25 + 0.3 * Math.sqrt(i); p.push(a.merkez[0] + Math.cos(aci) * r, yukseklik(har.yukseklik, a.merkez[0], a.merkez[1]) + 0.15, a.merkez[1] + Math.sin(aci) * r); f.push(((i * 0.618) % 1) + 0.01 * i) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('f', new THREE.Float32BufferAttribute(f, 1))
    if (p.length) { g.computeBoundingSphere(); g.boundingSphere!.radius += 2.5 }
    return { g, m: new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: azHareket ? { value: 3 } : ZAMAN, n: ISIK.gece, px: { value: 600 } },
      vertexShader: `attribute float f;uniform float t,n,px;varying float a;void main(){float k=fract(t*.07+f);vec3 p=position;p.y+=k*2.1;p.x+=sin(t*.6+f*20.)*.16;p.z+=cos(t*.5+f*17.)*.16;
a=smoothstep(0.,.15,k)*smoothstep(1.,.55,k)*mix(.85,1.,n);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(26.,px*mix(.095,.13,n)*(.6+.7*fract(f*7.))/max(.1,-m.z));}`,
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord*2.-1.);if(d>1.)discard;gl_FragColor=vec4(mix(vec3(1.,.86,.46),vec3(1.,.98,.82),smoothstep(.5,0.,d)),a*smoothstep(1.,.15,d));}',
    }) }
  }, [har, azHareket])
  useEffect(() => () => { g.dispose(); m.dispose() }, [g, m])
  useFrame(({ gl, size }) => { m.uniforms.px.value = size.height * gl.getPixelRatio() * 1.2 })
  return <points geometry={g} material={m} visible={!!g.attributes.position.count} />
}

export default function Adaciklar({ har, ayar }: { har: Harita; ayar: SahneAyar }) {
  const kit = useAdaKit()
  const anlar = useBahce((s) => s.anlar)
  // kilidi şu an açılan adacığın parçalarını Citler.tsx büyütür; bitince buraya katılır
  const acilan = anlar.filter((a) => a.tur === 'kilit').map((a) => a.adaId).sort().join()
  const { susler, cit } = useMemo(() => {
    const ada = (har.ada ?? []).filter((d) => !acilan.split(',').includes(d.id)), acik = ada.filter((d) => !d.kilitli)
    const cit = citKur(kit, har, acik.flatMap((d) => d.seritler.map((s) => ({ ...s, tur: TEMA[d.ad].cit, renk: TEMA[d.ad].citRenk, dis: true, merkez: [d.orta.x, d.orta.z] as [number, number] }))))
    return { susler: [...takimlariKur(kit, har, acik.flatMap((d) => d.takimlar)), ...takimlariKur(kit, har, ada.filter((d) => d.kilitli).map((d) => d.orta), 1.25)], cit: cit ? [{ g: cit, m: citMalzemesi() }] : [] }
  }, [kit, har, acilan])
  return (
    <>
      <Birlesikler liste={susler} />
      <Birlesikler liste={cit} />
      <Cicekler har={har} ayar={ayar} />
      <Tabelalar har={har} />
      <Isiltilar har={har} azHareket={ayar.azHareket} />
    </>
  )
}

useGLTF.preload(varlik('ada-kit.glb'))
