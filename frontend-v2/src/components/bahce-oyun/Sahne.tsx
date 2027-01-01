import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as iskeletKopyala } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import BVHEcctrl, { StaticCollider, useAnimationStore, type BVHEcctrlApi } from 'bvhecctrl'
import { useBahce, yerindeMi, type Secim } from './durum'
import { NAV_H } from '../../lib/layout'
import { foto, kamera, kameraIzni, oyuncuKonum, yuruyus } from './kamera'
import { kameraAyari, sar } from './yon'
import Yuruyus from './Yuruyus'
import { GIRIS_SURESI, IVME, KOSMA, TOPLANMA, YURUME, yumusakGecis } from './hareket'
import { Lock } from 'lucide-react'
import type { KademeAyari } from './kademe'
import Dikim from './Dikim'
import { golge, golgeTazele, lambertle, lekeYap } from './hafif'
import Isik, { ISIK } from './Isik'
import { adimSesi, sesSu, sevincSesi, suAkisi, efekt } from './sesler'
import Cimen from './Cimen'
import Citler from './Citler'
import Cukurlar from './Cukurlar'
import Adaciklar from './Adaciklar'
import { cukurlar, uniteKimligi } from './cukur'
import DipBitkileri from './DipBitkileri'
import SurprizSahnesi from './SurprizSahnesi'
import { surprizKonum } from './surpriz'
import Parcacik, { patlat } from './Parcacik'
import Kuslar from './Kuslar'
import GunlukKelebekler from './Kelebekler'
import Tanecikler from './Tanecikler'
import { baca, dalgaAc, savur } from './tanecik'
import MevsimSahnesi from './MevsimSahnesi'
import GolCanlilari from './GolCanlilari'
import AgacEtkileri from './AgacEtkileri'
import Ufuk from './Ufuk'
import OnPlan from './OnPlan'
import { ARADA, malzemeDuzelt, golUstunuAc, kenarIsigi, salla, SOLGUN, solgunYapraklar, ZAMAN } from './malzeme'
import { kapiYonu } from './adacik'
import { bitkiYeri, GIRIS, kabarti, parcalariDiz, zeminiIsle, type OrmanAgaci } from './duzen'
import { ayakYuzeyi, dipBul, GOMME, yuzeyKur, type Dip, type Yuzey } from './yuzey'
import { carpismaGeometrisi, DERS_RENK, icinde, karakterDosyalari, varlik, yukseklik, type Harita, type KarakterId } from './veri'

/*
 * BAHÇE OYUNU SAHNESİ (R3F).
 * Hazır parçalar: bvhecctrl (karakter kontrolü + BVH çarpışma), drei (glTF yükleme, Html etiket),
 * KayKit Adventurers (karakter + animasyon, CC0). LearnUp'a özel olan: bahçe sahnesi, kamera
 * düzeni (göz ↔ takip ↔ kuşbakışı), kuyu/sulama akışı.
 */

/** Örnek yerleşimi: 12×int16 (3×4 matris); `yer` konumun, `don` dönüş-ölçeğin adımı (ornek-sikistir.py). */
export interface Ornekler { turler: { ad: string; adet: number; yer: number; don: number }[]; veri: ArrayBuffer }

export interface SahneAyar {
  dokunmatik: boolean
  kalite: KademeAyari
  azHareket: boolean
}

/** Kapsülün merkezinden ayak tabanına: yarı uzunluk + yarıçap + yüzme yüksekliği. */
const AYAK = 0.35 + 0.3 + 0.2

/** Sulama efekti için sahnedeki kuru ağaç malzemeleri. */
const kuruAgac = {
  obj: null as THREE.Object3D | null,
  yaprak: [] as THREE.MeshStandardMaterial[],
  zemin: null as THREE.MeshStandardMaterial | null,
}

/** Blender sahnesindeki örnek ağaçlar ve ağaç başı işaretleri (gerçek veride gizlenir). */
const ORNEK_AGAC = /^(U3_|SusamisAgac|KunyeKazik|KunyeEtiket|KuruToprak|DusenYaprak)/

/**
 * Yumuşak (variance) gölgede three, gölge ALAN nesneleri de gölge haritasına çizer.
 * Zemin ve taş için bu gerekli (yoksa üstlerindeki gölge soluyor); binlerce çim kümesi için ise
 * her karede milyonlarca boşa üçgen demek. Çim gölge geçişinde sıfırlanır.
 */
function golgesiz(im: THREE.InstancedMesh) {
  let n = 0
  im.onBeforeShadow = () => { n = im.count; im.count = 0 }
  im.onAfterShadow = () => { im.count = n }
}

/* ---------------- statik birleştirme ---------------- */
/** Kuantize (int16/int8) öznitelikleri Float32'ye açar; birleştirme ve matris uygulama için gerekli. */
function floataAc(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const y = new THREE.BufferGeometry()
  for (const [ad, a] of Object.entries(g.attributes)) {
    const src = a as THREE.BufferAttribute
    const arr = new Float32Array(src.count * src.itemSize)
    for (let i = 0; i < src.count; i++) for (let k = 0; k < src.itemSize; k++) arr[i * src.itemSize + k] = src.getComponent(i, k)
    y.setAttribute(ad, new THREE.BufferAttribute(arr, src.itemSize))
  }
  if (g.index) y.setIndex(Array.from(g.index.array as ArrayLike<number>))
  return y
}

/** Dokusuz eşyalar (ahşap, kiremit, tabela, demir) tek malzemede toplanır, renk köşelere yazılır. */
const DOKULU = /^(zemin_mat|tepe_|dag|kulube_tas|kuru_toprak|nilufer|gol_su|kuyu_su|geyik|kilit|fener_isik|pencere_isik)/
const duzRenkMi = (m: THREE.MeshLambertMaterial) => m.isMeshLambertMaterial && !m.map && !m.vertexColors && !m.transparent && !m.alphaTest && !DOKULU.test(m.name)
let duzRenk: THREE.MeshLambertMaterial | null = null
function duzRenkMalzemesi() {
  if (!duzRenk) { duzRenk = new THREE.MeshLambertMaterial({ name: 'duz_renk', side: THREE.DoubleSide }); malzemeDuzelt(duzRenk, { anizotropi: 1, alfaKapsama: false }); duzRenk.vertexColors = true }
  return duzRenk
}
function renkYaz(g: THREE.BufferGeometry, c: THREE.Color) {
  for (const ad of Object.keys(g.attributes)) if (ad !== 'position' && ad !== 'normal') g.deleteAttribute(ad)
  const n = g.attributes.position.count, r = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(r, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(r, 3))
}

/**
 * Bahçedeki ~1100 ayrı parçayı malzemesine göre birleştirir (çizim çağrısı ~1100 → ~100).
 * Hareket eden ya da durumu değişen parçalar (susamış ağaç, kilitler) ayrı kalır.
 */
function statikBirlestir(kok: THREE.Object3D) {
  kok.updateMatrixWorld(true)
  const ayri = new Set<THREE.Object3D>()
  // durumu değişebilen parçalar ayrı kalır: susamış ağaç (sulanınca yeşerir) ve kilit kalıpları.
  // Öteki örnek ağaçlar ve künyeler kendi aralarında birleşir: gerçek veride hepsi birden gizlenir.
  const ornek = new Set<THREE.Object3D>()
  kok.traverse((o) => {
    if (/^(SusamisAgac|KL_)|Kilit/i.test(o.name)) o.traverse((c) => ayri.add(c))
    else if (ORNEK_AGAC.test(o.name)) o.traverse((c) => ornek.add(c))
  })
  // çok parçalı ağır malzemeler (taş, çalı, çiçek) 18 m'lik bölgelere bölünür: kamera arkasındakiler çizilmez
  const yuk = new Map<string, number>()
  // Blender'ın kopyaları (Leaves.001, Leaves.006…) aynı doku ve renkteyse tek malzeme sayılır
  const tekil = new Map<string, THREE.Material>()
  const ortak = (x: THREE.Material) => {
    const m = x as THREE.MeshLambertMaterial
    const k = [m.type, m.name.replace(/\.\d+/, ''), m.map?.uuid, m.color?.getHexString(), m.emissive?.getHexString(), m.emissiveIntensity, m.side, m.alphaTest, m.opacity, m.vertexColors, m.customProgramCacheKey()].join('|')
    if (!tekil.has(k)) tekil.set(k, m)
    return tekil.get(k)!
  }
  const parcalar: THREE.Mesh[] = []
  kok.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || ayri.has(m) || Array.isArray(m.material) || (m as THREE.SkinnedMesh).isSkinnedMesh) return
    m.material = ortak(m.material)
    parcalar.push(m)
    yuk.set(m.material.uuid, (yuk.get(m.material.uuid) ?? 0) + (m.geometry.index?.count ?? 0) / 3)
  })
  const kova = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; ornek: boolean; geos: THREE.BufferGeometry[] }>()
  const orta = new THREE.Vector3()
  for (const m of parcalar) {
    const asil = m.material as THREE.MeshLambertMaterial, duz = duzRenkMi(asil), mat = duz ? duzRenkMalzemesi() : asil
    const g = floataAc(m.geometry)
    if (duz) renkYaz(g, asil.color)
    g.applyMatrix4(m.matrixWorld)
    const imza = Object.keys(g.attributes).sort().join(',') + (g.index ? 'i' : '')
    let bolge = ''
    if (!ornek.has(m) && (yuk.get(mat.uuid) ?? 0) > 9000) {
      g.computeBoundingBox()
      g.boundingBox!.getCenter(orta)
      bolge = Math.round(orta.x / 18) + ',' + Math.round(orta.z / 18)
    }
    const anahtar = mat.uuid + '|' + imza + '|' + m.castShadow + m.receiveShadow + ornek.has(m) + '|' + bolge
    let k = kova.get(anahtar)
    if (!k) { k = { mat, cast: m.castShadow, recv: m.receiveShadow, ornek: ornek.has(m), geos: [] }; kova.set(anahtar, k) }
    k.geos.push(g)
  }
  for (const m of parcalar) m.removeFromParent()
  for (const k of kova.values()) {
    const g = k.geos.length === 1 ? k.geos[0] : mergeGeometries(k.geos, false)
    if (!g) continue
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, k.mat)
    mesh.castShadow = k.cast
    mesh.receiveShadow = k.recv
    mesh.matrixAutoUpdate = false
    if (k.ornek) mesh.name = 'U3_birlesik'
    kok.add(mesh)
  }
  // kalan (ayrı) nesneler de her karede matris hesaplamasın
  kok.traverse((o) => { if (!ayri.has(o) || !/^SusamisAgac/.test(o.name)) { o.updateMatrix(); o.matrixAutoUpdate = false } })
}

