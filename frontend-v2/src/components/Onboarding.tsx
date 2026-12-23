import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { kayitliKarakter } from './bahce-oyun/durum'
import '../screens/kapi.css'

/** İlk girişte bir kez: Koç üç cümleyle uygulamayı tanıtır, sonra tanışma sınavını önerir. */

const KEY = 'learnup.tur'

export function turGerekli(): boolean {
  try { return localStorage.getItem(KEY) !== 'tamam' } catch { return false }
}

const DURAKLAR: Array<{ baslik: string; metin: string; durus: 'dinle' | 'anlat' }> = [
  { baslik: 'Merhaba, ben Koç.', metin: 'YKS’ye kadar yanındayım. Takıldığın soruyu bana sorabilir, planını benimle kurabilirsin.', durus: 'dinle' },
  { baslik: 'Her gün Bugün’den başla.', metin: 'Dallardaki fenerler o günün planı. Soru çözdükçe güneş dolar, adaların yeşerir.', durus: 'anlat' },
  { baslik: 'Önce seni tanıyayım.', metin: 'On karma soruyla hangi konuda nerede olduğunu görürüm. Sonuç kötü çıkarsa sorun değil, plan oradan başlar.', durus: 'dinle' },
]

export function Onboarding({ onKapat }: { onKapat: () => void }) {
  const nav = useNavigate()
  const [adim, setAdim] = useState(0)
  const son = adim === DURAKLAR.length - 1
  const d = DURAKLAR[adim]

  const bitir = (tanisma: boolean) => {
    try { localStorage.setItem(KEY, 'tamam') } catch { /* yut */ }
    onKapat()
    if (tanisma) nav('/coz', { state: { source: 'tanisma', title: 'Tanışma Sınavı' } })
  }

  return (
    <Dialog.Root open onOpenChange={(a) => { if (!a) bitir(false) }}>
      <Dialog.Portal>
        <Dialog.Overlay className="kp-perde" />
        <Dialog.Content className="kp-tur" onPointerDownOutside={(e) => e.preventDefault()}>
          <img src={`/dunya/koc/${kayitliKarakter() ?? 'ranger'}-${d.durus}.webp?v=1`} alt="" />
          <div aria-live="polite">
            <Dialog.Title asChild><h2>{d.baslik}</h2></Dialog.Title>
            <Dialog.Description>{d.metin}</Dialog.Description>
            <div>
              <button type="button" className="kp-dugme" onClick={() => (son ? bitir(true) : setAdim(adim + 1))}>{son ? 'Sınava başla' : 'Devam'}</button>
              <button type="button" className="kp-yazi" onClick={() => bitir(false)}>{son ? 'Sonra' : 'Geç'}</button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
