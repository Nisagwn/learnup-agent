import * as THREE from 'three'
import { ZEMIN_TEMAS, ZEMIN_YER } from './temas'

/*
 * Blender'dan gelen malzemeleri web için düzeltir (prototipte ayarlanan değerler).
 * · Blender'daki uzaklık pusu emission olarak dışa çıkıyor → sıfırlanır.
 * · Yaprak dokularına "wrap" ışık ve renk tonu verilir (koyu yaprak sorunu).
 * · Çim örnekleri rüzgârda salınır (paylaşılan `ZAMAN` uniform'u).
 */

export const ZAMAN = { value: 0 }
/** Yaprakların kendinden aydınlığı; günün saatine göre Isik.tsx değiştirir. */
export const KALDIR = { value: 0.42 }
/** Yaprağın arkasından süzülen güneş (Isik.tsx yazar): ışığa karşı bakınca yapraklar sıcak parlar. */
export const GECIR = { value: new THREE.Color('#ffe2ac') }
/** Rüzgâr şiddeti (hareket azaltmada 0). */
export const RUZGAR = { value: 1 }
/** Mevsimin renkleri (MevsimSahnesi.tsx yazar) ve çimi eğen oyuncu. */
export const MEVSIM = {
  cim: { value: new THREE.Color('#6ba33f') }, toprak: { value: new THREE.Color('#a07a50') },
  yaprak1: { value: new THREE.Color('#6fae4c') }, yaprak2: { value: new THREE.Color('#86b94e') },
  pay: { value: 0 }, kar: { value: 0 }, cicek: { value: 1 }, oyuncu: { value: new THREE.Vector3(0, -99, 0) },
}
/** Oyuncunun kameraya göre yeri; kamerayla arasına giren yaprak ve gövdeler seyrelir (0: kapalı). */
export const ARADA = { value: new THREE.Vector3() }

/** Sisin güneşe bakan yanı ısınır (Isik.tsx yazar). */
export const GUNES = { yon: { value: new THREE.Vector3(0, 1, 0) }, renk: { value: new THREE.Color('#ffe2ac') } }
/** Karakteri zeminden ayıran kenar ışığının rengi (Isik.tsx yazar). */
export const KENAR = { value: new THREE.Color('#ffe2ac') }
/** Yerde gezen bulut gölgesi: kayma (x, y) ve koyuluk (z). Ufuk.tsx yazar. */
export const BULUT_GOLGESI = { value: new THREE.Vector3() }

type Golgelendirici = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }
type Yuzey = 'ortu' | 'zemin' | 'tepe' | 'cim' | 'yaprak' | 'sabit' | 'cicek' | 'govde' | 'tas' | 'esya'
/** Zeminin leke dokusu: R büyük, G orta, B ince dalga. Hazır doku okumak her pikselde hesaplamaktan çok daha ucuz. */
const LEKE = (() => {
  const N = 128, d = new Uint8Array(N * N * 4)
  let t = 7
  const rast = () => (t = (t * 16807) % 2147483647) / 2147483647
  for (const [k, h] of [[0, 8], [1, 16], [2, 32]] as const) {
    const ag = Array.from({ length: h * h }, rast), al = (x: number, y: number) => ag[(y % h) * h + (x % h)]
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * h, v = (y / N) * h, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
      const f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b)
      d[(y * N + x) * 4 + k] = 255 * ((al(i, j) * (1 - f) + al(i + 1, j) * f) * (1 - g) + (al(i, j + 1) * (1 - f) + al(i + 1, j + 1) * f) * g)
    }
  }
  const x = new THREE.DataTexture(d, N, N)
  x.wrapS = x.wrapT = THREE.RepeatWrapping
  x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true
  x.needsUpdate = true
  return { value: x }
})()
/** Malzemenin adından mevsimde nasıl davranacağı. `sabit`: öğrencinin seçtiği tür rengi ve çamlar, yalnız karlanır. */
function yuzeyBul(ad: string, boyali: boolean): Yuzey {
  if (ad === 'zemin_mat') return 'zemin'
  if (/^tepe_/.test(ad)) return 'tepe'
  if (/^Grass/.test(ad)) return 'cim'
  if (/^(Flowers|nilufer|Mushroom)/.test(ad)) return 'cicek'
  if (/^Bark/.test(ad)) return 'govde'
  if (ad === 'kulube_tas') return 'tas'
  if (/^Leaves/.test(ad)) return boyali || /Pine/.test(ad) ? 'sabit' : 'yaprak'
  return 'esya'
}
/**
 * Zeminin rengi: güneşli sarı-yeşil, orta yeşil, gölgeli soğuk yeşil ve yer yer toprak. Zemin, çevredeki tepeler ve
 * çimin kökü aynı hesabı kullanır; aralarında dikiş ya da renk farkı görünmez. Örnekleme yeri gürültüyle bükülür ve
 * katmanlar farklı açılarda döner: döşeme tekrarı okunmaz. `mg`: çim (+) ile toprak (−) payı, `mp`: köşe parlaklığı.
 */