/* ---------------- bahçe modeli ve örnekler ---------------- */
/** Suyun elipsi (GL_su): 1'den küçük = suyun içi. */
const GOL = { x: 7.324, z: 18.072, a: 2.29, b: 1.35 }
const golde = (x: number, z: number) => Math.hypot((x - GOL.x) / GOL.a, (z - GOL.z) / GOL.b)

/** Modeldeki iki kusur: gölün ön kıyısında zemin suyun üstüne çıkıyor; yuvarlak camın ön yüzü çerçevesiyle aynı düzlemde. */
function modelDuzelt(kok: THREE.Object3D, har: Harita) {
  kok.updateMatrixWorld(true)
  const cam = kok.getObjectByName('K_pencere')
  if (cam) { cam.position.z += 0.012; cam.updateMatrixWorld(true) }
  const zemin = kok.getObjectByName('Zemin') as THREE.Mesh | undefined
  if (!zemin?.isMesh) return
  const g = floataAc(zemin.geometry), v = new THREE.Vector3()
  g.applyMatrix4(zemin.matrixWorld)
  const poz = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < poz.count; i++) {
    v.fromBufferAttribute(poz, i)
    const e = golde(v.x, v.z)
    if (e > 1.12 || v.y < -0.22) continue
    v.y = THREE.MathUtils.lerp(-0.22, v.y, THREE.MathUtils.smoothstep(e, 0.94, 1.12))
    poz.setXYZ(i, v.x, v.y, v.z)
  }
  zeminiIsle(g, har)
  zemin.geometry = g
  zemin.position.set(0, 0, 0); zemin.quaternion.identity(); zemin.scale.setScalar(1)
  zemin.updateMatrixWorld(true)
  // ağaç ve taşlar ekranda görünen araziye oturur: önce zemin son halini alır, sonra parçalar dizilir
  const tepeler = ['TepeYakin', 'TepeUzak'].map((ad) => kok.getObjectByName(ad) as THREE.Mesh | undefined).filter((o) => o?.isMesh) as THREE.Mesh[]
  const yuzey = yuzeyKur([{ ag: zemin }, ...tepeler.map((ag) => ({ ag, atla: ag.name === 'TepeYakin' ? (x: number, z: number) => golde(x, z) < 1.03 : undefined }))])
  kok.userData.yuzey = yuzey
  kok.userData.zemin = { ag: new THREE.Mesh(g.clone()), yuzey }
  kok.userData.orman = parcalariDiz(kok, har, yuzey)
  kok.updateMatrixWorld(true)
}

