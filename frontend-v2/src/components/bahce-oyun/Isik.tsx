import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { GECIR, GUNES, KALDIR, KENAR, PARLAYAN, ZAMAN } from './malzeme'
import type { KademeAyari } from './kademe'
import { golgeTazele } from './hafif'
import { mevsimBul, type Mevsim } from './mevsim'
import { saatBul, type Saat } from './saat'
import { sesGece } from './sesler'
import { yukseklik, type Harita } from './veri'

/*
 * GÜNÜN IŞIĞI — gök, güneş/ay, sis, ortam ışığı, fenerler ve ateşböcekleri tek yerden.
 * Değerler `ISIK`te durur; saat değişince her karede hedefe yumuşakça yaklaşır.
 */
interface Hal {
  ufuk: string; zenit: string; gunes: string; guc: number; yon: [number, number, number]
  gokIsik: string; yerIsik: string; ortam: number; sis: number
  /** Yaprakların kendinden aydınlığı (gece kısılır, yoksa yapraklar parlar). */
  kaldir: number
  gece: number
}
const renk = (h: string) => new THREE.Color(h)
/*
 * Dört ana ışık elle ayarlanır. Güneş başlangıç kamerasının yan arkasındadır: karakterin sırtı ve
 * tabelalar aydınlık kalır, gölgeler kadrajın içine doğru uzanır. Şafak bunlardan türer.
 * Gündüzün asıl ışığı ALTIN saattir: güneş alçak ve sıcak, gölge uzun ve mor-mavi. Gök, sis ve ortam ışığı aynı
 * satırdan okunur; biri değişirse ötekiler de birlikte değişmelidir.
 */
const GUNDUZ: Hal = { ufuk: '#d3e2db', zenit: '#74b2c6', gunes: '#fff0d4', guc: 3.4, yon: [0.66, 0.56, -0.5], gokIsik: '#d9e8ee', yerIsik: '#b3ad86', ortam: 2.05, sis: 0.0125, kaldir: 0.36, gece: 0 }
const ALTIN: Hal = { ufuk: '#f1dcbd', zenit: '#8db2d6', gunes: '#ffd8a6', guc: 5.6, yon: [0.8, 0.5, -0.36], gokIsik: '#cdc8f6', yerIsik: '#c0aa8c', ortam: 2.45, sis: 0.0155, kaldir: 0.44, gece: 0 }
const GUNBATIMI: Hal = { ufuk: '#f8c795', zenit: '#8792cb', gunes: '#ffb87a', guc: 5, yon: [0.84, 0.4, -0.36], gokIsik: '#c9bdf0', yerIsik: '#b08f80', ortam: 2.2, sis: 0.0175, kaldir: 0.4, gece: 0.35 }
const GECE: Hal = { ufuk: '#4b6f9c', zenit: '#1b3263', gunes: '#c9dbff', guc: 1.35, yon: [0.6, 0.6, -0.53], gokIsik: '#93b4ea', yerIsik: '#5a7282', ortam: 1.6, sis: 0.0125, kaldir: 0.14, gece: 1 }

function arasi(a: Hal, b: Hal, k: number, yon: Hal['yon']): Hal {
  const r = (x: string, y: string) => '#' + renk(x).lerp(renk(y), k).getHexString(), s = (x: number, y: number) => x + (y - x) * k
  return {
    ufuk: r(a.ufuk, b.ufuk), zenit: r(a.zenit, b.zenit), gunes: r(a.gunes, b.gunes), guc: s(a.guc, b.guc), yon,
    gokIsik: r(a.gokIsik, b.gokIsik), yerIsik: r(a.yerIsik, b.yerIsik), ortam: s(a.ortam, b.ortam), sis: s(a.sis, b.sis), kaldir: s(a.kaldir, b.kaldir), gece: 0,
  }
}
const HAL: Record<Saat, Hal> = {
  safak: arasi(ALTIN, GUNBATIMI, 0.35, [-0.78, 0.4, -0.48]),
  ogle: GUNDUZ,
  ikindi: ALTIN,
  aksam: GUNBATIMI,
  gece: GECE,
}

