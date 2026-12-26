import { useState } from 'react'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { useNavigate } from 'react-router-dom'
import { useAsync } from '../lib/useAsync'
import { apiGet, apiPost } from '../lib/api.js'
import type { Nudge } from '../lib/types'
import { Icon } from '../ui'
// GOREV-034: gunEtiketi artık lib/format'tan — './rontgen' importu, salt tarih etiketi için
// recharts'lı modülü (→ 383 kB vendor-charts) eager kabuk grafiğine sokuyordu.
import { gunEtiketi } from '../lib/format'

const SATIR = 'flex min-h-12 cursor-pointer items-center px-4 text-[16px] font-semibold text-sky-600 outline-none hover:bg-white/8 focus:bg-white/8 dark:text-sky-300'

/** Dürtme zili — Koç'un proaktif mesaj defteri (nudges).
    Menü AÇILINCA görüldü işaretlenir (PENDING→SENT) → rozet söner. */
export function DurtmeZili() {
  const nav = useNavigate()
  const nudges = useAsync<{ nudges: Nudge[] }>(() => apiGet('/agents/nudges'), [])
  const [goruldu, setGoruldu] = useState(false)

  const liste = nudges.data?.nudges ?? []
  const rozet = !goruldu && liste.length > 0

  const acildi = (open: boolean) => {
    if (open && liste.length && !goruldu) {
      setGoruldu(true)
      apiPost('/agents/nudges/seen', { ids: liste.map((n) => n.id) }).catch(() => { /* sessiz */ })
    }
  }

  return (
    <Dropdown.Root onOpenChange={acildi}>
      <Dropdown.Trigger asChild>
        <button
          type="button"
          title="Koç’un mesajları"
          aria-label={rozet ? `Koç’un mesajları, ${liste.length} yeni` : 'Koç’un mesajları'}
          className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors"
        >
          <Icon name="bell" size={17} color="currentColor" />
          {rozet && (
            <span aria-hidden className="absolute right-0.5 top-0.5 grid size-4.5 place-items-center rounded-full text-[13px] leading-none font-bold" style={{ background: 'var(--bal)', color: 'var(--murekkep)' }}>
              {liste.length}
            </span>
          )}
        </button>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align="end"
          sideOffset={8}
          className="kb-acilir z-[70] w-[min(92vw,340px)] overflow-hidden rounded-2xl shadow-card"
        >
          <div className="px-4 pb-1 pt-4 font-display text-[18px] font-bold">Koç’un mesajları</div>
          {liste.length === 0 ? (
            <p className="px-4 pb-4 pt-1 text-[15px] leading-relaxed" style={{ color: 'var(--metin2)' }}>
              {nudges.error ? 'Mesajların şu an gelmedi.' : nudges.loading ? 'Mesajların yükleniyor…' : 'Yeni mesaj yok. Koç gerektiğinde buradan seslenir.'}
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto pb-2">
              {liste.map((n) => (
                <div key={n.id} className="px-4 py-2.5">
                  <p className="text-[15px] leading-relaxed">{n.message}</p>
                  <span className="mt-0.5 block text-[14px]" style={{ color: 'var(--metin3)' }}>{gunEtiketi(n.created_at.slice(0, 10))}</span>
                </div>
              ))}
            </div>
          )}
          {nudges.error && (
            <Dropdown.Item onSelect={(e) => { e.preventDefault(); nudges.reload() }} className={SATIR}>Yeniden dene</Dropdown.Item>
          )}
          <Dropdown.Item
            onSelect={() => nav('/kaptan')}
            className={SATIR}
          >
            Koç’la konuş
          </Dropdown.Item>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  )
}
