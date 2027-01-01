import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useBahce } from './durum'
import { oyuncuKonum } from './kamera'
import { yukseklik, type Harita } from './veri'

/*
 * PARÇACIKLAR — tek InstancedMesh (bir çizim çağrısı):
 * · patlat(): büyüme ve kilit açılma anlarındaki yaprak/kıvılcım saçılması
 * · susamış ağaçlardan yavaşça süzülen kuru yapraklar (oyuncuya en yakın ağaçlarda)
 */

interface Patlama { x: number; y: number; z: number; adet: number; yaricap: number; guc: number; renkler: string[] }
const kuyruk: Patlama[] = []
export function patlat(p: Patlama) { kuyruk.push(p) }

/** Sivri uçlu, ortası hafif katlı küçük yaprak (kâğıt parçası gibi durmasın). */
function yaprakBicimi() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, -0.01, 0.045, 0.016, 0.09, 0, 0, -0.01, -0.045, 0.016], 3))
  g.setIndex([0, 2, 1, 0, 3, 2])
  return g
}

const PATLAMA_SAYISI = 110
const AGAC_BASINA = 6
const EN_COK_AGAC = 6
const TOPLAM = PATLAMA_SAYISI + AGAC_BASINA * EN_COK_AGAC
const KURU_RENK = ['#b8955a', '#a37d45', '#c9a86a']

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color()

export default function Parcacik({ har, azHareket }: { har: Harita; azHareket: boolean }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(
      yaprakBicimi(),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
      TOPLAM,
    )
    m.frustumCulled = false
    _m.makeScale(0, 0, 0)
    for (let i = 0; i < TOPLAM; i++) {
      m.setMatrixAt(i, _m)
      m.setColorAt(i, _c.set(KURU_RENK[i % KURU_RENK.length]))
    }
    return m
  }, [])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose() }, [mesh])

  const patlama = useRef(Array.from({ length: PATLAMA_SAYISI }, () => ({ t: 9, omur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3() })))
  const sira = useRef(0)
  const zaman = useRef(0)
  const bos = useRef(false)

  useFrame((_, dtHam) => {
    const dt = Math.min(0.05, dtHam)
    zaman.current += dt
    // uçuşan ve susamış yoksa hiçbir şey hesaplanmaz
    const calisiyor = kuyruk.length > 0 || patlama.current.some((d) => d.t <= d.omur + 0.1) || (!azHareket && har.agac.some((a) => a.evre === 'susuz'))
    if (!calisiyor && bos.current) return
    bos.current = !calisiyor
    for (let is = kuyruk.shift(); is; is = kuyruk.shift()) {
      if (azHareket) continue
      for (let k = 0; k < is.adet; k++) {
        const i = sira.current++ % PATLAMA_SAYISI, d = patlama.current[i]
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * is.yaricap
        d.t = 0
        d.omur = 1.1 + Math.random() * 0.9
        d.p.set(is.x + Math.cos(a) * r, is.y + (Math.random() - 0.3) * is.yaricap, is.z + Math.sin(a) * r)
        d.v.set(Math.cos(a) * is.guc * (0.3 + Math.random()), is.guc * (0.7 + Math.random()), Math.sin(a) * is.guc * (0.3 + Math.random()))
        d.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
        mesh.setColorAt(i, _c.set(is.renkler[k % is.renkler.length]))
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    patlama.current.forEach((d, i) => {
      if (d.t > d.omur + 0.1) return
      d.t += dt
      d.v.y -= 2.6 * dt
      d.v.multiplyScalar(1 - 0.9 * dt)
      d.p.addScaledVector(d.v, dt)
      const k = Math.max(0, 1 - d.t / d.omur)
      _q.setFromEuler(_e.set(d.r.x * d.t * 2, d.r.y * d.t * 2, d.r.z))
      mesh.setMatrixAt(i, _m.compose(d.p, _q, _s.setScalar(d.t >= d.omur ? 0 : 0.35 + 0.9 * Math.min(1, k * 2))))
    })

    // susamış ağaçlardan dökülen yapraklar
    const st = useBahce.getState()
    const sulanan = st.sahne?.tur === 'sula' && st.sahne.asama === 'yeser' ? st.sahne.agac : null
    const susuz = azHareket ? [] : har.agac
      .filter((a) => a.evre === 'susuz' && a !== sulanan)
      .sort((a, b) => Math.hypot(a.p[0] - oyuncuKonum.x, a.p[1] - oyuncuKonum.z) - Math.hypot(b.p[0] - oyuncuKonum.x, b.p[1] - oyuncuKonum.z))
      .slice(0, EN_COK_AGAC)
    for (let j = 0; j < EN_COK_AGAC; j++) for (let k = 0; k < AGAC_BASINA; k++) {
      const i = PATLAMA_SAYISI + j * AGAC_BASINA + k, a = susuz[j]
      if (!a) { mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue }
      const sure = 4.2 + (k % 3) * 0.7, tur = zaman.current / sure + k * 0.37, f = tur - Math.floor(tur)
      const tohum = Math.sin((Math.floor(tur) + 1) * 12.9898 + k * 78.233 + j * 37.7) * 43758.5453, rs = tohum - Math.floor(tohum)
      const aci = rs * Math.PI * 2, r = 0.35 + rs * 0.6, tepe = a.obj === 'SusamisAgac' ? 2 : 1.7
      const y0 = yukseklik(har.yukseklik, a.p[0], a.p[1])
      _p.set(
        a.p[0] + Math.cos(aci) * r + Math.sin(f * 9 + k) * 0.14,
        y0 + 0.04 + tepe * (1 - Math.min(1, f / 0.8)),
        a.p[1] + Math.sin(aci) * r + Math.cos(f * 8 + k) * 0.14,
      )
      // düştükten sonra yerde kalır, sonra küçülüp kaybolur
      const yerde = f > 0.8
      _q.setFromEuler(yerde ? _e.set(-Math.PI / 2, 0, aci) : _e.set(f * 7 + k, f * 5, Math.sin(f * 9) * 0.8))
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(f < 0.05 ? f * 20 : f > 0.93 ? (1 - f) / 0.07 : 1)))
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
