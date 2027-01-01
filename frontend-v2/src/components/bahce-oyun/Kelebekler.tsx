import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { ISIK } from './Isik'
import type { KademeAyari } from './kademe'
import { ZAMAN } from './malzeme'
import { yukseklik, type Harita } from './veri'

/** Verilen noktaların çevresinde dolanan kelebekler: tek çizim çağrısı, hareket gölgelendiricide. */
export function Kelebekler({ har, noktalar, azHareket }: { har: Harita; noktalar: [number, number][]; azHareket: boolean }) {
  const mesh = useMemo(() => {
    const ADET = noktalar.length, k = new THREE.Shape()
    // tek kanat: üstte geniş, altta küçük lob
    k.moveTo(0, -0.05); k.bezierCurveTo(0.05, -0.16, 0.16, -0.13, 0.13, -0.02); k.bezierCurveTo(0.24, 0, 0.25, 0.16, 0.13, 0.16); k.bezierCurveTo(0.06, 0.15, 0.01, 0.06, 0, 0.03)
    const sag = new THREE.ShapeGeometry(k, 5), poz: number[] = []
    const ix = sag.index!, p = sag.attributes.position
    for (const y of [1, -1]) for (let i = 0; i < ix.count; i++) { const v = ix.getX(i); poz.push(p.getX(v) * y, 0, -p.getY(v)) }
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3))
    const m = new Float32Array(ADET * 4), renk = new Float32Array(ADET * 3), palet = ['#f2b93e', '#f7f0dc', '#e9825a', '#7fb4e0'].map((h) => new THREE.Color(h))
    for (let i = 0; i < ADET; i++) {
      const [x, z] = noktalar[i]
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
  }, [har, noktalar, azHareket])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() }, [mesh])
  return <primitive object={mesh} />
}

/** Her günün kelebekleri: ders çiçeklerinin üstünde birkaç tane. Gece, kışın ve yağmurda yoktur. */
export default function GunlukKelebekler({ har, azHareket, kalite }: { har: Harita; azHareket: boolean; kalite: KademeAyari }) {
  const var_ = useBahce((s) => (s.mevsim ?? s.simdikiMevsim) !== 'kis' && s.surpriz?.tur !== 'yagmur' && s.surpriz?.tur !== 'kelebek')
  const noktalar = useMemo(() => Array.from({ length: Math.max(6, Math.round(kalite.atesbocegi / 5)) }, (_, i) => {
    // adacığın kenarına yakın: çiçek öbekleri orada
    const a = har.adacik[i % har.adacik.length], n = a.sinir[(i * 7) % a.sinir.length]
    return [a.merkez[0] + (n[0] - a.merkez[0]) * 0.75, a.merkez[1] + (n[1] - a.merkez[1]) * 0.75] as [number, number]
  }), [har, kalite])
  const grup = useRef<THREE.Group>(null)
  useFrame(() => { if (grup.current) grup.current.visible = ISIK.gece.value < 0.5 })
  return var_ ? <group ref={grup}><Kelebekler har={har} noktalar={noktalar} azHareket={azHareket} /></group> : null
}
