import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Copy, Share2, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { DOKU, gorsel } from './gorsel'
import { kodAyikla } from './iyelik'
import { efekt } from './sesler'
import { hataMetni, paylasimAc, paylasimDurumu, paylasimKapat } from './sunucu'

/** Bahçeni göster: paylaşımı aç/kapat, linki gönder, arkadaşının bahçesine git. */
export function PaylasimPenceresi({ acik, onKapat }: { acik: boolean; onKapat: () => void }) {
  const [kod, setKod] = useState<string | null | undefined>(undefined) // undefined: henüz bilinmiyor
  const [mesgul, setMesgul] = useState(false)
  const [yazilan, setYazilan] = useState('')
  const [yanlis, setYanlis] = useState(false)
  const git = useNavigate()
  useEffect(() => {
    if (!acik) return
    let iptal = false
    paylasimDurumu().then((r) => { if (!iptal) setKod(r.kod) }).catch((e) => { if (!iptal) { setKod(null); toast(hataMetni(e)) } })
    return () => { iptal = true }
  }, [acik])
  const link = kod ? `${location.origin}/bahce/${kod}` : ''
  const yap = (is: () => Promise<{ kod: string | null }>, sonra?: () => void) => {
    setMesgul(true)
    is().then((r) => { setKod(r.kod); sonra?.() }).catch((e) => toast(hataMetni(e))).finally(() => setMesgul(false))
  }
  const kopyala = () => navigator.clipboard.writeText(link).then(() => toast('Link kopyalandı.')).catch(() => toast('Kopyalanamadı. Linke basılı tutup kendin kopyalayabilirsin.'))
  const gonder = () => navigator.share({ title: 'LearnUp bahçem', url: link }).catch((e: Error) => { if (e.name !== 'AbortError') void kopyala() })
  const ziyaret = (e: React.FormEvent) => {
    e.preventDefault()
    const k = kodAyikla(yazilan)
    if (k) { onKapat(); git('/bahce/' + k) } else { setYanlis(true); efekt('olmaz') }
  }
  return (
    <Dialog.Root open={acik} onOpenChange={(x) => { if (!x) onKapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="bo-perde" />
        <Dialog.Content className="bo-kunye bo-paylas" style={DOKU}>
          <span className="delik" aria-hidden />
          <Dialog.Close className="bo-kapat" aria-label="Kapat"><X size={22} strokeWidth={3} /></Dialog.Close>
          <Dialog.Title className="baslik">Bahçeni göster</Dialog.Title>
          <div className="manzara" aria-hidden>
            {['mavi_cam', 'akca_agac', 'dev_agac', 'parilti', 'sogut'].map((t) => <img key={t} src={gorsel('agac_' + t)} alt="" />)}
          </div>
          {kod === undefined ? <p>Bakılıyor…</p> : kod ? (
            <>
              <Dialog.Description>Bahçen paylaşımda. Linki olan her LearnUp öğrencisi içinde gezebilir, hiçbir şeyi değiştiremez.</Dialog.Description>
              <p className="link">{link.replace(/^https?:\/\//, '')}</p>
              <div className="sira">
                {typeof navigator.share === 'function' && <button type="button" className="bo-tahta" onClick={gonder}><Share2 size={19} strokeWidth={2.8} aria-hidden />Gönder</button>}
                <button type="button" className={'bo-tahta' + (typeof navigator.share === 'function' ? ' ham' : '')} onClick={() => void kopyala()}><Copy size={19} strokeWidth={2.8} aria-hidden />Linki kopyala</button>
              </div>
              <button type="button" className="metin-dugme" disabled={mesgul} onClick={() => yap(paylasimKapat, () => toast('Paylaşım kapandı. Eski link artık çalışmaz.'))}>Paylaşımı kapat</button>
            </>
          ) : (
            <>
              <Dialog.Description>Bahçen şu an yalnız sana açık. Paylaşırsan linki olan LearnUp öğrencileri ilk adını, ağaçlarını ve süslerini görür. Hangi ünitede ne kadar iyi olduğunu göremezler.</Dialog.Description>
              <button type="button" className="bo-tahta" disabled={mesgul} onClick={() => { efekt('tahta'); yap(paylasimAc) }}>{mesgul ? 'Açılıyor…' : 'Paylaşımı aç'}</button>
            </>
          )}
          <form onSubmit={ziyaret}>
            <label htmlFor="bahce-kodu">Arkadaşının bahçesine git</label>
            <div className="sira">
              <input id="bahce-kodu" value={yazilan} onChange={(e) => { setYazilan(e.target.value); setYanlis(false) }} placeholder="Linki ya da kodu yapıştır" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={yanlis} aria-describedby={yanlis ? 'bahce-kodu-hata' : undefined} />
              <button type="submit" className="bo-tahta ham" disabled={!yazilan.trim()}>Git</button>
            </div>
            {yanlis && <p id="bahce-kodu-hata" className="hata" role="alert">Bu bir bahçe linkine benzemiyor. Arkadaşından linki yeniden iste.</p>}
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
