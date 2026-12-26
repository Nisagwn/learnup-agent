import type { CSSProperties } from 'react'
import { cn } from '../lib/cn'

/* ═══════════════════════════════════════════════════════════════════════════
   COASTAL primitives — Tailwind, iki tema (kıyı-açık varsayılan, .dark okyanus).
   Dinamik renk kuralı: bilinen varyant → statik sınıf haritası;
   veri-güdümlü değer → inline style (bilinçli istisna).
   ═══════════════════════════════════════════════════════════════════════════ */

// Ders kimliği — nokta rengi her iki temada okunur orta tonlar.
const SUBJECT_UI: Record<string, { hex: string }> = {
  mat: { hex: '#EA8A2E' },
  geo: { hex: '#8B6CD9' },
  fiz: { hex: '#2E9BD6' },
  kim: { hex: '#18A97B' },
  bio: { hex: '#7CB332' },
  trk: { hex: '#E0679A' },
  tar: { hex: '#DB6B5A' },
}

/** Ders adı TAM yazılır — renkli nokta + ad (kısaltma yok). */
export function SubjectName({ subject, anahtar, className }: {
  subject: string; anahtar: string; className?: string
}) {
  const hex = SUBJECT_UI[anahtar]?.hex ?? '#64748B'
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[14px] font-semibold text-slate-600 dark:text-slate-300', className)}>
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: hex }} />
      {subject}
    </span>
  )
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn('glass-solid animate-pulse rounded-2xl', className)} style={style} />
}

