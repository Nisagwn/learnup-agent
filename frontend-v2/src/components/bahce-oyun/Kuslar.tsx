import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useBahce } from './durum'
import { ISIK } from './Isik'
import { oyuncuKonum } from './kamera'
import { kanatSesi } from './sesler'
import { izgaraAl, tabanSerbest } from './yol'
import { icinde, yukseklik, type Harita } from './veri'

/*
 * KUŞLAR — yerde yem arayan iki küçük sürü; öğrenci yaklaşınca havalanır, bir süre sonra başka yere konar.
 * Gece ve yağmurda yoktur. Hepsi iki çizim çağrısı: gövdeler ve kanatlar.
 */
const SURU = 2, KUS = 5, N = SURU * KUS
const URKME = 2.6, UCUS = 4.5

function boya(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, d = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(d, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(d, 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
/** +z yönüne bakan, 20 cm'lik kızılgerdan. */
function govdeYap() {
  return mergeGeometries([
    boya(new THREE.SphereGeometry(0.075, 10, 8).scale(0.85, 0.85, 1.25).translate(0, 0.1, 0), '#8a6a4a'),
    boya(new THREE.SphereGeometry(0.06, 8, 6).scale(0.9, 0.95, 0.9).translate(0, 0.1, 0.045), '#e0703a'),
    boya(new THREE.SphereGeometry(0.052, 8, 6).translate(0, 0.185, 0.07), '#7d5f42'),
    boya(new THREE.ConeGeometry(0.014, 0.045, 5).rotateX(Math.PI / 2).translate(0, 0.18, 0.135), '#3a2c20'),
    boya(new THREE.BoxGeometry(0.05, 0.012, 0.11).rotateX(0.25).translate(0, 0.115, -0.13), '#5f4833'),
    ...[-1, 1].map((k) => boya(new THREE.SphereGeometry(0.009, 5, 4).translate(k * 0.036, 0.197, 0.105), '#14100c')),
    ...[-1, 1].map((k) => boya(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 4).translate(k * 0.025, 0.022, 0.01), '#4a3524')),
  ], false)
}
/** Menteşesi x=0'da, +x'e uzanan kanat. */
function kanatYap() {
  const s = new THREE.Shape()
  s.moveTo(0, 0.06); s.quadraticCurveTo(0.1, 0.07, 0.17, -0.02); s.quadraticCurveTo(0.09, -0.07, 0, -0.06)
  return new THREE.ShapeGeometry(s, 4).rotateX(-Math.PI / 2)
}

type Hal = 'yerde' | 'ucuyor' | 'yok'
const _m = new THREE.Matrix4(), _y = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3()

export default function Kuslar({ har }: { har: Harita }) {
  const yagmur = useBahce((s) => s.surpriz?.tur === 'yagmur')
  const { govde, kanat } = useMemo(() => {
    const govde = new THREE.InstancedMesh(govdeYap(), new THREE.MeshLambertMaterial({ vertexColors: true }), N)
    const kanat = new THREE.InstancedMesh(kanatYap(), new THREE.MeshLambertMaterial({ color: '#6b503a', side: THREE.DoubleSide }), N * 2)
    govde.frustumCulled = kanat.frustumCulled = false
    govde.name = 'Kuslar'
    return { govde, kanat }
  }, [])
  useEffect(() => () => { for (const m of [govde, kanat]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose() } }, [govde, kanat])

  /** Boş ve oyuncudan uzak bir konma yeri. */
  const yerBul = useMemo(() => () => {
    const iz = izgaraAl(har), dikili = useBahce.getState().dikili
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 12, x = Math.cos(a) * r, z = Math.sin(a) * r
      const uzak = Math.hypot(x - oyuncuKonum.x, z - oyuncuKonum.z)
      if (uzak < 5 || uzak > 13 || har.adacik.some((k) => k.kilitli && icinde(x, z, k.sinir))) continue
      if (![[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([dx, dz]) => tabanSerbest(iz, x + dx, z + dz))) continue
      if (dikili.some((d) => Math.hypot(d.x - x, d.z - z) < 1.4)) continue
      return { x, z }
    }
    return null
  }, [har])
  const suruler = useRef(Array.from({ length: SURU }, (_, i) => ({
    hal: 'yok' as Hal, t: -1 - i * 5, x: 0, z: 0, kx: 0, kz: 1,
    kus: Array.from({ length: KUS }, (_, k) => ({ dx: Math.cos(k * 2.4) * (0.25 + k * 0.13), dz: Math.sin(k * 2.4) * (0.25 + k * 0.13), yon: k * 1.9, f: Math.random() * 10, hiz: 0.85 + Math.random() * 0.35 })),
  })))

  useFrame((_, dtHam) => {
    const dt = Math.min(0.05, dtHam), var_ = !yagmur && ISIK.gece.value < 0.5
    govde.visible = kanat.visible = suruler.current.some((s) => s.hal !== 'yok')
    suruler.current.forEach((s, si) => {
      s.t += dt
      if (s.hal === 'yok' && s.t > 0 && var_) {
        const y = yerBul()
        if (y) { s.x = y.x; s.z = y.z; s.hal = 'yerde'; s.t = 0 } else s.t = -3
      } else if (s.hal === 'yerde' && (!var_ || Math.hypot(s.x - oyuncuKonum.x, s.z - oyuncuKonum.z) < URKME)) {
        const dx = s.x - oyuncuKonum.x, dz = s.z - oyuncuKonum.z, L = Math.hypot(dx, dz) || 1
        s.kx = dx / L; s.kz = dz / L; s.hal = 'ucuyor'; s.t = 0
        if (L < URKME) kanatSesi()
      } else if (s.hal === 'ucuyor' && s.t > UCUS) { s.hal = 'yok'; s.t = -12 - Math.random() * 14 }
      s.kus.forEach((b, k) => {
        const i = si * KUS + k
        if (s.hal === 'yok') { _m.makeScale(0, 0, 0); govde.setMatrixAt(i, _m); kanat.setMatrixAt(i * 2, _m); kanat.setMatrixAt(i * 2 + 1, _m); return }
        b.f += dt
        let egim: number, cirp = 1.35, yon = b.yon, boy = Math.min(1, s.t * 2.5)
        const x = s.x + b.dx, z = s.z + b.dz
        if (s.hal === 'yerde') {
          // gagalar, arada bir sekip yön değiştirir
          const d = b.f % 3.2, sek = d > 2.7 ? Math.sin(((d - 2.7) / 0.5) * Math.PI) : 0
          if (sek > 0) b.yon += dt * 2.2 * (k % 2 ? 1 : -1)
          egim = d < 1.4 ? Math.max(0, Math.sin(d * 9)) * 0.75 : 0
          _p.set(x, yukseklik(har.yukseklik, x, z) + sek * 0.06, z)
        } else {
          const u = Math.max(0, s.t - k * 0.07) * b.hiz, yay = b.dx * 0.5
          _p.set(x + s.kx * u * 3.4 - s.kz * yay * u, yukseklik(har.yukseklik, x, z) + u * 1.5 + u * u * 0.28, z + s.kz * u * 3.4 + s.kx * yay * u)
          yon = Math.atan2(s.kx, s.kz) + yay * 0.3
          egim = -0.35; cirp = u > 0 ? Math.sin(b.f * 34) * 1.05 : 1.35
          boy = Math.min(1, Math.max(0, (UCUS - s.t) / 0.8))
        }
        _m.compose(_p, _q.setFromEuler(_e.set(egim, yon, 0, 'YXZ')), _s.setScalar(boy))
        govde.setMatrixAt(i, _m)
        for (const [j, y] of [[0, 1], [1, -1]] as const) {
          // kapalı kanat gövdeye yaslanır; karşı kanat ayna görüntüsü
          _y.makeRotationZ(y * (cirp === 1.35 ? -1.35 : cirp)).scale(_s.set(y, 1, 1)).setPosition(y * 0.055, 0.13, 0)
          kanat.setMatrixAt(i * 2 + j, _y.premultiply(_m))
        }
      })
    })
    govde.instanceMatrix.needsUpdate = kanat.instanceMatrix.needsUpdate = true
  })
  return <><primitive object={govde} /><primitive object={kanat} /></>
}
