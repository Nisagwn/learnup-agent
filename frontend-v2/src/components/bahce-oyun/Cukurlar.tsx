import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { useAdaKit } from './Adaciklar'
import { cukurlar, cukurYerleri, yatakYonu, type Cukur } from './cukur'
import { useBahce } from './durum'
import { cerceveKur, FIDANLIK, fidanlikGeometrisi } from './fidanlik'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import { ZAMAN } from './malzeme'
import { DERS_RENK, yukseklik, type Harita } from './veri'
import { izgaraAl, tabanSerbest } from './yol'

/*
 * FİDANLIKLAR — dikilmemiş her ünitenin ahşap çerçeveli toprağı. Öğrenci yaklaşınca çevresi yumuşakça
 * ışır ve topraktan birkaç ışık tanesi yükselir. Hepsi iki çizim çağrısı, parıltı yalnız en yakındakinde.
 */
const _m = new THREE.Matrix4(), _c = new THREE.Color()

/** Yakındaki fidanlığın parıltısı: yerde yumuşak ışık halkası ve yükselen taneler. */
function Parilti({ har, l, azHareket, kapali }: { har: Harita; l: Cukur[]; azHareket: boolean; kapali: boolean }) {
  const { halka, hm, tane, tm } = useMemo(() => {
    const guc = { value: 0 }, t = azHareket ? { value: 2 } : ZAMAN
    const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { guc, t, n: ISIK.gece },
      vertexShader: 'varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // kasanın dikdörtgenini izleyen yumuşak ışık: kenarda güçlü, dışa doğru söner
      fragmentShader: `uniform float guc,t,n;varying vec2 q;void main(){vec2 d=abs(q)-vec2(${(FIDANLIK.en / 2 - 0.05).toFixed(2)},${(FIDANLIK.boy / 2 - 0.05).toFixed(2)});float u=length(max(d,0.));
float a=smoothstep(.62,0.,u);gl_FragColor=vec4(1.,.9,.56,a*a*guc*(.72+.14*sin(t*2.2))*mix(1.,.6,n));}` })
    const p: number[] = [], f: number[] = []
    for (let i = 0; i < 12; i++) { p.push((((i * 0.618) % 1) - 0.5) * 0.9, 0.2, (((i * 0.377) % 1) - 0.5) * 0.7); f.push((i * 0.271) % 1) }
    const tane = new THREE.BufferGeometry()
    tane.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tane.setAttribute('f', new THREE.Float32BufferAttribute(f, 1))
    const tm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { guc, t, px: { value: 600 } },
      vertexShader: 'attribute float f;uniform float t,px,guc;varying float a;void main(){float k=fract(t*.22+f);vec3 p=position;p.y+=k*.95;p.x+=sin(t+f*20.)*.05;a=smoothstep(0.,.2,k)*smoothstep(1.,.5,k)*guc;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(22.,px*.055*(.6+.7*fract(f*7.))/max(.1,-m.z));}',
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord*2.-1.);if(d>1.)discard;gl_FragColor=vec4(1.,.93,.62,a*smoothstep(1.,.2,d));}' })
    return { halka: new THREE.PlaneGeometry(2.5, 2.3).rotateX(-Math.PI / 2), hm, tane, tm }
  }, [azHareket])
  useEffect(() => () => { halka.dispose(); hm.dispose(); tane.dispose(); tm.dispose() }, [halka, hm, tane, tm])
  const ref = useRef<THREE.Group>(null)
  useFrame(({ gl, size }, dt) => {
    const g = ref.current
    if (!g) return
    let en: Cukur | null = null, ed = 4.2
    if (!kapali) for (const c of l) { const d = Math.hypot(c.x - oyuncuKonum.x, c.z - oyuncuKonum.z); if (d < ed) { ed = d; en = c } }
    const u = hm.uniforms.guc
    const yerinde = !!en && Math.hypot(en.x - g.position.x, en.z - g.position.z) < 0.01
    const hedef = yerinde ? Math.min(1, (4.2 - ed) / 1.8) : 0
    u.value += (hedef - u.value) * Math.min(1, dt * 5)
    if (en && !yerinde && u.value < 0.03) { g.position.set(en.x, yukseklik(har.yukseklik, en.x, en.z) + 0.03, en.z); g.rotation.y = yatakYonu(en) }
    g.visible = u.value > 0.02
    tm.uniforms.px.value = size.height * gl.getPixelRatio() * 1.2
  })
  return <group ref={ref} visible={false}><mesh geometry={halka} material={hm} /><points geometry={tane} material={tm} frustumCulled={false} /></group>
}

