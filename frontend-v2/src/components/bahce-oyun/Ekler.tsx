import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { Camera, Download, Share2, UserRound, Volume2, VolumeX, X } from 'lucide-react'
import { toast } from 'sonner'
import { sesAcikMi } from '../../lib/ses'
import { useBahce } from './durum'
import { kisiGorseli, DOKU, gorsel } from './gorsel'
import { foto, kamera, oyuncuKonum, yuruyus } from './kamera'
import { iyelik } from './iyelik'
import { KADEME_AD, KADEMELER, kademeSec } from './kademe'
import { MEVSIM_AD, MEVSIMLER } from './mevsim'
import { SAAT_AD, SAATLER } from './saat'
import { efekt, sesAcKapa, sesAyari, sesAyarla, type SesAyari } from './sesler'
import type { Harita } from './veri'
import { kameraAyari, kameraSec } from './yon'

/* Bahçe oyununun yan parçaları: ses ve saat tabelası, fotoğraf modu, ilk tur. */

/* ---------------- saat seçici ---------------- */
/** Günün beş saati tek yay üstünde; ortadaki "Şimdi" gerçek saate döner. */
function SaatSecici() {
  const saat = useBahce((s) => s.saat)
  const simdi = useBahce((s) => s.simdikiSaat)
  const sec = useBahce((s) => s.saatSec)
  return (
    <div className="bo-saatler" role="radiogroup" aria-label="Bahçenin saati">
      {SAATLER.map((s) => (
        <button key={s} type="button" role="radio" aria-checked={(saat ?? simdi) === s} className={s} onClick={() => sec(s)}>
          <i aria-hidden /><span>{SAAT_AD[s]}</span>
        </button>
      ))}
      <button type="button" className="simdi" aria-pressed={saat === null} onClick={() => sec(null)}>{saat === null ? 'Gerçek saatle ilerliyor' : 'Gerçek saate dön'}</button>
    </div>
  )
}

/* ---------------- mevsim seçici ---------------- */
function MevsimSecici() {
  const mevsim = useBahce((s) => s.mevsim)
  const sec = useBahce((s) => s.mevsimSec)
  return (
    <div className="bo-kademe bo-mevsim" role="radiogroup" aria-label="Bahçenin mevsimi">
      {([null, ...MEVSIMLER] as const).map((m) => (
        <button key={m ?? 'takvim'} type="button" role="radio" aria-checked={mevsim === m} onClick={() => { efekt('tahta'); sec(m) }}>{m ? MEVSIM_AD[m] : 'Takvim'}</button>
      ))}
    </div>
  )
}

