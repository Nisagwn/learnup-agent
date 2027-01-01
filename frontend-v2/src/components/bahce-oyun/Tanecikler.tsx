import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import type { KademeAyari } from './kademe'
import { RUZGAR, ZAMAN } from './malzeme'
import { baca, dalgalar, savur, savurmalar, type TanecikTuru } from './tanecik'
import { yukseklik, type Harita } from './veri'

/*
 * TANECİKLER — toz, baca dumanı, ışıltı, su damlası ve ışık sarmalı tek çizim çağrısıdır.
 * İşlemci yalnız doğarken bir kez yazar; yolunu, boyunu ve sönüşünü gölgelendirici hesaplar.
 * Yerdeki ışık dalgası ayrı bir çağrıdır, yalnız açıkken çizilir.
 */
const HAVUZ = 420, DALGA = 3
const TUR_NO: Record<TanecikTuru, number> = { toz: 0, duman: 1, isilti: 2, damla: 3, sarmal: 4 }

const TANE_V = `
uniform float t,px,ruzgar;attribute vec4 v,r,k;varying vec3 vR;varying float vA,vT,vS;
// position.xyz doğduğu yer · v: hız ve ömür · r: renk ve boy · k: tür, ağırlık, rastgele, doğum
void main(){
 float y=t-k.w,o=y/v.w;vT=k.x;vS=k.z;vR=r.rgb;vA=0.;vec3 p=position;float b=r.w;
 if(o<0.||o>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
 if(k.x>3.5){ // sarmal: v.x yarıçap, v.y yükseklik, v.z açı
  float a=v.z+o*(4.2+k.z*2.),h=o*o*(3.-2.*o),R=v.x*(1.-.55*h)*(.85+.3*k.z);p+=vec3(cos(a)*R,v.y*h*(.7+.3*k.z),sin(a)*R);
  vA=sin(o*3.1416)*(.7+.3*sin(t*14.+k.z*40.));b*=1.-.35*o;
 }else{
  float s=k.x<.5?3.2:k.x<1.5?.35:k.x<2.5?1.9:.05;p+=v.xyz*(1.-exp(-s*y))/s;p.y-=.5*k.y*y*y;
  if(k.x<.5){b*=.45+1.1*sqrt(o);vA=(1.-o)*(1.-o)*smoothstep(0.,.08,o)*.85;}
  else if(k.x<1.5){p.x+=ruzgar*y*y*.055+sin(y*1.3+k.z*9.)*.09*o;p.z+=ruzgar*y*y*.02;b*=.4+1.7*o;vA=smoothstep(0.,.1,o)*(1.-o*o)*.8;}
  else if(k.x<2.5){vA=smoothstep(0.,.1,o)*(1.-o*o)*(.6+.4*sin(t*(9.+k.z*6.)+k.z*40.));b*=1.-.4*o;}
  else vA=smoothstep(1.,.85,o)*.95;
 }
 vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(120.,px*b/max(.1,-m.z));vA*=smoothstep(.4,1.2,-m.z);
}`
const TANE_F = `uniform float n;varying vec3 vR;varying float vA,vT,vS;
void main(){
 vec2 q=gl_PointCoord*2.-1.;float d=length(q),a,g=0.;vec3 c=vR;
 if(d>1.)discard;
 if(vT<1.5){ // yumuşak, lobları olan top; üstü aydınlık altı gölgeli
  float an=atan(q.y,q.x)+vS*6.;float kn=.8+.12*sin(an*3.+vS*20.)+.08*sin(an*5.-vS*9.);
  a=smoothstep(kn,kn*.45,d)*vA;c*=mix(vT>.5?.7:.84,1.1,.5-.5*q.y)*mix(1.,.38,n);
 }else if(vT>2.5&&vT<3.5){q.x*=1.5;d=length(q);if(d>1.)discard;a=vA*smoothstep(1.,.75,d);c=mix(c,vec3(1.),smoothstep(.45,.1,length(q-vec2(-.25,-.3))))*mix(1.,.5,n);}
 else{float ince=max(0.,1.-abs(q.x*q.y)*22.)*pow(1.-d,1.4);g=smoothstep(.34,.06,d)+.4*pow(1.-d,2.2)+.6*ince;a=min(1.,g)*vA;c=mix(c,vec3(1.,.98,.9),.7*smoothstep(.26,.0,d));}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 // önceden çarpılmış alfa: ışıltı yarı yarıya ışık ekler, toz ve duman örter
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*(g>0.?.55:1.));
}`
const DALGA_V = 'attribute float k;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'
const DALGA_F = `uniform float o,n;uniform vec3 renk;varying float vK;
void main(){float e=1.-pow(1.-o,2.4),d=vK-e*.95;float a=(smoothstep(-.16,.0,d)*smoothstep(.04,.0,d)+.22*(1.-vK)*(1.-o))*(1.-o)*.6;
 gl_FragColor=vec4(renk,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*mix(.35,.1,n));
}`
const CARPILMIS = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const

/** Zeminin eğimine oturan yuvarlak ağ: köşeler dalga açılırken bir kez yerleştirilir. */
const CEMBER = 7, DILIM = 40
function dalgaAgi() {
  const g = new THREE.BufferGeometry(), k: number[] = [], ix: number[] = []
  for (let c = 0; c <= CEMBER; c++) for (let d = 0; d < DILIM; d++) {
    k.push(c / CEMBER)
    if (c === CEMBER) continue
    const a = c * DILIM + d, b = c * DILIM + ((d + 1) % DILIM)
    ix.push(a, b, a + DILIM, b, b + DILIM, a + DILIM)
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(k.length * 3), 3))
  g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1))
  g.setIndex(ix)
  return g
}