const ZEMIN_RENGI = `vec3 zeminRengi(vec2 p,float mg,float mp,out float my){
 vec2 q=p+(texture2D(uLeke,p*.0137+.21).rg-.5)*11.;
 vec3 g1=texture2D(uLeke,mat2(.8,.6,-.6,.8)*q*.019).rgb,g2=texture2D(uLeke,mat2(.28,.96,-.96,.28)*q*.063+.4).rgb,il=texture2D(uLeke,p*.31+.13).rgb;
 float tn=clamp((g1.r*.58+g1.g*.2+g2.r*.22-.5)*2.+.5,0.,1.),mn=g2.r*.5+g2.g*.25+il.b*.25;
 vec3 c=mix(uCim*vec3(.6,.75,.86),uCim*vec3(.84,.93,.9),smoothstep(.08,.34,tn));
 c=mix(c,uCim*vec3(1.02,1.,.94),smoothstep(.36,.58,tn));c=mix(c,uCim*vec3(1.3,1.13,.8),smoothstep(.64,.92,tn));
 c*=.93+.14*il.r;
 // sınır iki ölçekte kırılır; çimin içinde de otun seyreldiği toprak yamaları kalır
 mg+=(g2.b-.5)*.46+(il.g-.5)*.5+(il.b-.5)*.26;
 float yama=smoothstep(.6,.78,g2.g*.55+g1.b*.45);
 my=smoothstep(.06,.24,mg)*(1.-.62*yama);
 float serit=max(smoothstep(-.16,.1,mg)*(1.-smoothstep(.2,.42,mg)),yama*.6);
 vec3 t=uToprak*(.8+.3*mn+.12*(il.g-.5));t=mix(t,uToprak*vec3(.72,.66,.56),serit*.55);
 c=mix(t,mix(c,c*vec3(.96,.89,.78),serit*.6),my)*mix(mp,min(mp,1.1),my);
 return mix(c,vec3(.8,.87,.95),clamp(uKar*mix(smoothstep(.42,.62,mn)*.8,smoothstep(.16,.4,mn)*.96,my),0.,1.));}
// nesnelerin dibindeki temas gölgesi (temas.ts)
vec3 dipGolgesi(vec3 c,float k){return c*mix(vec3(1.),vec3(.4,.4,.52),k);}
`
const RENKLE: Record<Yuzey, string> = {
  zemin: `float my;diffuseColor.rgb=zeminRengi(vMp.xz,(diffuseColor.g-diffuseColor.r)/(diffuseColor.g+diffuseColor.r+.001),clamp(dot(diffuseColor.rgb,vec3(.3,.59,.11))*7.,.86,1.26),my);
 diffuseColor.rgb=dipGolgesi(diffuseColor.rgb,texture2D(uTemas,vMp.xz/48.+.5).r);`,
  ortu: 'diffuseColor.rgb=mix(vKok,vUc,vBoy);',
  // taşlar tek renk değil: kimi sıcak, kimi yosunlu, toprağa değen yanı koyu
  tas: `float tl=texture2D(uLeke,vMp.xz*.19).r;diffuseColor.rgb*=mix(vec3(.84,.8,.74),vec3(1.1,1.06,1.),smoothstep(.25,.75,tl));
 diffuseColor.rgb=mix(diffuseColor.rgb,uCim*.9,smoothstep(.7,.9,vLk)*.1*ust);karla(uKar*.92*smoothstep(.5,.8,ust));`,
  tepe: 'float my;diffuseColor.rgb=dipGolgesi(zeminRengi(vMp.xz,.6,1.,my),texture2D(uTemas,vMp.xz/48.+.5).r);',
  cim: `float mn=vLk;diffuseColor.rgb=mix(diffuseColor.rgb,uCim*(.6+1.3*dot(diffuseColor.rgb,vec3(.3,.59,.11))+.35*mn),.6);karla(uKar*.55);`,
  yaprak: `float mn=vLk;float ml=dot(diffuseColor.rgb,vec3(.3,.59,.11));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(uYap1,uYap2,smoothstep(.45,.6,mn))*clamp(.86+ml*1.6,.86,1.25),uPay);karla(uKar*(.2+.6*ust));`,
  sabit: 'karla(uKar*.62*smoothstep(.1,.9,ust));',
  cicek: 'karla(uKar*.25*ust);',
  govde: 'karla(uKar*.85*smoothstep(.55,.85,ust));',
  esya: 'karla(uKar*.92*smoothstep(.5,.8,ust));',
}
/** Sis: uzaklaştıkça ufkun rengine döner, güneşin olduğu yanda ısınır. */
const SIS = `#ifdef USE_FOG
 {float sf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);vec3 sb=normalize(vMp-cameraPosition);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uGunesR,pow(max(dot(sb,uGunesY),0.),3.)),sf);}
#endif`
/** Mevsim rengi ve kar; yaprak ve gövdelerde ayrıca araya girme seyreltmesi. */
function mevsimle(s: Golgelendirici, y: Yuzey) {
  Object.assign(s.uniforms, { uCim: MEVSIM.cim, uToprak: MEVSIM.toprak, uYap1: MEVSIM.yaprak1, uYap2: MEVSIM.yaprak2, uPay: MEVSIM.pay, uKar: MEVSIM.kar, uArada: ARADA, uLeke: LEKE, uBulutG: BULUT_GOLGESI, uTemas: ZEMIN_TEMAS, uGunesY: GUNES.yon, uGunesR: GUNES.renk })
  s.vertexShader = 'varying vec3 vMp;varying float vLk;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
 {vec4 mw=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 mw=instanceMatrix*mw;
 #endif
 vMp=(modelMatrix*mw).xyz;vLk=.5+.28*sin(vMp.x*.9+1.7*sin(vMp.z*.5))+.22*sin(vMp.z*1.3+vMp.y*.8+vMp.x*.4);}`)
  const bulutG = y === 'zemin' || y === 'tepe' || y === 'cim' || y === 'ortu' ? 'diffuseColor.rgb*=1.-uBulutG.z*smoothstep(.46,.76,texture2D(uLeke,vMp.xz*.011+uBulutG.xy).r);' : ''
  const seyrel = y === 'yaprak' || y === 'sabit' || y === 'govde' ? `
 if(uArada.z<-1.){vec3 q=-vViewPosition;float k=dot(q,uArada)/dot(uArada,uArada);
 float iz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 // karakterin önünü kapatan dal kenardan ortaya doğru erir; kameranın burnundaki dal tümüyle kalkar
 float ac=max(smoothstep(1.9,.85,length(q-uArada*max(k,0.)))*smoothstep(.97,.82,k)*.94,smoothstep(3.4,2.,length(q))*1.01);
 if(iz<ac)discard;}` : ''
  s.fragmentShader = `uniform vec3 uCim,uToprak,uYap1,uYap2,uArada,uBulutG,uGunesY,uGunesR;uniform float uPay,uKar;uniform sampler2D uLeke,uTemas;varying vec3 vMp;varying float vLk;${y === 'ortu' ? 'varying vec3 vKok,vUc;varying float vBoy;' : ''}
${y === 'zemin' || y === 'tepe' ? ZEMIN_RENGI : ''}` + s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>${seyrel}
 {
 #ifdef FLAT_SHADED
 float ust=1.;
 #else
 float ust=clamp(dot(normalize(vNormal),(viewMatrix*vec4(0.,1.,0.,0.)).xyz),0.,1.);
 #endif
 #define karla(k) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.87,.95),clamp(k,0.,1.))
 ${RENKLE[y]}
 ${bulutG}
 }`).replace('#include <fog_fragment>', SIS)
}
/** Var olan gölgelendirici değişikliğinin üstüne mevsimi ekler. */
function mevsimEkle(m: THREE.Material, y: Yuzey) {
  const once = m.onBeforeCompile, anahtar = m.customProgramCacheKey
  m.onBeforeCompile = (s, r) => { once.call(m, s, r); mevsimle(s, y) }
  m.customProgramCacheKey = () => 'mevsim-' + y + anahtar.call(m)
}

