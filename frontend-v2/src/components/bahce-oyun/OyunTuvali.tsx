import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { KeyboardControls, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { Joystick, VirtualButton, type BVHEcctrlApi } from 'bvhecctrl'
import Sahne, { type Ornekler, type SahneAyar } from './Sahne'
import type { Harita } from './veri'

/* Bahçe oyununun tuvali — lazy yüklenir; three + bvhecctrl bu chunk'ta kalır. */

const TUSLAR = [
  { name: 'forward', keys: ['ArrowUp', 'KeyW'] },
  { name: 'backward', keys: ['ArrowDown', 'KeyS'] },
  { name: 'leftward', keys: ['ArrowLeft', 'KeyA'] },
  { name: 'rightward', keys: ['ArrowRight', 'KeyD'] },
  { name: 'run', keys: ['ShiftLeft', 'ShiftRight'] },
]

export default function OyunTuvali({ har, ornekler, ayar, oyuncuRef, etkilesimRef }: {
  har: Harita
  ornekler: Ornekler
  ayar: SahneAyar
  oyuncuRef: React.RefObject<BVHEcctrlApi | null>
  etkilesimRef: React.RefObject<(() => void) | null>
}) {
  // Uyarlamalı çözünürlük: kare hızı düşerse piksel oranı iner, toparlanınca geri çıkar.
  const enYuksek = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, ayar.dokunmatik ? 1.5 : 2)
  const [dpr, setDpr] = useState(enYuksek)
  return (
    <>
      <KeyboardControls map={TUSLAR}>
        <Canvas
          shadows="variance"
          dpr={dpr}
          camera={{ fov: 42, near: 0.1, far: 1500, position: [0, 8, 24] }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
          tabIndex={0}
          aria-label="Bahçe oyunu sahnesi"
        >
          <PerformanceMonitor
            bounds={() => [45, 58]}
            flipflops={3}
            onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))}
            onIncline={() => setDpr((d) => Math.min(enYuksek, d + 0.25))}
            onFallback={() => setDpr(1)}
          />
          <Sahne har={har} ornekler={ornekler} ayar={ayar} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} />
        </Canvas>
      </KeyboardControls>
      {ayar.dokunmatik && (
        <>
          {/* paket varsayılanı position:fixed — oyun kutusunun içinde kalsın, kartın üstünde dursun */}
          <Joystick
            joystickMaxRadius={45}
            joystickWrapperStyle={{ position: 'absolute', left: 4, bottom: 140, width: 140, height: 140, zIndex: 6 }}
            joystickBaseStyle={{ width: 90, height: 90, background: 'rgba(255,255,255,0.35)', border: '2px solid rgba(255,255,255,0.7)' }}
          />
          <VirtualButton
            id="run"
            label="Koş"
            buttonWrapperStyle={{ position: 'absolute', right: 14, bottom: 170, zIndex: 6 }}
          />
        </>
      )}
    </>
  )
}