/* ---------------- ayar tabelası ---------------- */
export function AyarPenceresi({ acik, onKapat, onKarakter }: { acik: boolean; onKapat: () => void; onKarakter: () => void }) {
  const karakter = useBahce((s) => s.karakter)
  const kademe = useBahce((s) => s.kademe)
  const [ses, setSes] = useState(sesAcikMi)
  const [izler, setIzler] = useState(kameraAyari.izler)
  const [a, setA] = useState<SesAyari>(sesAyari)
  const degis = (k: keyof SesAyari, v: number) => { const y = { ...a, [k]: v }; setA(y); sesAyarla(y) }
  return (
    <Dialog.Root open={acik} onOpenChange={(x) => { if (!x) onKapat() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="bo-perde" />
        <Dialog.Content className="bo-kunye bo-ayar" style={DOKU} aria-describedby={undefined}>
          <span className="delik" aria-hidden />
          <Dialog.Close className="bo-kapat" aria-label="Kapat"><X size={22} strokeWidth={3} /></Dialog.Close>
          <Dialog.Title className="baslik">Bahçe ayarları</Dialog.Title>
          <button type="button" className="bo-tahta ham" onClick={() => { onKapat(); onKarakter() }}><img src={kisiGorseli(karakter)} alt="" />Karakterini değiştir</button>
          <button type="button" className={'bo-tahta' + (ses ? ' ham' : '')} aria-pressed={ses} onClick={() => { const y = sesAcKapa(); setSes(y); if (y) efekt('tahta') }}>
            {ses ? <><Volume2 size={20} strokeWidth={2.8} aria-hidden />Sesi kapat</> : <><VolumeX size={20} strokeWidth={2.8} aria-hidden />Sesi aç</>}
          </button>
          <div className="suruler" data-kapali={!ses || undefined}>
            {([['muzik', 'Müzik'], ['doga', 'Doğa'], ['efekt', 'Adım ve eşya']] as const).map(([k, ad]) => (
              <label key={k}>
                <span>{ad}</span>
                <input
                  type="range" min={0} max={100} value={Math.round(a[k] * 100)} disabled={!ses} style={{ '--d': a[k] } as React.CSSProperties}
                  onChange={(e) => degis(k, Number(e.target.value) / 100)} onPointerUp={() => { if (k === 'efekt') efekt('koy') }}
                />
              </label>
            ))}
          </div>
          <h3>Bahçenin saati</h3>
          <SaatSecici />
          <h3>Bahçenin mevsimi</h3>
          <MevsimSecici />
          <h3>Kamera</h3>
          <div className="bo-kademe" style={{ gridTemplateColumns: '1fr 1fr' }} role="radiogroup" aria-label="Kamera">
            {[false, true].map((x) => (
              <button key={String(x)} type="button" role="radio" aria-checked={izler === x} onClick={() => { efekt('tahta'); kameraSec(x); setIzler(x) }}>{x ? 'Karakteri izler' : 'Sabit'}</button>
            ))}
          </div>
          <p className="not">{izler ? 'Karakter dönünce görüntü de döner. Başını ağrıtırsa Sabit’i seç.' : 'Görüntü kendiliğinden dönmez. Bakışını çevirmek için ekranı sürükle.'}</p>
          <h3>Görüntü</h3>
          <div className="bo-kademe" role="radiogroup" aria-label="Görüntü kademesi">
            {([null, ...KADEMELER] as const).map((k) => (
              <button key={k ?? 'oto'} type="button" role="radio" aria-checked={kademe === k} onClick={() => { efekt('tahta'); kademeSec(k); useBahce.setState({ kademe: k }) }}>{k ? KADEME_AD[k] : 'Otomatik'}</button>
            ))}
          </div>
          <p className="not">{kademe ? 'Oyun takılırsa Hafif’i seç.' : 'Cihazının gücüne göre ayarlanır.'}</p>
          <p className="bo-kaynak">Karakterler: KayKit Adventurers, Kay Lousberg (CC0). Tilki modeli: PixelMannen, tomkranis, @AsoboStudio ve @scurest (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ---------------- fotoğraf ---------------- */
const yukle = (src: string) => new Promise<HTMLImageElement>((tamam, hata) => { const r = new Image(); r.onload = () => tamam(r); r.onerror = hata; r.src = src })

/** Sahne görüntüsünden 4:5 bahçe kartpostalı: kraft kenar, altta tarih ve ağaç sayısı. */
async function kartpostal(sahne: HTMLCanvasElement, agacSayisi: number, baslik: string): Promise<Blob> {
  await document.fonts.load("800 40px 'Bricolage'", 'Bahçem ğışö').catch(() => {})
  const W = 1200, H = 1500, K = 56, FH = 1180
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const x = c.getContext('2d')!
  const zemin = x.createLinearGradient(0, 0, W * 0.4, H)
  zemin.addColorStop(0, '#ecca99'); zemin.addColorStop(1, '#d3a66d')
  x.fillStyle = zemin; x.fillRect(0, 0, W, H)
  // kâğıt lifleri
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * Math.PI, u = 3 + Math.random() * 12, px = Math.random() * W, py = Math.random() * H
    x.strokeStyle = Math.random() < 0.6 ? 'rgba(90,52,20,.10)' : 'rgba(255,240,210,.20)'
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * u, py + Math.sin(a) * u); x.stroke()
  }
  const fw = W - K * 2, oran = fw / FH, so = sahne.width / sahne.height
  const sw = so > oran ? sahne.height * oran : sahne.width, sh = so > oran ? sahne.height : sahne.width / oran
  x.drawImage(sahne, (sahne.width - sw) / 2, (sahne.height - sh) / 2, sw, sh, K, K, fw, FH)
  x.strokeStyle = 'rgba(60,34,14,.55)'; x.lineWidth = 3; x.strokeRect(K + 1.5, K + 1.5, fw - 3, FH - 3)
  x.fillStyle = '#2b1a0e'; x.textBaseline = 'alphabetic'
  let punto = 92
  do x.font = `800 ${punto}px 'Bricolage', sans-serif`; while (x.measureText(baslik).width > W - K * 2 - 220 && (punto -= 4) > 40)
  x.fillText(baslik, K, H - 142)
  x.font = "800 38px 'Bricolage', sans-serif"; x.fillStyle = '#5a351d'
  const tarih = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
  x.fillText(agacSayisi ? `${tarih}, ${agacSayisi} ağaç` : tarih, K, H - 78)
  // pul: filiz
  const filiz = await yukle(gorsel('filiz')).catch(() => null)
  if (filiz) {
    x.save(); x.translate(W - K - 104, H - 134); x.rotate(0.07)
    x.fillStyle = '#fff1d2'; x.fillRect(-84, -98, 168, 196)
    x.fillStyle = '#d7a878'
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { x.beginPath(); x.arc(-84 + i * 21, s * 98, 7, 0, 7); x.fill() }
    for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 84, -98 + i * 21.8, 7, 0, 7); x.fill() }
    x.fillStyle = '#7fb0d6'; x.fillRect(-64, -78, 128, 156)
    x.fillStyle = '#5d8a45'; x.fillRect(-64, 36, 128, 42)
    x.drawImage(filiz, -52, 46 - 104 * (filiz.height / filiz.width), 104, 104 * (filiz.height / filiz.width))
    x.restore()
  }
  return new Promise((tamam, hata) => c.toBlob((b) => (b ? tamam(b) : hata(new Error('foto'))), 'image/jpeg', 0.92))
}

export function FotoModu() {
  const [kart, setKart] = useState<{ url: string; dosya: File } | null>(null)
  const [patla, setPatla] = useState(false)
  const [cekiyor, setCekiyor] = useState(false)
  const once = useRef({ zoom: kamera.zoomH, yaw: kamera.yawH })
  const cikRef = useRef(() => {})
  const cik = () => { kamera.zoomH = once.current.zoom; kamera.yawH = once.current.yaw; useBahce.setState({ fotoAcik: false }) }
  cikRef.current = () => { if (kart) setKart(null); else cik() }
  useEffect(() => {
    const tus = (e: KeyboardEvent) => { if (e.code === 'Escape') { cikRef.current(); e.preventDefault() } }
    window.addEventListener('keydown', tus)
    return () => window.removeEventListener('keydown', tus)
  }, [])
  useEffect(() => () => { if (kart) URL.revokeObjectURL(kart.url) }, [kart])

  const cek = async () => {
    const c = foto.cek?.()
    if (!c || cekiyor) return
    efekt('deklansor')
    setPatla(true); window.setTimeout(() => setPatla(false), 260)
    setCekiyor(true)
    try {
      const st = useBahce.getState()
      const b = await kartpostal(c, st.mod === 'ornek' ? 0 : st.dikili.filter((d) => d.tur === 'agac').length, st.sahip ? `${iyelik(st.sahip)} bahçesi` : 'Bahçem')
      setKart({ url: URL.createObjectURL(b), dosya: new File([b], 'bahcem.jpg', { type: 'image/jpeg' }) })
    } catch { toast('Fotoğraf çekilemedi. Yeniden dene.') } finally { setCekiyor(false) }
  }
  const paylasilir = !!kart && typeof navigator.canShare === 'function' && navigator.canShare({ files: [kart.dosya] })
  const paylas = () => { if (kart) navigator.share({ files: [kart.dosya] }).catch((e: Error) => { if (e.name !== 'AbortError') toast('Paylaşım açılamadı. Fotoğrafı kaydedip gönderebilirsin.') }) }
  const indir = () => { if (!kart) return; const a = document.createElement('a'); a.href = kart.url; a.download = 'bahcem.jpg'; a.click() }

  return (
    <>
      {!kart && <div className="bo-vizor" aria-hidden><i /></div>}
      {patla && <div className="bo-flas" aria-hidden />}
      <button type="button" className="bo-kapat bo-foto-kapat" aria-label="Fotoğraf modundan çık" onClick={() => cikRef.current()}><X size={24} strokeWidth={3} /></button>
      {!kart && (
        <div className="bo-foto" role="region" aria-label="Fotoğraf modu">
          <SaatSecici />
          <div className="sira">
            <button type="button" className="kutuk" title="Yüzünü göster" aria-label="Karakterin yüzünü göster" onClick={() => { kamera.yawH = oyuncuKonum.yon; kamera.zoomH = -0.5 }}><UserRound size={26} strokeWidth={2.8} /></button>
            <button type="button" className="kutuk buyuk" aria-label="Fotoğraf çek" disabled={cekiyor} onClick={() => void cek()}><Camera size={42} strokeWidth={2.4} /></button>
            <button type="button" className="kutuk" title="Bahçenin tamamı" aria-label="Bahçenin tamamını göster" onClick={() => { kamera.zoomH = 0.75 }}><img src={gorsel('agac_dev_agac')} alt="" /></button>
          </div>
        </div>
      )}
      {kart && (
        <div className="bo-baski" role="dialog" aria-label="Çektiğin fotoğraf">
          <img src={kart.url} alt="Bahçenin kartpostalı" />
          <div className="sira">
            {paylasilir && <button type="button" className="bo-tahta" onClick={paylas}><Share2 size={19} strokeWidth={2.8} aria-hidden />Paylaş</button>}
            <button type="button" className={'bo-tahta' + (paylasilir ? ' ham' : '')} onClick={indir}><Download size={19} strokeWidth={2.8} aria-hidden />Kaydet</button>
            <button type="button" className="bo-tahta ham" onClick={() => setKart(null)}>Yeniden çek</button>
          </div>
        </div>
      )}
    </>
  )
}

/* ---------------- ilk tur ---------------- */
/** Üç adım, üç iş: her adım öğrenci onu yapınca kendiliğinden geçer. */
export function IlkTur({ har, dokunmatik }: { har: Harita; dokunmatik: boolean }) {
  const tur = useBahce((s) => s.tur)
  const gec = useBahce((s) => s.turGec)
  const mesgul = useBahce((s) => s.secimAcik || s.anlar.length > 0 || s.fotoAcik || s.yerlestirme !== null || s.sahne !== null)
  // telefonda not, seçim kartıyla aynı yerde durur; kart çıkınca yerini ona bırakır
  const soruLazim = useBahce((s) => s.mod === 'gercek' && !s.acikUniteler.length && !s.dikili.length)
  const git = useNavigate()
  const kartVar = useBahce((s) => dokunmatik && s.secim !== null)
  useEffect(() => {
    if (tur !== 1 || mesgul) return
    const bas = { x: oyuncuKonum.x, z: oyuncuKonum.z }
    const id = window.setInterval(() => { if (Math.hypot(oyuncuKonum.x - bas.x, oyuncuKonum.z - bas.z) > 1.6) { efekt('koy'); gec(2) } }, 200)
    return () => clearInterval(id)
  }, [tur, mesgul, gec])
  if ((tur !== 1 && tur !== 2) || mesgul || kartVar) return null
  const kulube = har.yer.find((y) => y.id === 'kulube')
  // hiç doğru cevabı olmayan öğrenciyi alamayacağı tohuma yollamanın anlamı yok
  const once = tur === 2 && soruLazim
  return (
    <div className="bo-tur" role="status">
      <div className="nokta" aria-label={`3 adımdan ${tur}.`}>{[1, 2, 3].map((n) => <i key={n} className={n <= tur ? 'on' : ''} />)}</div>
      {tur === 1
        ? <p><b>Bahçende yürü</b>{dokunmatik ? 'Gitmek istediğin yere dokun ya da soldaki kütüğü sürükle.' : <>Bir yere tıkla ya da <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> tuşlarını kullan.</>}</p>
        : once ? <p><b>İlk ağacın bir doğru cevap uzakta</b>Bir dersten ilk doğrunu yapınca o dersin çiti kalkar, ünitenin tohumu açılır. İlk 20 coin de bizden.</p>
        : <p><b>Tohum kulübesine git</b>Ağaçlarının tohumları orada. Yanına varınca “Kulübeye gir” düğmesi çıkar.</p>}
      <div className="sira">
        {once && <button type="button" className="bo-tahta" onClick={() => git('/konular')}>Soru çöz</button>}
        {tur === 2 && !once && kulube && <button type="button" className="bo-tahta" onClick={() => yuruyus.git(kulube.p[0], kulube.p[1])}>Beni götür</button>}
        <button type="button" className="bo-tahta ham" onClick={() => gec(null)}>{once ? 'Önce gezeyim' : 'Turu geç'}</button>
      </div>
    </div>
  )
}
