import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as iskeletKopyala } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { useBahce } from './durum'
import { lambertle, lekeYap } from './hafif'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import { malzemeDuzelt, yaprakTonla, ZAMAN } from './malzeme'
import { patlat } from './Parcacik'
import { surprizKonum, surprizYeri } from './surpriz'
import { sesYagmur } from './sesler'
import { izgaraAl, tabanSerbest } from './yol'
import { varlik, yukseklik, type Harita } from './veri'

/*
 * GÜNÜN SÜRPRİZİ, sahnedeki hali. Aynı anda yalnız biri vardır; modeli de yalnız o gün iner.
 * Tilki: "Fox" (PixelMannen CC0, hareketler tomkranis CC BY 4.0) — bkz. public/bahce-oyun/LISANS.md
 */
export default function SurprizSahnesi({ har, azHareket }: { har: Harita; azHareket: boolean }) {
  const s = useBahce((d) => d.surpriz), tur = s?.tur, sayi = s?.sayi ?? 0
  const alinabilir = !!s?.alinabilir
  const yer = useMemo(() => {
    const iz = izgaraAl(har)
    return surprizYeri(har, sayi, useBahce.getState().dikili, (x, z) => tabanSerbest(iz, x, z))
  }, [har, sayi])
  // alınca yerinden yaprak ve ışık saçılır
  const onceki = useRef(alinabilir)
  useEffect(() => {
    if (onceki.current && !alinabilir && tur) patlat({ x: surprizKonum.x, y: yukseklik(har.yukseklik, surprizKonum.x, surprizKonum.z) + 0.4, z: surprizKonum.z, adet: 34, yaricap: 0.35, guc: 1.6, renkler: ['#f3d270', '#fff1c2', '#b5e08c'] })
    onceki.current = alinabilir
  }, [alinabilir, tur, har])
  useEffect(() => {
    surprizKonum.x = yer[0]; surprizKonum.z = yer[1]
    surprizKonum.var = tur === 'tilki' || ((tur === 'tohum' || tur === 'mantar') && alinabilir)
    return () => { surprizKonum.var = false }
  }, [yer, tur, alinabilir])

  if (!tur) return null
  if (tur === 'yagmur') return <Yagmur azHareket={azHareket} />
  if (tur === 'kelebek') return <Kelebekler har={har} yer={yer} azHareket={azHareket} />
  if (tur === 'tilki') return <Suspense fallback={null}><Tilki har={har} yer={yer} azHareket={azHareket} /></Suspense>
  return alinabilir ? <Suspense fallback={null}><Bulunan har={har} yer={yer} mantar={tur === 'mantar'} azHareket={azHareket} /></Suspense> : null
}