function Bahce({ har, ornekler, ayar }: { har: Harita; ornekler: Ornekler; ayar: SahneAyar }) {
  const { gl } = useThree()
  const bahce = useGLTF(varlik('bahce.glb'))
  const kit = useGLTF(varlik('ornek-kit.glb'))
  const agacKiti = useGLTF(varlik('agac-kit.glb'))
  const opt = useMemo(() => ({ anizotropi: Math.min(8, gl.capabilities.getMaxAnisotropy()), alfaKapsama: ayar.kalite.alfaKapsama }), [gl, ayar.kalite])

  useMemo(() => {
    lambertle(bahce.scene); lambertle(kit.scene); lambertle(agacKiti.scene)
    // sahne önbellekte durur: ikinci girişte (kademe değişince) birleştirme yeniden yapılmaz
    if (!bahce.scene.userData.hazir) bahce.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      mats.forEach((x) => malzemeDuzelt(x, opt))
      const ad = (mats[0] as THREE.MeshStandardMaterial).name || ''
      m.receiveShadow = true
      // minik çiçek ve düşen yaprakların gölgesi seçilmez
      m.castShadow = !/^(zemin_mat|tepe_|dag|gol_su|Flowers|nilufer|KunyeEtiket)/.test(ad)
      if (ad === 'tepe_yakin' && !mats[0].userData.gol) { mats[0].userData.gol = 1; golUstunuAc(mats[0], GOL) }
      if (/^(tepe_|dag)/.test(ad)) m.castShadow = m.receiveShadow = false
      if ((mats[0] as THREE.MeshStandardMaterial).alphaTest > 0) m.receiveShadow = false
      if (ad === 'kuru_toprak') kuruAgac.zemin = mats[0] as THREE.MeshStandardMaterial
    })
    if (!bahce.scene.userData.hazir) {
    bahce.scene.updateMatrixWorld(true)
    modelDuzelt(bahce.scene, har)
    ISIK.fenerler = ['KD_fener', 'KM_fener', 'K_pencere'].flatMap((ad) => { const f = bahce.scene.getObjectByName(ad); return f ? [f.getWorldPosition(new THREE.Vector3())] : [] })
    const agiz = bahce.scene.getObjectByName('KD_baca_ust')
    if (agiz) { const k = new THREE.Box3().setFromObject(agiz), p = k.getCenter(new THREE.Vector3()); Object.assign(baca, { x: p.x, y: k.max.y + 0.04, z: p.z, var: true }) }
    // kapı tabelalarının yeri birleştirmeden önce okunur (Adaciklar.tsx üstüne ders adını yazar)
    bahce.scene.userData.tabela = Object.fromEntries(har.adacik.flatMap((a) => { const t = bahce.scene.getObjectByName('KAPI_tabela_' + a.id); return t ? [[a.id, t.matrixWorld.clone()]] : [] }))
    statikBirlestir(bahce.scene)
    bahce.scene.userData.hazir = true
    }
    // kilitleri Citler.tsx veriye göre çizer; sahnedeki üç örnek kilit yalnız kalıp olarak kalır
    const gercek = useBahce.getState().mod !== 'ornek'
    bahce.scene.traverse((o) => { if (/^KL_/.test(o.name) || (gercek && ORNEK_AGAC.test(o.name))) o.visible = false })
    // susamış ağacın yaprakları: kendi kopyası, sulanınca rengi değişir
    kuruAgac.obj = bahce.scene.getObjectByName('SusamisAgac') ?? null
    kuruAgac.yaprak = []
    kuruAgac.obj?.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const tek = m.material as THREE.MeshStandardMaterial
      if (!/kuru/.test(tek.name)) return
      const k = tek.clone()
      k.onBeforeCompile = tek.onBeforeCompile
      k.customProgramCacheKey = tek.customProgramCacheKey
      m.material = k
      kuruAgac.yaprak.push(k)
    })
  }, [bahce, kit, agacKiti, har, opt])

  const orneklerGrubu = useMemo(() => {
    const grup = new THREE.Group()
    const f = new Int16Array(ornekler.veri)
    const m4 = new THREE.Matrix4()
    const kaliplar: Record<string, THREE.Object3D> = {}
    kit.scene.traverse((n) => { if (n.name.startsWith('P_')) kaliplar[n.name.slice(2)] = n })
    const parcalariAl = (kalip: THREE.Object3D) => {
      const l: { g: THREE.BufferGeometry; m: THREE.Material; lm: THREE.Matrix4 }[] = []
      kalip.updateMatrixWorld(true)
      kalip.traverse((n) => {
        const mesh = n as THREE.Mesh
        if (mesh.isMesh) l.push({ g: mesh.geometry, m: Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, lm: mesh.matrixWorld.clone() })
      })
      return l
    }
    const yuzey = bahce.scene.userData.yuzey as Yuzey
    const ormanAgaci: OrmanAgaci[] = [...(bahce.scene.userData.orman as OrmanAgaci[] ?? [])]
    let o = 0
    for (const t of ornekler.turler) {
      const kalip = /^Grass/.test(t.ad) ? null : kaliplar[t.ad]
      const ofs = o
      o += t.adet * 12
      if (!kalip) continue
      const ot = /^(Clover|Petal|Plant|Flower)/.test(t.ad), cam = /^Pine/.test(t.ad)
      // liste dosyada karışık sırada: ilk n örnek her yerde eşit seyrelme demek
      const adet = Math.round(t.adet * (ot ? ayar.kalite.cim : cam ? ayar.kalite.cam : 1))
      // yakın: tam model · uzak: sade · seyrek: az ama geniş yapraklı (ornek-kit.glb, __uzak ve __seyrek)
      const seviye: Record<string, ReturnType<typeof parcalariAl>> = { yakin: parcalariAl(kalip) }
      for (const sv of ['uzak', 'seyrek']) if (kaliplar[t.ad + '__' + sv]) seviye[sv] = parcalariAl(kaliplar[t.ad + '__' + sv])
      const kova: Record<string, { b: number; x: number; z: number; o: number }[]> = {}
      for (let i = 0; i < adet; i++) {
        const b = ofs + i * 12, yr = bitkiYeri(har, t.ad, i, f[b + 3] * t.yer, f[b + 11] * t.yer)
        if (!yr) continue
        const { x, z } = yr
        if (yr.agac !== undefined) { ormanAgaci.push({ x, z, o: yr.olcek, yon: i * 2.4, tur: yr.agac }); continue }
        if (cam && ayakYuzeyi(yuzey, x, z, 3) === null) continue // arazi burada bitiyor
        if (ot && golde(x, z) < 1.15) continue // suyun içinde ot bitmez
        let k: string
        if (!cam) k = Math.floor(x / 16) + ',' + Math.floor(z / 16)
        else {
          // orman: yakın çamlar kare kare, uzak halkalar dilim dilim (az çizim çağrısı)
          const r = Math.hypot(x, z)
          k = r < 45 ? Math.floor(x / 24) + ',' + Math.floor(z / 24) : (r < 80 ? 'uzak' : 'seyrek') + ':' + Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 9.999)
        }
        ;(kova[k] ??= []).push({ b, x, z, o: yr.olcek })
      }
      for (const [k, liste] of Object.entries(kova)) {
        const sabit = k.includes(':') ? k.split(':')[0] : null
        for (const [sv, parcalar] of Object.entries(seviye)) {
          if (sabit && sv !== sabit) continue
          if (cam && !sabit && sv === 'seyrek') continue
          const dip: Dip | null = cam ? dipBul(parcalar) : null
          for (const pc of parcalar) {
            let mat = malzemeDuzelt(pc.m, opt)
            if (ot && !ayar.azHareket) mat = salla(mat, true)
            // çam dalı iki yüzlü çizilince orman iki kat boyanır; tek yüzle fark seçilmiyor
            if (cam && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.shadowSide = THREE.DoubleSide; mat.needsUpdate = true }
            const im = new THREE.InstancedMesh(pc.g, mat, liste.length)
            liste.forEach(({ b, x, z, o: olcek }, i) => {
              const d = t.don * olcek, ex = f[b + 3] * t.yer, ez = f[b + 11] * t.yer
              // çam dibiyle çizilen yüzeye oturur; taşınan bitki eski yerindeki zemine göre payını korur
              const dik = f[b + 5] * d, y = dip ? (ayakYuzeyi(yuzey, x, z, dip.r * dik) ?? yuzey(x, z)!) - (dip.y + GOMME) * dik : f[b + 7] * t.yer + (x === ex && z === ez ? kabarti(har, x, z) : yukseklik(har.yukseklik, x, z) - yukseklik({ ...har.yukseklik, h: har.yukseklik.ham ?? har.yukseklik.h }, ex, ez))
              m4.set(f[b] * d, f[b + 1] * d, f[b + 2] * d, x, f[b + 4] * d, f[b + 5] * d, f[b + 6] * d, y, f[b + 8] * d, f[b + 9] * d, f[b + 10] * d, z, 0, 0, 0, 1)
              m4.multiply(pc.lm)
              im.setMatrixAt(i, m4)
            })
            im.instanceMatrix.needsUpdate = true
            im.computeBoundingSphere()
            im.castShadow = cam && sv === 'yakin'
            im.receiveShadow = !cam && !((mat as THREE.MeshStandardMaterial).alphaTest > 0)
            if (!im.castShadow) golgesiz(im)
            im.userData.cim = ot
            im.userData.seviye = sabit || Object.keys(seviye).length === 1 ? 'tek' : sv
            // seviyenin geçerli olduğu mesafe aralığı (bölge merkezine)
            const y = cam ? 30 : ayar.kalite.cimYakin
            im.userData.ara = sv === 'yakin' ? [0, y] : sv === 'uzak' ? [y, cam ? Infinity : y + 9] : [y + 9, Infinity]
            im.matrixAutoUpdate = false
            grup.add(im)
          }
        }
      }
    }
    // çamların arasına karışan geniş yapraklılar (öğrencinin ağaçlarıyla aynı kit)
    const q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), yer = new THREE.Vector3(), boy = new THREE.Vector3()
    ;['A_sogut', 'A_dev_agac'].forEach((ad, tur) => {
      const kalip = agacKiti.scene.getObjectByName(ad)
      if (!kalip) return
      const dilim: Record<number, OrmanAgaci[]> = {}
      for (const a of ormanAgaci) if (a.tur === tur) (dilim[Math.floor((Math.atan2(a.z, a.x) / Math.PI + 1) * 1.999)] ??= []).push(a)
      const parcalar = parcalariAl(kalip), dip = dipBul(parcalar)
      for (const pc of parcalar) {
        const mat = pc.m.clone()
        mat.userData = {}
        malzemeDuzelt(mat, opt)
        for (const liste of Object.values(dilim)) {
          const im = new THREE.InstancedMesh(pc.g, mat, liste.length)
          liste.forEach((a, i) => im.setMatrixAt(i, m4.compose(yer.set(a.x, (ayakYuzeyi(yuzey, a.x, a.z, dip.r * a.o) ?? yuzey(a.x, a.z) ?? 0) - (dip.y + GOMME) * a.o, a.z), q.setFromAxisAngle(Y, a.yon), boy.setScalar(a.o)).multiply(pc.lm)))
          im.computeBoundingSphere()
          im.castShadow = im.receiveShadow = false
          golgesiz(im)
          im.userData.seviye = 'tek'; im.userData.ara = [0, Infinity]
          im.matrixAutoUpdate = false
          grup.add(im)
        }
      }
    })
    return grup
  }, [bahce, kit, agacKiti, har, ornekler, ayar, opt])
  useEffect(() => () => { for (const im of orneklerGrubu.children as THREE.InstancedMesh[]) im.dispose() }, [orneklerGrubu])

  // örnek parçaları: yakında tam, uzakta sade model; çim belli mesafeden sonra hiç çizilmez
  const sayac = useRef(0)
  useFrame(({ camera }) => {
    if (sayac.current++ % 8) return
    for (const im of orneklerGrubu.children as THREE.InstancedMesh[]) {
      const bs = im.boundingSphere
      if (!bs) continue
      const d = bs.center.distanceTo(camera.position)
      const [az, cok] = im.userData.ara as [number, number]
      im.visible = (im.userData.seviye === 'tek' || (d >= az && d < cok)) && !(im.userData.cim && d - bs.radius > ayar.kalite.cimSinir)
    }
  })

  return (
    <>
      <primitive object={bahce.scene} />
      <primitive object={orneklerGrubu} />
      <Cimen har={har} kalite={ayar.kalite} zemin={bahce.scene.userData.zemin} golde={golde} />
    </>
  )
}

/* ---------------- çarpışma ---------------- */
function Carpisma({ har }: { har: Harita }) {
  const geo = useMemo(() => carpismaGeometrisi(har), [har])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    // bvhecctrl görünmez (visible=false) collider'ı yok sayar; görünmezliği malzeme sağlar
    <StaticCollider>
      <mesh geometry={geo}>
        <meshBasicMaterial visible={false} />
      </mesh>
    </StaticCollider>
  )
}

/* ---------------- kova ---------------- */
function kovaYap() {
  const g = new THREE.Group()
  const demir = new THREE.MeshStandardMaterial({ color: '#7d8186', roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide })
  const govde = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.085, 0), new THREE.Vector2(0.11, 0.17), new THREE.Vector2(0.115, 0.175)], 20), demir)
  const kulp = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.007, 6, 20, Math.PI), demir)
  kulp.position.y = 0.17
  const su = new THREE.Mesh(new THREE.CircleGeometry(0.104, 20), new THREE.MeshStandardMaterial({ color: '#3b8db0', roughness: 0.15, metalness: 0.1 }))
  su.rotation.x = -Math.PI / 2
  su.position.y = 0.15
  su.name = 'su'
  g.add(govde, kulp, su)
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
  g.visible = false
  return g
}

