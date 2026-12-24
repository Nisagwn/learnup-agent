import * as THREE from 'three'

/*
 * SAHNEYİ HAFİFLETEN ORTAK PARÇALAR
 * · lambertle(): mat yüzeylere tam fiziksel ışık hesabı gerekmez; görüntü aynı, piksel maliyeti düşük.
 * · dokular paylaşılır: aynı yaprak dokusu üç dosyada da var, ekran kartına bir kez yüklenir.
 * · golge: durağan bahçenin gölgesi yalnız bir şey değişince yeniden çizilir.
 */

const ORTAK = new Map<string, THREE.Texture>()
/** Parlaması gereken birkaç yüzey (su, bronz geyik, kilit) olduğu gibi kalır. */
const PARLAK = /gol_su|kilit|geyik/i

function paylas(t: THREE.Texture | null): THREE.Texture | null {
  const g = t?.image as { width?: number; height?: number } | undefined
  if (!t || !t.name || !g?.width) return t
  const k = `${t.name}|${g.width}x${g.height}|${t.wrapS}|${t.colorSpace}`, v = ORTAK.get(k)
  if (!v) { ORTAK.set(k, t); return t }
  if (v !== t) t.dispose()
  return v
}

/** glTF sahnesini bir kez elden geçirir (sahne drei önbelleğinde yaşar, ikinci çağrı bir şey yapmaz). */
export function lambertle(kok: THREE.Object3D) {
  if (kok.userData.lambert) return
  kok.userData.lambert = true
  const yeni = new Map<THREE.Material, THREE.Material>()
  const cevir = (m: THREE.Material) => {
    const s = m as THREE.MeshStandardMaterial
    if (!s.isMeshStandardMaterial) return m
    s.map = paylas(s.map)
    if (PARLAK.test(s.name)) return m
    let l = yeni.get(m) as THREE.MeshLambertMaterial | undefined
    if (!l) {
      l = new THREE.MeshLambertMaterial({
        name: s.name, map: s.map, color: s.color, transparent: s.transparent, opacity: s.opacity, alphaTest: s.alphaTest, side: s.side,
        vertexColors: s.vertexColors, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity, depthWrite: s.depthWrite,
      })
      l.userData = { ...s.userData }
      yeni.set(m, l)
    }
    return l
  }
  kok.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(cevir) : cevir(m.material)
  })
}

/** Gölge haritasını kaç saniye daha tazeleyelim (ağaç büyüyor, çit iniyor, sahne yeni kuruldu). */
export const golge = { kalan: 5 }
export const golgeTazele = (sn = 2.5) => { golge.kalan = Math.max(golge.kalan, sn) }

/** Hareket eden canlıların yere düşen yumuşak lekesi (gölge haritası her karede çizilmesin diye). */
let leke: THREE.Texture | null = null
export function lekeYap(yaricap: number) {
  if (!leke) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 4, 32, 32, 32)
    g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    leke = new THREE.CanvasTexture(c)
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(yaricap * 2, yaricap * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: leke, transparent: true, depthWrite: false, color: '#1c2a12', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
  m.renderOrder = 1
  return m
}