/** Mevsimin ışığı: kış soluk ve puslu, sonbahar sıcak, ilkbahar berrak. */
function mevsimli(h: Hal, m: Mevsim): Hal {
  const karis = (a: string, b: string, k: number) => '#' + renk(a).lerp(renk(b), k).getHexString()
  if (m === 'kis') return { ...h, ufuk: karis(h.ufuk, h.gece > 0.7 ? '#5d7ba0' : '#e8eff7', h.gece > 0.2 ? 0.3 : 0.55), zenit: karis(h.zenit, '#a9c3de', h.gece > 0.2 ? 0.1 : 0.4), yerIsik: karis(h.yerIsik, '#b9c9dc', 0.55), guc: h.guc * 0.88, sis: h.sis * 1.2 }
  if (m === 'sonbahar') return { ...h, gunes: karis(h.gunes, '#ffc98a', h.gece > 0.7 ? 0 : 0.35), ufuk: karis(h.ufuk, '#f6dcb8', h.gece > 0.7 ? 0 : 0.35), sis: h.sis * 1.15 }
  return h
}
/** Yağmurlu gün: aynı saat, bulutun altında. Güneş kısılır, gök griye çalar, uzak pusa karışır. */
function bulutlu(h: Hal): Hal {
  const karis = (a: string, b: string, k: number) => '#' + renk(a).lerp(renk(b), k).getHexString()
  const gri = h.gece > 0.7 ? ['#2b3b50', '#141d2e'] : h.gece > 0.2 ? ['#8b8794', '#4b566f'] : ['#b4c1c6', '#7b8d99']
  return { ...h, ufuk: karis(h.ufuk, gri[0], 0.8), zenit: karis(h.zenit, gri[1], 0.8), gunes: karis(h.gunes, '#dbe4ec', 0.7), guc: h.guc * 0.42, gokIsik: karis(h.gokIsik, '#c3d0d8', 0.6), ortam: h.ortam * 1.12, sis: h.sis * 1.7 }
}
const o = HAL.ogle
export const ISIK = {
  ufuk: renk(o.ufuk), zenit: renk(o.zenit), gunes: renk(o.gunes), guc: o.guc, yon: new THREE.Vector3(...o.yon).normalize(),
  /** Güneşin/ayın gökte göründüğü yön: ay göz hizasından seçilsin diye ışıktan alçakta durur. */
  gokte: new THREE.Vector3(...o.yon).normalize(),
  gokIsik: renk(o.gokIsik), yerIsik: renk(o.yerIsik), ortam: o.ortam, sis: o.sis, gece: { value: 0 },
  /** 0 açık · 1 yağmur bulutu (güneş, ay ve yıldızlar örtülür). */
  bulut: { value: 0 },
  /** İki fenerin ve kulübe penceresinin dünya konumu (Bahce bileşeni sahneden okur). */
  fenerler: [] as THREE.Vector3[],
}

export function Gok() {
  const ref = useRef<THREE.Mesh>(null)
  const malzeme = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { u: { value: ISIK.ufuk }, z: { value: ISIK.zenit }, g: { value: ISIK.gokte }, r: { value: ISIK.gunes }, n: ISIK.gece, b: ISIK.bulut, t: ZAMAN },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
    fragmentShader: `uniform vec3 u,z,g,r;uniform float n,t,b;varying vec3 d;
float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
void main(){
  vec3 D=normalize(d);float y=clamp(D.y*2.2,0.,1.);float s=max(dot(D,g),0.);
  // ufuk güneşin olduğu yanda ısınır (sis de aynı hesabı yapar: malzeme.ts)
  vec3 c=mix(mix(u,r,.5*pow(s,3.)),z,pow(y,.7)),duz=mix(u,z,pow(y,.7));
  float gun=1.-n;
  c+=r*(pow(s,400.)*2.+pow(s,12.)*.2)*gun;
  // ay: keskin kenarlı disk, üstünde gölgeli lekeler, çevresinde hale
  float disk=smoothstep(.99925,.99945,s);vec3 a=D-g;
  float leke=.86+.14*smoothstep(-.4,.5,sin(a.x*190.)+sin(a.y*150.+a.x*80.));
  c=mix(c,vec3(.93,.95,1.)*leke,disk*n);c+=vec3(.35,.45,.7)*pow(s,60.)*.35*n;
  // yıldızlar: gök ızgarasında seyrek noktalar, hafif titreme
  if(n>.01&&D.y>.02){vec3 q=D*95.,i=floor(q);float k=h3(i);if(k>.985){float m=length(fract(q)-.5-.25*(vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5));c+=vec3(.9,.94,1.)*smoothstep(.17,.0,m)*(.55+.45*sin(t*1.7+k*900.))*n*smoothstep(.02,.3,D.y)*(1.-disk);}}
  gl_FragColor=vec4(mix(c,duz,b),1.);
  #include <colorspace_fragment>
}`,
  }), [])
  useFrame(({ camera }) => ref.current?.position.copy(camera.position))
  return (
    <mesh ref={ref} renderOrder={50} frustumCulled={false} material={malzeme}>
      <sphereGeometry args={[900, 32, 16]} />
    </mesh>
  )
}