/** Fener ve pencere camları: gece daha parlak. */
export const PARLAYAN: THREE.MeshStandardMaterial[] = []

/** Yaprakların aydınlığı + bütün ağaçlarda ortak rüzgâr (dünya konumuna göre, dalga bahçeyi boydan boya geçer). `orman`: örneklenmiş ağaçlar da salınır. */
function yaprakGolge(s: Golgelendirici, orman = false) {
  s.uniforms.uKaldir = KALDIR
  s.uniforms.uGecir = GECIR
  s.uniforms.uRz = ZAMAN
  s.uniforms.uRuzgar = RUZGAR
  s.fragmentShader = 'uniform float uKaldir;uniform vec3 uGecir;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*(uKaldir+uGecir*pow(max(dot(normalize(vMp-cameraPosition),uGunesY),0.),2.)*vec3(1.,.95,.6));\n#include <opaque_fragment>')
  s.vertexShader = 'uniform float uRz,uRuzgar;\n' + s.vertexShader.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
#ifndef USE_INSTANCING
 vec4 rw=modelMatrix*vec4(transformed,1.);float ro=length(modelMatrix[0].xyz);
 float rg=sin(uRz*.9-rw.x*.22+rw.z*.14)*.6+sin(uRz*2.3+rw.x*.9+rw.y*1.7)*.4;
 transformed+=vec3(.045,.012*sin(uRz*3.1+rw.z*2.),.03)*rg*uRuzgar*smoothstep(.2,2.5,rw.y)/max(ro,.001);