/* ---------------- karakter modeli ---------------- */
function KarakterModeli({ id, kovaRef, etkilesimRef, golgeCanli, azHareket }: {
  azHareket: boolean
  golgeCanli: boolean
const KOYLU_OLCEK = 1.42
const _el = new THREE.Quaternion(), _govde = new THREE.Quaternion()
  id: KarakterId
  kovaRef: React.RefObject<THREE.Group | null>
  etkilesimRef: React.RefObject<(() => void) | null>
}) {
  const [kaynak, ...hareketler] = useGLTF(karakterDosyalari(id))
  const durum = useAnimationStore((s) => s.animationStatus)

  const { sahne, mixer, akt, kap, bas } = useMemo(() => {
    const sahne = iskeletKopyala(kaynak.scene) as THREE.Group
    sahne.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      if (/Quiver/.test(m.name)) { m.visible = false; return }
      m.castShadow = golgeCanli
      m.receiveShadow = true
      m.frustumCulled = false
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      mats.forEach((x) => { const s = x as THREE.MeshStandardMaterial; s.roughness = 0.85; s.metalness = 0; kenarIsigi(s) })
    })
    const kap = sahne.getObjectByName('SulamaKabi') as THREE.Mesh | undefined
    if (kap) sahne.scale.setScalar(KOYLU_OLCEK)
    else {
      const kutu = new THREE.Box3().setFromObject(sahne)
      sahne.scale.setScalar(1.5 / (kutu.max.y - kutu.min.y))
    }
    const mixer = new THREE.AnimationMixer(sahne)
    const klipler = hareketler.flatMap((h) => h.animations)
    const akt: Record<string, THREE.AnimationAction> = {}
    for (const [ad, kn] of [['bekle', 'Idle_A'], ['yuru', 'Walking_A'], ['kos', 'Running_A'], ['zipla', 'Jump_Idle'], ['etkilesim', 'Interact'], ['dok', 'Water']] as const) {
      const c = klipler.find((k) => k.name === kn)
      if (!c) continue
      const a = mixer.clipAction(c)
      a.play()
      a.setEffectiveWeight(ad === 'bekle' ? 1 : 0)
      akt[ad] = a
    }
    for (const a of [akt.etkilesim, akt.dok]) if (a) { a.setLoop(THREE.LoopOnce, 1); a.stop() }
    return { sahne, mixer, akt, kap, bas: sahne.getObjectByName('head') }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hareket dosyaları kaynakla birlikte değişir
  }, [kaynak, golgeCanli])

  // kova sağ ele
  useEffect(() => {
    const kova = kovaRef.current
    if (!kova) return
    let el: THREE.Object3D | null = null
    sahne.traverse((o) => { if (!el && /^handslot\.?r$/.test(o.name)) el = o })
    if (!el) return
    if (kap) {
      // bu karakterlerin kendi sulama kabı var: kova görünmez, yalnız suyun çıktığı ağzı gösterir
      const P = (kap.geometry as THREE.BufferGeometry).attributes.position
      let u = 0
      for (let i = 1; i < P.count; i++) if (P.getZ(i) > P.getZ(u)) u = i
      kap.add(kova)
      kova.scale.setScalar(1e-4)
      kova.position.fromBufferAttribute(P, u)
      return () => { kap.remove(kova) }
    }
    const kemik = el as THREE.Object3D
    kemik.add(kova)
    sahne.updateMatrixWorld(true)
    const ws = new THREE.Vector3()
    kemik.getWorldScale(ws)
    kova.scale.setScalar(1 / ws.x)
    kova.position.set(0, -0.19 / ws.x, 0)
    return () => { kemik.remove(kova) }
  }, [sahne, kap, kovaRef])

  useEffect(() => {
    etkilesimRef.current = () => {
      const e = akt.etkilesim
      if (!e) return
      e.reset()
      e.setEffectiveWeight(1)
      e.fadeIn(0.15).play()
      window.setTimeout(() => e.fadeOut(0.35), 1100)
    }
  }, [akt, etkilesimRef])

  const doker = useRef(false)
  const agirlik = useRef({ bekle: 1, yuru: 0, kos: 0, zipla: 0 })
  const beden = useRef({ hiz: 0, yon: oyuncuKonum.yon, egim: 0, yatis: 0, bas: 0, dur: 0 })
  useFrame((_, dt) => {
    const hedef = { bekle: 0, yuru: 0, kos: 0, zipla: 0 }
    // adımlar gerçek hızı izler: kalkarken ve dururken ayak kaymaz
    const B = beden.current, h = oyuncuKonum.hiz, d60 = Math.min(0.05, dt)
    if (durum.startsWith('JUMP')) hedef.zipla = 1
    else {
      hedef.kos = THREE.MathUtils.smoothstep(h, YURUME * 1.08, KOSMA * 0.85)
      hedef.yuru = THREE.MathUtils.smoothstep(h, 0.15, 1.3) * (1 - hedef.kos)
      hedef.bekle = 1 - hedef.yuru - hedef.kos
    }
    akt.yuru?.setEffectiveTimeScale(THREE.MathUtils.clamp(h / YURUME, 0.6, 1.3))
    akt.kos?.setEffectiveTimeScale(THREE.MathUtils.clamp(h / KOSMA, 0.8, 1.05))
    // su dökerken kolu uzanmış halde durur, bırakınca iner
    const s = useBahce.getState().sahne, dok = s?.tur === 'sula' && s.asama !== 'yeser', e = akt.dok ?? akt.etkilesim
    if (e && dok !== doker.current) {
      doker.current = dok
      if (dok) { e.reset(); e.setEffectiveWeight(1); e.fadeIn(0.15).play() } else { e.paused = false; e.fadeOut(0.35) }
    }
    if (e && dok && e.time > e.getClip().duration * 0.45) e.paused = true
    const k = 1 - Math.exp(-dt * 11)
    for (const ad of ['bekle', 'yuru', 'kos', 'zipla'] as const) {
      agirlik.current[ad] += (hedef[ad] - agirlik.current[ad]) * k
      // sulama kabını iki eliyle eğerken duruş ona bırakılır
      akt[ad]?.setEffectiveWeight(agirlik.current[ad] * (akt.dok?.isRunning() || akt.dok?.paused ? 1 - akt.dok.getEffectiveWeight() : 1))
    }
    mixer.update(d60)
    // kalkarken öne, dururken geriye, dönerken içe yatar
    const y = 1 - Math.exp(-d60 * 9), donus = sar(oyuncuKonum.yon - B.yon) / Math.max(d60, 1e-3), ivme = (h - B.hiz) / Math.max(d60, 1e-3)
    B.hiz = h; B.yon = oyuncuKonum.yon
    if (kap) {
      kap.visible = !!kovaRef.current?.visible
      // taşırken dik durur, ağzı öne bakar; dökerken eğimi hareketin kendisi verir
      if (kap.visible && !dok) kap.quaternion.copy(kap.parent!.getWorldQuaternion(_el).invert()).multiply(sahne.getWorldQuaternion(_govde))
    }
    B.egim += ((azHareket ? 0 : THREE.MathUtils.clamp(ivme * 0.014, -0.13, 0.13) + 0.05 * hedef.kos) - B.egim) * y
    B.yatis += ((azHareket ? 0 : THREE.MathUtils.clamp(donus * h * 0.006, -0.15, 0.15)) - B.yatis) * y
    sahne.rotation.set(B.egim, 0, -B.yatis)
    // dururken yakınındaki şeye bakar; bakacak bir şey yoksa arada çevresine göz atar
    B.dur = h > 0.3 ? 0 : B.dur + d60
    const st = useBahce.getState(), p = st.sahne || st.secimAcik || B.dur < 0.4 ? null : bakilacak(st.secim)
    let aci = 0
    if (p) { aci = sar(Math.atan2(p[0] - oyuncuKonum.x, p[1] - oyuncuKonum.z) - oyuncuKonum.yon); aci = Math.abs(aci) > 2 ? 0 : THREE.MathUtils.clamp(aci, -0.95, 0.95) }
    else if (B.dur > 4 && !azHareket && !st.secimAcik) { const f = (B.dur - 4) % 9; aci = f < 1.9 ? 0.6 * Math.sin((f / 1.9) * Math.PI) : f > 3.4 && f < 5.2 ? -0.5 * Math.sin(((f - 3.4) / 1.8) * Math.PI) : 0 }
    B.bas += (aci - B.bas) * (1 - Math.exp(-d60 * 5))
    bas?.rotateY(B.bas)
  })

  return <primitive object={sahne} position={[0, -AYAK, 0]} />
}

/** Karakterin başını çevireceği nokta. */
const bakilacak = (s: Secim): [number, number] | null => (!s ? null
  : s.tur === 'agac' || s.tur === 'yer' ? s.v.p : s.tur === 'cukur' || s.tur === 'sus' ? [s.v.x, s.v.z]
    : s.tur === 'surpriz' ? [surprizKonum.x, surprizKonum.z] : s.v.kilitli ? s.v.kapi : null)

/* ---------------- yakındaki şey (kart için) ---------------- */
function yakinBul(har: Harita, x: number, z: number): Secim {
  let en: Secim = null, ed = 1e9
  const sp = useBahce.getState().surpriz
  if (sp && surprizKonum.var && Math.hypot(surprizKonum.x - x, surprizKonum.z - z) < 2.2) return { tur: 'surpriz', v: sp }
  for (const a of har.agac) { const d = Math.hypot(a.p[0] - x, a.p[1] - z); if (d < 2.4 && d < ed) { ed = d; en = { tur: 'agac', v: a } } }
  if (en) return en
  for (const c of cukurlar.liste) { const d = Math.hypot(c.x - x, c.z - z); if (d < 1.5 && d < ed) { ed = d; en = { tur: 'cukur', v: c } } }
  if (en) return en
  for (const s of useBahce.getState().dikili) { if (s.tur !== 'sus') continue; const d = Math.hypot(s.x - x, s.z - z); if (d < 1.2 && d < ed) { ed = d; en = { tur: 'sus', v: s } } }
  if (en) return en
  for (const y of har.yer) { const d = Math.hypot(y.p[0] - x, y.p[1] - z); if (d < y.r && d < ed) { ed = d; en = { tur: 'yer', v: y } } }
  if (en) return en
  for (const a of har.adacik) {
    if (a.kilitli) { if (Math.hypot(a.kapi[0] - x, a.kapi[1] - z) < 2.6) return { tur: 'ada', v: a } }
    else if (icinde(x, z, a.sinir)) return { tur: 'ada', v: a }
  }
  return null
}
const secimAnahtari = (s: Secim) => (s ? s.tur + (s.tur === 'agac' ? s.v.obj + s.v.evre + s.v.p.join() : s.tur === 'sus' ? s.v.id + s.v.x + s.v.z : s.tur === 'surpriz' ? s.v.tur + s.v.alinabilir : s.tur === 'cukur' ? uniteKimligi(s.v.unite) + s.v.x : s.v.id) : '')

/* ---------------- sulama efekti ---------------- */
const KURU = new THREE.Color('#b8955a'), TAZE = new THREE.Color('#6fae4c'), KTOP = new THREE.Color('#6e5036'), TTOP = new THREE.Color('#4e3624')

/** Kovadan ağacın dibine süzülen suyun havada kaldığı süre (sn) ve ağırlığı. */
const SU_UCUS = 0.55, SU_AGIRLIK = 9.8
const SU_RENK = ['#9fdcf2', '#c9effa', '#7cc8e8'], SEVINC_RENK = ['#ffe08a', '#fff3c4', '#c8f09a']
const _kova = new THREE.Vector3()