/** Gece çimenlerin üstünde gezen ateşböcekleri: tek çizim çağrısı, hareket gölgelendiricide. */
function Atesbocekleri({ har, azHareket, ADET }: { har: Harita; azHareket: boolean; ADET: number }) {
  const { geo, mat } = useMemo(() => {
    const p = new Float32Array(ADET * 3), f = new Float32Array(ADET)
    for (let i = 0; i < ADET; i++) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.sqrt(Math.random()) * 18, x = Math.cos(a) * r, z = Math.sin(a) * r
      p.set([x, yukseklik(har.yukseklik, x, z) + 0.45 + Math.random() * 1.5, z], i * 3)
      f[i] = Math.random() * 6.28
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3))
    geo.setAttribute('f', new THREE.BufferAttribute(f, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: ZAMAN, n: ISIK.gece, k: { value: azHareket ? 0 : 1 }, dpr: { value: 1 } },
      vertexShader: `attribute float f;uniform float t,k,dpr;varying float v;void main(){
vec3 p=position+k*vec3(sin(t*.35+f*3.)*1.1+sin(t*.9+f)*.25,sin(t*.6+f*5.)*.35,cos(t*.3+f*2.)*1.1);
v=mix(.7,smoothstep(.1,.9,sin(t*1.3+f*9.)*.5+.5),k);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(120.,dpr*(60.+260./-m.z)*.5);}`,
      fragmentShader: 'uniform float n;varying float v;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=smoothstep(.22,.05,r)+.38*pow(1.-r,2.4);gl_FragColor=vec4(vec3(1.,.86,.36)*a*v*n*1.9,1.);}',
    })
    return { geo, mat }
  }, [har, azHareket, ADET])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const ref = useRef<THREE.Points>(null)
  useFrame(({ gl }) => {
    if (ref.current) { const d = useBahce.getState(); ref.current.visible = ISIK.gece.value > 0.05 && (d.mevsim ?? d.simdikiMevsim) !== 'kis' }
    mat.uniforms.dpr.value = gl.getPixelRatio() * (gl.domElement.clientHeight / 700)
  })
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />
}

/** Fener ve kulübe penceresinin halesi: bütün ekrana parlama uygulamak yerine yalnız bu üç noktada, tek çizim çağrısı. */
function Haleler() {
  const nokta = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { n: ISIK.gece, px: { value: 600 } },
      // kameraya doğru biraz öne alınır: fenerin camı haleyi kesmesin
      vertexShader: 'uniform float px;void main(){vec4 m=viewMatrix*vec4(position,1.);m.xyz*=1.-.35/max(1.,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=min(360.,px*2.6/max(1.,-m.z));}',
      fragmentShader: 'uniform float n;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=.55*pow(1.-r,3.)+.35*smoothstep(.3,.0,r);gl_FragColor=vec4(vec3(1.,.72,.34)*a*n,1.);}',
    })
    const p = new THREE.Points(geo, mat)
    p.frustumCulled = false; p.raycast = () => {}
    return p
  }, [])
  useEffect(() => () => { nokta.geometry.dispose(); (nokta.material as THREE.Material).dispose() }, [nokta])
  useFrame(({ gl, camera }) => {
    nokta.visible = ISIK.gece.value > 0.05 && ISIK.fenerler.length > 0
    if (!nokta.visible) return
    const k = nokta.geometry.attributes.position as THREE.BufferAttribute
    ISIK.fenerler.forEach((f, i) => { if (i < 3) k.setXYZ(i, f.x, f.y, f.z) })
    k.needsUpdate = true
    nokta.geometry.setDrawRange(0, ISIK.fenerler.length)
    ;(nokta.material as THREE.ShaderMaterial).uniforms.px.value = gl.domElement.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
  })
  return <primitive object={nokta} />
}

