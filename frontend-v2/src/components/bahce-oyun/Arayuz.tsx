import { useEffect, useMemo, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { toast } from 'sonner'
import { apiGet } from '../../lib/api.js'
import { itemAdi, NADIRLIK } from '../../lib/katalog'
import type { BahceYaniti } from '../../lib/types'
import { useBahce, type AcikUnite } from './durum'
import { hataMetni, satinAlIstegi } from './sunucu'
import { oyuncuKonum, yuruyus } from './kamera'
import { DERS_RENK, EVRE_AD, urunGorseli, yerlestirilebilir, type Agac, type Harita } from './veri'

/* Bahçe oyununun DOM arayüz parçaları: mini harita, künye penceresi, kulübe marketi.
   Bu dosya three içermez (sayfa chunk'ı hafif kalsın). */

/* ---------------- mini harita ---------------- */
export function MiniHarita({ har }: { har: Harita }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const zemin = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 300
    const x = c.getContext('2d')!
    const S = 300 / 48, O = 150
    const P = (p: [number, number]) => [O + p[0] * S, O + p[1] * S] as const
    x.fillStyle = '#cfe1c4'; x.beginPath(); x.arc(O, O, har.sinir_r * S, 0, 7); x.fill()
    x.fillStyle = '#d8c7aa'; x.beginPath(); x.arc(O, O, 16.6 * S, 0, 7); x.fill()
    for (const a of har.adacik) {
      x.beginPath()
      a.sinir.forEach((p, i) => { const q = P(p); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]) })
      x.closePath()
      x.fillStyle = DERS_RENK[a.ad] ?? '#84A98C'
      x.globalAlpha = a.kilitli ? 0.35 : 0.8
      x.fill()
      x.globalAlpha = 1
    }
    const gol = har.yer.find((y) => y.id === 'gol')
    if (gol) { const q = P(gol.p); x.fillStyle = '#6f9fb5'; x.beginPath(); x.ellipse(q[0], q[1], 12, 8, 0, 0, 7); x.fill() }
    x.fillStyle = '#8a5a33'
    for (const id of ['kulube', 'kuyu', 'kameriye'] as const) { const y = har.yer.find((v) => v.id === id); if (y) { const q = P(y.p); x.fillRect(q[0] - 5, q[1] - 5, 10, 10) } }
    return { c, S, O }
  }, [har])

  useEffect(() => {
    let iz = 0
    const ciz = () => {
      iz = requestAnimationFrame(ciz)
      const cv = ref.current
      if (!cv) return
      const x = cv.getContext('2d')!
      x.clearRect(0, 0, 300, 300)
      x.save(); x.beginPath(); x.arc(150, 150, 148, 0, 7); x.clip(); x.drawImage(zemin.c, 0, 0); x.restore()
      const px = zemin.O + oyuncuKonum.x * zemin.S, pz = zemin.O + oyuncuKonum.z * zemin.S
      x.save(); x.translate(px, pz); x.rotate(-oyuncuKonum.yon)
      x.fillStyle = '#1E4620'; x.strokeStyle = '#fff'; x.lineWidth = 3
      x.beginPath(); x.moveTo(0, 11); x.lineTo(-8, -7); x.lineTo(8, -7); x.closePath(); x.stroke(); x.fill()
      x.restore()
    }
    ciz()
    return () => cancelAnimationFrame(iz)
  }, [zemin])

  return (
    <canvas
      ref={ref}
      width={300}
      height={300}
      className="bo-harita bo-cam"
      // fareyle/dokunarak kısayol; klavye kullanıcısı tuşlarla yürür
      aria-hidden="true"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const x = (((e.clientX - r.left) / r.width) * 300 - zemin.O) / zemin.S
        const z = (((e.clientY - r.top) / r.height) * 300 - zemin.O) / zemin.S
        yuruyus.git(x, z, true)
      }}
    />
  )
}