function SulamaEfekti({ har, kovaRef, azHareket }: { har: Harita; kovaRef: React.RefObject<THREE.Group | null>; azHareket: boolean }) {
  const islak = useMemo(() => {
    const m = lekeYap(0.95)
    m.visible = false
    ;(m.material as THREE.MeshBasicMaterial).color.set('#2a180c')
    return m
  }, [])
  useEffect(() => () => suAkisi(null), [])
  const hal = useRef({ canlandi: false, suyor: false, damla: 0 })

  useFrame((_, dtHam) => {
    const dt = Math.min(0.05, dtHam), h = hal.current
    useBahce.getState().sahneIlerle(dt)
    const { sahne, sulama } = useBahce.getState()
    const kova = kovaRef.current
    const suYuzey = kova?.getObjectByName('su')
    const S = sahne?.tur === 'sula' ? sahne : null
    const akiyor = S !== null && S.asama !== 'yeser' && S.t > 0.25
    // kova dökerken eğilir, bırakınca doğrulur
    if (kova) kova.rotation.z += ((S && S.asama !== 'yeser' ? -0.9 : 0) - kova.rotation.z) * Math.min(1, dt * 9)
    suAkisi(akiyor ? sulama?.dolum ?? 1 : null)
    const im = islak.material as THREE.MeshBasicMaterial
    if (!S) {
      h.suyor = false
      im.opacity = Math.max(0, im.opacity - dt * 0.5)
      islak.visible = im.opacity > 0.01 && islak.visible
      return
    }
    if (!h.suyor) Object.assign(h, { suyor: true, canlandi: false, damla: 0 })
    const a = S.agac, dolum = S.asama === 'yeser' ? 1 : sulama?.dolum ?? 0
    const yerY = yukseklik(har.yukseklik, a.p[0], a.p[1])
    // toprak ıslandıkça koyulaşır
    islak.visible = true
    islak.position.set(a.p[0], yerY + 0.03, a.p[1])
    islak.scale.setScalar(0.45 + 0.55 * dolum)
    im.opacity = Math.min(0.95, 0.35 + dolum)
    // su: kovanın ağzından dibe kavis çizer, değdiği yerde küçük bir taç sıçratır
    if (akiyor && !azHareket) {
      h.damla -= dt
      while (h.damla <= 0) {
        h.damla += 0.045
        if (kova?.visible) { kova.getWorldPosition(_kova); if (kova.scale.x > 0.01) _kova.y += 0.12 } else _kova.set(a.p[0], yerY + 1, a.p[1])
        const aci = Math.random() * Math.PI * 2, r = 0.1 + Math.random() * 0.24, tx = a.p[0] + Math.cos(aci) * r, tz = a.p[1] + Math.sin(aci) * r
        savur({ tur: 'damla', x: _kova.x, y: _kova.y, z: _kova.z, adet: 2, yaricap: 0.035, renkler: SU_RENK, boy: 0.085, omur: SU_UCUS, agirlik: SU_AGIRLIK, yayil: 0.04, hiz: [(tx - _kova.x) / SU_UCUS, (yerY + 0.05 - _kova.y) / SU_UCUS + 0.5 * SU_AGIRLIK * SU_UCUS, (tz - _kova.z) / SU_UCUS] })
        savur({ tur: 'damla', x: tx, y: yerY + 0.05, z: tz, adet: 2, yaricap: 0.05, renkler: SU_RENK, boy: 0.05, omur: 0.32, agirlik: 7, disari: 0.75, yukari: 1.5, gec: SU_UCUS * 0.9 })
      }
    }
    if (suYuzey) { suYuzey.visible = dolum < 1; suYuzey.position.y = 0.15 - 0.12 * dolum; suYuzey.scale.setScalar(1 - 0.18 * dolum) }
    // dökerken yapraklar kıpırdanır gibi hafifçe canlanır, doyunca asıl rengine döner
    const k = S.asama === 'yeser' ? Math.min(1, S.t / 1.7) : 0, e = 0.35 * dolum + 0.65 * k * k * (3 - 2 * k)
    if (a.obj === 'SusamisAgac') {
      for (const m of kuruAgac.yaprak) m.color.copy(KURU).lerp(TAZE, e)
      kuruAgac.zemin?.color.copy(KTOP).lerp(TTOP, e)
      kuruAgac.obj?.scale.setScalar(1 + 0.06 * Math.sin(k * Math.PI))
    } else {
      // dikili ağaç: yapraklar solgundan türün kendi rengine döner
      for (const y of solgunYapraklar.get(a) ?? []) y.m.color.copy(SOLGUN).lerp(y.asil, e)
      for (const b of S.digerleri) for (const y of solgunYapraklar.get(b) ?? []) y.m.color.copy(SOLGUN).lerp(y.asil, k)
    }
    if (S.asama === 'yeser' && !h.canlandi) {
      h.canlandi = true
      sevincSesi()
      // can dipten tepeye yürür: yerde su halkası, gövdeyi saran ışık, tepeden taze yaprak
      for (const [n, b] of [a, ...S.digerleri.slice(0, 5)].entries()) {
        const [x, z] = b.p, y = yukseklik(har.yukseklik, x, z), gec = n * 0.18
        dalgaAc({ x, z, yaricap: n ? 1.7 : 2.6, renk: '#8fdcf5', sure: 1.3, gec })
        savur({ tur: 'sarmal', x, y: y + 0.1, z, adet: n ? 10 : 26, yaricap: 0.8, yukari: 2.9, renkler: SEVINC_RENK, boy: 0.2, omur: 1.5, gec, yayil: 0.7 })
      }
      patlat({ x: a.p[0], y: yerY + 2.3, z: a.p[1], adet: 26, yaricap: 0.8, guc: 1, renkler: ['#7cc35a', '#b5e08c', '#9ad46f'] })
    }
  })
  return <primitive object={islak} />
}