export default function Cukurlar({ har, azHareket }: { har: Harita; azHareket: boolean }) {
  const uniteler = useBahce((s) => s.acikUniteler), dikili = useBahce((s) => s.dikili), mod = useBahce((s) => s.mod)
  const gizli = useBahce((s) => s.secimAcik || s.fotoAcik || s.yerlestirme !== null || s.anlar.length > 0)
  const l = useMemo(() => {
    if (mod === 'ziyaret') return []
    const iz = izgaraAl(har)
    return cukurYerleri(har, uniteler, dikili, (x, z) => tabanSerbest(iz, x, z))
  }, [har, uniteler, dikili, mod])
  useEffect(() => { cukurlar.liste = l; return () => { cukurlar.liste = [] } }, [l])
  const { g, m } = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true })
    // ders rengi (örnek rengi) yalnız tabelayı boyar
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float boya;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb=mix(color.rgb,instanceColor.rgb,boya);\n#endif')
    }
    m.customProgramCacheKey = () => 'cukur'
    return { g: fidanlikGeometrisi(), m }
  }, [])
  useEffect(() => () => { g.dispose(); m.dispose() }, [g, m])
  const kit = useAdaKit(), cerceve = useMemo(() => cerceveKur(kit), [kit])
  useEffect(() => () => cerceve.g.dispose(), [cerceve])
  const ref = useRef<THREE.InstancedMesh>(null), ref2 = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const im = ref.current, ic = ref2.current
    if (!im || !ic) return
    l.forEach((c, i) => { _m.makeRotationY(yatakYonu(c)).setPosition(c.x, yukseklik(har.yukseklik, c.x, c.z) - 0.02, c.z); im.setMatrixAt(i, _m); ic.setMatrixAt(i, _m); im.setColorAt(i, _c.set(DERS_RENK[c.unite.ders] ?? '#84A98C')) })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    ic.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere(); ic.computeBoundingSphere()
  }, [l, har])
  // adı yalnız en yakındaki çukurda yazar
  const [yakin, setYakin] = useState(-1)
  const sayac = useRef(0)
  useFrame(() => {
    if (sayac.current++ % 10) return
    let en = -1, ed = 8
    l.forEach((c, i) => { const d = Math.hypot(c.x - oyuncuKonum.x, c.z - oyuncuKonum.z); if (d < ed) { ed = d; en = i } })
    setYakin(en)
  })
  const y = gizli ? undefined : l[yakin]
  if (!l.length) return null
  return (
    <>
      <instancedMesh key={l.length} ref={ref} args={[g, m, l.length]} castShadow receiveShadow dispose={null} />
      <instancedMesh key={'c' + l.length} ref={ref2} args={[cerceve.g, cerceve.m, l.length]} castShadow receiveShadow dispose={null} />
      <Parilti har={har} l={l} azHareket={azHareket} kapali={gizli} />
      {y && (
        <Html position={[y.x, yukseklik(har.yukseklik, y.x, y.z) + 1.05, y.z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bo-etiket" style={{ backgroundColor: DERS_RENK[y.unite.ders] }}>{y.unite.unite}</div>
        </Html>
      )}
    </>
  )
}
