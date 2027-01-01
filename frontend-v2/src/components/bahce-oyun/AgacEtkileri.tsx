import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { evreHesapla, useBahce } from './durum'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import type { KademeAyari } from './kademe'
import { ZAMAN } from './malzeme'
import { agacOlcegi, TUR_AYAR, varlik, yukseklik, type Dikili, type Harita } from './veri'

/*
 * AĞAÇ TÜRLERİNİN KİŞİLİĞİ — her tür kendi küçük hareketini taşır:
 *   söğüt, akçaağaç: süzülen yaprak · mavi çam: dibinde buğu, arada kozalak · dev ağaç: dibinde
 *   gezinen yapraklar, tepesinde yuva · burgu: çevresinde dönen tohumlar · ışık ağacı: gece ışık
 *   taneleri ve dibinde halka · parıltı: pembe pırıltı · eğri ağaç: sakin.
 * Oyuncuya en yakın birkaç ağaç etkindir; hepsi 3 çizim çağrısı, hareket gölgelendiricide.
 * Yalnız görüntüdür. Renk ağacın kendi rengidir, mevsimle değişmez. Tohum ve susamış ağaçta etki yoktur.
 */
const YUVA = 10
const YAPRAK = 18, TEPKI = 7 // ağaç başına yaprak; son TEPKI tanesi yalnız yanına gelince düşer
const ISILTI = 24 // ağaç başına ışıltı; ilki dipteki halka, son TEPKI tanesi tepki
const TEPKI_ARASI = 7
const TUR_NO: Record<string, number> = { sogut: 0, akca_agac: 1, mavi_cam: 2, egri_agac: 3, dev_agac: 4, burgu: 5, isik_agaci: 6, parilti: 7 }
const YAPRAK_RENK: Record<string, string> = { mavi_cam: '#7a5233', egri_agac: '#79a84a', dev_agac: '#7fa53f', burgu: '#e0b566' }

const ORTAK = `
uniform float t;uniform vec4 uA[${YUVA}],uB[${YUVA}];uniform vec3 uRenk[${YUVA}];
attribute vec4 s;varying vec2 vUv;varying vec3 vRenk;varying float vK;
float kar(float a,float b){return fract(sin(a*91.17+b*47.31)*43758.5453);}
#include <common>
#include <fog_pars_vertex>
`
const YAPRAK_V = `${ORTAK}
void main(){
  int i=int(s.x);vec4 A=uA[i],B=uB[i];int tip=int(B.x+.5);float h=A.w,R=B.w,b=0.,f,a;vec3 p=vec3(0.);
  if(s.y>=1.){ // yanına gelince taçtan dökülenler
    f=(t-B.z-s.z*.9)/(2.6+s.w*1.2);b=step(0.,f)*step(f,1.);f=clamp(f,0.,1.);a=6.283*kar(s.z,B.z);
    float r=R*(.35+.55*s.w);p=vec3(cos(a)*r+.16*sin(f*11.+s.z*6.),mix(h*(.5+.25*s.z),.04,f),sin(a)*r+.16*cos(f*9.+s.w*6.));
    if(tip==6)b=0.;
  }else{
    float per=6.5+s.w*4.5,q=t/per+s.z*7.,n=floor(q);f=q-n;a=6.283*kar(s.z,n);float pay=0.;
    float r=R*(.45+.5*kar(s.w,n));
    if(tip==0||tip==1){pay=tip==0?.7:.9;float sal=tip==0?.13:.28;
      p=vec3(cos(a)*r+sal*sin(f*13.+s.z*6.)+f*.35,mix(h*(tip==0?.42:.6),.03,min(1.,f*1.12)),sin(a)*r+sal*cos(f*10.+s.w*6.));}
    else if(tip==2){pay=.12;p=vec3(cos(a)*r*.8,mix(h*.5,.05,min(1.,f*f*14.)),sin(a)*r*.8);}
    else if(tip==4){pay=.75;a=s.z*6.283+t*(.16+.1*s.w);r=.75+.75*s.w+.15*sin(t*.5+s.z*9.);
      p=vec3(cos(a)*r,.05+.2*pow(max(0.,sin(t*.8+s.w*20.)),3.),sin(a)*r);f=.5;}
    else if(tip==5){pay=.8;a=s.z*6.283+t*.75;f=fract(t*.045+s.w);r=R*(.75+.45*sin(f*3.14));
      p=vec3(cos(a)*r,h*(.12+.78*f),sin(a)*r);}
    else if(tip==7){pay=.35;p=vec3(cos(a)*r+.2*sin(f*8.+s.z*6.),mix(h*.6,.03,min(1.,f*1.1)),sin(a)*r+.2*cos(f*7.));}
    b=step(s.y,pay*B.y-.001)*smoothstep(0.,.06,f)*smoothstep(1.,.93,f);
  }
  float yerde=(tip==4&&s.y<1.)||p.y<.06?1.:0.;
  vec3 e=mix(vec3(t*(1.1+s.z)+s.w*6.,t*(.8+s.w)+s.z*6.,s.z*3.),vec3(1.45,0.,s.z*6.+f*2.),yerde);
  vec3 c=cos(e),q=sin(e);
  vec3 v=position*(tip==2?vec3(.075,.1,.1):tip==5?vec3(.085,.17,.1):tip==0?vec3(.055,.15,.1):vec3(.1,.14,.1))*(.85+.4*s.w)*b;
  v=vec3(c.z*v.x-q.z*v.y,q.z*v.x+c.z*v.y,0.);v=vec3(v.x,c.x*v.y,q.x*v.y);v=vec3(c.y*v.x+q.y*v.z,v.y,-q.y*v.x+c.y*v.z);
  vUv=uv*2.-1.;vK=tip==2?1.:0.;vRenk=uRenk[i]*(.78+.42*s.z);
  vec4 mvPosition=viewMatrix*vec4(A.xyz+p+v,1.);gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const YAPRAK_F = `uniform vec3 uIsik;varying vec2 vUv;varying vec3 vRenk;varying float vK;
