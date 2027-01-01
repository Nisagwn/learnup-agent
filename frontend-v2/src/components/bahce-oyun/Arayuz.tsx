import { useEffect, useMemo, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { CloudRain, Droplet, Flower2, PawPrint, Sparkles, Sprout, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { urunAdi } from './gorsel'
import { cukurlar } from './cukur'
import { SURPRIZ_METIN, surprizKonum } from './surpriz'
import { useBahce } from './durum'
import { oyuncuKonum, yuruyus } from './kamera'
import { agacTuru, DOKU, gorsel, turGorseli } from './gorsel'
import { DERS_RENK, EVRE_AD, type Agac, type Harita } from './veri'

/* Bahçe oyununun DOM arayüz parçaları: mini harita, bakiye, künye, an kartı (kulübe: Kulube.tsx).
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
    x.fillStyle = '#5d8a45'; x.fillRect(0, 0, 300, 300)
    x.fillStyle = '#79a857'; x.beginPath(); x.arc(O, O, har.sinir_r * S, 0, 7); x.fill()
    x.fillStyle = '#d9b27c'; x.beginPath(); x.arc(O, O, 16.6 * S, 0, 7); x.fill()
    for (const a of har.adacik) {
      x.beginPath()
      a.sinir.forEach((p, i) => { const q = P(p); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]) })
      x.closePath()
      x.fillStyle = DERS_RENK[a.ad] ?? '#84A98C'
      if (a.kilitli) x.fillStyle = '#8d8f6b'
      x.fill()
      x.strokeStyle = 'rgba(60, 36, 18, 0.45)'; x.lineWidth = 2.5; x.stroke()
    }
    const gol = har.yer.find((y) => y.id === 'gol')
    if (gol) { const q = P(gol.p); x.fillStyle = '#3c9fc4'; x.beginPath(); x.ellipse(q[0], q[1], 12, 8, 0, 0, 7); x.fill() }
    x.fillStyle = '#8a5a33'
    for (const id of ['kulube', 'kuyu', 'kameriye'] as const) { const y = har.yer.find((v) => v.id === id); if (y) { const q = P(y.p); x.fillRect(q[0] - 5, q[1] - 5, 10, 10) } }
    return { c, S, O }
  }, [har])

  useEffect(() => {
    let iz = 0, son = ''
    const ciz = () => {
      iz = requestAnimationFrame(ciz)
      const cv = ref.current
      // oyuncu kıpırdamadıysa harita yeniden çizilmez
      const hal = `${oyuncuKonum.x.toFixed(1)},${oyuncuKonum.z.toFixed(1)},${oyuncuKonum.yon.toFixed(1)}`
      if (!cv || hal === son) return
      son = hal
      const x = cv.getContext('2d')!
      x.clearRect(0, 0, 300, 300)
      x.save(); x.beginPath(); x.arc(150, 150, 148, 0, 7); x.clip(); x.drawImage(zemin.c, 0, 0); x.restore()
      const px = zemin.O + oyuncuKonum.x * zemin.S, pz = zemin.O + oyuncuKonum.z * zemin.S
      x.save(); x.translate(px, pz); x.rotate(-oyuncuKonum.yon)
      x.fillStyle = '#F4B23E'; x.strokeStyle = '#3c2412'; x.lineWidth = 7; x.lineJoin = 'round'
      x.beginPath(); x.moveTo(0, 19); x.lineTo(-13, -12); x.lineTo(0, -5); x.lineTo(13, -12); x.closePath(); x.stroke(); x.fill()
      x.restore()
    }
    ciz()
    return () => cancelAnimationFrame(iz)
  }, [zemin])

  return (
    <div className="bo-harita"><canvas
      ref={ref}
      width={300}
      height={300}
      // fareyle/dokunarak kısayol; klavye kullanıcısı tuşlarla yürür
      aria-hidden="true"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const x = (((e.clientX - r.left) / r.width) * 300 - zemin.O) / zemin.S
        const z = (((e.clientY - r.top) / r.height) * 300 - zemin.O) / zemin.S
        yuruyus.git(x, z, true)
      }}
    /></div>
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
  const dikili = useBahce((s) => s.dikili)
  if (!an) return null
  const agac = an.tur !== 'kilit' ? dikili.find((d) => d.id === an.id)?.agac : undefined
  const baslik = an.tur === 'kilit' ? `${an.ad} adacığı açıldı` : an.tur === 'cicek' ? 'Dibinde çiçek açtı' : `${an.unite} ${an.yeni >= 0.8 ? 'ulu ağaç' : 'fidan'} oldu`
  const alt = an.tur === 'kilit'
    ? 'Bu derste ilk doğru cevabını verdin. Tohumu açılan üniteleri artık buraya dikebilirsin.'
    : an.tur === 'cicek' ? `${an.unite} ünitesinde takıldığın bir konuyu çözdün. Yabani ot gitti.`
    : `Bu ünitede ustalığın %${Math.round(an.onceki * 100)} idi, şimdi %${Math.round(an.yeni * 100)}.`
  return (
    <div className="bo-an">
      {agac && <img src={turGorseli(agacTuru(agac, dikili))} alt="" className="portre" />}
      <div role="status" aria-live="polite">
        <h3>{baslik}</h3>
        <p>{alt}</p>
      </div>
      <button type="button" className="bo-tahta ham" onClick={atla}>{kalan > 1 ? `Atla (${kalan})` : 'Atla'}</button>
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
      <Droplet size={17} fill="#8fd6f2" color="#d8f3ff" aria-hidden />{susuz.length === 1 ? '1 ağaç susadı' : `${susuz.length} ağaç susadı`}
    </button>
  )
}

/* ---------------- ağacını bekleyen üniteler ---------------- */
export function EkimHaberi() {
  const n = useBahce((d) => d.acikUniteler.length)
  const goster = useBahce((d) => d.mod === 'gercek' && d.tur === null && !d.secimAcik && !d.dikili.some((x) => x.agac?.evre === 'susuz'))
  const mesgul = useBahce((d) => d.anlar.length > 0 || d.sahne !== null || d.yerlestirme !== null || d.secimAcik)
  if (!n || !goster) return null
  const git = () => {
    const uzak = (c: { x: number; z: number }) => Math.hypot(c.x - oyuncuKonum.x, c.z - oyuncuKonum.z)
    const c = [...cukurlar.liste].sort((a, b) => uzak(a) - uzak(b))[0]
    if (c) yuruyus.git(c.x, c.z + 1, true)
  }
  return <button type="button" className="bo-haber-satir" disabled={mesgul} title="Yerine git" onClick={git}><Sprout size={17} color="#bfe89a" strokeWidth={2.6} aria-hidden />{n === 1 ? '1 ünite ağacını bekliyor' : `${n} ünite ağacını bekliyor`}</button>
}

/* ---------------- günün sürprizi ---------------- */
const HABER_SIMGE = { yagmur: CloudRain, kelebek: Flower2, tilki: PawPrint, tohum: Sparkles, mantar: Sparkles }
/** Tek satır haber. Basınca oraya yürünür; alınınca kaybolur. Görev listesi değildir. */
export function SurprizHaberi() {
  const mesgulSecim = useBahce((d) => d.secimAcik)
  const s = useBahce((d) => d.surpriz)
  const mesgul = useBahce((d) => d.anlar.length > 0 || d.sahne !== null || d.yerlestirme !== null || d.secimAcik)
  if (!s || mesgulSecim || (!s.alinabilir && s.tur !== 'yagmur' && s.tur !== 'kelebek')) return null
  const Simge = HABER_SIMGE[s.tur], ic = <><Simge size={17} color="#ffe39a" strokeWidth={2.6} aria-hidden />{SURPRIZ_METIN[s.tur].haber}</>
  if (s.tur === 'yagmur') return <p className="bo-haber-satir">{ic}</p>
  return <button type="button" className="bo-haber-satir" disabled={mesgul} title="Yanına git" onClick={() => yuruyus.git(surprizKonum.x, surprizKonum.z, true)}>{ic}</button>
}

/* ---------------- bakiye ve kova ---------------- */
/** Bakiye eski sayıdan yenisine sayarak geçer; artarken uçan sikkelerin varmasını bekler. */
function useSayan(deger: number, bahce: string) {
  const [gorunen, setGorunen] = useState(deger), simdi = useRef(deger), oncekiBahce = useRef(bahce)
  useEffect(() => {
    const bas = simdi.current, fark = deger - bas
    const yaz = (n: number) => { simdi.current = n; setGorunen(n) }
    const yeniBahce = oncekiBahce.current !== bahce
    oncekiBahce.current = bahce
    // ilk yükleme ve hareket azaltma: saymadan yazılır
    if (!fark || yeniBahce || matchMedia('(prefers-reduced-motion: reduce)').matches) { yaz(deger); return }
    const t0 = performance.now() + (fark > 0 ? 850 : 0), sure = 500
    let raf = 0
    const adim = (t: number) => { const o = Math.max(0, Math.min(1, (t - t0) / sure)); yaz(Math.round(bas + fark * o)); if (o < 1) raf = requestAnimationFrame(adim) }
    raf = requestAnimationFrame(adim)
    return () => cancelAnimationFrame(raf)
  }, [deger, bahce])
  return gorunen
}
export function Bakiye({ coinRef }: { coinRef: React.RefObject<HTMLSpanElement | null> }) {
  const coin = useSayan(useBahce((s) => s.coin), useBahce((s) => s.mod))
  const kova = useBahce((s) => s.kova)
  // kova yalnız işe yarayacağı zaman görünür
  const susuz = useBahce((s) => s.mod === 'ornek' || s.dikili.some((d) => d.agac?.evre === 'susuz'))
  return (
    <div className="bo-bakiye">
      <div className="satir"><img src={gorsel('sikke')} alt="" /><span ref={coinRef} className="sayi">{coin.toLocaleString('tr-TR')}</span><span className="sr-only">coin</span></div>
      {(kova || susuz) && <div className="satir kova"><img src={gorsel(kova ? 'kova_dolu' : 'kova_bos')} alt="" /><span>{kova ? 'Kova dolu' : 'Kova boş'}</span></div>}
    </div>
  )
}

/* ---------------- büyüme dalı ---------------- */
/** Ustalık bir dal üstünde: %25'te fidan, %80'de ulu ağaç tomurcuğu. */
export function BuyumeDali({ ustalik, yazisiz }: { ustalik: number; yazisiz?: boolean }) {
  const y = Math.round(ustalik * 100), W = 300, dal = 'M4 26C50 18 80 31 128 24S220 15 296 20'
  const yaprak = [16, 40, 54, 68, 92]
  const konum = (t: number): [number, number] => [4 + (292 * t) / 100, 24 - 3.5 * Math.sin(t / 15) - t / 40]
  return (
    <div className="bo-dal">
      <svg viewBox={`0 0 ${W} 40`} role="img" aria-label={`Ustalık yüzde ${y}`}>
        <path d={dal} fill="none" stroke="rgba(60,36,18,.28)" strokeWidth="5" strokeLinecap="round" />
        <path d={dal} fill="none" stroke="#5a351d" strokeWidth="6" strokeLinecap="round" pathLength={100} strokeDasharray={`${y} 200`} />
        {yaprak.map((t, i) => { const [x, yy] = konum(t); return <path key={t} transform={`translate(${x} ${yy}) rotate(${i % 2 ? 40 : -52})`} d="M0 0C4-8 13-9 18 0 13 6 5 6 0 0Z" fill={t <= y ? '#3f8a3a' : 'none'} stroke={t <= y ? 'none' : 'rgba(60,36,18,.32)'} strokeWidth="1.5" /> })}
        {[25, 80].map((t) => { const [x, yy] = konum(t); return <circle key={t} cx={x} cy={yy} r="8" fill={t <= y ? '#F4B23E' : '#d8b283'} stroke="#5a351d" strokeWidth="2.5" /> })}
      </svg>
      {!yazisiz && <div className="yazi" aria-hidden><span style={{ left: '25%' }}>Fidan</span><span style={{ left: '80%' }}>Ulu ağaç</span></div>}
    </div>
  )
}

/* ---------------- künye ---------------- */
export function KunyePenceresi({ agac, onKapat, onTurDegistir }: { agac: Agac | null; onKapat: () => void; onTurDegistir: (nesneId: string, itemId: string) => void }) {
  const dikili = useBahce((s) => s.dikili)
  const envanter = useBahce((s) => s.envanter)
  const gercek = useBahce((s) => s.mod === 'gercek')
  const git = useNavigate()
  const [yeniTur, setYeniTur] = useState<string | null>(null)
  useEffect(() => setYeniTur(null), [agac])
  const calis = () => { if (agac) git(`/konular?ders=${encodeURIComponent(agac.subject ?? agac.ders)}&unite=${encodeURIComponent(`${agac.sinav}|${agac.unite}`)}`) }
  const nesne = agac ? dikili.find((d) => d.agac === agac) : undefined
  const tohumlar = nesne && gercek ? Object.entries(envanter).filter(([id, n]) => n > 0 && id.endsWith('_seed') && id !== nesne.itemId).map(([id]) => id) : []
  // susamış ağacın evresi ustalığından okunur (susama evre değildir)
  const sira = agac ? ({ tohum: 0, fidan: 1, ulu: 2, susuz: agac.ustalik >= 0.8 ? 2 : 1 } as const)[agac.evre] : 0
  const resim = agac ? turGorseli(agacTuru(agac, dikili)) : ''
  return (
    <Dialog.Root open={!!agac} onOpenChange={(a) => { if (!a) onKapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="bo-perde" />
        <Dialog.Content className="bo-kunye" style={DOKU}>
          {agac && (
            <>
              <span className="delik" aria-hidden />
              <Dialog.Close className="bo-kapat" aria-label="Kapat"><X size={22} strokeWidth={3} /></Dialog.Close>
              <Dialog.Title className="baslik">{agac.unite}</Dialog.Title>
              <Dialog.Description className="alt"><i style={{ background: DERS_RENK[agac.ders] ?? '#2A5A3B' }} aria-hidden />{agac.ders}, {EVRE_AD[agac.evre].toLocaleLowerCase('tr')}</Dialog.Description>
              <ol className="bo-boylar">
                {(['tohum', 'fidan', 'ulu'] as const).map((e, i) => (
                  <li key={e} className={i === sira ? 'simdi' : i < sira ? 'gecti' : 'gelecek'} aria-current={i === sira ? 'step' : undefined}>
                    <img src={i ? resim : gorsel('filiz')} alt="" />
                    <span>{EVRE_AD[e]}</span>
                  </li>
                ))}
              </ol>
              <BuyumeDali ustalik={agac.ustalik} yazisiz />
              <p className="durum">
                <b>Ustalık %{Math.round(agac.ustalik * 100)}</b>
                <span>{agac.evre === 'susuz'
                  ? 'Tekrar vakti geldi. Bu üniteden soru çözünce kendiliğinden yeşerir. Kuyu suyu da 3 gün idare eder.'
                  : sira === 0 ? '%25 olunca fidan olacak.' : sira === 1 ? '%80 olunca ulu ağaç olacak.' : 'Tam boyuna ulaştı.'}</span>
              </p>
              {gercek && agac.sinav && <button type="button" className="bo-tahta calis" onClick={calis}>{agac.evre === 'susuz' ? 'Bu üniteyi tekrar et' : 'Bu üniteye çalış'}</button>}
              {!!agac.otlar?.length && (
                <section className="dip">
                  <h3>Dibindeki yabani otlar</h3>
                  <p>Her biri üst üste yanlış yaptığın bir konu. Aynı konudan art arda 3 doğru yapınca ot gider, yerine çiçek açar.</p>
                  <ul>
                    {agac.otlar.map((o) => (
                      <li key={o.konuId}>
                        <div><b>{o.konu}</b>{o.ipucu && <span>{o.ipucu}</span>}</div>
                        {gercek && <button type="button" className="bo-tahta ham" onClick={() => git('/coz', { state: { source: 'konu', konuId: o.konuId, subject: agac.subject ?? agac.ders, title: `${agac.subject ?? agac.ders}, ${o.konu}` } })}>Çalış</button>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {tohumlar.length > 0 && nesne && (
                <section className="dip">
                  <h3>Türünü değiştir</h3>
                  <p>Çantandaki bir tohumu kullanır. Ağacın boyu ve ustalığı aynı kalır.</p>
                  <div className="turler">
                    {tohumlar.map((id) => <button key={id} type="button" aria-pressed={yeniTur === id} aria-label={urunAdi(id)} title={urunAdi(id)} onClick={() => setYeniTur(id)}><img src={turGorseli(id)} alt="" /></button>)}
                  </div>
                  {yeniTur && <button type="button" className="bo-tahta" onClick={() => { onTurDegistir(nesne.id, yeniTur); setYeniTur(null) }}>{urunAdi(yeniTur).replace(/ Tohumu$/i, '')} yap</button>}
                </section>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