/* ---------------- etiketler ---------------- */
const _iz = new THREE.Vector3()
function Etiketler({ har, oyuncuRef }: { har: Harita; oyuncuRef: React.RefObject<BVHEcctrlApi | null> }) {
  const surum = useBahce((s) => s.surum)
  const liste = useMemo(() => {
    const l: { id: string; x: number; z: number; y: number; metin: string; kilitli: boolean; renk: string; susuz: boolean; yon: number | null }[] = har.adacik.map((a) => ({ id: a.id, x: a.kapi[0], z: a.kapi[1], y: 1.9, metin: a.ad, kilitli: a.kilitli, renk: DERS_RENK[a.ad] ?? '#2A5A3B', susuz: false, yon: kapiYonu(a) }))
    for (const a of har.agac) if (a.evre === 'susuz') l.push({ id: 'susuz-' + a.obj, x: a.p[0], z: a.p[1], y: 3.1, metin: 'Susadı', kilitli: false, renk: '#2f6f8f', susuz: true, yon: null })
    return l
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [har, surum])
  const refler = useRef<Record<string, HTMLDivElement | null>>({})
  useFrame(({ camera, size }) => {
    const p = oyuncuRef.current?.group?.position
    if (!p) return
    const { secimAcik: secimVar, fotoAcik } = useBahce.getState()
    const secimAcik = secimVar || fotoAcik
    const menzil = 16 + Math.max(0, kamera.zoomH) * 30
    for (const e of liste) {
      const el = refler.current[e.id]
      if (!el) continue
      const d = Math.hypot(e.x - p.x, e.z - p.z)
      // sol üstteki harita ve bakiyenin, sağdaki düğmelerin altına giren tabela gizlenir
      _iz.set(e.x, yukseklik(har.yukseklik, e.x, e.z) + e.y, e.z).project(camera)
      const ex = ((_iz.x + 1) / 2) * size.width, ey = ((1 - _iz.y) / 2) * size.height
      const ortulu = secimAcik || (ex < 420 && ey < 165 + NAV_H) || (ex > size.width - 120 && ey < 225 + NAV_H) || ey < NAV_H + 10
      // adı tabelada okunuyorsa ikinci kez yazılmaz
      const kx = camera.position.x - e.x, kz = camera.position.z - e.z, ku = Math.hypot(kx, kz)
      const okunur = e.yon !== null && ku < 21 && camera.position.y < 0.7 * ku + 3 && Math.abs(Math.sin(e.yon) * kx + Math.cos(e.yon) * kz) / (ku || 1) > 0.5
      el.style.opacity = ortulu || okunur ? '0' : String(Math.max(0, Math.min(1, (menzil - d) / 4)))
    }
  })
  return (
    <>
      {liste.map((e) => (
        <Html key={e.id} position={[e.x, yukseklik(har.yukseklik, e.x, e.z) + e.y, e.z]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={(el) => { refler.current[e.id] = el }} className={'bo-etiket' + (e.susuz ? ' bo-etiket-susuz' : '') + (e.kilitli ? ' kilitli' : '')} style={{ backgroundColor: e.renk }}>
            {e.kilitli && <Lock size={12} strokeWidth={3.5} aria-label="Kilitli" />}{e.metin}
          </div>
        </Html>
      ))}
    </>
  )
}

/* ---------------- anlar: kilit açılması, evre geçişi ---------------- */
/** Sıradaki anı oynatır: kamera oraya gider → animasyon → sonraki. Bitince kamera oyuncuya döner. */
function AnYonetici({ azHareket }: { azHareket: boolean }) {
  const t = useRef(0)
  const once = useRef<{ zoom: number } | null>(null)
  useEffect(() => () => { kamera.odak = null }, [])
  useFrame(({ size }, dt) => {
    const d = useBahce.getState(), an = d.anlar[0]
    // giriş süzülmesi bitmeden an başlamaz
    if (!an || d.secimAcik || kamera.giris) {
      if (!an && once.current) { kamera.odak = null; kamera.zoomH = once.current.zoom; once.current = null }
      t.current = 0
      return
    }
    // hareket azaltma: kamera yerinde kalır, değişiklik ve yazısı gösterilir
    if (!azHareket) {
      once.current ??= { zoom: Math.max(-0.3, kamera.zoomH) }
      kamera.odak = { x: an.x, z: an.z }
      // büyürken önce sokulur, patlayınca geri çekilir: ağacın tamamı kadraja girer
      const sokul = an.tur === 'evre' && (d.anAsama === 'git' ? t.current > 0.9 : t.current < TOPLANMA)
      kamera.zoomH = an.tur === 'kilit' ? (size.width < size.height ? 0.3 : 0.12) : sokul ? -0.4 : an.tur === 'evre' ? -0.2 : -0.3
    }
    t.current += Math.min(0.05, dt)
    if (d.anAsama === 'git' && t.current > (azHareket ? 0.1 : 1.5)) { t.current = 0; d.anOynat(); if (an.tur === 'kilit') efekt('kilit'); if (an.tur !== 'evre') sevincSesi() }
    else if (d.anAsama === 'oynat' && t.current > (an.tur === 'kilit' ? 3.4 : an.tur === 'evre' ? 4.2 : 2.8)) { t.current = 0; d.anBitir() }
  })
  return null
}

/* ---------------- kamera ---------------- */
/** Kameranın içine girmemesi gereken yapılar: harita çokgeni + yaklaşık yükseklik (m). */
const YAPI_YUKSEKLIK: Record<string, number> = { 'Tohum Kulübesi': 4.8, Kuyu: 3.0, Kameriye: 3.4, 'Geyik totemi': 2.6 }

function yapilariHazirla(har: Harita) {
  return har.engel.cokgen
    .filter((c) => YAPI_YUKSEKLIK[c.ad])
    .map((c) => {
      const xs = c.n.map((p) => p[0]), zs = c.n.map((p) => p[1])
      return {
        n: c.n,
        ust: Math.min(...c.n.map(([x, z]) => yukseklik(har.yukseklik, x, z))) + YAPI_YUKSEKLIK[c.ad] + 0.3,
        kutu: [Math.min(...xs) - 0.4, Math.max(...xs) + 0.4, Math.min(...zs) - 0.4, Math.max(...zs) + 0.4] as const,
      }
    })
}

/**
 * Kamera çarpışması: hedeften kameraya giden doğru üzerinde bir yapının içine girilen ilk
 * noktayı bulur; kamera o noktanın biraz önüne çekilir. 4 çokgen × ~40 örnek: ucuz.
 * Dönüş: kameranın mesafesi için 0–1 oranı (1 = engel yok).
 */
function kameraEngeli(yapilar: ReturnType<typeof yapilariHazirla>, h: THREE.Vector3, cx: number, cy: number, cz: number): number {
  const dx = cx - h.x, dy = cy - h.y, dz = cz - h.z
  const L = Math.hypot(dx, dy, dz)
  if (L < 0.5) return 1
  const adim = Math.max(0.2, L / 60)
  for (let d = adim; d <= L; d += adim) {
    const t = d / L, x = h.x + dx * t, y = h.y + dy * t, z = h.z + dz * t
    for (const yp of yapilar) {
      if (x < yp.kutu[0] || x > yp.kutu[1] || z < yp.kutu[2] || z > yp.kutu[3] || y > yp.ust) continue
      if (icinde(x, z, yp.n)) return Math.max(0.05, (d - 0.35) / L)
    }
  }
  return 1
}

const _ayak = new THREE.Vector3(), _hedef = new THREE.Vector3(), _bak = new THREE.Vector3(), _e = new THREE.Euler()

/** Oyuna ilk girişte kamera yukarıdan, hafifçe dönerek süzülür; oturumda bir kez. */
let girisOynadi = false
/** Girişte bakışın yukarı kalktığı açı: karakterin ayakları ekranın alt yüzde onuna iner. */
const GIRIS_KADRAJ = 0.18
const GIRIS_ZOOM = 0.55, GIRIS_ACI = 0.85
/** Kare hızından bağımsız yaklaşma payı: kare atlansa da kamera aynı yolu aynı sürede alır. */
const yaklas = (dt: number, hiz: number) => 1 - Math.exp(-hiz * dt)

function KameraTakip({ har, oyuncuRef, kalite, hareketAz }: { hareketAz: boolean; har: Harita; oyuncuRef: React.RefObject<BVHEcctrlApi | null>; kalite: KademeAyari }) {
  const giris = useRef(!girisOynadi && !hareketAz ? { zoom: kamera.zoomH, t: 0 } : null)
  const ic = useRef({ zoom: giris.current ? GIRIS_ZOOM : kamera.zoomH, yaw: kamera.yawH + (giris.current ? GIRIS_ACI : 0), pos: null as THREE.Vector3 | null, odak: new THREE.Vector3(), odakK: 0, kayma: 0, egim: 0, hiz: 0, kadraj: 1, basladi: false })
  // giriş herhangi bir dokunuş, tuş ya da tekerlekle geçilir
  useEffect(() => {
    if (!giris.current) return
    kamera.giris = true
    const gec = () => { kamera.giris = false }
    for (const o of ['pointerdown', 'keydown', 'wheel'] as const) window.addEventListener(o, gec, { passive: true })
    return () => { kamera.giris = false; for (const o of ['pointerdown', 'keydown', 'wheel'] as const) window.removeEventListener(o, gec) }
  }, [])
  const yapilar = useMemo(() => yapilariHazirla(har), [har])
  const isik = useRef<THREE.DirectionalLight>(null)
  const golgeSayac = useRef(0)
  const golgeHal = useRef({ merkez: new THREE.Vector3(1e9, 0, 0), yon: new THREE.Vector3(), gs: 0 })
  // bahçede bir şey değişince (dikildi, büyüdü, çit indi) durağan gölge birkaç saniye tazelenir
  useEffect(() => { golgeTazele(6); return useBahce.subscribe((a, b) => { if (a.dikili !== b.dikili || a.surum !== b.surum || a.anlar !== b.anlar || a.anAsama !== b.anAsama || a.acikUniteler !== b.acikUniteler || a.surpriz !== b.surpriz) golgeTazele(4) }) }, [])
  const { scene } = useThree()
  useEffect(() => {
    const l = isik.current
    if (!l) return
    scene.add(l.target)
    return () => { scene.remove(l.target) }
  }, [scene])

  useFrame(({ size, camera }, dtHam) => {
    const dt = Math.min(0.05, dtHam)
    const api = oyuncuRef.current
    const g = api?.group, model = api?.model
    if (!g) return
    const cam = camera as THREE.PerspectiveCamera
    const { secimAcik, sahne } = useBahce.getState()
    const yon = model ? _e.setFromQuaternion(model.quaternion, 'YXZ').y : Math.PI
    const hiz = Math.hypot(g.userData.vx ?? 0, g.userData.vz ?? 0)
    // karakter seçimi: kamera önden bakar
    if (secimAcik) {
      if (kamera.oncekiZoom === null) kamera.oncekiZoom = kamera.zoomH
      kamera.zoomH = -0.52
      kamera.yawH = yon
    } else if (kamera.oncekiZoom !== null) {
      kamera.zoomH = Math.max(-0.3, kamera.oncekiZoom)
      kamera.yawH = yon + Math.PI
      kamera.oncekiZoom = null
    }
    const s = ic.current
    const gr = giris.current
    if (gr) {
      gr.t += dt
      const o = yumusakGecis(gr.t / GIRIS_SURESI)
      s.zoom = GIRIS_ZOOM + (kamera.zoomH - GIRIS_ZOOM) * o
      s.yaw = kamera.yawH + GIRIS_ACI * (1 - o)
      // öğrenci dokunur, yakınlaştırır ya da yürürse süzülme beklemeden biter; kalan yol hızlıca kapanır
      if (gr.t >= GIRIS_SURESI || !kamera.giris || gr.zoom !== kamera.zoomH || oyuncuKonum.hiz > 0.5 || secimAcik) { giris.current = null; kamera.giris = false; girisOynadi = true }
    } else s.zoom += (kamera.zoomH - s.zoom) * yaklas(dt, kamera.odak ? 3 : 5.5)
    const yz = Math.max(0, s.zoom), gz = Math.max(0, -s.zoom)
    // kamera karakteri izliyorsa, göz hizasında dokunarak yürürken arkasına döner (tuş ve çubukta: yon.ts)
    if (kameraAyari.izler && gz > 0.55 && hiz > 0.3 && !secimAcik && yuruyus.suruyor) {
      let f = yon + Math.PI - kamera.yawH
      f = Math.atan2(Math.sin(f), Math.cos(f))
      kamera.yawH += f * Math.min(1, dt * 3 * gz)
    }
    { let f = kamera.yawH - s.yaw; f = Math.atan2(Math.sin(f), Math.cos(f)); if (!giris.current) s.yaw += f * yaklas(dt, 6.5) }
    const ayak = _ayak.set(g.position.x, g.position.y - AYAK, g.position.z)
    // an oynarken izlenen nokta oyuncudan odağa (ve anlar arasında odaktan odağa) yumuşak kayar
    const od = kamera.odak
    if (od) {
      _bak.set(od.x, yukseklik(har.yukseklik, od.x, od.z), od.z)
      if (s.odakK < 0.02) s.odak.copy(_bak)
      else s.odak.lerp(_bak, Math.min(1, dt * 2.6))
    }
    s.odakK += ((od ? 1 : 0) - s.odakK) * Math.min(1, dt * 2.6)
    if (s.odakK > 0.001) ayak.lerp(s.odak, s.odakK)
    const ss = gz * gz * (3 - 2 * gz)
    // takipte kamera alçaktır: ufuk ve gök kadraja girer, karakter alt üçte durur. Uzaklaştıkça tepeye çıkar.
    const mes = (9.6 + yz * 41.4) * (1 - ss) + 0.05 * ss
    const tepe = Math.min(1, yz * 2.2)
    const duz = (0.45 + tepe * 0.41 + yz * 0.44) * (1 - ss) + 0.1 * ss
    let pit = duz + s.egim, uzun = mes
    const mrk = yz * yz
    _hedef.set(ayak.x * (1 - mrk), ayak.y + (1.5 - 0.7 * tepe) * (1 - yz) * (1 - ss) + 1.22 * ss, ayak.z * (1 - mrk) + yz * 3.5)
    // arkada yapı varsa (kulübenin kapısı) kamera yakına girmek yerine çatının üstünden bakar
    if (ss < 0.5) {
      const ax = Math.sin(s.yaw) * Math.cos(duz) * mes, az = Math.cos(s.yaw) * Math.cos(duz) * mes
      const kapali = kameraEngeli(yapilar, _hedef, _hedef.x + ax, _hedef.y + Math.sin(duz) * mes, _hedef.z + az) < 0.9
      s.egim += ((kapali ? Math.max(0, 1.24 - duz) : 0) - s.egim) * Math.min(1, dt * 3.5)
    } else s.egim = 0
    const fx = -Math.sin(s.yaw) * Math.cos(pit), fy = -Math.sin(pit), fz = -Math.cos(s.yaw) * Math.cos(pit)
    if (ss > 0.01) { _hedef.x += Math.sin(yon) * 0.18 * ss; _hedef.z += Math.cos(yon) * 0.18 * ss }
    // kamera çitin ve ormanın içine girmez: kıyıya gelince geri gitmek yerine yükselip yukarıdan bakar
    if (ss < 0.5) {
      const izin = kameraIzni(_hedef.x, _hedef.z, Math.sin(s.yaw), Math.cos(s.yaw), Math.cos(pit) * mes)
      pit = Math.max(pit, Math.min(1.12, Math.acos(Math.min(1, izin / mes))))
    const fx = -Math.sin(s.yaw) * Math.cos(pit), fy = -Math.sin(pit), fz = -Math.cos(s.yaw) * Math.cos(pit)
    // başlangıç karesi: karakter altta, yol ve kulübe üstünde durur; ilk adımda bakış olağan yerine iner
    if (Math.hypot(g.position.x - GIRIS.x, g.position.z - GIRIS.z) > 0.5) s.basladi = true
    s.kadraj += ((s.basladi || od || secimAcik ? 0 : 1) - s.kadraj) * yaklas(dt, 1.8)
    const bp = pit - GIRIS_KADRAJ * s.kadraj * (1 - ss) * (1 - yz)
    if (ss > 0.01) { _hedef.x += Math.sin(yon) * 0.18 * ss; _hedef.z += Math.cos(yon) * 0.18 * ss }
      uzun = Math.min(mes, Math.max(4, izin / Math.cos(pit)))
    }
    let cx = _hedef.x - fx * uzun, cz = _hedef.z - fz * uzun
    let cy = Math.max(_hedef.y - fy * uzun, yukseklik(har.yukseklik, cx, cz) + (ss > 0.5 ? 1.2 : 0.8))
    // yapı arada kalırsa kamera öne çekilir (içeri girmeye karşı hızlı, geri açılırken yumuşak)
    const oran = ss > 0.5 ? 1 : kameraEngeli(yapilar, _hedef, cx, cy, cz)
    if (oran < 1) { cx = _hedef.x + (cx - _hedef.x) * oran; cy = _hedef.y + (cy - _hedef.y) * oran; cz = _hedef.z + (cz - _hedef.z) * oran }
    if (!s.pos) s.pos = new THREE.Vector3(cx, cy, cz)
    // girişte yol zaten yumuşaktır, kamera ona gecikmeden uyar
    s.pos.lerp(_bak.set(cx, cy, cz), gr ? 1 : yaklas(dt, oran < 1 ? 14 : 7.5 + ss * 10))
    cam.position.copy(s.pos)
    cam.lookAt(_bak.set(s.pos.x + fx, s.pos.y + fy, s.pos.z + fz))
    // koşarken görüş hafifçe açılır
    s.hiz += ((hareketAz ? 0 : Math.min(1, Math.max(0, hiz - 3.4) / 2.4)) - s.hiz) * Math.min(1, dt * 3)
    cam.fov = (yz > 0 ? 45 - yz * 9 : 45 + ss * 17) + s.hiz * 5
    // karakter seçerken alt panel yüzü kapatmasın: görüntü yukarı kayar
    s.kayma += ((secimAcik ? 0.2 : sahne?.tur === 'dik' ? 0.14 : 0) - s.kayma) * Math.min(1, dt * 5)
    if (s.kayma > 0.002) cam.setViewOffset(size.width, size.height, 0, size.height * s.kayma, size.width, size.height)
    else if (cam.view?.enabled) cam.clearViewOffset()
    cam.updateProjectionMatrix()
    if (model) model.visible = mes > 1.1
    // kamerayla karakterin arasına giren dallar seyrelir
    cam.updateMatrixWorld()
    if (mes > 2 && yz < 0.3 && !od) ARADA.value.set(g.position.x, g.position.y, g.position.z).applyMatrix4(cam.matrixWorldInverse)
    else ARADA.value.set(0, 0, 0)
    // güneş gölgesi kamerayı izler
    const l = isik.current
    if (l) {
      const h = golgeHal.current, pay = kalite.golgeCanli ? 0 : 6
      // durağan gölge biraz geniş bir alan için çizilir; o alandan çıkılana dek aynı harita kullanılır
      const gs = kalite.golgeCanli ? 20 + yz * 16 : Math.ceil((20 + yz * 16) / 9) * 9 + pay
      l.shadow.autoUpdate = false
      golge.kalan = Math.max(0, golge.kalan - dt)
      const kaydi = h.merkez.distanceToSquared(_hedef) > pay * pay || h.gs !== gs || h.yon.distanceToSquared(ISIK.yon) > 1e-5
      if (kaydi || (golge.kalan > 0 && golgeSayac.current++ % kalite.golgeAra === 0) || (kalite.golgeCanli && golgeSayac.current++ % kalite.golgeAra === 0)) {
        l.shadow.needsUpdate = true
        h.merkez.copy(_hedef); h.yon.copy(ISIK.yon); h.gs = gs
      }
      const sc = l.shadow.camera
      if (sc.right !== gs) { sc.left = -gs; sc.right = gs; sc.top = gs; sc.bottom = -gs; sc.updateProjectionMatrix() }
      l.position.copy(h.merkez).addScaledVector(h.yon, 70)
      l.target.position.copy(h.merkez)
      l.color.copy(ISIK.gunes)
      l.intensity = ISIK.guc
    }
  })

  return (
    <directionalLight
      ref={isik}
      color="#fff1dc"
      intensity={2.2}
      castShadow
      shadow-mapSize={[kalite.golge, kalite.golge]}
      shadow-bias={-0.0006}
      shadow-normalBias={0.04}
      shadow-radius={kalite.golgeYumusak}
      // yarıçapın iki katı örnek yeter; fazlası aynı pikseli yeniden okur
      shadow-blurSamples={Math.max(8, kalite.golgeYumusak * 2)}
      shadow-intensity={0.72}
      shadow-camera-near={1}
      shadow-camera-far={120}
    />
  )
}

/* ---------------- oyuncu ---------------- */
function Oyuncu({ har, oyuncuRef, etkilesimRef, azHareket, golgeCanli }: {
  golgeCanli: boolean
  azHareket: boolean
  har: Harita
  oyuncuRef: React.RefObject<BVHEcctrlApi | null>
  etkilesimRef: React.RefObject<(() => void) | null>
}) {
  const karakter = useBahce((s) => s.karakter)
  const kova = useBahce((s) => s.kova)
  const sahneVar = useBahce((s) => yerindeMi(s.sahne))
  const anVar = useBahce((s) => s.anlar.length > 0)
  const secimAcik = useBahce((s) => s.secimAcik)
  // koşarken bir iş başlarsa kalan hız iş bitince geri gelmesin
  useEffect(() => { if (sahneVar || anVar || secimAcik) oyuncuRef.current?.resetLinVel() }, [sahneVar, anVar, secimAcik, oyuncuRef])
  const kovaNesne = useMemo(() => { const k = kovaYap(); if (!golgeCanli) k.traverse((o) => { o.castShadow = false }); return k }, [golgeCanli])
  // ayak dibindeki temas gölgesi: canlı gölge varken de ayaklar yere bassın diye durur, ama daha küçük ve açık
  const leke = useMemo(() => { const l = lekeYap(golgeCanli ? 0.38 : 0.52); (l.material as THREE.MeshBasicMaterial).opacity = golgeCanli ? 0.6 : 1; return l }, [golgeCanli])
  const kovaRef = useRef<THREE.Group | null>(kovaNesne)
  const baslangic = useMemo(() => {
    const { x, z } = GIRIS
    return [x, yukseklik(har.yukseklik, x, z) + AYAK + 0.02, z] as [number, number, number]
  }, [har])

  useEffect(() => {
    const k = kovaRef.current
    if (!k) return
    k.visible = kova
    const su = k.getObjectByName('su')
    if (su) { su.visible = kova; su.position.y = 0.15; su.scale.setScalar(1) }
  }, [kova])

  // sahne başlayınca karakter kuyuya / ağaca döner ve etkileşir
  const sahneTuru = useBahce((s) => (!s.sahne ? '' : s.sahne.tur + (s.sahne.tur === 'sula' ? s.sahne.agac.obj : s.sahne.tur === 'dik' ? s.sahne.adim + (s.tutus ? '+' : '') : '')))
  useEffect(() => {
    const sahne = useBahce.getState().sahne
    if (!sahne) return
    const api = oyuncuRef.current
    const g = api?.group, model = api?.model
    if (!g || !model) return
    if (!yerindeMi(sahne)) return
    const hedef = sahne.tur === 'sula' ? sahne.agac.p : sahne.tur === 'dik' ? [sahne.x, sahne.z] : har.yer.find((y) => y.id === 'kuyu')?.p
    if (hedef) model.rotation.set(0, Math.atan2(hedef[0] - g.position.x, hedef[1] - g.position.z), 0)
    // su dökme duruşunu karakter modeli kendi tutar
    if (sahne.tur === 'cek' || (sahne.tur === 'dik' && useBahce.getState().tutus)) etkilesimRef.current?.()
    // yalnız sahne türü değişince
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sahneTuru])

  // başlangıçta kulübeye dönük dur
  useEffect(() => {
    let iptal = false
    const dene = () => { const m = oyuncuRef.current?.model; if (m) m.rotation.set(0, GIRIS.yaw + Math.PI, 0); else if (!iptal) requestAnimationFrame(dene) }
    dene()
    return () => { iptal = true }
  }, [oyuncuRef])
  useEffect(() => { if (import.meta.env.DEV) (globalThis as Record<string, unknown>).bahceOyuncu = oyuncuRef }, [oyuncuRef])
  const sayac = useRef(0)
  const adim = useRef(0), adimNo = useRef(1)
  const gol = useMemo(() => har.yer.find((y) => y.id === 'gol'), [har])
  const sonAnahtar = useRef('')
  // başlangıç yeriyle kurulur: sıfırdan başlasaydı ilk karede karakter uçuyor sayılır, giriş süzülmesi iptal olurdu
  const onceki = useRef(new THREE.Vector3(...baslangic))
  useFrame((_, dt) => {
    ZAMAN.value += Math.min(0.05, dt)
    const g = oyuncuRef.current?.group
    if (!g) return
    leke.position.set(g.position.x, yukseklik(har.yukseklik, g.position.x, g.position.z) + 0.03, g.position.z)
    // hız (kamera için)
    g.userData.vx = (g.position.x - onceki.current.x) / Math.max(dt, 1e-3)
    g.userData.vz = (g.position.z - onceki.current.z) / Math.max(dt, 1e-3)
    onceki.current.copy(g.position)
    oyuncuKonum.x = g.position.x
    oyuncuKonum.z = g.position.z
    oyuncuKonum.y = g.position.y - AYAK
    const md = oyuncuRef.current?.model
    if (md) oyuncuKonum.yon = _e.setFromQuaternion(md.quaternion, 'YXZ').y
    const yol = Math.hypot(g.userData.vx, g.userData.vz) * dt, anlik = yol < 0.6 ? yol / Math.max(dt, 1e-3) : 0
    oyuncuKonum.hiz += (anlik - oyuncuKonum.hiz) * (1 - Math.exp(-dt * 24))
    if (yol < 0.6 && !useBahce.getState().secimAcik) {
      adim.current += yol
      const kos = yol / Math.max(dt, 1e-3) > 4.4
      if (adim.current > (kos ? 1.15 : 0.72)) {
        adim.current = 0
        const cim = har.adacik.some((a) => icinde(g.position.x, g.position.z, a.sinir)) || Math.hypot(g.position.x, g.position.z) > 21
        adimSesi(cim, kos)
        // ayağın altından toprakta toz, kışın kar kalkar; koşarken çimden birkaç ot
        const { mevsim, simdikiMevsim } = useBahce.getState(), kar = (mevsim ?? simdikiMevsim) === 'kis'
        adimNo.current = -adimNo.current
        const yn = oyuncuKonum.yon, x = g.position.x - Math.cos(yn) * 0.13 * adimNo.current - Math.sin(yn) * 0.1, z = g.position.z + Math.sin(yn) * 0.13 * adimNo.current - Math.cos(yn) * 0.1, y = g.position.y - AYAK + 0.07
        if (kar || !cim) savur({ tur: 'toz', x, y, z, adet: kos ? 4 : 2, yaricap: 0.07, renkler: kar ? ['#ffffff', '#e6eef7'] : ['#f3e2c2', '#e6cda2'], boy: kos ? 0.5 : 0.32, omur: kos ? 0.95 : 0.65, disari: kos ? 0.5 : 0.28, yukari: kos ? 0.55 : 0.26, hiz: [-Math.sin(yn) * 0.5, 0, -Math.cos(yn) * 0.5] })
        else if (kos) patlat({ x, y, z, adet: 3, yaricap: 0.14, guc: 0.45, renkler: ['#8fbf5a', '#6f9a45'] })
      }
    }
    if (sayac.current++ % 6) return
    if (gol) sesSu(Math.hypot(g.position.x - gol.p[0], g.position.z - gol.p[1]))
    const d = useBahce.getState()
    // su dökerken kart ve düğmesi yerinde kalır, bırakılınca da
    if (d.sahne?.tur === 'sula' && d.sahne.asama !== 'yeser') return
    const s = d.secimAcik || d.sahne || d.yerlestirme || d.anlar.length || d.fotoAcik ? null : yakinBul(har, g.position.x, g.position.z)
    const k = secimAnahtari(s)
    if (k !== sonAnahtar.current) { sonAnahtar.current = k; d.setSecim(s) }
  })

  return (
    <>
      <BVHEcctrl
        ref={oyuncuRef}
        position={baslangic}
        colliderCapsuleArgs={[0.3, 0.7, 4, 8]}
        floatHeight={0.2}
        maxWalkSpeed={YURUME}
        maxRunSpeed={KOSMA}
        jumpVel={4}
        // hızlanma ve dönüş Yuruyus.tsx'te yumuşatılır (hareket.ts); yüz o yönü gecikmeden izler
        turnSpeed={30}
        acceleration={IVME}
        deceleration={24}
        delay={0.3}
        paused={sahneVar || secimAcik || anVar}
      >
        <KarakterModeli key={karakter} id={karakter} kovaRef={kovaRef} etkilesimRef={etkilesimRef} golgeCanli={golgeCanli} azHareket={azHareket} />
      </BVHEcctrl>
      <primitive object={leke} />
      <SulamaEfekti har={har} kovaRef={kovaRef} azHareket={azHareket} />
    </>
  )
}

/* ---------------- sahne ---------------- */
export default function Sahne({ har, ornekler, ayar, oyuncuRef, etkilesimRef, onDerlendi, onHazir }: {
  /** Gölgelendiriciler hazır: çizim döngüsü başlayabilir. */
  onDerlendi: () => void
  /** İlk kareler çizildi: yükleme ekranı kalkabilir. */
  onHazir: () => void
  har: Harita
  ornekler: Ornekler
  ayar: SahneAyar
  oyuncuRef: React.RefObject<BVHEcctrlApi | null>
  etkilesimRef: React.RefObject<(() => void) | null>
}) {
  const { gl, scene, camera } = useThree()
  // fotoğraf: sahneyi yüksek çözünürlükte bir kez çizip hemen kopyalar
  useEffect(() => {
    foto.cek = () => {
      const eski = gl.getPixelRatio(), c = document.createElement('canvas')
      gl.setPixelRatio(Math.min(2, Math.max(eski, 1400 / Math.max(1, Math.min(gl.domElement.clientWidth, gl.domElement.clientHeight)))))
      gl.render(scene, camera)
      c.width = gl.domElement.width; c.height = gl.domElement.height
      c.getContext('2d')?.drawImage(gl.domElement, 0, 0)
      gl.setPixelRatio(eski)
      gl.render(scene, camera)
      return c
    }
    return () => { foto.cek = null }
  }, [gl, scene, camera])
  useEffect(() => { if (import.meta.env.DEV) Object.assign(globalThis, { bahceGl: gl, bahceSahne: scene, bahceKamera: camera }) }, [gl, scene, camera])
  // Gölgelendiriciler ekran kartında arka planda derlenir; bitince ilk kare takılmadan gelir
  useEffect(() => {
    let iptal = false
    void Promise.race([gl.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]).then(() => { if (!iptal) onDerlendi() })
    return () => { iptal = true }
  }, [gl, scene, camera, onDerlendi])
  const kare = useRef(0)
  useFrame(() => { if (kare.current < 3 && ++kare.current === 3) onHazir() })
  return (
    <>
      <Isik har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      <KameraTakip har={har} oyuncuRef={oyuncuRef} kalite={ayar.kalite} hareketAz={ayar.azHareket} />
      <MevsimSahnesi har={har} azHareket={ayar.azHareket} adet={ayar.kalite.ucusan} />
      {!ayar.azHareket && <Kuslar har={har} />}
      <GunlukKelebekler har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      <Ufuk har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      <GolCanlilari har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      <AgacEtkileri har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      {ayar.kalite.fener && <OnPlan />}
      <Bahce har={har} ornekler={ornekler} ayar={ayar} />
      <Citler har={har} />
      <Parcacik har={har} azHareket={ayar.azHareket} />
      <Tanecikler har={har} azHareket={ayar.azHareket} kalite={ayar.kalite} />
      <Adaciklar har={har} ayar={ayar} />
      <Cukurlar har={har} azHareket={ayar.azHareket} />
      <DipBitkileri har={har} azHareket={ayar.azHareket} />
      <SurprizSahnesi har={har} azHareket={ayar.azHareket} />
      <AnYonetici azHareket={ayar.azHareket} />
      <Carpisma har={har} />
      <Oyuncu har={har} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} azHareket={ayar.azHareket} golgeCanli={ayar.kalite.golgeCanli} />
      <Etiketler har={har} oyuncuRef={oyuncuRef} />
      <Yuruyus har={har} oyuncuRef={oyuncuRef} />
      <Dikim har={har} />
    </>
  )
}

useGLTF.preload(varlik('bahce.glb'))
useGLTF.preload(varlik('ornek-kit.glb'))
useGLTF.preload(karakterDosyalari(useBahce.getState().karakter))
