import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Lock, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiGet } from '../../lib/api.js'
import { NADIRLIK } from '../../lib/katalog'
import type { BahceYaniti } from '../../lib/types'
import { useBahce, type AcikUnite } from './durum'
import { hataMetni, satinAlIstegi } from './sunucu'
import { DOKU, gorsel, turGorseli, urunAdi, urunGorsel } from './gorsel'
import { coinSesi, efekt, sesIcerde } from './sesler'
import { DERS_RENK, yerlestirilebilir, type Harita } from './veri'

/*
 * TOHUM KULÜBESİ — raflı bir dükkân. Keseler ve süsler rafta durur, fiyat etiketleri rafın
 * alnına asılıdır; seçilen ürün tezgâhtaki kraft etikette anlatılır ve oradan alınır.
 */

type Bolum = 'tohum' | 'sus' | 'canta'
type Urun = BahceYaniti['catalog'][number]
const SANDIK = 'sandik' // modeli henüz olmayan süslerin hepsi tek kapalı sandıkta

const ANLATIM: Record<string, string> = {
  sogut: 'Dalları yana açılan, açık yeşil yapraklı bir ağaç.',
  akca_agac: 'Bütün yıl turuncu kalan yuvarlak taç.',
  mavi_cam: 'Kat kat dallı, buz mavisi iğneli bir çam.',
  egri_agac: 'Yana yatmış gövde, kıpkırmızı yapraklar.',
  dev_agac: 'Bahçenin en uzun ağacı. Uzaktan bile seçilir.',
  burgu: 'Gövdesi kendi etrafında döne döne yükselir.',
  isik_agaci: 'Altın sarısı yaprakları hafifçe parlar.',
  parilti: 'Pembe çiçek topları olan, en zor bulunan ağaç.',
}

function anlat(id: string): string {
  if (id === SANDIK) return 'Totemler, kameriyeler ve Entler hazırlanıyor. Bitince bu sandıktan çıkacaklar.'
  if (id.endsWith('_mature')) return 'Eski bahçenden gelen süs ağacı. Bir üniteye bağlı değil, büyümez; bahçende istediğin yere koyabilirsin.'
  if (id.endsWith('_seed')) return ANLATIM[id.slice(0, -5)] ?? ''
  return 'Yollara ve meydana konur. İstediğin zaman yerini değiştirebilirsin.'
}

/** Rafın genişliğine göre sıradaki ürün sayısı. */
function useSira(ref: React.RefObject<HTMLDivElement | null>, acik: boolean) {
  const [n, setN] = useState(4)
  useEffect(() => {
    const el = ref.current
    if (!el || !acik) return
    const olc = () => setN(Math.max(2, Math.min(4, Math.floor(el.clientWidth / (el.clientWidth < 520 ? 108 : 158)))))
    olc()
    const g = new ResizeObserver(olc)
    g.observe(el)
    return () => g.disconnect()
  }, [ref, acik])
  return n
}

interface Raftaki { id: string; fiyat?: number; adet?: number; kilitli?: boolean }