/* ---------------- tilki ---------------- */
function Tilki({ har, yer, azHareket }: { har: Harita; yer: [number, number]; azHareket: boolean }) {
  const kaynak = useGLTF(varlik('tilki.glb'))
  const { sahne, mixer, akt, leke } = useMemo(() => {
    lambertle(kaynak.scene)
    const sahne = iskeletKopyala(kaynak.scene) as THREE.Group
    sahne.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.receiveShadow = true
      m.frustumCulled = false
    })
    sahne.scale.setScalar(0.8 / 78.9) // kulak ucuna 80 cm
    const mixer = new THREE.AnimationMixer(sahne)
    const akt = Object.fromEntries((['Survey', 'Walk'] as const).map((ad) => { const a = mixer.clipAction(kaynak.animations.find((k) => k.name === ad)!); a.play(); a.setEffectiveWeight(ad === 'Survey' ? 1 : 0); return [ad, a] })) as Record<'Survey' | 'Walk', THREE.AnimationAction>
    return { sahne, mixer, akt, leke: lekeYap(0.45) }
  }, [kaynak])
  // evinin çevresinde, boş zeminde birkaç durak
  const duraklar = useMemo(() => {
    const iz = izgaraAl(har), l: [number, number][] = [yer]
    for (let i = 0; i < 8 && l.length < 4; i++) {
      const a = i * 0.8 + yer[0], r = 1.6 + (i % 3) * 0.5, x = yer[0] + Math.cos(a) * r, z = yer[1] + Math.sin(a) * r, s = l[l.length - 1]
      if ([0.25, 0.5, 0.75, 1].every((t) => tabanSerbest(iz, s[0] + (x - s[0]) * t, s[1] + (z - s[1]) * t))) l.push([x, z])
    }
    return l
  }, [har, yer])
  const grup = useRef<THREE.Group>(null)
  const d = useRef({ x: yer[0], z: yer[1], yon: 0, hedef: 0, bekle: 3, w: 0 })
  useFrame((_, dtHam) => {
    const g = grup.current, s = d.current, dt = Math.min(0.05, dtHam)
    if (!g) return
    const px = oyuncuKonum.x - s.x, pz = oyuncuKonum.z - s.z, yakin = Math.hypot(px, pz) < 3.4
    let yuru = false, yon = s.yon
    if (yakin) yon = Math.atan2(px, pz) // durur ve sana bakar
    else if (!azHareket && duraklar.length > 1) {
      s.bekle -= dt
      if (s.bekle < 0) {
        const [hx, hz] = duraklar[s.hedef], dx = hx - s.x, dz = hz - s.z, L = Math.hypot(dx, dz)
        if (L < 0.08) { s.hedef = (s.hedef + 1) % duraklar.length; s.bekle = 4 + (s.hedef % 3) * 2.5 }
        else { yuru = true; yon = Math.atan2(dx, dz); const h = Math.min(L, 0.75 * dt); s.x += (dx / L) * h; s.z += (dz / L) * h }
      }
    }
    s.yon += Math.atan2(Math.sin(yon - s.yon), Math.cos(yon - s.yon)) * Math.min(1, dt * 5)
    s.w += ((yuru ? 1 : 0) - s.w) * Math.min(1, dt * 7)
    akt.Walk.setEffectiveWeight(s.w); akt.Survey.setEffectiveWeight(1 - s.w)
    if (!azHareket) mixer.update(dt)
    g.position.set(s.x, yukseklik(har.yukseklik, s.x, s.z), s.z)
    g.rotation.y = s.yon
    leke.position.copy(g.position).y += 0.03
    surprizKonum.x = s.x; surprizKonum.z = s.z
  })
  useEffect(() => { mixer.setTime(0.5) }, [mixer])
  return <><group ref={grup} name="Tilki"><primitive object={sahne} /></group><primitive object={leke} /></>
}

/* ---------------- kese ve mantar ---------------- */
function keseYap() {
  const g = new THREE.Group()
  const kumas = new THREE.MeshStandardMaterial({ color: '#c9a36b', roughness: 1, side: THREE.DoubleSide }), ip = new THREE.MeshStandardMaterial({ color: '#7a4f2b', roughness: 1 })
  const profil = [[0, 0], [0.13, 0.005], [0.18, 0.07], [0.185, 0.14], [0.15, 0.22], [0.07, 0.275], [0.062, 0.295], [0.1, 0.35], [0.115, 0.375]].map(([x, y]) => new THREE.Vector2(x, y))
  const govde = new THREE.LatheGeometry(profil, 18), p = govde.attributes.position
  // kumaş kıvrımı: ağza doğru büzgü
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = 1 + 0.07 * Math.sin(a * 7) * Math.min(1, y * 4) + 0.04 * Math.sin(a * 3 + 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) }
  govde.computeVertexNormals()
  const bag = new THREE.TorusGeometry(0.068, 0.014, 6, 16); bag.rotateX(Math.PI / 2); bag.translate(0, 0.285, 0)
  g.add(new THREE.Mesh(govde, kumas), new THREE.Mesh(bag, ip))
  // ağzından çıkan iki yaprak
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.07, 0.06, 0, 0.17); s.quadraticCurveTo(-0.07, 0.06, 0, 0)
  const yesil = new THREE.MeshStandardMaterial({ color: '#79b84f', roughness: 0.8, side: THREE.DoubleSide })
  for (const k of [-1, 1]) { const y = new THREE.Mesh(new THREE.ShapeGeometry(s), yesil); y.position.set(k * 0.02, 0.35, 0); y.rotation.set(0.2, k, -k * 0.55); g.add(y) }
  g.traverse((o) => { o.castShadow = true })
  g.rotation.z = 0.12
  g.scale.setScalar(1.35)
  return g
}

