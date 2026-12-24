import * as THREE from 'three'

/*
 * Blender'dan gelen malzemeleri web için düzeltir (prototipte ayarlanan değerler).
 * · Blender'daki uzaklık pusu emission olarak dışa çıkıyor → sıfırlanır.
 * · Yaprak dokularına "wrap" ışık ve renk tonu verilir (koyu yaprak sorunu).
 * · Çim örnekleri rüzgârda salınır (paylaşılan `ZAMAN` uniform'u).
 */

export const ZAMAN = { value: 0 }
/** Yaprakların kendinden aydınlığı; günün saatine göre Isik.tsx değiştirir. */
export const KALDIR = { value: 0.42 }
/** Rüzgâr şiddeti (hareket azaltmada 0). */
export const RUZGAR = { value: 1 }
/** Fener ve pencere camları: gece daha parlak. */
export const PARLAYAN: THREE.MeshStandardMaterial[] = []

/** Yaprakların aydınlığı + bütün ağaçlarda ortak rüzgâr (dünya konumuna göre, dalga bahçeyi boydan boya geçer). */
function yaprakGolge(s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) {
  s.uniforms.uKaldir = KALDIR
  s.uniforms.uRz = ZAMAN
  s.uniforms.uRuzgar = RUZGAR
  s.fragmentShader = 'uniform float uKaldir;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*uKaldir;\n#include <opaque_fragment>')
  s.vertexShader = 'uniform float uRz,uRuzgar;\n' + s.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
#ifndef USE_INSTANCING
 vec4 rw=modelMatrix*vec4(transformed,1.);float ro=length(modelMatrix[0].xyz);
 float rg=sin(uRz*.9-rw.x*.22+rw.z*.14)*.6+sin(uRz*2.3+rw.x*.9+rw.y*1.7)*.4;
 transformed+=vec3(.045,.012*sin(uRz*3.1+rw.z*2.),.03)*rg*uRuzgar*smoothstep(.2,2.5,rw.y)/max(ro,.001);
#endif`,
  )
}

export const SOLGUN = new THREE.Color('#b8955a')
/** Susamış dikili ağaçların yaprak malzemeleri ve asıl renkleri; sulama efekti buradan yeşertir. */
export const solgunYapraklar = new WeakMap<object, { m: THREE.MeshStandardMaterial; asil: THREE.Color }[]>()

const RENK: Record<string, string> = {
  kulube_tas: '#a39886', kulube_ahsap: '#a36f45', kulube_koyu_ahsap: '#634030', kulube_kiremit: '#bd5533',
  kova_demir: '#73767a', KunyeKazik_m: '#a8784c', KunyeEtiket_m: '#efe4c8', kuru_toprak: '#6e5036', ip: '#c7a66d',
  kuyu_su: '#2a5566', kese_kraft: '#c9a36b', tohum_kabuk: '#7a5230', taze_toprak: '#4e3624',
}
const PARLA: Record<string, string> = { fener_isik: '#ffd27a', pencere_isik: '#ffcf7a' }
const TON: [string, string, number][] = [
  ['akcaagac', '#ef8a35', 0], ['isik', '#f3d270', 0.25], ['mavicam', '#86b4d6', 0], ['kuru', '#b8955a', 0],
  ['Leaves_TwistedTree.002', '#5f9a45', 0],
]

type Std = THREE.MeshStandardMaterial

function tonla(m: Std, hex: string, parlama: number) {
  m.color.set(hex)
  if (parlama) { m.emissive = new THREE.Color(hex); m.emissiveIntensity = parlama }
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      '#ifdef USE_MAP\n vec4 tx=texture2D(map,vMapUv);float l=dot(tx.rgb,vec3(.3,.59,.11));diffuseColor.rgb*=vec3(clamp(.55+l*2.2,.55,1.35));diffuseColor.a*=tx.a;\n#endif',
    )
  }
  m.customProgramCacheKey = () => 'ton' + hex
}

