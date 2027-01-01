import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { useBahce } from './bahce-oyun/durum'
import { VARSAYILAN_KARAKTER } from './bahce-oyun/veri'
import { TANISMA_YOLU } from '../lib/yon'
import '../screens/kapi.css'

/** İlk girişte bir kez: Koç iki cümleyle uygulamayı tanıtır, sonra tanışma sınavını önerir. */

const KEY = 'learnup.tur'

export function turGerekli(): boolean {
  try { return localStorage.getItem(KEY) !== 'tamam' } catch { return false }
}

const DURAKLAR: Array<{ baslik: string; metin: string; durus: 'dinle' | 'anlat' }> = [
  { baslik: 'Merhaba, ben Koç.', metin: 'YKS’ye kadar yanındayım. Sen soru çözdükçe coin kazanır, kendi bahçeni büyütürsün. Ben de planını kurar, takıldığın yeri anlatırım.', durus: 'anlat' },
  { baslik: 'Önce seni tanıyayım.', metin: 'On soruyla hangi derste nerede olduğunu görürüm. Sonuç kötü çıkarsa sorun değil, plan oradan başlar.', durus: 'dinle' },
]

export function Onboarding({ onKapat }: { onKapat: () => void }) {
  const nav = useNavigate()
  const kim = useBahce((s) => s.kayitli)
  const [adim, setAdim] = useState(0)
  const son = adim === DURAKLAR.length - 1
  const d = DURAKLAR[adim]

  const bitir = (tanisma: boolean) => {
    try { localStorage.setItem(KEY, 'tamam') } catch { /* yut */ }
    onKapat()
    if (tanisma) nav(...TANISMA_YOLU)
  }

  return (
    <Dialog.Root open onOpenChange={(a) => { if (!a) bitir(false) }}>
      <Dialog.Portal>
        <Dialog.Overlay className="kp-perde" />
        <Dialog.Content className="kagit kp-tur" onPointerDownOutside={(e) => e.preventDefault()}>
          <img src={`/dunya/koc/${kim ?? VARSAYILAN_KARAKTER}-${d.durus}.webp?v=1`} alt="" />
          <div aria-live="polite">
            <Dialog.Title asChild><h2 className="b2">{d.baslik}</h2></Dialog.Title>
            <Dialog.Description>{d.metin}</Dialog.Description>
            <div>
              <button type="button" className="dugme" onClick={() => (son ? bitir(true) : setAdim(adim + 1))}>{son ? 'Sınava başla' : 'Devam'}</button>
              <button type="button" className="yazi-dugme" onClick={() => bitir(false)}>{son ? 'Sonra' : 'Geç'}</button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