${orman ? `#else
 vec4 rw=instanceMatrix*vec4(transformed,1.);mat3 rm=mat3(instanceMatrix);float rg=sin(uRz*.9-rw.x*.22+rw.z*.14)*.6+sin(uRz*1.9+rw.x*.7+rw.y*1.1)*.4;
 transformed+=(vec3(.07,0.,.045)*rg*uRuzgar*smoothstep(.5,4.,rw.y))*rm/max(dot(rm[0],rm[0]),1e-6);` : ''}
#endif`,
  )
}

export const SOLGUN = new THREE.Color('#b8955a')
/** Susamış dikili ağaçların yaprak malzemeleri ve asıl renkleri; sulama efekti buradan yeşertir. */
export const solgunYapraklar = new WeakMap<object, { m: THREE.MeshStandardMaterial; asil: THREE.Color }[]>()

const RENK: Record<string, string> = {
  kulube_tas: '#b7aa99', kulube_ahsap: '#ab774c', kulube_koyu_ahsap: '#7b583b', kulube_kiremit: '#bb6a48',
  kova_demir: '#73767a', KunyeKazik_m: '#ab774c', KunyeEtiket_m: '#efe4c8', kuru_toprak: '#7b583b', ip: '#c7a66d',
  kuyu_su: '#3f7f95', kese_kraft: '#c9a36b', tohum_kabuk: '#7a5230', taze_toprak: '#4e3624',
}
const PARLA: Record<string, string> = { fener_isik: '#ffd27a', pencere_isik: '#ffcf7a' }
const TON: [string, string, number][] = [
  ['Leaves_Pine', '#648f5c', 0],
  ['akcaagac', '#ef8a35', 0], ['isik', '#f3d270', 0.25], ['mavicam', '#86b4d6', 0], ['kuru', '#b8955a', 0],
  ['Leaves_TwistedTree.002', '#5b8247', 0], ['Rocks', '#b7aa99', 0], ['Bark', '#9a6f4c', 0],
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

export function malzemeDuzelt(mat: THREE.Material, opt: { anizotropi: number; alfaKapsama: boolean; sabitRenk?: boolean }): THREE.Material {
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
  let boyali = !!opt.sabitRenk // dikili ağaç: susadığı rengi sonbaharla karışmasın
  for (const [k, hex, p] of TON) if (ad.includes(k)) { tonla(m, hex, p); boyali = true }
  // ders rengi kalır, çiğliği gider
  if (ad.startsWith('tabela_')) { const h = m.color.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace); m.color.setHSL(h.h, h.s * 0.72, Math.max(0.36, h.l), THREE.SRGBColorSpace) }
  if (zemin) { m.color.set('#ffffff'); m.roughness = 1; m.metalness = 0; m.map = null }
  if (ad === 'gol_su') { m.color.set('#4f95ad'); m.roughness = 0.08; m.metalness = 0.15; m.transparent = true; m.opacity = 0.88 }
  if (m.map) { m.map.anisotropy = opt.anizotropi; m.map.needsUpdate = true }
  if (m.map && (m.transparent || m.alphaTest > 0)) {
    m.transparent = false; m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.alphaToCoverage = opt.alfaKapsama
  }
  if (m.alphaTest > 0) {
    const once = m.onBeforeCompile, anahtar = m.customProgramCacheKey, orman = /^Leaves/.test(ad)
    m.onBeforeCompile = (s, r) => {
      once.call(m, s, r)
      yaprakGolge(s, orman)
    }
    m.customProgramCacheKey = () => 'yaprak' + orman + anahtar.call(m)
  }
  if (!/^(gol_su|kuyu_su|dag|fener_isik|pencere_isik|geyik|kilit)/.test(ad)) mevsimEkle(m, yuzeyBul(ad, boyali))
  if (m.metalness > 0.5 && !ad.includes('kilit') && !ad.includes('geyik')) m.metalness = 0.1
  if (m.roughness < 0.3 && ad !== 'gol_su' && !ad.includes('kilit') && !ad.includes('geyik')) m.roughness = 0.7
  m.needsUpdate = true
  return m
}