function Bulunan({ har, yer, mantar, azHareket }: { har: Harita; yer: [number, number]; mantar: boolean; azHareket: boolean }) {
  const kit = useGLTF(varlik('agac-kit.glb'))
  const nesne = useMemo(() => {
    lambertle(kit.scene)
    if (!mantar) return keseYap()
    const o = kit.scene.getObjectByName('D_mantar')!.clone(true)
    o.position.set(0, 0, 0)
    o.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mat = malzemeDuzelt((m.material as THREE.Material).clone(), { anizotropi: 4, alfaKapsama: true })
      if (/Mushroom/i.test(mat.name)) yaprakTonla(mat as THREE.MeshStandardMaterial, '#d64b3c', 0)
      m.material = mat; m.castShadow = true
    })
    const k = new THREE.Box3().setFromObject(o)
    o.scale.multiplyScalar(0.42 / Math.max(0.01, k.max.y - k.min.y))
    return o
  }, [kit, mantar])
  // yerden yükselen ince ışık: uzaktan seçilsin, gözü yormasın
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.34, 0.24, 2.4, 20, 1, true); geo.translate(0, 1.2, 0)
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: ZAMAN, k: { value: azHareket ? 0 : 1 } },
      vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float t,k;varying vec2 u;varying float f;void main(){float a=pow(1.-u.y,1.7)*f*f*(.46+.12*k*sin(t*1.6));gl_FragColor=vec4(vec3(1.,.82,.42)*a,1.);}',
    })
    return { geo, mat }
  }, [azHareket])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  return (
    <group position={[yer[0], yukseklik(har.yukseklik, yer[0], yer[1]), yer[1]]} name="Bulunan">
      <primitive object={nesne} />
      <mesh geometry={geo} material={mat} />
    </group>
  )
}

