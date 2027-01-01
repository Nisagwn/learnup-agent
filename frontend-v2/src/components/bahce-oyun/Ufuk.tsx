import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { ISIK } from './Isik'
import type { KademeAyari } from './kademe'
import { BULUT_GOLGESI, MEVSIM, ZAMAN } from './malzeme'
import { yukseklik, type Harita } from './veri'

/*
 * UFUK — ağaçların arkasındaki derinlik. Üç çizim çağrısı (Hafif'te iki):
 * · uzak dağlar: üç katman siluet, geride kalan sise karışır, kışın karlanır
 * · bulutlar: tek dokudan dört biçim, güneşin geldiği yandan aydınlanır
 * · ışık huzmeleri: yalnız şafak ve ikindide, ağaçların arasından
 * Dağ ve bulut gök gibi kamerayla gider, derinliği en uzağa yazılır. Opak nesnelerden sonra
 * çizildikleri için ağaçların örttüğü pikseller hesaplanmaz.
 */

/** Tekrarlanabilir rastgele: bahçenin ufku her girişte aynıdır. */
function zar(tohum: number) {
  let s = tohum
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
}

/* ---------------- dağlar ---------------- */
const YARICAP = 600
/** Uzaktan yakına: dilim sayısı, sırtın en alçak ve en yüksek açısı (tanjant), sivrilik. */
const KATMAN = [
  { dilim: 240, alt: 0.1, ust: 0.34, sivri: 1, dalga: [5, 11, 23, 47] },
  { dilim: 260, alt: 0.07, ust: 0.19, sivri: 0.6, dalga: [4, 9, 17, 38] },
  { dilim: 720, alt: 0.035, ust: 0.1, sivri: 0, dalga: [3, 7, 13, 29] },
]
const DIP = -0.16