function Raflar({ urunler, secili, sec, acik }: { urunler: Raftaki[]; secili: string | null; sec: (id: string) => void; acik: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const n = useSira(ref, acik)
  const siralar: Raftaki[][] = []
  for (let i = 0; i < urunler.length; i += n) siralar.push(urunler.slice(i, i + n))
  // yarım kalan kulübe boş durmasın: en az iki raf görünür
  while (siralar.length < 2) siralar.push([])
  return (
    <div ref={ref} className="ku-raflar">
      {siralar.map((sira, i) => (
        <div key={i} className="ku-raf" style={{ '--n': n } as CSSProperties}>
          {sira.map((u) => {
            const g = u.id === SANDIK ? { src: gorsel('sandik'), boy: 0.74 } : urunGorsel(u.id)
            const ad = u.id === SANDIK ? 'Yeni süsler' : urunAdi(u.id)
            return (
              <button
                key={u.id} type="button" aria-pressed={secili === u.id}
                className={'ku-urun' + (u.kilitli ? ' kilitli' : '')}
                aria-label={ad + (u.kilitli ? ', rozetle açılır' : u.fiyat !== undefined ? `, ${u.fiyat} coin` : u.adet ? `, ${u.adet} adet` : '')}
                onClick={() => sec(u.id)}
              >
                {g && <img src={g.src} alt="" style={{ height: `${g.boy * 100}%` }} draggable={false} />}
                <span className="fiyat">
                  {u.kilitli ? <><Lock size={13} strokeWidth={3} aria-hidden />Rozet</>
                    : u.fiyat !== undefined ? <><img src={gorsel('sikke')} alt="" />{u.fiyat}</>
                      : u.adet ? `${u.adet} adet` : 'Yolda'}
                </span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function Kulube({ acik, onKapat, har, onYerlestir }: {
  acik: boolean
  onKapat: () => void
  har: Harita
  /** Çantadan bahçeye: süs için yalnız itemId, tohum için seçilen ünite ve dersi. */
  onYerlestir: (itemId: string, unite?: AcikUnite) => void
}) {
  const git = useNavigate()
  const hedef = useBahce((s) => s.hedef)
  const [bolum, setBolum] = useState<Bolum>('tohum')
  const [secim, setSecim] = useState<string | null>(null)
  const [uniteSec, setUniteSec] = useState(false)
  const [veri, setVeri] = useState<{ catalog: Urun[]; badges: string[] } | null>(null)
  const [hata, setHata] = useState(false)
  const [deneme, setDeneme] = useState(0)
  const [aliniyor, setAliniyor] = useState(false)
  const coin = useBahce((s) => s.coin)
  const envanter = useBahce((s) => s.envanter)
  const satinAl = useBahce((s) => s.satinAl)
  // tohumu açık, adacığı kilitsiz ve henüz dikilmemiş üniteler (sunucudan ya da örnek veriden)
  const acikUniteler = useBahce((s) => s.acikUniteler).filter((u) => har.adacik.some((a) => a.ad === u.ders && !a.kilitli))

  useEffect(() => {
    if (!acik || veri) return
    let iptal = false
    setHata(false)
    ;(apiGet('/garden') as Promise<BahceYaniti>)
      .then((r) => { if (!iptal) setVeri({ catalog: r.catalog, badges: r.badges }) })
      .catch(() => { if (!iptal) setHata(true) })
    return () => { iptal = true }
  }, [acik, veri, deneme])

  // kapı sesi; içerideyken dışarısı boğuk
  useEffect(() => { if (!acik) return; efekt('kapi'); sesIcerde(true); return () => sesIcerde(false) }, [acik])
  const tur = useBahce((s) => s.tur)

  const urunler = useMemo((): Raftaki[] => {
    if (bolum === 'canta') {
      const dolu = Object.entries(envanter).filter(([, n]) => n > 0)
      const l: Raftaki[] = dolu.filter(([id]) => urunGorsel(id)).map(([id, adet]) => ({ id, adet }))
      // modeli henüz olmayan süsler (totem, kameriye, Ent) kaybolmuş sanılmasın
      const bekleyen = dolu.filter(([id]) => !urunGorsel(id)).reduce((t, [, n]) => t + n, 0)
      return bekleyen ? [...l, { id: SANDIK, adet: bekleyen }] : l
    }
    if (!veri) return []
    // Kural: coin büyüme satın almaz → yetişkin ağaçlar (_mature) kulübede satılmaz.
    const l = veri.catalog.filter((u) => (bolum === 'tohum' ? u.kind === 'seed' : u.kind === 'decor' || u.kind === 'special'))
    const raf: Raftaki[] = l.filter((u) => yerlestirilebilir(u.itemId) && urunGorsel(u.itemId))
      .map((u) => ({ id: u.itemId, fiyat: u.price, kilitli: !!u.unlockBadge && !veri.badges.includes(u.unlockBadge) }))
    if (raf.length < l.length) raf.push({ id: SANDIK })
    return raf
  }, [veri, bolum, envanter])

  const secili = urunler.find((u) => u.id === secim) ?? urunler[0] ?? null
  const katalog = secili ? veri?.catalog.find((u) => u.itemId === secili.id) : undefined
  const tohum = !!secili?.id.endsWith('_seed')
  const cantada = secili ? envanter[secili.id] ?? 0 : 0
  const cantadaTohum = Object.entries(envanter).some(([id, n]) => n > 0 && id.endsWith('_seed'))
  const bolumSec = (b: Bolum) => { efekt('tahta'); setBolum(b); setSecim(null); setUniteSec(false) }

  const al = (id: string, fiyat: number) => {
    if (useBahce.getState().mod !== 'gercek') {
      if (satinAl(id, fiyat) === 'tamam') { coinSesi(); if (!id.endsWith('_seed')) toast(`${urunAdi(id)} çantana eklendi.`) // tohumda "Dik" düğmesi öne çıkar, üstünü bildirim örtmesin
      }
      return
    }
    // gerçek: fiyat ve kilit sunucuda doğrulanır (satin_al RPC), bakiye cevaptan güncellenir
    setAliniyor(true)
    satinAlIstegi(id)
      .then((r) => {
        coinSesi()
        useBahce.setState((st) => ({ coin: r.coins, envanter: { ...st.envanter, [r.itemId]: r.newCount } }))
        if (!id.endsWith('_seed')) toast(`${urunAdi(id)} çantana eklendi.`) // tohumda "Dik" düğmesi öne çıkar, üstünü bildirim örtmesin
      })
      .catch((e) => { efekt('olmaz'); toast(hataMetni(e)) })
      .finally(() => setAliniyor(false))
  }
  // tek seçenek varsa ya da çukurdan gelindiyse ünite yeniden sorulmaz
  const tekUnite = hedef?.unite ?? (acikUniteler.length === 1 ? acikUniteler[0] : undefined)
  const koy = (id: string) => { if (!id.endsWith('_seed')) onYerlestir(id); else if (tekUnite) onYerlestir(id, tekUnite); else setUniteSec(true) }
  const soruCoz = <button type="button" className="bo-tahta" onClick={() => git('/konular')}>Soru çöz</button>

  return (
    <Dialog.Root open={acik} onOpenChange={(a) => { if (!a) { onKapat(); setUniteSec(false) } }}>
      <Dialog.Portal>
        <Dialog.Content className="ku" style={DOKU}>
          <header className="ku-ust">
            <Dialog.Title className="ku-tabela">Tohum kulübesi</Dialog.Title>
            <Dialog.Description className="sr-only">Ağaç türlerini ve süsleri coinle alır, çantandakileri bahçene koyarsın.</Dialog.Description>
            <span className="ku-coin"><img src={gorsel('sikke')} alt="" />{coin.toLocaleString('tr-TR')}<span className="sr-only">coin</span></span>
            <Dialog.Close className="bo-kapat" aria-label="Kulübeden çık"><X size={24} strokeWidth={3} /></Dialog.Close>
          </header>
          <nav className="ku-bolum" aria-label="Kulübe bölümleri">
            {([['tohum', 'Tohumlar'], ['sus', 'Süsler'], ['canta', 'Çantam']] as const).map(([k, ad]) => (
              <button key={k} type="button" aria-pressed={bolum === k} onClick={() => bolumSec(k)}>{ad}</button>
            ))}
          </nav>

          <div className="ku-orta">
            {tur === 3 && (
              <p className="ku-not">
                <b>Son adım: ilk ağacın</b>
                {acikUniteler.length === 0
                  ? 'Bir ünitede ilk doğru cevabını verince tohumu açılır. O zaman buradan bir kese alıp dikersin.'
                  : cantadaTohum ? 'Tohumun hazır. Dik’e basınca yerini göstereceğim.' : 'Beğendiğin ağacın kesesini seç ve al.'}
              </p>
            )}
            {bolum !== 'canta' && !veri
              ? <div className="ku-bos">
                {hata ? <><p>Raflar yüklenemedi. Bağlantını kontrol edip yeniden dene.</p><button type="button" className="bo-tahta ham" onClick={() => setDeneme((d) => d + 1)}>Yeniden dene</button></> : <p>Raflar diziliyor…</p>}
              </div>
              : <Raflar urunler={urunler} secili={secili?.id ?? null} sec={(id) => { efekt(id.startsWith('decor') || id === SANDIK ? 'tahta' : 'kese'); setSecim(id); setUniteSec(false) }} acik={acik} />}
          </div>

          <section className="ku-tezgah" aria-live="polite">
            <span className="delik" aria-hidden />
            {!secili && <div className="metin"><h3>{bolum === 'canta' ? 'Çantan boş' : 'Tezgâh'}</h3><p>{bolum === 'canta' ? 'Tohumlar ve Süsler rafından aldıkların burada durur.' : 'Bir ürün seç, burada anlatılsın.'}</p></div>}
            {secili && uniteSec && (
              <div className="metin unite">
                <h3>Hangi üniteye?</h3>
                {acikUniteler.length === 0
                  ? <><p>Şu an dikilecek ünite yok. Bir ünitede ilk doğru cevabını verince o ünite burada çıkar.</p>{soruCoz}</>
                  : <div className="uniteler">{acikUniteler.map((u) => (
                    <button key={u.subject + u.sinav + u.unite} type="button" onClick={() => { setUniteSec(false); onYerlestir(secili.id, u) }}>
                      <i style={{ background: DERS_RENK[u.ders] ?? '#84A98C' }} aria-hidden />
                      <span><b>{u.unite}</b><small>{u.sinav} {u.subject}</small></span>
                    </button>
                  ))}</div>}
                <button type="button" className="bo-tahta ham" onClick={() => setUniteSec(false)}>Geri</button>
              </div>
            )}
            {secili && !uniteSec && (
              <>
                <img key={secili.id} className={'buyuk' + (tohum ? ' agac' : '')} src={secili.id === SANDIK ? gorsel('sandik') : tohum ? turGorseli(secili.id) : urunGorsel(secili.id)?.src} alt="" />
                <div className="metin">
                  <h3>{secili.id === SANDIK ? 'Yeni süsler yolda' : tohum ? urunAdi(secili.id).replace(/ Tohumu$/, '') : urunAdi(secili.id)}</h3>
                  {tohum && katalog?.rarity && <p className="nadir">{NADIRLIK[katalog.rarity]?.ad} tür{cantada > 0 ? `, çantanda ${cantada} tane` : ''}</p>}
                  {!tohum && cantada > 0 && <p className="nadir">Çantanda {cantada} tane</p>}
                  <p>{secili.id === SANDIK && bolum === 'canta' ? `${secili.adet} süsün bu sandıkta duruyor: totem, kameriye ve Ent modelleri hazırlanıyor. Bitince bahçene koyabileceksin.` : anlat(secili.id)}</p>
                </div>
                <div className="islem">
                  {bolum !== 'canta' && katalog && secili.fiyat !== undefined && (
                    secili.kilitli
                      ? <p className="kosul"><Lock size={16} strokeWidth={3} aria-hidden />Bu tür bir rozet kazanınca açılır.</p>
                      : <button type="button" className={'bo-tahta' + (cantada > 0 && (!tohum || acikUniteler.length) ? ' ham' : '')} disabled={coin < secili.fiyat || aliniyor} onClick={() => al(secili.id, secili.fiyat!)}>
                        {aliniyor ? 'Alınıyor…' : cantada > 0 && coin >= secili.fiyat ? <>Bir daha <img src={gorsel('sikke')} alt="" />{secili.fiyat}<span className="sr-only">coin</span></> : coin < secili.fiyat ? `${secili.fiyat - coin} coin eksik` : <>Al <img src={gorsel('sikke')} alt="" />{secili.fiyat}<span className="sr-only">coin</span></>}
                      </button>
                  )}
                  {cantada > 0 && <button type="button" className={'bo-tahta' + (tohum && !acikUniteler.length ? ' ham' : '')} onClick={() => koy(secili.id)}>{tohum ? 'Dik' : 'Yerleştir'}</button>}
                </div>
                {bolum !== 'canta' && !secili.kilitli && secili.fiyat !== undefined && coin < secili.fiyat && !cantada && <div className="eksik"><p>Her doğru cevap 2 ile 5 arası coin getirir.</p>{soruCoz}</div>}
              </>
            )}
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