export function malzemeDuzelt(mat: THREE.Material, opt: { anizotropi: number; alfaKapsama: boolean }): THREE.Material {
  const m = mat as Std
  if (!m || m.userData.ok) return m
  m.userData.ok = 1
  const ad = m.name || ''
  const zemin = /^(zemin_mat|tepe_|dag)/.test(ad)
  m.vertexColors = zemin
  m.emissive?.set(0)
  m.emissiveMap = null
  m.emissiveIntensity = 1
  if (RENK[ad]) { m.color.set(RENK[ad]); m.roughness = 0.85; m.metalness = 0 }
  if (PARLA[ad]) { m.color.set(PARLA[ad]); m.emissive = new THREE.Color(PARLA[ad]); m.emissiveIntensity = 1.4; PARLAYAN.push(m) }
  for (const [k, hex, p] of TON) if (ad.includes(k)) tonla(m, hex, p)
  if (zemin) { m.color.set('#ffffff'); m.roughness = 1; m.metalness = 0; m.map = null }
  if (ad === 'gol_su') { m.color.set('#2f7486'); m.roughness = 0.08; m.metalness = 0.15; m.transparent = true; m.opacity = 0.88 }
  if (m.map) { m.map.anisotropy = opt.anizotropi; m.map.needsUpdate = true }
  if (m.map && (m.transparent || m.alphaTest > 0)) {
    m.transparent = false; m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.alphaToCoverage = opt.alfaKapsama
  }
  if (m.alphaTest > 0) {
    const once = m.onBeforeCompile, anahtar = m.customProgramCacheKey
    m.onBeforeCompile = (s, r) => {
      once.call(m, s, r)
      yaprakGolge(s)
    }
    m.customProgramCacheKey = () => 'yaprak' + anahtar.call(m)
  }
  if (m.metalness > 0.5 && !ad.includes('kilit') && !ad.includes('geyik')) m.metalness = 0.1
  if (m.roughness < 0.3 && ad !== 'gol_su' && !ad.includes('kilit') && !ad.includes('geyik')) m.roughness = 0.7
  m.needsUpdate = true
  return m
}

const SALLANAN = new Map<THREE.Material, THREE.Material>()

/** Çim örnekleri için rüzgâr salınımlı kopya (yalnız InstancedMesh'te etkili). */
/** Yakın tepenin eteği gölün üstüne biniyor: suyun elipsi içinde kalan parçası çizilmez. */
export function golUstunuAc(m: THREE.Material, gol: { x: number; z: number; a: number; b: number }) {
  const once = m.onBeforeCompile, anahtar = m.customProgramCacheKey
  m.onBeforeCompile = (s, r) => {
    once.call(m, s, r)
    s.vertexShader = 'varying vec2 vGol;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vGol=(modelMatrix*vec4(transformed,1.)).xz;')
    s.fragmentShader = 'varying vec2 vGol;\n' + s.fragmentShader.replace('void main() {', `void main() {\n if(length((vGol-vec2(${gol.x},${gol.z}))/vec2(${gol.a},${gol.b}))<1.03)discard;`)
  }
  m.customProgramCacheKey = () => 'gol' + anahtar.call(m)
  m.needsUpdate = true
}

export function salla(mat: THREE.Material): THREE.Material {
  const var_ = SALLANAN.get(mat)
  if (var_) return var_
  const k = mat.clone()
  k.userData.ok = 1
  const eski = mat.onBeforeCompile, anahtar = mat.customProgramCacheKey
  k.onBeforeCompile = (s, r) => {
    eski?.call(mat, s, r)
    s.uniforms.uZ = ZAMAN
    s.vertexShader = 'uniform float uZ;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float h=max(position.y,0.);float w=sin(uZ*1.6+ip.x*.4+ip.z*.3)*.12*h;transformed.x+=w;transformed.z+=w*.5;\n#endif',
    )
  }
  k.customProgramCacheKey = () => 'salla' + anahtar.call(mat)
  SALLANAN.set(mat, k)
  return k
}

/** Yaprak/mantar dokusunu türün rengine boyar (kulübeden alınan tür farkı). */
export function yaprakTonla(m: THREE.MeshStandardMaterial, hex: string, parlama: number) {
  const onceki = m.onBeforeCompile, anahtar = m.customProgramCacheKey
  tonla(m, hex, parlama)
  if (m.alphaTest > 0) {
    const ton = m.onBeforeCompile
    m.onBeforeCompile = (s, r) => {
      ton.call(m, s, r)
      yaprakGolge(s)
    }
    m.customProgramCacheKey = () => 'yaprak' + anahtar.call(m) + hex
  }
  void onceki
  m.needsUpdate = true
}