/* ---------------- kelebekler ---------------- */
function Kelebekler({ har, yer, azHareket }: { har: Harita; yer: [number, number]; azHareket: boolean }) {
  const mesh = useMemo(() => {
    const ADET = 18, k = new THREE.Shape()
    // tek kanat: üstte geniş, altta küçük lob
    k.moveTo(0, -0.05); k.bezierCurveTo(0.05, -0.16, 0.16, -0.13, 0.13, -0.02); k.bezierCurveTo(0.24, 0, 0.25, 0.16, 0.13, 0.16); k.bezierCurveTo(0.06, 0.15, 0.01, 0.06, 0, 0.03)
    const sag = new THREE.ShapeGeometry(k, 5), poz: number[] = []
    const ix = sag.index!, p = sag.attributes.position
    for (const y of [1, -1]) for (let i = 0; i < ix.count; i++) { const v = ix.getX(i); poz.push(p.getX(v) * y, 0, -p.getY(v)) }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3))
    const m = new Float32Array(ADET * 4), renk = new Float32Array(ADET * 3), palet = ['#f2b93e', '#f7f0dc', '#e9825a', '#7fb4e0'].map((h) => new THREE.Color(h))
    for (let i = 0; i < ADET; i++) {
      const a = i * 2.4, r = 0.8 + Math.sqrt(i / ADET) * 3.6, x = yer[0] + Math.cos(a) * r, z = yer[1] + Math.sin(a) * r
      m.set([x, yukseklik(har.yukseklik, x, z) + 0.55 + (i % 5) * 0.22, z, i * 1.7], i * 4)
      palet[i % 4].toArray(renk, i * 3)
    }
    g.setAttribute('m', new THREE.InstancedBufferAttribute(m, 4))
    g.setAttribute('renk', new THREE.InstancedBufferAttribute(renk, 3))
    g.instanceCount = ADET
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { t: ZAMAN, n: ISIK.gece, k: { value: azHareket ? 0 : 1 } },
      vertexShader: `attribute vec4 m;attribute vec3 renk;uniform float t,k;varying vec3 c;varying float d;
vec3 yol(float s){return vec3(sin(s*.42+m.w)*1.5+sin(s*1.1+m.w*2.)*.35,sin(s*1.7+m.w*3.)*.22+sin(s*.5+m.w)*.25,cos(s*.36+m.w*1.6)*1.5);}
void main(){c=renk;d=length(position.xz)/.24;vec3 b=yol(t*k),h=normalize(yol(t*k+.1)-b+vec3(1e-4,0.,0.));
float f=mix(.5,.25+1.05*abs(sin(t*9.+m.w*5.))*(.55+.45*sin(t*.8+m.w)),k);
vec3 p=vec3(position.x*cos(f),abs(position.x)*sin(f),position.z)*.5;vec2 y=normalize(h.xz);
p=vec3(p.x*y.y+p.z*y.x,p.y,-p.x*y.x+p.z*y.y);gl_Position=projectionMatrix*viewMatrix*vec4(p+m.xyz+b,1.);}`,
      fragmentShader: `uniform float n;varying vec3 c;varying float d;void main(){vec3 r=mix(c,vec3(.13,.08,.05),smoothstep(.72,.9,d));gl_FragColor=vec4(r*mix(1.,.35,n),1.);
#include <colorspace_fragment>
}`,
    })
    const x = new THREE.Mesh(g, mat)
    x.frustumCulled = false
    return x
  }, [har, yer, azHareket])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() }, [mesh])
  return <primitive object={mesh} />
}

/* ---------------- yağmur ---------------- */
/** Kameranın çevresinde sürekli yağan ince çizgiler (tek çağrı, hareket gölgelendiricide). Işık ve sis Isik.tsx'te. */
function Yagmur({ azHareket }: { azHareket: boolean }) {
  useEffect(() => { sesYagmur(true); return () => sesYagmur(false) }, [])
  const cizgi = useMemo(() => {
    const ADET = 2400, p = new Float32Array(ADET * 6), u = new Float32Array(ADET * 2)
    for (let i = 0; i < ADET; i++) { const v = [Math.random() * 26, Math.random() * 15, Math.random() * 26]; p.set([...v, ...v], i * 6); u[i * 2 + 1] = 0.32 + Math.random() * 0.34 }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('u', new THREE.BufferAttribute(u, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: ZAMAN, n: ISIK.gece },
      vertexShader: `attribute float u;uniform float t;varying float a;void main(){vec3 B=vec3(26.,15.,26.),o=cameraPosition-vec3(13.,7.,13.);
vec3 p=position;p.y-=t*(11.+fract(position.x*7.)*3.);p.x+=t*.9;p=mod(p-o,B)+o;p.y+=u;p.x-=u*.08;
a=(u>0.?.12:.85)*smoothstep(13.,9.,length(p.xz-cameraPosition.xz))*smoothstep(.6,2.5,length(p-cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'uniform float n;varying float a;void main(){gl_FragColor=vec4(mix(vec3(.9,.95,1.),vec3(.55,.66,.85),n),a);}',
    })
    const l = new THREE.LineSegments(g, m)
    l.frustumCulled = false
    return l
  }, [])
  useEffect(() => () => { cizgi.geometry.dispose(); (cizgi.material as THREE.Material).dispose() }, [cizgi])
  return azHareket ? null : <primitive object={cizgi} />
}
