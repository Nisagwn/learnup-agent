import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { ISIK } from './Isik'
import { MEVSIM, RUZGAR, ZAMAN } from './malzeme'
import { kamera } from './kamera'
import { useBahce } from './durum'
import { varlik } from './veri'

/*
 * ÖN PLAN — ekranın alt köşelerinde bulanık yapraklar; manzaraya derinlik verir.
 * Bulanıklık dokuda hazırdır (on-yaprak.webp), ekran sonrası efekt yoktur: tek çizim çağrısı.
 * Yalnız takip kamerasında görünür; kuşbakışında, dikimde, fotoğrafta ve karakter seçerken çekilir.
 */
const KOSELER = [[-1, 0.5, 1.35], [1, 2.9, 1.1]] as const

export default function OnPlan() {
  const doku = useTexture(varlik('on-yaprak.webp'))
  const ref = useRef<THREE.Mesh>(null)
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.BufferGeometry(), p: number[] = [], k: number[] = [], ix: number[] = []
    KOSELER.forEach(([yan, aci, boy], i) => {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, 0); k.push(yan, aci, boy) }
      ix.push(...[0, 1, 2, 0, 2, 3].map((v) => v + i * 4))
    })
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    geo.setAttribute('kose', new THREE.Float32BufferAttribute(k, 3))
    geo.setIndex(ix)
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { d: { value: doku }, t: ZAMAN, rz: RUZGAR, oran: { value: 1 }, pay: { value: 0 }, renk: { value: new THREE.Color() }, donus: { value: 0 } },
      vertexShader: `attribute vec3 kose;uniform float t,rz,oran,pay,donus;varying vec2 u;
void main(){u=position.xy*.5+.5;float a=kose.y+(sin(t*.8+kose.x*2.)*.035+sin(t*1.9+kose.x)*.012)*rz;
 vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*kose.z*min(.5,.3*oran+.12);
 // kamera dönerken yakın yaprak ters yana kayar
 gl_Position=vec4(kose.x*(1.0+(1.-pay)*.5)+q.x/oran-donus,-1.02-(1.-pay)*.6+q.y,0.,1.);}`,
      fragmentShader: `uniform sampler2D d;uniform vec3 renk;uniform float pay;varying vec2 u;
void main(){vec4 x=texture2D(d,u);gl_FragColor=vec4(renk*(.4+1.25*x.r),x.a*pay*.94);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    })
    return { geo, mat }
  }, [doku])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])
  const yaw = useRef(kamera.yawH)
  useFrame(({ size }, dtHam) => {
    const dt = Math.min(0.05, dtHam), d = useBahce.getState(), u = mat.uniforms
    const ac = kamera.zoomH <= 0.05 && kamera.zoomH > -0.6 && !d.secimAcik && !d.fotoAcik && !d.yerlestirme && !d.sahne && !d.anlar.length
    u.pay.value += ((ac ? 1 : 0) - u.pay.value) * Math.min(1, dt * 3)
    if (ref.current) ref.current.visible = u.pay.value > 0.01
    u.oran.value = size.width / Math.max(1, size.height)
    const fark = Math.atan2(Math.sin(kamera.yawH - yaw.current), Math.cos(kamera.yawH - yaw.current))
    yaw.current += fark * Math.min(1, dt * 5)
    u.donus.value = Math.max(-0.12, Math.min(0.12, -fark * 0.3))
    // kadrajın önünde, gölgede duran yaprak: sahnenin o anki ışığıyla aydınlanır
    const r = u.renk.value as THREE.Color, g = 0.34 - 0.2 * ISIK.gece.value
    r.copy(MEVSIM.yaprak1.value).lerp(BEYAZ, MEVSIM.kar.value * 0.45)
    r.r *= (ISIK.gunes.r + ISIK.gokIsik.r) * g; r.g *= (ISIK.gunes.g + ISIK.gokIsik.g) * g; r.b *= (ISIK.gunes.b + ISIK.gokIsik.b) * g
  })
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={60} />
}
const BEYAZ = new THREE.Color('#e6eef8')
