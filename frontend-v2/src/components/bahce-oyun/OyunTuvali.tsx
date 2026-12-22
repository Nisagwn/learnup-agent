import { Canvas } from '@react-three/fiber'
import { KeyboardControls } from '@react-three/drei'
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
  return (
    <>
      <KeyboardControls map={TUSLAR}>
        <Canvas
          shadows="variance"
          dpr={[1, ayar.dokunmatik ? 1.5 : 2]}
          camera={{ fov: 42, near: 0.1, far: 1500, position: [0, 8, 24] }}
          gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
          tabIndex={0}
          aria-label="Bahçe oyunu sahnesi"
        >
          <Sahne har={har} ornekler={ornekler} ayar={ayar} oyuncuRef={oyuncuRef} etkilesimRef={etkilesimRef} />
        </Canvas>
      </KeyboardControls>
      {ayar.dokunmatik && (
        <>
          <Joystick
            joystickWrapperStyle={{ left: 16, bottom: 150, zIndex: 6 }}
          />
          <VirtualButton
            id="run"
            label="Koş"
            buttonWrapperStyle={{ right: 16, bottom: 160, zIndex: 6 }}
          />
        </>
      )}
    </>
  )
}
