import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useKeyboardControls } from '@react-three/drei'
import * as THREE from 'three'
import { characterStatus, useButtonStore, useJoystickStore, type BVHEcctrlApi } from 'bvhecctrl'
import { useBahce, yerindeMi } from './durum'
import { hizAdimi, IVME, SURTUNME, yonYumusat } from './hareket'
import { kamera, oyuncuKonum, yuruyus } from './kamera'
import { hedefCoz, izgaraAl, yolBul, zemineIsin } from './yol'
import { yukseklik, type Harita } from './veri'
import { kameraAyari, sar, yonAdimi, yonHali } from './yon'

/*
 * DOKUNUP YÜRÜME + dokunmatik kamera.
 * · Yere / ağaca / kuyuya dokun → A* yolu → karakter yürür (bvhecctrl'e sanal joystick verilir,
 *   böylece çarpışma ve animasyon aynı yoldan gelir).
 * · Sürükle → kamerayı döndür · iki parmak → yakınlaştır.
 * · Tuş ve çubuk: yön ekrana göre; ayarda kamera karakteri izliyorsa karaktere göre (yon.ts).
 * · Klavye ya da joystick kullanılınca otomatik yürüyüş iptal olur.
 */


const _h = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _yukari = new THREE.Vector3(0, 1, 0)

