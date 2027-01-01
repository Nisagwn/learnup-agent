import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useBahce } from './durum'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import { MEVSIM } from './malzeme'
import type { KademeAyari } from './kademe'
import { sipirtiSesi } from './sesler'
import type { Harita } from './veri'

/*
 * GÖL — modeldeki düz suyun üstüne ince bir yüzey: dalga çizgileri, kıyı köpüğü, balıklar, damla
 * halkaları ve kışın buz. Balıklar ayrı nesne değildir, yüzeyin gölgelendiricisinde çizilir.
 * Çizim çağrısı: yüzey + nilüfer + sıçrayan balık (yalnız havadayken) + yusufçuklar (hafifte yok).
 */
const BALIK = 5, HALKA = 4, YUSUFCUK = 2
const MENZIL = 18, URKME = 2.5, SICRAMA = 0.85

/** Gölün haritadaki çokgeni eğik bir elipstir; merkezi, yarı eksenleri ve açısı ondan okunur. */
function golOlc(har: Harita) {
  const yer = har.yer.find((y) => y.id === 'gol'), n = har.engel.cokgen.find((c) => c.ad === 'Göl')?.n
  if (!yer || !n) return null
  const [x, z] = yer.p
  let a = 0, b = 1e9, aci = 0
  for (const p of n) {
    const d = Math.hypot(p[0] - x, p[1] - z)
    if (d > a) { a = d; aci = Math.atan2(p[1] - z, p[0] - x) }
    b = Math.min(b, d)
  }
  return { x, z, a, b, c: Math.cos(aci), s: Math.sin(aci), n, y: har.gol_su_y }
}
type Gol = NonNullable<ReturnType<typeof golOlc>>
/** Elips içi konumdan (−1…1) dünya konumu. */
const golX = (g: Gol, u: number, v: number) => g.x + u * g.a * g.c - v * g.b * g.s
const golZ = (g: Gol, u: number, v: number) => g.z + u * g.a * g.s + v * g.b * g.c

function boya(g: THREE.BufferGeometry, hex: string, kanat = 0) {
  const c = new THREE.Color(hex), k = g.index ? g.toNonIndexed() : g, n = k.attributes.position.count, d = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(d, i * 3)
  k.setAttribute('color', new THREE.BufferAttribute(d, 3))
  k.setAttribute('kanat', new THREE.BufferAttribute(new Float32Array(n).fill(kanat), 1))
  k.deleteAttribute('uv')
  return k
}

/* ---------------- yüzey ---------------- */
function yuzeyYap(g: Gol) {
  const p = [g.x, 0, g.z], k = [0], ix: number[] = []
  g.n.forEach(([x, z], i) => { p.push(x, 0, z); k.push(1); ix.push(0, i + 1, ((i + 1) % g.n.length) + 1) })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geo.setAttribute('k', new THREE.Float32BufferAttribute(k, 1))
  geo.setIndex(ix)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      t: { value: 0 }, yagmur: { value: 0 }, canli: { value: 1 },
      kar: MEVSIM.kar, gece: ISIK.gece, gunes: { value: ISIK.gunes },
      balik: { value: Array.from({ length: BALIK }, () => new THREE.Vector4()) },
      halka: { value: Array.from({ length: HALKA }, () => new THREE.Vector4(0, 0, -99, 0)) },
    },
    vertexShader: `attribute float k;varying float vK;varying vec2 P;
#include <fog_pars_vertex>
void main(){vK=k;P=position.xz;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `uniform float t,yagmur,canli,kar,gece;uniform vec3 gunes;uniform vec4 balik[${BALIK}],halka[${HALKA}];varying float vK;varying vec2 P;
#include <fog_pars_fragment>
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
/** Bir hücrede bir damla: düştüğü yerden açılan ince halka. */
float damla(vec2 p,float o){vec2 i=floor(p);float f=t*.9+h2(i+o)*7.,n=floor(f);f-=n;
 vec2 m=vec2(h2(i+n+o),h2(i-n+o+3.))*.5+.25;float d=length(p-i-m);return smoothstep(.035,.0,abs(d-f*.24))*(1.-f);}
