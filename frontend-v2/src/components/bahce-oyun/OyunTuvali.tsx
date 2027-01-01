import { Component, useCallback, useEffect, useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { KeyboardControls, PerformanceMonitor, Stats, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import { Joystick, VirtualButton, type BVHEcctrlApi } from 'bvhecctrl'
import Sahne, { type Ornekler, type SahneAyar } from './Sahne'
import type { Harita } from './veri'
import { gorsel, gorselleriHazirla } from './gorsel'
import { useBahce } from './durum'
import { kamera } from './kamera'

/* Bahçe oyununun tuvali — lazy yüklenir; three + bvhecctrl bu chunk'ta kalır. */

const TUSLAR = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
  { name: 'run', keys: ['ShiftLeft', 'ShiftRight'] },
]

const kutuk = `url("${gorsel('kutuk')}") center / 100% 100% no-repeat`

const fpsGoster = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps')

/** Yükleme yüzdesi: three'nin yükleme yöneticisinden (glTF + dokular). */
function Yukleme({ hazir }: { hazir: boolean }) {
  const { progress } = useProgress()
  if (hazir) return null
  const yuzde = Math.min(99, Math.round(progress))
  return (
    <div className="bo-yukle" role="status" aria-live="polite">
      <div className="bo-yukle-ic">
        <div className="bo-buyuyen" aria-hidden><img src={gorsel('agac_dev_agac')} alt="" style={{ transform: `scale(${0.12 + 0.0088 * yuzde})` }} /></div>
        <span>Bahçe hazırlanıyor, %{yuzde}</span>

      </div>
    </div>
  )
}

/** Giriş süzülmesi sürerken nasıl geçileceğini söyler. */
function GirisIpucu({ dokunmatik }: { dokunmatik: boolean }) {
  const [acik, setAcik] = useState(() => kamera.giris)
  useEffect(() => {
    const n = window.setInterval(() => setAcik(kamera.giris), 150)
    return () => clearInterval(n)
  }, [])
  return acik ? <p className="bo-giris-ipucu">{dokunmatik ? 'Geçmek için dokun' : 'Geçmek için tıkla'}</p> : null
}

/** Sahne çökerse (glTF hatası vb.) oyun kutusu içinde kalan hata ekranı. */
class HataSiniri extends Component<{ children: ReactNode; onYeniden: () => void }, { hata: boolean }> {
  state = { hata: false }
  static getDerivedStateFromError() { return { hata: true } }
  componentDidCatch(e: unknown) { console.error('[bahce-oyun]', e) }
  render() {
    if (!this.state.hata) return this.props.children
    return (
      <div className="bo-yukle" role="alert">
        <div className="bo-yukle-ic">
          <span>Bahçe açılamadı.</span>
          <button type="button" className="bo-tahta" onClick={() => { this.setState({ hata: false }); this.props.onYeniden() }}>Yeniden dene</button>
        </div>
      </div>
    )
  }
}

export default function OyunTuvali({ har, ornekler, ayar, oyuncuRef, etkilesimRef, durdur, onYavas }: {
  /** Üstünü tam ekran bir pencere (kulübe) kapatınca çizim durur: pil ve ekran kartı boşa çalışmaz. */
  durdur?: boolean
  /** Çözünürlük en altta olduğu halde kare hızı düşük kaldı. */
  onYavas?: () => void
  har: Harita
  ornekler: Ornekler
  ayar: SahneAyar
  oyuncuRef: React.RefObject<BVHEcctrlApi | null>
  etkilesimRef: React.RefObject<(() => void) | null>
}) {
  // Uyarlamalı çözünürlük: kare hızı düşerse piksel oranı iner, toparlanınca geri çıkar.
  const enYuksek = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, ayar.kalite.dpr)
  const [dpr, setDpr] = useState(enYuksek)
  const [hazir, setHazir] = useState(false)
  const [derlendi, setDerlendi] = useState(false)
  const derle = useCallback(() => setDerlendi(true), [])
  const [anahtar, setAnahtar] = useState(0)
  const [baglamKayip, setBaglamKayip] = useState(false)
  const hazirOl = useCallback(() => { setHazir(true); gorselleriHazirla() }, [])
  const kumandaGizli = useBahce((s) => s.secimAcik || s.fotoAcik)
  // kumanda başparmağın yanında durur; yalnız alttaki büyük kartlar açıkken onların üstüne çıkar
  const buyukKart = useBahce((s) => s.yerlestirme !== null || s.sahne?.tur === 'dik' || s.anlar.length > 0 || s.tur === 1 || s.tur === 2)
  const yeniden = () => { setBaglamKayip(false); setHazir(false); setDerlendi(false); setAnahtar((k) => k + 1) }

  return (
    <>
      <HataSiniri key={anahtar} onYeniden={yeniden}>
        <KeyboardControls map={TUSLAR}>
          <Canvas
            shadows="variance"
            frameloop={(durdur && hazir) || !derlendi ? 'never' : 'always'}
            dpr={dpr}
            camera={{ fov: 42, near: 0.1, far: 1500, position: [0, 8, 24] }}
            gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
            tabIndex={0}
            aria-label="Bahçe oyunu sahnesi"
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setBaglamKayip(true) })
              gl.domElement.addEventListener('webglcontextrestored', () => setBaglamKayip(false))
            }}
          >
            <PerformanceMonitor
              bounds={() => [45, 58]}
              flipflops={3}
              onDecline={() => { if (dpr <= 0.75) onYavas?.(); setDpr((d) => Math.max(0.75, d - 0.25)) }}
              onIncline={() => setDpr((d) => Math.min(enYuksek, d + 0.25))}
              onFallback={() => setDpr(Math.min(1, enYuksek))}
            />
            <Sahne har={har} ornekler={ornekler} ayar={ayar} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} onDerlendi={derle} onHazir={hazirOl} />
            {fpsGoster && <Stats />}
          </Canvas>
        </KeyboardControls>
        <Yukleme hazir={hazir} />
      </HataSiniri>
      {baglamKayip && (
        <div className="bo-yukle" role="alert">
          <div className="bo-yukle-ic">
            <span>Ekran kartı bağlantısı koptu.</span>
            <button type="button" className="bo-tahta" onClick={yeniden}>Bahçeyi yeniden aç</button>
          </div>
        </div>
      )}
      {hazir && <GirisIpucu dokunmatik={ayar.dokunmatik} />}
      {ayar.dokunmatik && hazir && !kumandaGizli && (
        <>
          {/* paket varsayılanı position:fixed — oyun kutusunun içinde kalsın */}
          <Joystick
            joystickMaxRadius={45}
            joystickWrapperStyle={{ position: 'absolute', left: 4, bottom: buyukKart ? 186 : 84, width: 140, height: 140, zIndex: 6 }}
            joystickBaseStyle={{ width: 90, height: 90, background: 'rgba(43,26,14,0.28)', border: '4px solid rgba(255,241,210,0.75)' }}
            joystickKnobStyle={{ background: kutuk, boxShadow: 'none', border: 0 }}
          />
          <VirtualButton
            id="run"
            label="Koş"
            buttonCapStyle={{ background: kutuk, boxShadow: 'none', border: 0, color: '#5a2f12', font: "800 14px 'Bricolage', sans-serif" }}
            buttonWrapperStyle={{ position: 'absolute', right: 14, bottom: buyukKart ? 200 : 98, zIndex: 6 }}
          />
        </>
      )}
    </>
  )
}