export default function Yuruyus({ har, oyuncuRef }: { har: Harita; oyuncuRef: React.RefObject<BVHEcctrlApi | null> }) {
  const { gl, camera } = useThree()
  const [, tuslar] = useKeyboardControls()
  const izgara = useMemo(() => izgaraAl(har), [har])
  const durum = useRef({ aktif: false, yol: [] as [number, number][], k: 0, sure: 0, son: 1e9, uzun: 0 })
  const elle = useRef(yonHali())
  /** Yumuşatılmış yürüme yönü (null: duruyor) ve o anki hız sınırı. */
  const gidis = useRef({ yon: null as number | null, sinir: 0 })
  const isaret = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.4, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff8e6', transparent: true, opacity: 0, depthWrite: false }),
    )
    m.renderOrder = 2
    return m
  }, [])

  const durdur = () => {
    const d = durum.current
    if (!d.aktif) return
    d.aktif = false
    yuruyus.suruyor = false
    gidis.current.yon = null
    oyuncuRef.current?.setMovement({ joystick: { x: 0, y: 0 }, run: false })
  }

  const baslat = (tx: number, tz: number, hamHedef: boolean) => {
    const g = oyuncuRef.current?.group
    if (!g) return
    const hedef = hamHedef ? { x: tx, z: tz } : hedefCoz(har, { x: tx, z: tz }, { x: g.position.x, z: g.position.z })
    const yol = yolBul(izgara, g.position.x, g.position.z, hedef.x, hedef.z) ?? [[hedef.x, hedef.z]]
    const son = yol[yol.length - 1]
    yuruyus.suruyor = true
    Object.assign(durum.current, { aktif: true, yol, k: 0, sure: 0, son: 1e9, uzun: Math.hypot(son[0] - g.position.x, son[1] - g.position.z) })
    isaret.position.set(son[0], yukseklik(har.yukseklik, son[0], son[1]) + 0.05, son[1])
    ;(isaret.material as THREE.MeshBasicMaterial).opacity = 0.9
    if (kamera.zoomH > 0.5) kamera.zoomH = -0.3
  }

  useEffect(() => () => { yuruyus.suruyor = false }, [])
  useEffect(() => { if (import.meta.env.DEV) (globalThis as Record<string, unknown>).bahceYuru = { durum, yuruyus } }, [])

  // işaretçi: dokun / sürükle / iki parmak
  useEffect(() => {
    const el = gl.domElement
    const isr = new Map<number, { x: number; y: number; sx: number; sy: number; t: number; dag: boolean }>()
    let ciftBas = 0
    const bas = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
      isr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), dag: kamera.giris }) // girişi geçen dokunuş karakteri yürütmez
      if (isr.size === 2) { const [a, b] = [...isr.values()]; ciftBas = Math.hypot(a.x - b.x, a.y - b.y) }
    }
    const hareket = (e: PointerEvent) => {
      const p = isr.get(e.pointerId)
      if (!p) return
      const dx = e.clientX - p.x
      p.x = e.clientX; p.y = e.clientY
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) p.dag = true
      if (isr.size === 2) {
        const [a, b] = [...isr.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (ciftBas) kamera.zoomH = Math.max(-1, Math.min(1, kamera.zoomH - (d - ciftBas) * 0.004))
        ciftBas = d
        return
      }
      if (p.dag && !useBahce.getState().secimAcik) kamera.yawH -= dx * (kamera.zoomH < -0.5 ? 0.004 : 0.006)
    }
    const birak = (e: PointerEvent) => {
      const p = isr.get(e.pointerId)
      isr.delete(e.pointerId)
      if (isr.size < 2) ciftBas = 0
      const d = useBahce.getState()
      if (!p || p.dag || e.type !== 'pointerup' || performance.now() - p.t > 400 || d.secimAcik || d.sahne || d.yerlestirme || d.anlar.length) return
      const r = el.getBoundingClientRect()
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      const nokta = zemineIsin(har, camera, ndc)
      if (nokta) baslat(nokta.x, nokta.z, false)
    }
    el.addEventListener('pointerdown', bas)
    el.addEventListener('pointermove', hareket)
    el.addEventListener('pointerup', birak)
    el.addEventListener('pointercancel', birak)
    return () => {
      el.removeEventListener('pointerdown', bas)
      el.removeEventListener('pointermove', hareket)
      el.removeEventListener('pointerup', birak)
      el.removeEventListener('pointercancel', birak)
    }
    // baslat sabit kapanış değişkenlerine bağlı (har, izgara)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera, har, izgara])

  /** Dünya yönünü yumuşatır, hızı sınırlar ve kameraya göre sanal joystick'e çevirir. */
  const yuru = (istenen: number, kos: boolean, dt: number) => {
    const g = gidis.current, v = characterStatus.linvel, hiz = Math.hypot(v.x, v.z)
    if (g.yon === null) { g.yon = hiz > 0.5 ? Math.atan2(v.x, v.z) : oyuncuKonum.yon; g.sinir = hiz }
    const sapma = sar(istenen - g.yon)
    g.yon = yonYumusat(g.yon, istenen, dt)
    g.sinir = hizAdimi(g.sinir, kos, sapma, dt)
    // kütüphane bu kare kendi ivmesini ekleyecek; eklenmiş hali sınırı aşmasın
    const pay = Math.max(0, g.sinir - IVME * SURTUNME * Math.min(1 / 45, dt))
    if (hiz > pay) oyuncuRef.current?.setLinVel(_h.set((v.x / hiz) * pay, v.y, (v.z / hiz) * pay))
    const ux = Math.sin(g.yon), uz = Math.cos(g.yon)
    camera.getWorldDirection(_f).projectOnPlane(_yukari).normalize()
    _r.crossVectors(_f, _yukari).normalize()
    return { x: ux * _r.x + uz * _r.z, y: ux * _f.x + uz * _f.z }
  }

  const elleYuru = (api: BVHEcctrlApi, dt: number) => {
    const st = useBahce.getState(), k = tuslar(), c = useJoystickStore.getState()
    const x = Number(!!k.rightward) - Number(!!k.leftward), y = Number(!!k.forward) - Number(!!k.backward)
    const duruyor = st.sahne || st.secimAcik || st.anlar.length
    const girdi = duruyor ? null
      : c.joystickActive ? { x: c.joystickX, y: c.joystickY }
        : x || y ? { x, y } : null
    const h = elle.current
    if (!girdi) gidis.current.yon = null
    if (!girdi && !h.yuruyor && !h.donus) return
    const s = yonAdimi(h, girdi, kamera.yawH, kameraAyari.izler && !duruyor && !st.fotoAcik && !st.yerlestirme && kamera.zoomH <= 0.5, dt)
    kamera.yawH = s.yaw
    api.setMovement({ joystick: s.yon === null ? { x: 0, y: 0 } : yuru(s.yon, !!k.run || !!useButtonStore.getState().buttons.run, dt) })
  }

  useFrame((_, dtHam) => {
    const dt = Math.min(0.05, dtHam)
    const mat = isaret.material as THREE.MeshBasicMaterial
    if (yuruyus.istek) { const i = yuruyus.istek; yuruyus.istek = null; baslat(i.x, i.z, !!i.hamHedef) }
    const d = durum.current
    if (yuruyus.dur) { yuruyus.dur = false; durdur() }
    const api = oyuncuRef.current, g = api?.group
    if (!d.aktif && api) elleYuru(api, dt)
    if (!d.aktif || !api || !g) { mat.opacity = Math.max(0, mat.opacity - dt * 2); return }
    // başka girdi gelirse iptal
    const k = tuslar()
    const st = useBahce.getState()
    if (k.forward || k.backward || k.leftward || k.rightward || useJoystickStore.getState().joystickActive || yerindeMi(st.sahne) || st.secimAcik || st.yerlestirme || st.anlar.length) { durdur(); elleYuru(api, dt); return }
    mat.opacity = 0.55 + 0.3 * Math.sin(performance.now() / 160)
    let w = d.yol[d.k]
    let dx = w[0] - g.position.x, dz = w[1] - g.position.z, mes = Math.hypot(dx, dz)
    const sonNokta = d.k === d.yol.length - 1
    if (!sonNokta && mes < 0.3) { d.k++; w = d.yol[d.k]; dx = w[0] - g.position.x; dz = w[1] - g.position.z; mes = Math.hypot(dx, dz) }
    // takılma: 0,8 sn'de hedefe 12 cm yaklaşmadıysa bırak
    d.sure += dt
    if (d.sure > 0.8) {
      const son = d.yol[d.yol.length - 1]
      const kalan = Math.hypot(son[0] - g.position.x, son[1] - g.position.z)
      if (d.son - kalan < 0.12) { durdur(); return }
      d.son = kalan; d.sure = 0
    }
    if (d.k === d.yol.length - 1 && mes < 0.3) { durdur(); return }
    // uzun yolu koşar, varmadan yürüyüşe geçer: hedefini aşıp kaymaz
    const bitis = d.yol[d.yol.length - 1], kos = d.uzun > 6 && Math.hypot(bitis[0] - g.position.x, bitis[1] - g.position.z) > 2
    api.setMovement({ joystick: yuru(Math.atan2(dx, dz), kos, dt), run: kos })
  })

  return <primitive object={isaret} />
}
