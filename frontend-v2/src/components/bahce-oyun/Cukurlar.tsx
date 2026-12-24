import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { cukurlar, cukurYerleri } from './cukur'
import { useBahce } from './durum'
import { oyuncuKonum } from './kamera'
import { DERS_RENK, yukseklik, type Harita } from './veri'
import { izgaraAl, tabanSerbest } from './yol'

/** Çukur: kabarık toprak halkası, koyu ortası ve ders renginde küçük tabela. Hepsi tek çizim çağrısı. */
function cukurGeometrisi() {
  const parca = (g: THREE.BufferGeometry, renk: string, boya = 0) => {
    const n = g.index ? g.toNonIndexed() : g, adet = n.attributes.position.count, c = new THREE.Color(renk), r = new Float32Array(adet * 3), b = new Float32Array(adet).fill(boya)
    for (let i = 0; i < adet; i++) c.toArray(r, i * 3)
    n.setAttribute('color', new THREE.BufferAttribute(r, 3)); n.setAttribute('boya', new THREE.BufferAttribute(b, 1)); n.deleteAttribute('uv')
    return n
  }
  const halka = new THREE.TorusGeometry(0.36, 0.13, 7, 20); halka.rotateX(Math.PI / 2); halka.scale(1, 0.72, 1)
  const p = halka.attributes.position
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.09 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9 + 1); p.setXYZ(i, p.getX(i) * k, p.getY(i) * (k + 0.1 * Math.sin(a * 7)), p.getZ(i) * k) }
  halka.computeVertexNormals()
  const dip = new THREE.CircleGeometry(0.36, 18); dip.rotateX(-Math.PI / 2); dip.translate(0, 0.025, 0)
  const kazik = new THREE.CylinderGeometry(0.022, 0.028, 0.62, 6); kazik.translate(0, 0.31, -0.5)
  const levha = new THREE.BoxGeometry(0.4, 0.2, 0.035); levha.translate(0, 0.56, -0.475)
  return mergeGeometries([parca(halka, '#6e5036'), parca(dip, '#33220f'), parca(kazik, '#7a5230'), parca(levha, '#ffffff', 1)], false)!
}

const _m = new THREE.Matrix4(), _c = new THREE.Color()

export default function Cukurlar({ har }: { har: Harita }) {
  const uniteler = useBahce((s) => s.acikUniteler), dikili = useBahce((s) => s.dikili), mod = useBahce((s) => s.mod)
  const gizli = useBahce((s) => s.secimAcik || s.fotoAcik || s.yerlestirme !== null || s.anlar.length > 0)
  const l = useMemo(() => {
    if (mod === 'ziyaret') return []
    const iz = izgaraAl(har)
    return cukurYerleri(har, uniteler, dikili, (x, z) => tabanSerbest(iz, x, z))
  }, [har, uniteler, dikili, mod])
  useEffect(() => { cukurlar.liste = l; return () => { cukurlar.liste = [] } }, [l])
  const { g, m } = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
    // ders rengi (örnek rengi) yalnız tabelayı boyar
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float boya;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n vColor.rgb=mix(color.rgb,instanceColor.rgb,boya);\n#endif')
    }
    m.customProgramCacheKey = () => 'cukur'
    return { g: cukurGeometrisi(), m }
  }, [])
  useEffect(() => () => { g.dispose(); m.dispose() }, [g, m])
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const im = ref.current
    if (!im) return
    l.forEach((c, i) => { im.setMatrixAt(i, _m.makeTranslation(c.x, yukseklik(har.yukseklik, c.x, c.z), c.z)); im.setColorAt(i, _c.set(DERS_RENK[c.unite.ders] ?? '#84A98C')) })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    im.computeBoundingSphere()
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
      {y && (
        <Html position={[y.x, yukseklik(har.yukseklik, y.x, y.z) + 1.05, y.z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bo-etiket" style={{ backgroundColor: DERS_RENK[y.unite.ders] }}>{y.unite.unite}</div>
        </Html>
      )}
    </>
  )
}
