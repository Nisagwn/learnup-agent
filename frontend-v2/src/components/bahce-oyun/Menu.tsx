import { useRef, useState, type ReactNode } from 'react'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { Camera, Eye, Menu as MenuSimge, RotateCcw, RotateCw, SlidersHorizontal, UsersRound, Volume2, VolumeX } from 'lucide-react'
import { sesAcikMi } from '../../lib/ses'
import { useBahce } from './durum'
import { DOKU, kisiGorseli } from './gorsel'
import { dondur, gozDegis } from './kamera'
import { efekt, sesAcKapa } from './sesler'

const S = { size: 23, strokeWidth: 2.7, 'aria-hidden': true } as const
/** Fareyle basınca odak düğmede kalmasın: kalırsa Boşluk eylem yerine bu düğmeye basar. */
const odaksiz = (e: React.MouseEvent) => e.preventDefault()

function Satir({ simge, kisayol, kapali, onSec, children }: { simge: ReactNode; kisayol?: string; kapali?: boolean; onSec: () => void; children: ReactNode }) {
  return <Dropdown.Item className="satir" disabled={kapali} onSelect={onSec}><span className="simge">{simge}</span>{children}{kisayol && <kbd>{kisayol}</kbd>}</Dropdown.Item>
}

/** Sağ üst: sürekli gereken bakış düğmeleri açıkta, seyrek kullanılanlar tek menüde. */
export function SagDugmeler({ dokunmatik, fotoKapali, onFoto, onGoster, onAyar }: {
  dokunmatik: boolean; fotoKapali: boolean; onFoto: () => void; onGoster?: () => void; onAyar: () => void
}) {
  const karakter = useBahce((s) => s.karakter)
  const secimiAc = useBahce((s) => s.secimiAc)
  const mesgul = useBahce((s) => s.anlar.length > 0 || s.sahne !== null || s.yerlestirme !== null)
  const [ses, setSes] = useState(sesAcikMi)
  // yalnız Esc ile kapanınca odak düğmeye döner; seçimden sonra oyun (ya da açılan pencere) tuşları alır
  const esc = useRef(false)
  return (
    <div className="bo-dugmeler">
      <Dropdown.Root onOpenChange={(a) => { if (a) { esc.current = false; setSes(sesAcikMi()); efekt('tahta') } }}>
        <Dropdown.Trigger asChild>
          <button type="button" aria-label="Menü" title="Menü"><MenuSimge size={27} strokeWidth={3} /></button>
        </Dropdown.Trigger>
        <Dropdown.Portal>
          <Dropdown.Content
            className="bo-menu" style={DOKU} align="start" side="left" sideOffset={8} collisionPadding={10}
            onKeyDown={(e) => e.stopPropagation()} // ok tuşları karakteri yürütmesin
            onEscapeKeyDown={() => { esc.current = true }}
            onCloseAutoFocus={(e) => { if (!esc.current) e.preventDefault() }}
          >
            <Satir simge={<Camera {...S} />} kapali={fotoKapali} onSec={onFoto}>Fotoğraf çek</Satir>
            <Satir simge={<Eye {...S} />} kisayol={dokunmatik ? undefined : 'V'} onSec={gozDegis}>Göz hizası</Satir>
            {onGoster && <Satir simge={<UsersRound {...S} />} onSec={onGoster}>Bahçeni göster</Satir>}
            <Satir simge={<img src={kisiGorseli(karakter)} alt="" />} kapali={mesgul} onSec={secimiAc}>Karakterini değiştir</Satir>
            <Satir simge={ses ? <Volume2 {...S} /> : <VolumeX {...S} />} onSec={() => { if (sesAcKapa()) efekt('tahta') }}>{ses ? 'Sesi kapat' : 'Sesi aç'}</Satir>
            <Satir simge={<SlidersHorizontal {...S} />} onSec={onAyar}>Bahçe ayarları</Satir>
          </Dropdown.Content>
        </Dropdown.Portal>
      </Dropdown.Root>
      <button type="button" className="sol" aria-label="Kamerayı sola döndür (Q)" title="Sola döndür (Q)" onMouseDown={odaksiz} onClick={() => dondur(-1)}><RotateCcw size={25} strokeWidth={3} /></button>
      <button type="button" aria-label="Kamerayı sağa döndür (E)" title="Sağa döndür (E)" onMouseDown={odaksiz} onClick={() => dondur(1)}><RotateCw size={25} strokeWidth={3} /></button>
    </div>
  )
}