void main(){
 float kiyi=(1.-vK)*1.7;
 // su: kıyıda açık, ortada derin; üstünde kırık kırık dalga çizgileri
 vec3 c=mix(vec3(.13,.47,.52),vec3(.05,.27,.38),smoothstep(0.,1.1,kiyi));float a=.62;
 // balıklar yüzeyin altında
 for(int i=0;i<${BALIK};i++){
  vec2 q=P-balik[i].xy;if(dot(q,q)>.12)continue;
  float s=sin(balik[i].z),k=cos(balik[i].z);q=vec2(dot(q,vec2(k,-s)),dot(q,vec2(s,k)));
  float boy=i==0?1.25:i==1?1.1:.9;q/=boy;
  q.x+=sin(q.y*9.-balik[i].w)*.03*smoothstep(.12,-.22,q.y);
  float g=.062*sqrt(max(0.,1.-pow(q.y/.19,2.)))*(1.+.9*q.y);
  float kuyruk=step(q.y,-.13)*step(-.27,q.y)*smoothstep(.012,.0,abs(q.x)-(-.13-q.y)*.5);
  float v=max(smoothstep(.016,.0,abs(q.x)-g)*step(abs(q.y),.19),kuyruk)*canli;
  vec3 r=i<2?mix(vec3(.86,.21,.04),vec3(.95,.78,.6),step(.55,fract(q.y*5.+.3))*step(float(i),.5)):vec3(.02,.13,.2);
  c=mix(c,r,v*(i<2?.8:.75));a=max(a,v*.85);
 }
 float w=sin(P.x*3.1+t*.7+1.4*sin(P.y*2.7-t*.45))+sin(P.y*4.6-t*.6+1.3*sin(P.x*2.2+t*.5));
 float cizgi=smoothstep(.13,.03,abs(w-1.05))*.5+smoothstep(1.72,1.84,w)*.45;
 vec3 isik=vec3(.72,.93,.95);
 c=mix(c,isik,cizgi*(1.-.7*yagmur));
 // kıyı köpüğü: salınan iki ince şerit
 float dal=.05*sin(P.x*7.+t*.9)+.04*sin(P.y*9.-t*.7);
 float kopuk=smoothstep(.13,.09,kiyi+dal*.7)+.45*smoothstep(.035,.0,abs(kiyi-.27-.06*sin(t*.6)+dal));
 c=mix(c,vec3(.9,.97,.96),clamp(kopuk,0.,1.)*.75);a=max(a,clamp(kopuk,0.,1.)*.85);
 for(int i=0;i<${HALKA};i++){float y=t-halka[i].z;if(y<0.||y>1.8)continue;float d=length(P-halka[i].xy);
  float z=smoothstep(.05,.0,abs(d-y*.48))+.6*smoothstep(.04,.0,abs(d-y*.3));c=mix(c,vec3(.93,.99,1.),z*(1.-y/1.8)*halka[i].w);}
 c=mix(c,vec3(.86,.94,.97),clamp(damla(P*2.6,0.)+damla(P*2.1+5.3,9.),0.,1.)*.8*yagmur);
 // buz: puslu levha, birkaç çatlak, kıyıda birikmiş kar
 if(kar>.01){
  vec2 q=P*1.15;vec2 i=floor(q),f=q-i;float d1=9.,d2=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));float d=length(o+vec2(h2(i+o),h2(i+o+7.))-f);if(d<d1){d2=d1;d1=d;}else d2=min(d2,d);}
  vec3 b=mix(vec3(.38,.62,.76),vec3(.55,.76,.87),.5+.5*sin(P.x*2.3+sin(P.y*3.1)*1.5));
  b=mix(b,vec3(.92,.97,1.),smoothstep(.035,.008,d2-d1)*.75);
  b=mix(b,vec3(.93,.96,1.),smoothstep(.42,.2,kiyi+dal*2.2+.1*sin(P.x*4.+P.y*3.)));
  c=mix(c,b,kar);a=mix(a,.94,kar);
 }
 // gece: ay ışığı rengine kısılır, çizgiler ay parıltısı olarak kalır
 c*=mix(vec3(1.),vec3(.24,.33,.5),gece)*mix(vec3(1.),gunes,.35);
 // güneş pırıltısı: her hücrede kendi anında çakıp sönen küçük yıldız
 vec2 pg=P*3.4+vec2(t*.05,-t*.03),pi=floor(pg),pf=fract(pg)-.5;float pr=h2(pi+3.);pf-=vec2(h2(pi+11.),pr)*.5-.25;
 float cak=pow(max(0.,sin(t*(.9+pr*1.1)+pr*50.)),14.),yil=smoothstep(.2,.0,length(pf))*.5+max(0.,1.-abs(pf.x*pf.y)*420.)*smoothstep(.34,.0,length(pf));
 c+=mix(gunes,vec3(.6,.72,.95),gece)*cak*yil*(1.1-.6*gece)*(1.-kar)*(1.-yagmur);
 c+=vec3(.45,.58,.8)*cizgi*.5*gece*(1.-kar)*(1.-yagmur);
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
  })
  mat.uniforms.kar = MEVSIM.kar
  mat.uniforms.gece = ISIK.gece
  const m = new THREE.Mesh(geo, mat)
  m.position.y = g.y + 0.014
  m.renderOrder = 1
  return { m, u: mat.uniforms }
}

