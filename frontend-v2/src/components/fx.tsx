import type { ReactNode } from 'react'
import { LazyMotion, domMax, m, useReducedMotion } from 'framer-motion'

/* Hareket yardımcıları */

/** framer-motion özellik sarmalayıcısı (m.* bileşenleri için şart).
    domMax: layoutId (nav aktif çizgisi) + drag (Bahçe taşıma) bunu gerektirir. */
export function MotionRoot({ children }: { children: ReactNode }) {
  return <LazyMotion features={domMax}>{children}</LazyMotion>
}

/**
 * Stagger'lı süzülerek giriş — yalnız opacity/transform.
 *
 * CSS animasyonları `motion-safe:` ile kapılı ama bu JS animasyonuydu: hareket
 * hassasiyeti olan kullanıcı yine de her sayfada süzülme görüyordu. useReducedMotion
 * ile içerik ANINDA görünür — gecikme de sıfırlanır (yoksa stagger boyunca boş ekran).
 */
export function Reveal({ delay = 0, className, children }: {
  delay?: number; className?: string; children: ReactNode
}) {
  const azalt = useReducedMotion()
  return (
    <m.div
      initial={azalt ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: azalt ? 0 : 0.55, delay: azalt ? 0 : delay, ease: [0.21, 0.65, 0.32, 1] }}
      className={className}
    >
      {children}
    </m.div>
  )
}