const SALLANAN = new Map<string, THREE.Material>()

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

/**
 * Çim örnekleri için rüzgâr salınımlı kopya (yalnız InstancedMesh'te etkili). Oyuncunun bastığı yerde yana yatar.
 * `mevsimlik`: kışın karın altında kısalır; yabani çiçekler mevsime göre açar ya da kaybolur.
 */
export function salla(mat: THREE.Material, mevsimlik = false): THREE.Material {
  const no = mat.uuid + mevsimlik, var_ = SALLANAN.get(no)
  const boy = !mevsimlik ? '' : /^Flowers/.test(mat.name) ? 'transformed*=uCicek;' : 'transformed.y*=1.-.45*uKarV;'
  if (var_) return var_
  const k = mat.clone()
  k.userData.ok = 1
  const eski = mat.onBeforeCompile, anahtar = mat.customProgramCacheKey
  k.onBeforeCompile = (s, r) => {
    eski?.call(mat, s, r)
    Object.assign(s.uniforms, { uZ: ZAMAN, uEs: RUZGAR, uOy: MEVSIM.oyuncu, uCicek: MEVSIM.cicek, uKarV: MEVSIM.kar })
    s.vertexShader = 'uniform float uZ,uEs,uCicek,uKarV;uniform vec3 uOy;\n' + s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
#ifdef USE_INSTANCING
 ${boy}
 vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);mat3 oim=mat3(instanceMatrix);float h=max(transformed.y,0.),os=1./max(length(oim[0]),1e-6);
 // esinti bahçeyi boydan boya dalga dalga geçer
 float dl=sin(uZ*1.1-ip.x*.35+ip.z*.2)*.5+.5;float w=(sin(uZ*2.1+ip.x*.9+ip.z*.7)*.07+dl*dl*.2)*uEs;
 vec2 kac=ip.xz-uOy.xz;float mk=length(kac),ez=smoothstep(.85,.2,mk)*step(abs(ip.y-uOy.y),1.);
 vec3 it=vec3(w,0.,w*.45)+vec3(kac.x,0.,kac.y)/max(mk,.05)*ez*.85;
 transformed+=(it*oim)*os*h;transformed.y*=1.-.5*ez;
#endif`,
    )
  }
  k.customProgramCacheKey = () => 'salla' + boy + anahtar.call(mat)
  SALLANAN.set(no, k)
  return k
}