/* ---------------- an yazısı ---------------- */
export function AnKarti() {
  const an = useBahce((s) => s.anlar[0])
  const kalan = useBahce((s) => s.anlar.length)
  const atla = useBahce((s) => s.anlariAtla)
  useEffect(() => {
    if (!an) return
    const tus = (e: KeyboardEvent) => { if (e.code === 'Escape') { atla(); e.preventDefault() } }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [an, atla])
  if (!an) return null
  const baslik = an.tur === 'kilit' ? `${an.ad} adacığı açıldı` : `${an.unite} ${an.yeni >= 0.8 ? 'ulu ağaç' : 'fidan'} oldu`
  const alt = an.tur === 'kilit'
    ? 'Bu derste ilk doğru cevabını verdin. Tohumu açılan üniteleri artık buraya dikebilirsin.'
    : `Bu ünitede ustalığın %${Math.round(an.onceki * 100)} idi, şimdi %${Math.round(an.yeni * 100)}.`
  return (
    <div className="bo-an bo-cam">
      <div role="status" aria-live="polite">
        <h3>{baslik}</h3>
        <p>{alt}</p>
      </div>
      <button type="button" className="bo-ikincil" onClick={atla}>{kalan > 1 ? `Atla (${kalan})` : 'Atla'}</button>
    </div>
  )
}

/* ---------------- susayan ağaç bildirimi ---------------- */
/** Üst çubukta kaç ağacın susadığı; basınca kova boşsa kuyuya, doluysa en yakın susamış ağaca yürür. */
export function SusuzBildirimi({ har }: { har: Harita }) {
  const kova = useBahce((s) => s.kova)
  useBahce((s) => s.surum) // sulama bitince yeniden say
  useBahce((s) => s.dikili)
  const mesgul = useBahce((s) => s.anlar.length > 0 || s.sahne !== null || s.yerlestirme !== null || s.secimAcik)
  const susuz = har.agac.filter((a) => a.evre === 'susuz')
  if (!susuz.length) return null
  const git = () => {
    const uzak = (p: [number, number]) => Math.hypot(p[0] - oyuncuKonum.x, p[1] - oyuncuKonum.z)
    const hedef = kova ? [...susuz].sort((a, b) => uzak(a.p) - uzak(b.p))[0].p : har.yer.find((y) => y.id === 'kuyu')?.p
    if (hedef) yuruyus.git(hedef[0], hedef[1])
  }
  return (
    <button type="button" className="bo-susuz" onClick={git} disabled={mesgul} title={kova ? 'Susamış ağaca git' : 'Su almak için kuyuya git'}>
      <i aria-hidden />{susuz.length === 1 ? '1 ağaç susadı' : `${susuz.length} ağaç susadı`}
    </button>
  )
}

/* ---------------- künye ---------------- */
const EVRELER = ['tohum', 'fidan', 'ulu'] as const

export function KunyePenceresi({ agac, onKapat }: { agac: Agac | null; onKapat: () => void }) {
  // susamış ağacın evresi ustalığından okunur (susama evre değildir)
  const sira = agac ? ({ tohum: 0, fidan: 1, ulu: 2, susuz: agac.ustalik >= 0.8 ? 2 : 1 } as const)[agac.evre] : 0
  const renk = agac ? DERS_RENK[agac.ders] ?? '#2A5A3B' : '#2A5A3B'
  return (
    <Dialog.Root open={!!agac} onOpenChange={(a) => { if (!a) onKapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[85] backdrop-blur-sm" style={{ background: 'rgba(12, 18, 14, 0.45)' }} />
        <Dialog.Content className="bo-kunye bo-cam fixed left-1/2 top-1/2 z-[86] w-[min(92vw,400px)] -translate-x-1/2 -translate-y-1/2">
          {agac && (
            <>
              <div className="bo-kunye-ust">
                <span className="rozet" style={{ background: renk }} aria-hidden>{agac.ders[0]}</span>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="baslik">{agac.unite}</Dialog.Title>
                  <Dialog.Description className="alt">{agac.ders} ünitesi · {EVRE_AD[agac.evre]}</Dialog.Description>
                </div>
                <Dialog.Close className="kapat" aria-label="Kapat">×</Dialog.Close>
              </div>
              <ol className="bo-evre">
                {EVRELER.map((e, i) => (
                  <li key={e} className={(i <= sira ? 'on' : '') + (i === sira ? ' simdi' : '')}>{EVRE_AD[e]}</li>
                ))}
              </ol>
              <div className="bo-bar"><span style={{ width: `${Math.round(agac.ustalik * 100)}%` }} /></div>
              <div className="bo-kucuk">
                <span>Ustalık %{Math.round(agac.ustalik * 100)}</span>
                <span>{sira === 0 ? 'Fidana %25' : sira === 1 ? 'Ulu ağaca %80' : 'Tam büyüdü'}</span>
              </div>
              {agac.evre === 'susuz' && <p className="bo-uyari">Bu ağaç susadı: tekrar vakti geldi. Kuyudan coinle su alıp sularsan yeniden yeşerir.</p>}
              <p className="bo-not">Künye anları (ilk soru, aşama atlatan soru, en zor soru) gerçek veri bağlanınca burada listelenecek.</p>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ---------------- kulübe marketi ---------------- */
type Sekme = 'tohum' | 'sus' | 'canta'
type Urun = BahceYaniti['catalog'][number]

export function Kulube({ acik, onKapat, har, onYerlestir }: {
  acik: boolean
  onKapat: () => void
  har: Harita
  /** Çantadan bahçeye: süs için yalnız itemId, tohum için seçilen ünite ve dersi. */
  onYerlestir: (itemId: string, unite?: AcikUnite) => void
}) {
  const [tohumSecimi, setTohumSecimi] = useState<string | null>(null)
  // tohumu açık, adacığı kilitsiz ve henüz dikilmemiş üniteler (sunucudan ya da örnek veriden)
  const acikUnitelerHam = useBahce((s) => s.acikUniteler)
  const acikUniteler = acikUnitelerHam.filter((u) => har.adacik.some((a) => a.ad === u.ders && !a.kilitli))
  const [sekme, setSekme] = useState<Sekme>('tohum')
  const [veri, setVeri] = useState<{ catalog: Urun[]; badges: string[] } | null>(null)
  const [hata, setHata] = useState(false)
  const [deneme, setDeneme] = useState(0)
  const coin = useBahce((s) => s.coin)
  const envanter = useBahce((s) => s.envanter)
  const satinAl = useBahce((s) => s.satinAl)

  useEffect(() => {
    if (!acik || veri) return
    let iptal = false
    setHata(false)
    ;(apiGet('/garden') as Promise<BahceYaniti>)
      .then((r) => { if (!iptal) setVeri({ catalog: r.catalog, badges: r.badges }) })
      .catch(() => { if (!iptal) setHata(true) })
    return () => { iptal = true }
  }, [acik, veri, deneme])

  // Kural: coin büyüme satın almaz → yetişkin ağaçlar (_mature) kulübede listelenmez.
  const liste = useMemo(() => {
    if (!veri) return []
    if (sekme === 'tohum') return veri.catalog.filter((u) => u.kind === 'seed')
    if (sekme === 'sus') return veri.catalog.filter((u) => u.kind === 'decor' || u.kind === 'special')
    return []
  }, [veri, sekme])

  const [aliniyor, setAliniyor] = useState<string | null>(null)
  const al = (u: Urun) => {
    if (useBahce.getState().mod !== 'gercek') {
      if (satinAl(u.itemId, u.price) === 'yetersiz') toast(`${itemAdi(u.itemId)} ${u.price} coin, sende ${coin} coin var.`)
      else toast(`${itemAdi(u.itemId)} çantana eklendi.`)
      return
    }
    // gerçek: fiyat ve kilit sunucuda doğrulanır (satin_al RPC), bakiye cevaptan güncellenir
    setAliniyor(u.itemId)
    satinAlIstegi(u.itemId)
      .then((r) => {
        useBahce.setState((st) => ({ coin: r.coins, envanter: { ...st.envanter, [r.itemId]: r.newCount } }))
        toast(`${itemAdi(u.itemId)} çantana eklendi.`)
      })
      .catch((e) => toast(hataMetni(e)))
      .finally(() => setAliniyor(null))
  }

  const cantadakiler = Object.entries(envanter).filter(([, n]) => n > 0)

  return (
    <Drawer.Root open={acik} onOpenChange={(a) => { if (!a) onKapat() }}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[85] backdrop-blur-sm" style={{ background: 'rgba(12, 18, 14, 0.45)' }} />
        <Drawer.Content className="bo-kulube fixed inset-x-0 bottom-0 z-[86] mx-auto flex max-h-[82vh] max-w-2xl flex-col rounded-t-3xl">
          <div className="mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full" style={{ background: '#BBD3C0' }} />
          <div className="flex items-baseline justify-between px-6 pt-4">
            <Drawer.Title className="text-[18px] font-extrabold">Tohum kulübesi</Drawer.Title>
            <span className="bo-cip"><i />{coin} coin</span>
          </div>
          <Drawer.Description className="px-6 pt-1 text-[13px]" style={{ color: '#4A5D4E' }}>
            Ağacının türünü ve bahçenin süslerini buradan alırsın. Bir ünitenin tohumu, o ünitede ilk doğru cevabını verince açılır.
          </Drawer.Description>
          <div className="bo-sekmeler" role="tablist" aria-label="Kulübe bölümleri">
            {([['tohum', 'Tohum türleri'], ['sus', 'Süsler'], ['canta', `Çantam${cantadakiler.length ? ` (${cantadakiler.length})` : ''}`]] as const).map(([k, ad]) => (
              <button key={k} type="button" role="tab" aria-selected={sekme === k} className={sekme === k ? 'on' : ''} onClick={() => setSekme(k)}>{ad}</button>
            ))}
          </div>
          <div className="flex flex-col gap-2 overflow-y-auto px-5 pb-8 pt-2" role="tabpanel">
            {sekme !== 'canta' && hata && (
              <div className="bo-bos">
                Katalog şu an yüklenemedi.
                <button type="button" className="bo-ikincil" onClick={() => { setVeri(null); setDeneme((d) => d + 1) }}>Tekrar dene</button>
              </div>
            )}
            {sekme !== 'canta' && !hata && !veri && <div className="bo-bos">Katalog yükleniyor…</div>}
            {liste.map((u) => {
              const kilitli = !!u.unlockBadge && !veri?.badges.includes(u.unlockBadge)
              const nadir = u.rarity ? NADIRLIK[u.rarity] : null
              const yetmez = coin < u.price
              const yakinda = !yerlestirilebilir(u.itemId)
              return (
                <div key={u.itemId} className="bo-urun">
                  <span className="gorsel" aria-hidden>{urunGorseli(u.itemId)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="ad">{itemAdi(u.itemId)}</div>
                    <div className="alt">
                      {nadir && <span className="nadir" style={{ color: nadir.renk }}>{nadir.ad}</span>}
                      {kilitli && <span>Rozetle açılır</span>}
                      {envanter[u.itemId] ? <span>Çantada ×{envanter[u.itemId]}</span> : null}
                    </div>
                  </div>
                  <button type="button" className="bo-al" disabled={kilitli || yetmez || yakinda || aliniyor !== null} onClick={() => al(u)} aria-label={`${itemAdi(u.itemId)} al, ${u.price} coin`}>
                    {yakinda ? 'Yakında' : kilitli ? 'Kilitli' : aliniyor === u.itemId ? 'Alınıyor…' : `${u.price} coin`}
                  </button>
                </div>
              )
            })}
            {sekme === 'canta' && tohumSecimi && (
              <div className="bo-unite-sec">
                <div className="flex items-center justify-between">
                  <b>{itemAdi(tohumSecimi)} — hangi ünite için?</b>
                  <button type="button" className="bo-ikincil" onClick={() => setTohumSecimi(null)}>Geri</button>
                </div>
                {acikUniteler.length === 0
                  ? <div className="bo-bos">Tohumu açık bir ünite yok. Bir ünitede ilk doğru cevabını verince tohumu açılır.</div>
                  : acikUniteler.map((u) => (
                    <button key={u.subject + u.sinav + u.unite} type="button" className="bo-unite" onClick={() => { setTohumSecimi(null); onYerlestir(tohumSecimi, u) }}>
                      <i style={{ background: DERS_RENK[u.ders] ?? '#84A98C' }} aria-hidden />
                      <span className="flex-1 text-left">{u.unite}</span>
                      <small>{u.ders}{u.subject !== u.ders ? ` · ${u.subject}` : ''} · {u.sinav}</small>
                    </button>
                  ))}
                <p className="bo-not">Ağaç, ünitenin dersine ait adacığa dikilir ve o ünitede öğrendikçe büyür.</p>
              </div>
            )}
            {sekme === 'canta' && !tohumSecimi && (cantadakiler.length === 0
              ? <div className="bo-bos">Çantan boş. Tohum türleri ve süsler sekmesinden alışveriş yapabilirsin.</div>
              : cantadakiler.map(([id, n]) => (
                <div key={id} className="bo-urun">
                  <span className="gorsel" aria-hidden>{urunGorseli(id)}</span>
                  <div className="min-w-0 flex-1"><div className="ad">{itemAdi(id)}</div><div className="alt"><span>×{n}</span></div></div>
                  {!yerlestirilebilir(id)
                    ? <span className="bo-yakinda">Yakında</span>
                    : id.endsWith('_seed')
                      ? <button type="button" className="bo-al" onClick={() => setTohumSecimi(id)}>Dik</button>
                      : <button type="button" className="bo-al" onClick={() => onYerlestir(id)}>Yerleştir</button>}
                </div>
              )))}
            {useBahce.getState().mod === 'ornek' && <p className="bo-not">Örnek bahçe: alışveriş örnek bakiyeden düşer; fiyatlar sunucudaki katalogdan gelir.</p>}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
