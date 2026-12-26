import { Component, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { CanliSayi } from './cekirdek'
import { Durum } from './Durum'

/**
 * ÇALIŞMA MASASI: öğretmen ve yönetici ekranlarının ortak kalıbı.
 * Üstte bahçenin önünde krem başlık, altında tek tahta raf ve üstünde tek kâğıt.
 * Bölümler ayrı kutu değildir; aynı kâğıtta çizgiyle ayrılır.
 */

export function PanoBas({ baslik, soz, yan, resim }: {
  baslik: ReactNode; soz?: ReactNode; yan?: ReactNode; resim?: string
}) {
  return (
    <header className="pn-bas">
      <div>
        <h1>{baslik}</h1>
        {soz && <p>{soz}</p>}
      </div>
      {yan && <div className="pn-yan">{yan}</div>}
      {resim && <img className="pn-resim" src={`/dunya/raf/${resim}.webp?v=1`} alt="" width={150} height={150} />}
    </header>
  )
}

export function Masa({ children }: { children: ReactNode }) {
  return <div className="pn-masa"><div>{children}</div></div>
}

/** Sunucunun insan için yazdığı cümle gösterilir; tarayıcının teknik hatası gösterilmez. */
const okunur = (h?: string | null): string | null =>
  h && !/undefined|null|not |JSON|fetch|function|token|iterable|Bir şeyler ters gitti/i.test(h) ? h.replace(/[.\s]+$/, '') : null

/** Gelmeyen bölüm: 0 ya da "yok" demez, gelmediğini söyler ve yeniden ister. */
export function Gelmedi({ ne, hata, yenile }: { ne: string; hata?: string | null; yenile?: () => void }) {
  const soz = okunur(hata)
  return (
    <div className="pn-gelmedi" role="alert">
      <p><b>{ne} gelmedi.</b>{soz && ` ${soz}.`}</p>
      {yenile && <button type="button" className="pn-btn" onClick={yenile}>Yeniden dene</button>}
    </div>
  )
}

/** Ekranın bütün verisi gelmediyse: tek söz, tek düğme. */
export const HataEkrani = ({ ne, hata, yenile }: { ne: string; hata?: string | null; yenile: () => void }) => (
  <div className="ekran-ust">
    <Durum baslik={`${ne} gelmedi.`} soz={okunur(hata) ? `${okunur(hata)}.` : 'Bağlantını kontrol edip yeniden dene.'} eylem="Yeniden dene" yap={yenile} />
  </div>
)

class Sinir extends Component<{ yedek: ReactNode; veri: unknown; children: ReactNode }, { hata: boolean }> {
  state = { hata: false }
  static getDerivedStateFromError() { return { hata: true } }
  componentDidUpdate(once: { veri: unknown }) { if (this.state.hata && once.veri !== this.props.veri) this.setState({ hata: false }) }
  render() { return this.state.hata ? this.props.yedek : this.props.children }
}

/**
 * Bir bölüm ve ihtiyacı olan veriler. `gerek` içinden biri gelmediyse (null/undefined) bölüm
 * çizilmez, yerine "gelmedi" yazar. İçerideki daha derin bir eksik de yalnız bu bölümü düşürür.
 */
export function Bolum({ ne, gerek = [], hata, yenile, children }: {
  ne: string; gerek?: unknown[]; hata?: string | null; yenile?: () => void; children: () => ReactNode
}) {
  const yedek = <section className="pn-kart"><Gelmedi ne={ne} hata={hata} yenile={yenile} /></section>
  if (hata || gerek.some((x) => x == null)) return yedek
  return <Sinir yedek={yedek} veri={gerek[0]}><Icerik ciz={children} /></Sinir>
}
const Icerik = ({ ciz }: { ciz: () => ReactNode }) => <>{ciz()}</>

/** Şeritteki sayı. Gelmediyse 0 değil "gelmedi" yazar. */
export function Say({ v, on = '' }: { v: number | null | undefined; on?: string }) {
  return typeof v === 'number' && Number.isFinite(v)
    ? <span>{on}<CanliSayi value={v} /></span>
    : <span className="pn-yok">gelmedi</span>
}

/** Yanıtta bulunması şart alanlar; yoksa istek başarısız sayılır ve bölüm hata hâline düşer. */
export const sart = (...alanlar: string[]) => <T,>(v: T): T => {
  for (const a of alanlar) if ((v as Record<string, unknown> | null)?.[a] == null) throw new Error('undefined')
  return v
}

/** Geri dönüşü zor işten önce sorulan tek soru. */
export function Onay({ acik, kapat, baslik, eylem, yap, children }: {
  acik: boolean; kapat: () => void; baslik: string; eylem: string; yap: () => Promise<void>; children: ReactNode
}) {
  const [mesgul, setMesgul] = useState(false)
  return (
    <Dialog.Root open={acik} onOpenChange={(a) => { if (!a && !mesgul) kapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="pn-perde" />
        <Dialog.Content className="pn-pencere">
          <Dialog.Title>{baslik}</Dialog.Title>
          <Dialog.Description className="aciklama">{children}</Dialog.Description>
          <div className="dugmeler">
            <button type="button" className="pn-btn" disabled={mesgul} onClick={kapat}>Vazgeç</button>
            <button type="button" className="pn-btn tehlike" disabled={mesgul} onClick={() => { setMesgul(true); void yap().finally(() => { setMesgul(false); kapat() }) }}>{eylem}</button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Dar ekranda ayrıntı listenin altında kalır: seçimden sonra oraya götürür. */
export const ayrintiyaGit = (id: string): void => {
  if (window.innerWidth > 1020) return
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 60)
}