const _c = new THREE.Color()

export default function Tanecikler({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const { nokta, u } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    for (const [ad, n] of [['position', 3], ['v', 4], ['r', 4], ['k', 4]] as const) g.setAttribute(ad, new THREE.BufferAttribute(new Float32Array(HAVUZ * n), n))
    ;(g.attributes.k.array as Float32Array).fill(-999)
    const u = { t: ZAMAN, n: ISIK.gece, ruzgar: RUZGAR, px: { value: 600 } }
    const nokta = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: TANE_V, fragmentShader: TANE_F, ...CARPILMIS }))
    nokta.frustumCulled = false
    nokta.renderOrder = 3
    return { nokta, u }
  }, [])
  const halka = useMemo(() => Array.from({ length: DALGA }, () => {
    const m = new THREE.Mesh(dalgaAgi(), new THREE.ShaderMaterial({ uniforms: { o: { value: 0 }, n: ISIK.gece, renk: { value: new THREE.Color() } }, vertexShader: DALGA_V, fragmentShader: DALGA_F, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...CARPILMIS }))
    m.frustumCulled = false; m.visible = false; m.renderOrder = 2
    return { m, bas: -99, sure: 1 }
  }), [])
  useEffect(() => () => { for (const m of [nokta, ...halka.map((h) => h.m)]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } }, [nokta, halka])

  const sira = useRef(0), sonOlum = useRef(-1), dalgaSira = useRef(0), dumanSonra = useRef(0)
  useFrame(({ gl, camera }) => {
    const t = ZAMAN.value, g = nokta.geometry
    // baca: yakındayken sürekli tüter; kışın ve akşam daha sık
    if (baca.var && !azHareket && t > dumanSonra.current && Math.hypot(baca.x - oyuncuKonum.x, baca.z - oyuncuKonum.z) < 34) {
      const { mevsim, simdikiMevsim } = useBahce.getState(), soguk = (mevsim ?? simdikiMevsim) === 'kis' || ISIK.gece.value > 0.5
      dumanSonra.current = t + (soguk ? 0.34 : 0.55) * (kalite.fener ? 1 : 1.6)
      savur({ tur: 'duman', x: baca.x, y: baca.y, z: baca.z, adet: 1, yaricap: 0.05, renkler: ['#ffffff', '#eceef0'], boy: 0.95, omur: 6, disari: 0.04, yukari: 0.52 })
    }
    if (azHareket) savurmalar.length = dalgalar.length = 0
    if (savurmalar.length) {
      const P = g.attributes.position.array, V = g.attributes.v.array, R = g.attributes.r.array, K = g.attributes.k.array
      for (const s of savurmalar) for (let j = 0; j < s.adet; j++) {
        const i = sira.current++ % HAVUZ, a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()), rs = Math.random(), sarmal = s.tur === 'sarmal'
        const dogum = t + (s.gec ?? 0) + (s.yayil ?? 0) * (sarmal ? j / s.adet : Math.random()), omur = s.omur * (0.75 + 0.5 * Math.random())
        const dis = (s.disari ?? 0) * (0.4 + 0.8 * Math.random()), yuk = (s.yukari ?? 0) * (0.6 + 0.6 * Math.random())
        P.set(sarmal ? [s.x, s.y, s.z] : [s.x + Math.cos(a) * r * s.yaricap, s.y, s.z + Math.sin(a) * r * s.yaricap], i * 3)
        V.set(sarmal ? [s.yaricap, s.yukari ?? 2, a, omur] : [Math.cos(a) * dis + (s.hiz?.[0] ?? 0), yuk + (s.hiz?.[1] ?? 0), Math.sin(a) * dis + (s.hiz?.[2] ?? 0), omur], i * 4)
        _c.set(s.renkler[j % s.renkler.length])
        R.set([_c.r, _c.g, _c.b, s.boy * (0.75 + 0.5 * Math.random())], i * 4)
        K.set([TUR_NO[s.tur], s.agirlik ?? 0, rs, dogum], i * 4)
        sonOlum.current = Math.max(sonOlum.current, dogum + omur)
      }
      savurmalar.length = 0
      for (const ad of ['position', 'v', 'r', 'k']) g.attributes[ad].needsUpdate = true
    }
    nokta.visible = t < sonOlum.current
    u.px.value = gl.domElement.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))

    for (let d = dalgalar.shift(); d; d = dalgalar.shift()) {
      const h = halka[dalgaSira.current++ % DALGA], p = h.m.geometry.attributes.position as THREE.BufferAttribute
      for (let c = 0; c <= CEMBER; c++) for (let j = 0; j < DILIM; j++) {
        const a = (j / DILIM) * Math.PI * 2, r = (c / CEMBER) * d.yaricap, x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r
        p.setXYZ(c * DILIM + j, x, yukseklik(har.yukseklik, x, z) + 0.06, z)
      }
      p.needsUpdate = true
      ;(h.m.material as THREE.ShaderMaterial).uniforms.renk.value.set(d.renk)
      h.bas = t + (d.gec ?? 0); h.sure = d.sure
    }
    for (const h of halka) {
      const o = (t - h.bas) / h.sure
      h.m.visible = o >= 0 && o < 1
      ;(h.m.material as THREE.ShaderMaterial).uniforms.o.value = o
    }
  })
  return <><primitive object={nokta} />{halka.map((h, i) => <primitive key={i} object={h.m} />)}</>
}