function dagGeometrisi() {
  const r = zar(4217), yer: number[] = [], bilgi: number[] = [], sira: number[] = []
  KATMAN.forEach((k, n) => {
    const faz = k.dalga.map(() => r() * 6.28), ilk = yer.length / 3
    const sirt = (i: number) => {
      const a = (i / k.dilim) * Math.PI * 2
      let h = 0, top = 0
      k.dalga.forEach((d, j) => {
        const g = 1 / (j + 1), x = Math.sin(a * d + faz[j])
        h += g * (k.sivri * (1 - Math.abs(x)) + (1 - k.sivri) * (x * 0.5 + 0.5)); top += g
      })
      // en yakın sırt çam ormanıdır: tepesi ince ince dişli
      const dis = n === 2 ? (i % 2 ? 0.006 : 0) * (0.5 + 0.5 * Math.sin(i * 1.7) * Math.sin(i * 0.37)) : 0
      return k.alt + (k.ust - k.alt) * Math.pow(h / top, 1.3) + dis
    }
    for (let i = 0; i <= k.dilim; i++) {
      const a = (i / k.dilim) * Math.PI * 2, h = sirt(i % k.dilim), egim = (sirt((i + 1) % k.dilim) - sirt((i + k.dilim - 1) % k.dilim)) * k.dilim
      const x = Math.cos(a) * YARICAP, z = Math.sin(a) * YARICAP
      yer.push(x, h * YARICAP, z, x, DIP * YARICAP, z)
      const aydin = Math.max(-1, Math.min(1, egim * 0.5))
      // katman, sırttan derinlik, yamacın yönü
      bilgi.push(n, 0, aydin, n, h - DIP, aydin)
      if (i < k.dilim) { const b = ilk + i * 2; sira.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(yer, 3))
  g.setAttribute('bilgi', new THREE.Float32BufferAttribute(bilgi, 3))
  g.setIndex(sira)
  return g
}

const dagMalzemesi = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  uniforms: { u: { value: ISIK.ufuk }, z: { value: ISIK.zenit }, r: { value: ISIK.gunes }, n: ISIK.gece, b: ISIK.bulut, kar: MEVSIM.kar, cim: MEVSIM.yaprak1, pay: MEVSIM.pay },
  vertexShader: `attribute vec3 bilgi;varying vec3 vB;varying float vY;varying float vA;
void main(){vB=bilgi;vY=position.y/${YARICAP}.;vA=atan(position.z,position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
  fragmentShader: `uniform vec3 u,z,r,cim;uniform float n,b,kar,pay;varying vec3 vB;varying float vY,vA;
void main(){
  float yakin=vB.x*.5;
  vec3 mavi=mix(u,z,.7)*.62,orman=mix(vec3(.05,.13,.09),cim*.34,.35+.4*pay)*(1.-.72*n);
  vec3 c=mix(mavi,orman+u*.16,yakin*.72);
  c*=1.+.13*vB.z*(1.-yakin);
  // kar: kışın yamaçlara iner, öbür mevsimlerde yalnız en uzak dorukların ucunda
  float hat=vY+.012*sin(vA*61.)+.008*sin(vA*143.);
  float beyaz=mix(smoothstep(.2,.235,hat)*.75*step(vB.x,.5),smoothstep(.05,.14,hat)*(.9-.35*yakin),smoothstep(.1,.6,kar));
  c=mix(c,mix(vec3(.86,.91,.98),r,.25)*(1.-.68*n)*(1.+.08*vB.z),beyaz);
  // uzaklık ve vadi sisi
  // dağlar ormandan uzaktır: önlerindeki sisli tepeden daha koyu duramaz
  float sis=mix(.5,.58,yakin)+.3*b;
  sis=max(sis,smoothstep(.05,-.04,vY)*.85);
  gl_FragColor=vec4(mix(c,u,clamp(sis,0.,1.)),1.);
  #include <colorspace_fragment>
}`,
})

/* ---------------- bulutlar ---------------- */
const BW = 256, BH = 128
/** Dört bulut biçimi: kabarık topların yüzey eğimi (kırmızı, yeşil) ve örtüsü (alfa). */
function bulutDokusu() {
  const W = BW * 2, H = BH * 2, veri = new Uint8Array(W * H * 4), r = zar(911)
  for (let b = 0; b < 4; b++) {
    const top: [number, number, number][] = [], n = 7 + Math.floor(r() * 3)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, orta = Math.sin(t * Math.PI), cap = 13 + orta * 21 * (0.65 + r() * 0.5)
      top.push([30 + t * (BW - 60) + (r() - 0.5) * 10, 30 + orta * (10 + r() * 20), cap])
    }
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      let ag = 0, nx = 0, ny = 0, ort = 0
      for (const [cx, cy, cap] of top) {
        const dx = (x - cx) / cap, dy = (y - cy) / cap, d = dx * dx + dy * dy
        if (d > 1.5) continue
        const k = Math.max(0, 1 - d / 1.5), g = k * k * k * cap
        ag += g; nx += dx * g; ny += dy * g
        ort = 1 - (1 - ort) * (1 - Math.max(0, Math.min(1, (1.12 - Math.sqrt(d)) / 0.3)))
      }
      // altı düze yakın ve yumuşak
      const taban = Math.max(0, Math.min(1, (y - 12) / 20)), i = ((y + (b >> 1) * BH) * W + x + (b & 1) * BW) * 4
      veri[i] = 128 + 127 * Math.max(-1, Math.min(1, ag ? nx / ag : 0))
      veri[i + 1] = 128 + 127 * Math.max(-1, Math.min(1, ag ? ny / ag : 0))
      veri[i + 2] = (y / BH) * 255
      veri[i + 3] = 255 * ort * taban * taban * (3 - 2 * taban)
    }
  }
  const t = new THREE.DataTexture(veri, W, H)
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true; t.needsUpdate = true
  return t
}

function bulutGeometrisi(adet: number) {
  const r = zar(77), konum = new Float32Array(adet * 4), bicim = new Float32Array(adet * 2)
  for (let i = 0; i < adet; i++) {
    // yarısı ufka yakın ve küçük, yarısı yukarıda ve iri
    const alcak = i % 2 === 0, boy = alcak ? 0.26 + r() * 0.16 : 0.36 + r() * 0.26
    konum.set([((i + r() * 0.6) / adet) * Math.PI * 2, alcak ? 0.17 + r() * 0.12 : 0.34 + r() * 0.3, boy, (alcak ? 0.0016 : 0.0028) * (0.8 + r() * 0.4)], i * 4)
    bicim.set([i % 4, r() > 0.5 ? 1 : -1], i * 2)
  }
  const g = new THREE.InstancedBufferGeometry(), duz = new THREE.PlaneGeometry(1, 0.5)
  g.index = duz.index
  g.setAttribute('position', duz.attributes.position); g.setAttribute('uv', duz.attributes.uv)
  g.setAttribute('konum', new THREE.InstancedBufferAttribute(konum, 4))
  g.setAttribute('bicim', new THREE.InstancedBufferAttribute(bicim, 2))
  g.instanceCount = adet
  return g
}

const bulutMalzemesi = (doku: THREE.Texture, hareket: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
  uniforms: { u: { value: ISIK.ufuk }, z: { value: ISIK.zenit }, r: { value: ISIK.gunes }, g: { value: ISIK.gokte }, n: ISIK.gece, b: ISIK.bulut, t: ZAMAN, d: { value: doku }, k: { value: hareket } },
  vertexShader: `attribute vec4 konum;attribute vec2 bicim;uniform float t,k;uniform vec3 g;varying vec2 vU;varying vec3 vI;varying float vS,vY;
void main(){
  float a=konum.x+t*k*konum.w,e=konum.y;
  vec3 m=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)),sag=vec3(-sin(a),0.,cos(a)),ust=cross(sag,m);
  ust*=sign(ust.y);
  vec3 p=m+sag*position.x*konum.z*bicim.y+ust*position.y*konum.z;
  vU=uv*.5+.5*vec2(mod(bicim.x,2.),floor(bicim.x*.5));
  // güneşin bulut düzlemindeki yönü
  vI=vec3(dot(g,sag)*bicim.y,dot(g,ust),0.);vS=max(0.,dot(normalize(p),g));vY=p.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p*500.,1.);gl_Position.z=gl_Position.w;
}`,
  fragmentShader: `uniform vec3 u,z,r;uniform float n,b;uniform sampler2D d;varying vec2 vU;varying vec3 vI;varying float vS,vY;