/** Kısa çim örtüsü (Cimen.tsx): her tutamın yeri, boyu ve rengi köşe gölgelendiricide zeminden okunur. */
export function ortuMalzemesi(merkez: { value: THREE.Vector2 }, yaricap: number): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ name: 'cim_ortusu', side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uZ: ZAMAN, uEs: RUZGAR, uOy: MEVSIM.oyuncu, uYer: ZEMIN_YER, uMerkez: merkez, uR: { value: yaricap }, uUcR: UC })
    s.vertexShader = `attribute vec4 yer;uniform vec2 uMerkez;uniform float uR,uZ,uEs,uKar;uniform vec3 uOy,uCim,uToprak,uUcR;uniform sampler2D uYer,uTemas,uLeke;varying vec3 vKok,vUc;varying float vBoy;
${ZEMIN_RENGI}` + s.vertexShader.replace('#include <beginnormal_vertex>', `
 vec2 kp=yer.xy+uR*2.*floor((uMerkez-yer.xy)/(uR*2.)+.5),ku=kp/48.+.5;
 vec4 yr=texture2D(uYer,ku),te=texture2D(uTemas,ku);float kmy;vec3 kr=zeminRengi(kp,yr.g,yr.b,kmy);
 // uzakta tutamlar teker teker kısalıp kaybolur, kalanın ucu zeminin rengine yaklaşır
 float kd=length(kp-uMerkez)/uR,uzak=smoothstep(1.,.45,kd),var=smoothstep(yer.z,yer.z+.22,uzak*1.22);
 // çitin, taşın ve gövdenin dibinde toprakta bile küçük ot kümeleri biter
 float dip=smoothstep(.1,.35,te.r)*smoothstep(.98,.6,te.r),ot=max(smoothstep(.3,.75,kmy),dip*step(.45,yer.w)*.85);
 float kb=(.058+.062*yer.w)*(.75+.5*texture2D(uLeke,kp*.09).r)*(1.+.75*dip*yer.w)*(1.-.55*uKar)*smoothstep(yer.w*.9,yer.w*.9+.12,ot)*var*step(.5,te.g)*step(abs(ku.x-.5),.49)*step(abs(ku.y-.5),.49);
 float ka=yer.w*43.,kc=cos(ka),ks=sin(ka);vBoy=position.y;
 vKok=dipGolgesi(kr,te.r);vUc=mix(vKok,vKok*uUcR+vec3(.012,.014,0.),.35+.65*uzak);
 // normal zeminin eğimidir: çim zeminle aynı ışığı alır, koyu görünmez
 float e=.2/48.;vec3 objectNormal=normalize(vec3(texture2D(uYer,ku-vec2(e,0.)).r-texture2D(uYer,ku+vec2(e,0.)).r,.4,texture2D(uYer,ku-vec2(0.,e)).r-texture2D(uYer,ku+vec2(0.,e)).r));`)
      .replace('#include <begin_vertex>', `
 vec3 transformed=vec3(kc*position.x-ks*position.z,0.,ks*position.x+kc*position.z)*(kb>.004?1.+.9*(1.-uzak):0.);
 float dl=sin(uZ*1.1-kp.x*.35+kp.y*.2)*.5+.5,ww=(sin(uZ*2.1+kp.x*.9+kp.y*.7)*.1+dl*dl*.28)*uEs;
 vec2 kac=kp-uOy.xz;float mk=length(kac),ez=smoothstep(.6,.15,mk)*step(abs(yr.r-uOy.y),1.);
 transformed.xz+=(vec2(ww,ww*.45)+kac/max(mk,.05)*ez*.9)*kb*position.y*position.y;
 transformed+=vec3(kp.x,yr.r-.012+position.y*kb*(1.-.55*ez),kp.y);`)
    // arka yüz ışığı ters almasın
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
  }
  m.customProgramCacheKey = () => 'ortu'
  mevsimEkle(m, 'ortu')
  return m
}
/** Çim ucunun köke göre açıklığı: güneşin renginden gelir. */
const UC = { value: new THREE.Vector3(1.5, 1.42, 1.15) }

/** Ders çiçekleri: taç yaprakların açık–koyu farkı kalır, rengini örnek rengi (dersin çiçek rengi) verir. */
export function dersCicegi(mat: THREE.Material): THREE.Material {
  const k = mat.clone(), once = mat.onBeforeCompile, anahtar = mat.customProgramCacheKey
  k.userData = { ok: 1 }
  k.onBeforeCompile = (s, r) => {
    once.call(mat, s, r)
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb=vec3(clamp(.5+dot(tx.rgb,vec3(.3,.59,.11))*.9,.5,1.15));diffuseColor.a*=tx.a;\n#endif')
  }
  k.customProgramCacheKey = () => 'ders' + anahtar.call(mat)
  return k
}

/** Karakterin silüetini zeminden ayıran ince kenar ışığı; ek ışık kaynağı ya da çizim gerektirmez. */
export function kenarIsigi(m: THREE.Material) {
  if (m.userData.kenar) return
  m.userData.kenar = true
  m.onBeforeCompile = (s) => {
    s.uniforms.uKenar = KENAR
    s.fragmentShader = 'uniform vec3 uKenar;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{vec3 kn=normalize(vNormal);float kf=1.-clamp(dot(kn,normalize(vViewPosition)),0.,1.);
 float ku=.45+.55*clamp(dot(kn,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),0.,1.);
 outgoingLight+=uKenar*pow(kf,2.6)*ku+diffuseColor.rgb*.07;}
#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'kenar'
  m.needsUpdate = true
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
      mevsimle(s, 'sabit')
    }
    m.customProgramCacheKey = () => 'yaprak' + anahtar.call(m) + hex
  }
  void onceki
  m.needsUpdate = true
}