export default function Isik({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const { scene } = useThree()
  const secili = useBahce((s) => s.saat)
  const simdi = useBahce((s) => s.simdikiSaat)
  const mevsim = useBahce((s) => s.mevsim ?? s.simdikiMevsim)
  const ort = useRef<THREE.HemisphereLight>(null)
  const fener = useRef<(THREE.PointLight | null)[]>([])
  const yagmur = useBahce((s) => s.surpriz?.tur === 'yagmur')
  const hedef = useMemo(() => { const h = mevsimli(HAL[secili ?? simdi], mevsim); return yagmur ? bulutlu(h) : h }, [secili, simdi, yagmur, mevsim])
  const h = useMemo(() => ({ ufuk: renk(hedef.ufuk), zenit: renk(hedef.zenit), gunes: renk(hedef.gunes), gok: renk(hedef.gokIsik), yer: renk(hedef.yerIsik), yon: new THREE.Vector3(...hedef.yon).normalize() }), [hedef])
  const ilk = useRef(true)

  // gerçek saat ilerledikçe bahçe de ilerler
  useEffect(() => {
    const bak = () => { const s = saatBul(new Date()); if (useBahce.getState().simdikiSaat !== s) useBahce.setState({ simdikiSaat: s }); const m = mevsimBul(new Date()); if (useBahce.getState().simdikiMevsim !== m) useBahce.setState({ simdikiMevsim: m }) }
    const id = window.setInterval(bak, 30_000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => { sesGece(hedef.gece); golgeTazele(4) }, [hedef])

  useFrame((_, dt) => {
    const k = ilk.current ? 1 : Math.min(1, dt * 1.6)
    ilk.current = false
    const I = ISIK
    I.ufuk.lerp(h.ufuk, k); I.zenit.lerp(h.zenit, k); I.gunes.lerp(h.gunes, k); I.gokIsik.lerp(h.gok, k); I.yerIsik.lerp(h.yer, k)
    I.yon.lerp(h.yon, k).normalize()
    I.guc += (hedef.guc - I.guc) * k; I.ortam += (hedef.ortam - I.ortam) * k; I.sis += (hedef.sis - I.sis) * k
    I.gece.value += (hedef.gece - I.gece.value) * k
    I.bulut.value += ((yagmur ? 1 : 0) - I.bulut.value) * k
    I.gokte.copy(I.yon).setY(I.yon.y - 0.32 * I.gece.value).normalize()
    KALDIR.value += (hedef.kaldir - KALDIR.value) * k
    GECIR.value.copy(I.gunes).multiplyScalar(I.guc * 0.2 * (1 - 0.8 * I.gece.value))
    GUNES.yon.value.copy(I.gokte)
    GUNES.renk.value.copy(I.ufuk).lerp(I.gunes, 0.5 * (1 - I.bulut.value)).convertLinearToSRGB() // sis, renk ekrana çevrildikten sonra karışır
    // karakterin kenarı gündüz güneşin, gece gökyüzünün rengiyle ayrılır
    KENAR.value.copy(I.gunes).lerp(I.gokIsik, 0.35 + 0.5 * I.gece.value).multiplyScalar(0.4 + 0.5 * I.gece.value)
    if (scene.background instanceof THREE.Color) scene.background.copy(I.ufuk)
    if (scene.fog instanceof THREE.FogExp2) { scene.fog.color.copy(I.ufuk); scene.fog.density = I.sis }
    if (ort.current) { ort.current.color.copy(I.gokIsik); ort.current.groundColor.copy(I.yerIsik); ort.current.intensity = I.ortam }
    const n = I.gece.value
    for (const m of PARLAYAN) m.emissiveIntensity = 1.4 + n * 2.2
    I.fenerler.forEach((p, i) => { const l = fener.current[i]; if (l) { l.position.copy(p); l.intensity = n * 9 * (1 + (azHareket ? 0 : 0.06 * Math.sin(ZAMAN.value * 9 + i * 2))) } })
  })
  return (
    <>
      <color attach="background" args={[o.ufuk]} />
      <fogExp2 attach="fog" args={[o.ufuk, o.sis]} />
      <Gok />
      <hemisphereLight ref={ort} args={[o.gokIsik, o.yerIsik, o.ortam]} />
      {/* sayısı sabit kalır: ışık ekleyip çıkarmak bütün gölgelendiricileri yeniden derletir */}
      {kalite.fener && [0, 1].map((i) => <pointLight key={i} ref={(l) => { fener.current[i] = l }} color="#ffb45e" intensity={0} distance={9} decay={1.6} />)}
      <Haleler />
      <Atesbocekleri har={har} azHareket={azHareket} ADET={kalite.atesbocegi} />
    </>
  )
}