#include <common>
#include <fog_pars_fragment>
void main(){
  float en=mix(1.-vUv.y*vUv.y,sqrt(max(0.,1.-vUv.y*vUv.y)),vK);if(abs(vUv.x)>en)discard;
  float damar=mix(.82+.18*smoothstep(0.,.16,abs(vUv.x)),.75+.25*step(.0,sin(vUv.y*14.+vUv.x*5.)),vK);
  gl_FragColor=vec4(vRenk*damar*uIsik,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`
// vK: 0 ışık tanesi · 1 yerdeki halka · 2 buğu. Çıktı önceden çarpılmış alfadır: ışık eklenir, buğu örter.
const ISILTI_V = `uniform float uGece;varying float vG;${ORTAK}
void main(){
  int i=int(s.x);vec4 A=uA[i],B=uB[i];int tip=int(B.x+.5);float h=A.w,R=B.w,a=s.z*6.283,boy=0.;vec3 p=vec3(0.),v=vec3(0.);
  vG=0.;vK=0.;vRenk=vec3(1.,.66,.26);bool duz=false;
  if(s.y<0.){ // dipteki halka
    if(tip==6){duz=true;vK=1.;boy=1.05+.55*R;vG=uGece*B.y*(.95+.08*sin(t*1.1));vRenk=vec3(1.,.5,.16);p.y=.07;}
  }else if(s.y>=1.){
    float f=(t-B.z-s.z*.8)/(1.9+s.w);if(f>0.&&f<1.&&(tip==6||tip==7)){
      float r=R*(.4+.6*s.w);p=vec3(cos(a)*r,h*mix(.5+.3*s.z,.12,f),sin(a)*r);
      boy=.13;vG=sin(f*3.14)*(tip==6?.35+.65*uGece:1.);if(tip==7)vRenk=vec3(1.,.34,.66);}
  }else if(s.y<B.y){
    if(tip==6){float y=fract(t*.035+s.w);a+=t*.12;float r=R*(.5+.6*kar(s.z,2.));
      p=vec3(cos(a)*r+.15*sin(t*.7+s.w*20.),h*(.1+.9*y),sin(a)*r);boy=.15+.08*s.w;vG=uGece*sin(y*3.14)*(.65+.35*sin(t*1.6+s.z*40.));}
    else if(tip==7){float r=R*(.7+.4*kar(s.w,1.)),e=acos(1.-1.5*s.w);
      p=vec3(cos(a)*sin(e)*r,h*.62+cos(e)*h*.36,sin(a)*sin(e)*r);float n=t*.4+s.z*11.;
      boy=.27+.1*s.w;vG=pow(max(0.,sin(n*3.14)),4.)*1.25;vRenk=mix(vec3(1.,.28,.62),vec3(1.,.6,.82),s.w);}
    else if(tip==2&&s.y<.4){a+=t*.05;float r=.35+R*.9*s.w;
      p=vec3(cos(a)*r,.2+.14*sin(t*.25+s.z*9.),sin(a)*r);boy=.75+.35*s.w;vK=2.;vG=.17*(.8+.2*sin(t*.4+s.z*20.));vRenk=mix(vec3(.74,.87,.98),vec3(.3,.42,.62),uGece);}
  }
  vUv=uv*2.-1.;
  vec4 mvPosition;
  if(duz)mvPosition=viewMatrix*vec4(A.xyz+p+vec3(position.x,0.,position.y)*boy,1.);
  else{mvPosition=viewMatrix*vec4(A.xyz+p,1.);mvPosition.xyz+=position*vec3(boy,vK>1.5?boy*.5:boy,1.);}
  gl_Position=projectionMatrix*mvPosition;if(vG<.004)gl_Position=vec4(2.,2.,2.,1.);
  #include <fog_vertex>
}`
const ISILTI_F = `varying vec2 vUv;varying vec3 vRenk;varying float vK,vG;
#include <common>
#include <fog_pars_fragment>
void main(){
  float r=length(vUv);if(r>1.)discard;vec3 c=vRenk;float g,a=0.;
  if(vK>1.5)g=a=vG*(1.-r)*(1.-r)*2.;
  else if(vK>.5){g=vG*(.85*pow(1.-r,1.3)+.2*smoothstep(.22,.0,abs(r-.72)));a=g*.3;}
  else{float isin=max(0.,1.-abs(vUv.x*vUv.y)*26.)*pow(1.-r,1.5);g=(smoothstep(.34,.05,r)+.38*pow(1.-r,2.2)+.4*isin)*vG;a=.5*g;c=mix(vRenk,vec3(1.),.5*smoothstep(.2,.0,r));}
  // renk önce ekran uzayına çevrilir, sonra saydamlıkla çarpılır; tersi soluk yerleri patlatır
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*g,min(1.,a));
  #ifdef USE_FOG
  gl_FragColor*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  #endif
}`

/** Örnek başına s: yuva no, sıra payı (1 = tepki, −1 = halka) ve iki rastgele sayı. */
function ornekle(adet: number, halka: boolean) {
  const kare = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry()
  g.index = kare.index
  g.setAttribute('position', kare.attributes.position); g.setAttribute('uv', kare.attributes.uv)
  const s = new Float32Array(YUVA * adet * 4), surekli = adet - TEPKI - (halka ? 1 : 0)
  for (let i = 0; i < YUVA; i++) for (let k = 0; k < adet; k++) {
    const j = k - (halka ? 1 : 0)
    s.set([i, j < 0 ? -1 : j < surekli ? j / surekli : 1, Math.random(), Math.random()], (i * adet + k) * 4)
  }
  g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4))
  g.instanceCount = YUVA * adet
  return g
}

/** Küçük kuş yuvası: örülü iki halka, dip ve üç yumurta. */
function yuvaGeometrisi() {
  const parca = (g: THREE.BufferGeometry, renk: string) => {
    const n = g.toNonIndexed(), c = new THREE.Color(renk), r = new Float32Array(n.attributes.position.count * 3)
    for (let i = 0; i < r.length; i += 3) c.toArray(r, i)
    n.setAttribute('color', new THREE.BufferAttribute(r, 3)); n.deleteAttribute('uv')
    return n
  }
  const halka = (r: number, y: number, renk: string) => parca(new THREE.TorusGeometry(r, 0.05, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), renk)
  return mergeGeometries([
    halka(0.17, 0.02, '#6d4a2b'), halka(0.2, 0.08, '#8f673d'), parca(new THREE.CircleGeometry(0.19, 12).rotateX(-Math.PI / 2).translate(0, 0.03, 0), '#4f351f'),
    ...[0, 2.1, 4.2].map((a) => parca(new THREE.SphereGeometry(0.05, 7, 5).scale(1, 1.3, 1).translate(Math.cos(a) * 0.065, 0.09, Math.sin(a) * 0.065), '#cfe6ea')),
  ], false)!
}

/** Türün birim boydaki ölçüleri: taç yarıçapı ve tepedeki dalların ortası (yuva oraya konur). */
function olculer(kit: THREE.Object3D) {
  const l: Record<string, { r: number; tepe: THREE.Vector3 }> = {}, v = new THREE.Vector3()
  for (const [tur, a] of Object.entries(TUR_AYAR)) {
    const k = kit.getObjectByName(a.model)
    if (!k) continue
    const n = k.clone(true)
    n.position.set(0, 0, 0); n.updateMatrixWorld(true)
    const b = new THREE.Box3().setFromObject(n), h = Math.max(0.01, b.max.y - b.min.y), tepe = new THREE.Vector3(), ust = b.max.y - h * 0.09
    let adet = 0
    n.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const p = m.geometry.attributes.position
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y > ust) { tepe.add(v); adet++ } }
    })
    l[tur] = { r: (b.max.x - b.min.x + b.max.z - b.min.z) / 4 / h, tepe: tepe.divideScalar(h * Math.max(1, adet)) }
  }
  return l
}

interface Yuva { d: Dikili | null; guc: number; hedef: number; yakin: boolean; son: number }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0)
const turu = (d: Dikili) => d.itemId.replace(/_seed$/, '')
const uzaklik = (d: Dikili) => Math.hypot(d.x - oyuncuKonum.x, d.z - oyuncuKonum.z)

export default function AgacEtkileri({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const kit = useGLTF(varlik('agac-kit.glb'))
  const olcu = useMemo(() => olculer(kit.scene), [kit])
  const r = useMemo(() => {
    const A = Array.from({ length: YUVA }, () => new THREE.Vector4()), B = Array.from({ length: YUVA }, () => new THREE.Vector4(3, 0, -99, 1))
    const renk = Array.from({ length: YUVA }, () => new THREE.Color())
    const ortak = { t: azHareket ? { value: 12 } : ZAMAN, uA: { value: A }, uB: { value: B }, uRenk: { value: renk } }
    const sis = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog) as Record<string, THREE.IUniform>
    const isik = new THREE.Color()
    const yaprak = new THREE.Mesh(ornekle(YAPRAK, false), new THREE.ShaderMaterial({ uniforms: { ...sis(), ...ortak, uIsik: { value: isik } }, vertexShader: YAPRAK_V, fragmentShader: YAPRAK_F, side: THREE.DoubleSide, fog: true }))
    const isilti = new THREE.Mesh(ornekle(ISILTI, true), new THREE.ShaderMaterial({
      uniforms: { ...sis(), ...ortak, uGece: ISIK.gece }, vertexShader: ISILTI_V, fragmentShader: ISILTI_F, side: THREE.DoubleSide, fog: true,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }))
    const yuva = new THREE.InstancedMesh(yuvaGeometrisi(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), YUVA)
    for (const o of [yaprak, isilti, yuva]) { o.frustumCulled = false; o.visible = false }
    yuva.name = 'kus-yuvasi'
    for (let i = 0; i < YUVA; i++) yuva.setMatrixAt(i, _m.makeScale(0, 0, 0))
    return { A, B, renk, isik, yaprak, isilti, yuva, yuvalar: Array.from({ length: YUVA }, (): Yuva => ({ d: null, guc: 0, hedef: 0, yakin: false, son: -99 })) }
  }, [azHareket])
  useEffect(() => () => {
    for (const o of [r.yaprak, r.isilti, r.yuva]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
    r.yuva.dispose()
  }, [r])

  const sayac = useRef(0)
  const adaylar = useRef<Dikili[]>([])
  useFrame((_, dtHam) => {
    const dt = Math.min(0.05, dtHam), st = useBahce.getState(), etkin = kalite.fener ? YUVA : 6, t = ZAMAN.value
    if (sayac.current++ % 15 === 0) {
      const l = adaylar.current
      l.length = 0
      for (const d of st.dikili) if (d.tur === 'agac' && d.agac && d.agac.evre !== 'susuz' && d.id !== st.yerlestirme?.tasiId && turu(d) in TUR_NO && evreHesapla(st.eskiUstalik[d.id] ?? d.agac.ustalik) !== 'tohum' && uzaklik(d) < 26) l.push(d)
      l.sort((a, b) => uzaklik(a) - uzaklik(b))
      if (l.length > etkin) l.length = etkin
      // yerinde kalan ağaç yuvasını korur; giden söner, yeni gelen boşalan yuvaya geçer
      for (const y of r.yuvalar) { const d = y.d && l.find((x) => x.id === y.d!.id); y.hedef = d ? 1 : 0; if (d) y.d = d }
      for (const d of l) {
        if (r.yuvalar.some((y) => y.d?.id === d.id)) continue
        const y = r.yuvalar.find((x) => !x.d)
        if (y) Object.assign(y, { d, guc: 0, hedef: 1, yakin: uzaklik(d) < 2.4, son: -99 })
      }
    }
    let agacVar = false, yuvaVar = false, yuvaDegisti = false
    for (let i = 0; i < YUVA; i++) {
      const y = r.yuvalar[i], d = y.d
      if (!d?.agac) { r.B[i].y = 0; r.B[i].z = -99; continue }
      y.guc += Math.sign(y.hedef - y.guc) * Math.min(Math.abs(y.hedef - y.guc), dt * 1.2)
      const tur = turu(d), u = st.eskiUstalik[d.id] ?? d.agac.ustalik, evre = evreHesapla(u), ulu = evre === 'ulu'
      const h = TUR_AYAR[tur].boy * agacOlcegi(evre, u), o = olcu[tur], R = Math.max(0.35, (o?.r ?? 0.35) * h)
      // ulu ağacın yanına gelince taç bir kez silkinir
      const yakin = uzaklik(d) < 2.4
      if (yakin && !y.yakin && ulu && !azHareket && t - y.son > TEPKI_ARASI) y.son = t
      y.yakin = yakin
      const yer = yukseklik(har.yukseklik, d.x, d.z)
      r.A[i].set(d.x, yer, d.z, h)
      r.B[i].set(TUR_NO[tur], y.guc * (ulu ? 1 : 0.35), y.son, R)
      r.renk[i].set(YAPRAK_RENK[tur] ?? TUR_AYAR[tur].ton ?? '#7fa53f')
      const yuvali = tur === 'dev_agac' && ulu && o
      if (yuvali) {
        _q.setFromAxisAngle(_y, d.yon)
        _p.copy(o.tepe).multiplyScalar(h).applyQuaternion(_q).add(_s.set(d.x, yer - 0.1, d.z))
        _s.setScalar(Math.max(0.001, y.guc))
      } else { _q.identity(); _p.set(0, 0, 0); _s.setScalar(0) }
      r.yuva.setMatrixAt(i, _m.compose(_p, _q, _s))
      yuvaDegisti = true
      yuvaVar ||= !!yuvali
      agacVar = true
      if (y.hedef === 0 && y.guc <= 0) { y.d = null; r.yuva.setMatrixAt(i, _m.makeScale(0, 0, 0)) }
    }
    if (yuvaDegisti) r.yuva.instanceMatrix.needsUpdate = true
    r.yaprak.visible = agacVar && !azHareket
    r.isilti.visible = agacVar
    r.yuva.visible = yuvaVar
    r.isik.copy(ISIK.gokIsik).multiplyScalar(ISIK.ortam * 0.3)
    r.isik.r += ISIK.gunes.r * ISIK.guc * 0.22; r.isik.g += ISIK.gunes.g * ISIK.guc * 0.22; r.isik.b += ISIK.gunes.b * ISIK.guc * 0.22
    r.isik.multiplyScalar(1 - 0.55 * ISIK.gece.value)
  })
  return <><primitive object={r.yaprak} /><primitive object={r.isilti} /><primitive object={r.yuva} /></>
}