/* ---------------- nilüfer, sıçrayan balık, yusufçuk ---------------- */
function niluferYap(g: Gol) {
  const l: THREE.BufferGeometry[] = []
  const yapraklar: [number, number, number][] = [[-0.52, 0.2, 0.23], [-0.4, -0.12, 0.18], [-0.3, 0.42, 0.2], [-0.68, -0.08, 0.16], [0.5, -0.42, 0.22], [0.66, -0.2, 0.17], [0.42, -0.66, 0.14]]
  yapraklar.forEach(([u, v, r], i) => {
    const x = golX(g, u, v), z = golZ(g, u, v), yon = i * 1.7
    // çentikli yuvarlak yaprak, kenarı hafif kalkık
    const y = new THREE.CircleGeometry(r, 14, 0.28, Math.PI * 2 - 0.56).rotateX(-Math.PI / 2)
    const p = y.attributes.position
    for (let k = 1; k < p.count; k++) p.setY(k, 0.018)
    y.computeVertexNormals()
    l.push(boya(y.rotateY(yon).translate(x, 0.012 + i * 0.001, z), i % 2 ? '#5f9a3e' : '#4b8a3a'))
    if (i !== 0 && i !== 4) return
    for (const [adet, egim, boy, renk] of [[7, 1.05, 0.13, '#f3a9c8'], [5, 0.5, 0.11, '#fbd3e2']] as const) {
      for (let k = 0; k < adet; k++) l.push(boya(new THREE.SphereGeometry(1, 5, 4).scale(0.032, boy / 2, 0.014).translate(0, boy / 2, 0).rotateX(egim).rotateY((k / adet) * Math.PI * 2 + egim).translate(x, 0.04, z), renk))
    }
    l.push(boya(new THREE.SphereGeometry(0.026, 6, 4).translate(x, 0.075, z), '#f4c542'))
  })
  return mergeGeometries(l, false)!
}
/** +z yönüne bakan turuncu balık. */
function balikYap() {
  return mergeGeometries([
    boya(new THREE.SphereGeometry(0.1, 8, 6).scale(0.5, 0.75, 1.7), '#ee7a35'),
    boya(new THREE.SphereGeometry(0.085, 8, 6).scale(0.5, 0.6, 1.6).translate(0, -0.025, 0.015), '#fbe3c8'),
    boya(new THREE.ConeGeometry(0.1, 0.15, 4).scale(0.22, 1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.2), '#f0965a'),
    boya(new THREE.ConeGeometry(0.05, 0.09, 4).scale(0.25, 1, 1).translate(0, 0.095, -0.01), '#f0965a'),
    ...[-1, 1].map((k) => boya(new THREE.SphereGeometry(0.014, 5, 4).translate(k * 0.042, 0.02, 0.11), '#1a1410')),
  ], false)!
}
function yusufcukYap() {
  const kanat = (k: number, z: number, r: number) => boya(new THREE.CircleGeometry(0.075, 8).scale(1, 0.24, 1).rotateX(-Math.PI / 2).translate(0.085, 0, 0).rotateY(k > 0 ? r : Math.PI - r).translate(0, 0.02, z), '#e4f6ff', 1)
  return mergeGeometries([
    boya(new THREE.CylinderGeometry(0.009, 0.006, 0.17, 5).rotateX(Math.PI / 2).translate(0, 0, -0.085), '#2aa7c4'),
    boya(new THREE.SphereGeometry(0.021, 6, 5).scale(0.9, 0.9, 1.5).translate(0, 0, 0.02), '#1c6f9c'),
    boya(new THREE.SphereGeometry(0.018, 6, 5).translate(0, 0.004, 0.06), '#3bc0a0'),
    ...[-1, 1].flatMap((k) => [kanat(k, 0.03, 0.18), kanat(k, 0.0, -0.22)]),
  ], false)!
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3()
const sar = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

export default function GolCanlilari({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const gol = useMemo(() => golOlc(har), [har])
  return gol && <GolSahnesi gol={gol} azHareket={azHareket} yusufcukVar={kalite.fener && !azHareket} />
}

function GolSahnesi({ gol, azHareket, yusufcukVar }: { gol: Gol; azHareket: boolean; yusufcukVar: boolean }) {
  const { scene } = useThree()
  const mevsim = useBahce((s) => s.mevsim ?? s.simdikiMevsim)
  const yagmur = useBahce((s) => s.surpriz?.tur === 'yagmur')
  const sicak = mevsim === 'ilkbahar' || mevsim === 'yaz'
  const p = useMemo(() => {
    const grup = new THREE.Group()
    grup.name = 'GolCanlilari'
    const yuzey = yuzeyYap(gol)
    const renkli = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    const nilufer = new THREE.Mesh(niluferYap(gol), renkli)
    nilufer.position.y = gol.y + 0.01
    nilufer.receiveShadow = true
    const balik = new THREE.Mesh(balikYap(), renkli)
    balik.visible = false
    const kanatT = { value: 0 }
    const ym = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#16323a' })
    ym.onBeforeCompile = (s) => {
      s.uniforms.uK = kanatT
      s.vertexShader = 'attribute float kanat;uniform float uK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y+=kanat*abs(position.x)*sin(uK*55.)*.55;')
    }
    ym.customProgramCacheKey = () => 'yusufcuk'
    const yusufcuk = new THREE.InstancedMesh(yusufcukYap(), ym, YUSUFCUK)
    yusufcuk.frustumCulled = false
    yusufcuk.visible = false
    grup.add(yuzey.m, nilufer, balik, yusufcuk)
    return { grup, yuzey, nilufer, balik, yusufcuk, kanatT, renkli, ym }
  }, [gol])
  useEffect(() => () => {
    for (const m of [p.yuzey.m, p.nilufer, p.balik, p.yusufcuk]) m.geometry.dispose()
    p.yuzey.m.material.dispose(); p.renkli.dispose(); p.ym.dispose(); p.yusufcuk.dispose()
  }, [p])

  // modeldeki küçük nilüfer çiçekleri de mevsimine uyar
  useEffect(() => {
    p.nilufer.visible = sicak
    const cicek: THREE.Object3D[] = []
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && m.name === 'nilufer_cicek') cicek.push(o) })
    for (const o of cicek) o.visible = sicak
    return () => { for (const o of cicek) o.visible = true }
  }, [scene, p, sicak])

  const hal = useRef<{
    baliklar: { x: number; z: number; yon: number; hiz: number; faz: number; kac: number; don: number }[]
    yusuf: { x: number; y: number; z: number; hx: number; hy: number; hz: number; yon: number; t: number }[]
    sic: { t: number; x: number; z: number; yon: number; i: number }
    sira: number
  } | null>(null)
  hal.current ??= {
    baliklar: Array.from({ length: BALIK }, (_, i) => { const a = i * 2.4; return { x: golX(gol, Math.cos(a) * 0.4, Math.sin(a) * 0.4), z: golZ(gol, Math.cos(a) * 0.4, Math.sin(a) * 0.4), yon: a * 1.3, hiz: 0.25, faz: i * 2, kac: 0, don: 0 } }),
    yusuf: Array.from({ length: YUSUFCUK }, (_, i) => ({ x: golX(gol, i - 0.5, 0), y: gol.y + 0.5, z: golZ(gol, i - 0.5, 0), hx: gol.x, hy: gol.y + 0.5, hz: gol.z, yon: i * 2, t: 0 })),
    sic: { t: -4, x: 0, z: 0, yon: 0, i: 0 },
    sira: 0,
  }

  useFrame((_, dtHam) => {
    const ox = oyuncuKonum.x, oz = oyuncuKonum.z
    if (Math.hypot(ox - gol.x, oz - gol.z) > MENZIL) return
    const h = hal.current!, u = p.yuzey.u, dt = azHareket ? 0 : Math.min(0.05, dtHam)
    u.t.value += dt
    const t = u.t.value as number, kar = MEVSIM.kar.value
    u.yagmur.value = azHareket ? 0 : ISIK.bulut.value
    u.canli.value = Math.max(0, 1 - kar * 2)
    const balikVar = kar < 0.5
    p.nilufer.position.y = gol.y + 0.01 + 0.006 * Math.sin(t * 1.1)

    const B = u.balik.value as THREE.Vector4[], H = u.halka.value as THREE.Vector4[]
    if (balikVar) for (let i = 0; i < BALIK; i++) {
      const b = h.baliklar[i], dx = b.x - gol.x, dz = b.z - gol.z
      const ku = (dx * gol.c + dz * gol.s) / gol.a, kv = (-dx * gol.s + dz * gol.c) / gol.b, k = Math.hypot(ku, kv)
      // yaklaşan öğrenciden karşı kıyıya kaçar
      const uzak = Math.hypot(b.x - ox, b.z - oz)
      if (uzak < URKME && b.kac <= 0) b.kac = 1.1
      b.kac -= dt
      const kacis = b.kac > 0
      b.don += ((Math.sin(t * 0.5 + i * 2.1) + Math.sin(t * 0.23 + i * 4)) * 0.5 - b.don) * Math.min(1, dt * 2)
      let don = b.don
      if (kacis) don = sar(Math.atan2(b.x - ox, b.z - oz) - b.yon) * 5
      if (k > 0.66) don = sar(Math.atan2(-dx, -dz) - b.yon) * (kacis ? 7 : 3)
      b.yon += don * dt
      b.hiz += ((kacis ? 1.25 : 0.2 + 0.08 * Math.sin(t * 0.7 + i)) - b.hiz) * Math.min(1, dt * (kacis ? 7 : 1.6))
      b.x += Math.sin(b.yon) * b.hiz * dt
      b.z += Math.cos(b.yon) * b.hiz * dt
      // kıyıdan taşmasın
      if (k > 0.8) { b.x = gol.x + dx * (0.8 / k); b.z = gol.z + dz * (0.8 / k) }
      b.faz += dt * (4 + b.hiz * 14)
      B[i].set(b.x, b.z, b.yon, b.faz)
    }

    // arada bir sıçrayan balık; çıktığı ve düştüğü yerde halka açılır
    const s = h.sic
    s.t += dt
    if (s.t >= 0 && !p.balik.visible) {
      if (!balikVar || azHareket) s.t = -5
      else {
        const b = h.baliklar[s.i = (s.i + 1) % 2]
        s.x = b.x; s.z = b.z; s.t = 0
        s.yon = Math.atan2(gol.x - b.x, gol.z - b.z)
        b.x += Math.sin(s.yon) * 0.75; b.z += Math.cos(s.yon) * 0.75; b.yon = s.yon
        H[h.sira++ % HALKA].set(s.x, s.z, t, 0.8)
        sipirtiSesi(0.45 * Math.max(0, 1 - Math.hypot(s.x - ox, s.z - oz) / 9))
        p.balik.visible = true
      }
    }
    if (p.balik.visible) {
      const k = s.t / SICRAMA
      if (k >= 1) {
        p.balik.visible = false
        H[h.sira++ % HALKA].set(s.x + Math.sin(s.yon) * 0.75, s.z + Math.cos(s.yon) * 0.75, t, 1)
        sipirtiSesi(Math.max(0, 1 - Math.hypot(s.x - ox, s.z - oz) / 9))
        s.t = -9 - Math.random() * 10
      } else {
        p.balik.position.set(s.x + Math.sin(s.yon) * 0.75 * k, gol.y - 0.12 + 2.6 * k * (1 - k), s.z + Math.cos(s.yon) * 0.75 * k)
        p.balik.rotation.set((k - 0.5) * 2.1, s.yon, 0, 'YXZ')
        B[s.i].set(1e3, 1e3, 0, 0) // havadayken suda görünmez
      }
    }

    // yusufçuk: asılı durur, sonra birden başka yere süzülür
    p.yusufcuk.visible = yusufcukVar && sicak && !yagmur && ISIK.gece.value < 0.5
    if (!p.yusufcuk.visible) return
    p.kanatT.value = t
    for (let i = 0; i < YUSUFCUK; i++) {
      const y = h.yusuf[i]
      y.t -= dt
      if (y.t <= 0) {
        const a = Math.random() * 6.28, r = 0.3 + Math.random() * 0.6
        y.hx = golX(gol, Math.cos(a) * r, Math.sin(a) * r); y.hz = golZ(gol, Math.cos(a) * r, Math.sin(a) * r)
        y.hy = gol.y + 0.35 + Math.random() * 0.45
        y.t = 1.4 + Math.random() * 2.4
      }
      const k = Math.min(1, dt * 3.2), dx = y.hx - y.x, dz = y.hz - y.z
      if (Math.hypot(dx, dz) > 0.15) y.yon += sar(Math.atan2(dx, dz) - y.yon) * Math.min(1, dt * 8)
      y.x += dx * k; y.z += dz * k; y.y += (y.hy - y.y) * k
      _p.set(y.x, y.y + 0.025 * Math.sin(t * 5 + i * 3), y.z)
      p.yusufcuk.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e.set(0, y.yon, 0)), _s.setScalar(1.45)))
    }
    p.yusufcuk.instanceMatrix.needsUpdate = true
  })
  return <primitive object={p.grup} />
}