void main(){
  vec4 q=texture2D(d,vU);float a=q.a*(1.-b)*smoothstep(.02,.12,vY);
  if(a<.01)discard;
  vec2 e=q.rg*2.-1.;
  float l=smoothstep(-.5,.75,dot(e,normalize(vI.xy+vec2(0.,.45)))*.8+q.b*.45);
  vec3 isikli=mix(mix(vec3(1.),r,.55),mix(z,u,.9)*1.25+.02,n),golge=mix(mix(u,z,.5)*.86,mix(z,u,.3),n);
  vec3 c=mix(golge,isikli,l);
  // güneşe yakın kenarlar tutuşur
  c+=r*pow(vS,10.)*(1.-q.a*.6)*mix(.35,.12,n);
  gl_FragColor=vec4(mix(c,u,.2*smoothstep(.3,.05,vY)),a*mix(.94,.6,n));
  #include <colorspace_fragment>
}`,
})

/* ---------------- ışık huzmeleri ---------------- */
function huzmeGeometrisi(har: Harita, adet: number) {
  const r = zar(5023), yer = new Float32Array(adet * 3), olcu = new Float32Array(adet * 3)
  for (let i = 0; i < adet; i++) {
    const a = ((i + r() * 0.7) / adet) * Math.PI * 2, m = 13 + r() * 10, x = Math.cos(a) * m, z = Math.sin(a) * m
    yer.set([x, yukseklik(har.yukseklik, x, z) - 0.2, z], i * 3)
    olcu.set([1.3 + r() * 1.5, 11 + r() * 5, r() * 6.28], i * 3)
  }
  const g = new THREE.InstancedBufferGeometry(), duz = new THREE.PlaneGeometry(1, 1)
  g.index = duz.index
  g.setAttribute('position', duz.attributes.position); g.setAttribute('uv', duz.attributes.uv)
  g.setAttribute('yer', new THREE.InstancedBufferAttribute(yer, 3))
  g.setAttribute('olcu', new THREE.InstancedBufferAttribute(olcu, 3))
  g.instanceCount = adet
  return g
}

const huzmeMalzemesi = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { g: { value: ISIK.yon }, r: { value: ISIK.gunes }, guc: { value: 0 }, t: ZAMAN, k: { value: 1 } },
  vertexShader: `attribute vec3 yer,olcu;uniform vec3 g;uniform float t,k;varying vec2 vU;varying float vG;
