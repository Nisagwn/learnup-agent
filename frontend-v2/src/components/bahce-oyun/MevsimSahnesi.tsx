import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { golgeTazele } from './hafif'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import { MEVSIM, RUZGAR, ZAMAN } from './malzeme'
import { esinti, MEVSIM_AYAR } from './mevsim'
import { sesMevsim, sesRuzgar } from './sesler'
import { yukseklik, type Harita } from './veri'

/*
 * MEVSİM — renkleri ve karı yumuşakça hedefe götürür, rüzgârı estirir (görüntü + ses birlikte),
 * havada uçuşan yaprak, çiçek ve karı çizer (tek çağrı, hareket gölgelendiricide).
 */
const _c = new THREE.Color()

export default function MevsimSahnesi({ har, azHareket, adet }: { har: Harita; azHareket: boolean; adet: number }) {
  const mevsim = useBahce((s) => s.mevsim ?? s.simdikiMevsim)
  const yagmur = useBahce((s) => s.surpriz?.tur === 'yagmur')
  const a = MEVSIM_AYAR[mevsim]
  useEffect(() => { sesMevsim(mevsim); golgeTazele(4) }, [mevsim])

  const ilk = useMemo(() => ({ v: true, sayac: 0 }), [])
  useFrame((_, dtHam) => {
    const k = ilk.v ? 1 : Math.min(1, dtHam * 1.8)
    ilk.v = false
    MEVSIM.cim.value.lerp(_c.set(a.cim), k)
    MEVSIM.toprak.value.lerp(_c.set(a.toprak), k)
    MEVSIM.yaprak1.value.lerp(_c.set(a.yaprak[0]), k)
    MEVSIM.yaprak2.value.lerp(_c.set(a.yaprak[1]), k)
    MEVSIM.pay.value += (a.yaprakPay - MEVSIM.pay.value) * k
    MEVSIM.kar.value += (a.kar - MEVSIM.kar.value) * k
    MEVSIM.cicek.value += (a.cicek - MEVSIM.cicek.value) * k
    MEVSIM.oyuncu.value.set(oyuncuKonum.x, yukseklik(har.yukseklik, oyuncuKonum.x, oyuncuKonum.z), oyuncuKonum.z)
    const e = esinti(ZAMAN.value)
    RUZGAR.value = azHareket ? 0 : a.ruzgar * (0.55 + 1.1 * e)
    if (ilk.sayac++ % 12 === 0) sesRuzgar(a.ruzgar * (0.25 + 0.75 * e))
  })

  const nokta = useMemo(() => {
    const p = new Float32Array(adet * 3), f = new Float32Array(adet)
    for (let i = 0; i < adet; i++) { p.set([Math.random() * 22, Math.random() * 11, Math.random() * 22], i * 3); f[i] = Math.random() }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('f', new THREE.BufferAttribute(f, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { t: ZAMAN, n: ISIK.gece, r1: { value: new THREE.Color() }, r2: { value: new THREE.Color() }, boy: { value: 0 }, hiz: { value: 0 }, pay: { value: 0 }, yuv: { value: 0 }, es: { value: 1 }, px: { value: 600 } },
      vertexShader: `attribute float f;uniform float t,boy,hiz,pay,es,px;varying float a,w,sec;
void main(){vec3 B=vec3(22.,11.,22.),o=cameraPosition-vec3(11.,5.,11.);float s=f*40.;vec3 p=position;
p.y-=t*hiz*(.7+f*.6);p.x+=t*es*(.35+f*.3)+sin(t*(.7+f)+s)*.45;p.z+=t*es*.18+cos(t*(.6+f)+s*2.)*.4;
p=mod(p-o,B)+o;vec4 m=viewMatrix*vec4(p,1.);sec=fract(f*7.3);w=t*(1.+f*2.)+s;
a=step(fract(f*13.7),pay)*smoothstep(10.5,7.5,length(p.xz-cameraPosition.xz))*smoothstep(.5,1.6,-m.z);
gl_Position=projectionMatrix*m;gl_PointSize=a>0.?min(40.,px*boy*(.7+.6*fract(f*3.1))/max(.1,-m.z)):0.;}`,
      fragmentShader: `uniform vec3 r1,r2;uniform float yuv,n;varying float a,w,sec;
void main(){vec2 q=gl_PointCoord*2.-1.;float c=cos(w),s=sin(w);q=mat2(c,-s,s,c)*q;
q.y*=mix(1.5+.9*abs(sin(w*1.3)),1.,yuv);float d=length(q);if(d>1.)discard;
gl_FragColor=vec4(mix(r1,r2,sec)*mix(1.,.5,n),a*mix(.95,smoothstep(1.,.35,d)*.9,yuv));
#include <colorspace_fragment>
}`,
    })
    const x = new THREE.Points(g, m)
    x.frustumCulled = false
    return x
  }, [adet])
  useEffect(() => () => { nokta.geometry.dispose(); (nokta.material as THREE.Material).dispose() }, [nokta])
  useEffect(() => {
    const u = (nokta.material as THREE.ShaderMaterial).uniforms, x = a.ucusan
    u.r1.value.set(x.renk[0]); u.r2.value.set(x.renk[1])
    u.boy.value = x.boy; u.hiz.value = x.hiz; u.pay.value = x.pay; u.yuv.value = x.yuvarlak ? 1 : 0; u.es.value = a.ruzgar
  }, [nokta, a])
  useFrame(({ gl, camera }) => {
    const u = (nokta.material as THREE.ShaderMaterial).uniforms
    u.px.value = gl.domElement.height / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360))
  })
  return azHareket || yagmur ? null : <primitive object={nokta} />
}