void main(){
  vec3 eksen=normalize(g+vec3(0.,.25,0.)),orta=yer+eksen*olcu.y*.5,bak=cameraPosition-orta;float uzak=length(bak);
  vec3 en=normalize(cross(eksen,bak));
  vU=uv;
  // kameranın dibinde ve tepeden bakarken görünmez
  vG=smoothstep(7.,14.,uzak)*smoothstep(15.,8.,cameraPosition.y)*(.7+.3*k*sin(t*.35+olcu.z));
  vec3 p=yer+eksen*uv.y*olcu.y+en*position.x*olcu.x*(1.-.35*uv.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
  fragmentShader: `uniform vec3 r;uniform float guc;varying vec2 vU;varying float vG;
void main(){float x=1.-abs(vU.x*2.-1.);float a=x*x*(3.-2.*x)*smoothstep(0.,.25,vU.y)*smoothstep(1.,.45,vU.y)*vG*guc;gl_FragColor=vec4(r*a,1.);}`,
})

/* ---------------- bileşen ---------------- */
export default function Ufuk({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const zengin = kalite.fener // Hafif'te huzme yok, bulut az
  const { kok, gokte, bulut, huzme } = useMemo(() => {
    const kok = new THREE.Group(), gokte = new THREE.Group()
    const ekle = (g: THREE.BufferGeometry, m: THREE.Material, sira: number, ust: THREE.Object3D) => {
      const o = new THREE.Mesh(g, m)
      o.frustumCulled = false; o.renderOrder = sira; o.raycast = () => {}
      ust.add(o)
      return o
    }
    const bulut = ekle(bulutGeometrisi(zengin ? 18 : 12), bulutMalzemesi(bulutDokusu(), azHareket ? 0 : 1), -3, gokte)
    ekle(dagGeometrisi(), dagMalzemesi(), -2, gokte)
    const huzme = zengin ? ekle(huzmeGeometrisi(har, 14), huzmeMalzemesi(), 3, kok) : null
    if (huzme) { huzme.visible = false; (huzme.material as THREE.ShaderMaterial).uniforms.k.value = azHareket ? 0 : 1 }
    kok.add(gokte)
    return { kok, gokte, bulut, huzme }
  }, [har, azHareket, zengin])
  useEffect(() => () => {
    ;((bulut.material as THREE.ShaderMaterial).uniforms.d.value as THREE.Texture).dispose()
    kok.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
  }, [kok, bulut])

  const guc = useRef(0)
  useFrame(({ camera }, dt) => {
    gokte.position.copy(camera.position)
    bulut.visible = ISIK.bulut.value < 0.98
    const t = azHareket ? 0 : ZAMAN.value
    BULUT_GOLGESI.value.set(t * 0.0045, t * 0.0026, 0.24 * (1 - ISIK.bulut.value) * (1 - 0.75 * ISIK.gece.value))
    if (!huzme) return
    const d = useBahce.getState(), s = d.saat ?? d.simdikiSaat
    guc.current += ((s === 'safak' ? 0.3 : s === 'ikindi' ? 0.26 : 0) - guc.current) * Math.min(1, dt * 1.6)
    const g = guc.current * (1 - ISIK.bulut.value)
    huzme.visible = g > 0.01
    ;(huzme.material as THREE.ShaderMaterial).uniforms.guc.value = g
  })
  return <primitive object={kok} />
}
