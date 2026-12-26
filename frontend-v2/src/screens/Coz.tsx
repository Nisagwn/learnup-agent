import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { CizimAlani, KalemKutusu, useKalemlik } from '../components/Kalemlik'
import { cn } from '../lib/cn'
import { Icon } from '../ui'
import { MathMarkdown } from '../components/MathMarkdown'
import { apiGet, apiPost } from '../lib/api.js'
import { sesAcikMi, sesToggle, sesDogru, sesYanlis, sesFanfar } from '../lib/ses'
import { bahceOzetiYenile, useBahceOzeti } from '../lib/bahceOzet'
import { donusYeri } from '../lib/yon'
import { bugunuTazele } from '../lib/veriler'
import { devamYaz, yarimKalan } from '../lib/devam'
import { buyumeBul, ustalikOku, type Buyume } from '../lib/bahceBuyume'
import { BuyumeAni } from '../components/BuyumeAni'
import './coz.css'
import type { CevapSonucu, CozKaynak, CozSpec, HavuzSoru, TestOzeti, TestYanlis } from '../lib/types'

const KOPTU = 'Cevabın kaydedilemedi. Seçimin duruyor, bağlantını kontrol edip yeniden dene.'
const HARFLER = ['A', 'B', 'C', 'D', 'E'] as const

/* ═══════════════════════════════════════════════════════════════════════════
   ÇÖZ — odak modu: nav yok, kart yok, süs yok (stil: coz.css). Temayı izler.
   Kaynaklar:
     ai        → havuzdan kazanım/öneri seti (10)
     osym      → çıkmış sorular (TEST modu: geri bildirim sona kadar SESSİZ)
     review    → SRS vadesi gelen kartlar (pratik: anlık geri bildirim)
     tanisma   → karma yerleştirme seti (placement:true → K=0.3 hızlı yakınsama)
     antrenman → adaptif /practice/next döngüsü (zorluk merdiveni + pedagojik ipucu)
   Sunucu-otoriter puanlama: /answers havuzdan okur; istemci iddiası bağlayıcı değil.
   Klavye: A–E şık seçer, Enter ya da sağ ok kontrol eder ve ilerletir.
   ═══════════════════════════════════════════════════════════════════════════ */

export function Coz() {
  const nav = useNavigate()
  const loc = useLocation()
  // Sayfa yenilendiyse set baştan başlamaz, bu gezinmede kaldığı yerden sürer.
  const spec = useMemo(() => yarimKalan(loc.key) ?? (loc.state as CozSpec | null) ?? null, [loc.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const kaynak = spec?.source ?? 'ai'

  // loc.key her gezinmede değişir → köprüden ("tekrar önerilir") yeni set gelince remount.
  if (kaynak === 'antrenman') {
    return <Kabuk><Antrenman key={loc.key} spec={spec} cikis={() => nav(donusYeri().yol)} /></Kabuk>
  }
  return <Kabuk><SetCozumu key={loc.key} spec={spec} kaynak={kaynak} /></Kabuk>
}

const Kabuk = ({ children }: { children: ReactNode }) => <div className="cz">{children}</div>

/** Set başlarken ustalığın fotoğrafını çeker; bitince karşılaştırıp büyüyen ağacı verir. */
function useBuyume(bitti: boolean): Buyume | null {
  const once = useRef<ReturnType<typeof ustalikOku> | null>(null)
  const [b, setB] = useState<Buyume | null>(null)
  useEffect(() => { once.current ??= ustalikOku() }, [])
  useEffect(() => {
    if (!bitti || !once.current) return
    let iptal = false
    const simdi = ustalikOku()
    void Promise.all([once.current, simdi]).then(([o, s]) => { if (!iptal) setB(buyumeBul(o, s)) })
    once.current = simdi // aynı set yeniden çözülürse yeni başlangıç burası
    void bugunuTazele()
    bahceOzetiYenile()   // tekrar yapıldıysa menüdeki susamış ağaç sayısı düşer
    return () => { iptal = true }
  }, [bitti])
  return bitti ? b : null
}

/* ═══ ORTAK PARÇALAR ═════════════════════════════════════════════════════════ */

/** İlerleme: her soru bir çizgi. Sayı da ekranda yazar ("4. soru"); çizgi tek kaynak değil. */
export function Yol({ toplam, biten, simdi }: { toplam: number; biten: number; simdi?: number }) {
  return (
    <div className="cz-yol" role="progressbar" aria-label="İlerleme" aria-valuenow={biten} aria-valuemin={0} aria-valuemax={toplam}>
      {Array.from({ length: toplam }, (_, i) => <i key={i} className={i < biten ? 'bitti' : i === simdi ? 'simdi' : undefined} />)}
    </div>
  )
}

/** Punto metnin boyuna göre: kısa işlem büyük yazılır, paragraf sorusu okunur boyda kalır. */
export function SoruMetni({ children }: { children: string }) {
  const boy = children.length < 110 ? 'kisa' : children.length < 280 ? 'orta' : 'uzun'
  return <div className={cn('cz-soru', boy)}><MathMarkdown inline={!children.includes('\n\n')}>{children}</MathMarkdown></div>
}

/** Şıklar. Sonuç SUNUCUDAN gelir; dogruSik çözülemediyse hiçbir şık "doğru" boyanmaz. */
export function Siklar({ siklar, secili, geri, dogruSik, onSec }: {
  siklar: [harf: string, metin: string][]
  secili: string | null
  geri: boolean
  dogruSik: string | null
  onSec: (harf: string) => void
}) {
  const kisa = siklar.every(([, metin]) => metin.length < 24)
  return (
    <div className={cn('cz-siklar', kisa && 'kisa')}>
      {siklar.map(([L, metin]) => {
        const sec = secili === L
        const dogru = geri && dogruSik === L
        // Sunucu doğru şıkkı vermediyse seçilen "yanlış" DENMEZ, yalnız "Seçtin" kalır.
        const yanlis = geri && sec && dogruSik != null && !dogru
        return (
          <button
            key={L} type="button" disabled={geri} aria-pressed={sec}
            className={cn('cz-sik', dogru ? 'dogru' : yanlis ? 'yanlis' : sec ? 'secili' : geri && 'soluk')}
            onClick={() => onSec(L)}
          >
            <b>{L}</b>
            <span><MathMarkdown inline>{metin}</MathMarkdown></span>
            {dogru ? <em>{sec ? 'Doğru' : 'Doğru cevap'}</em> : sec && <em>{yanlis ? 'Senin cevabın' : 'Seçtin'}</em>}
          </button>
        )
      })}
    </div>
  )
}

/** Cevaptan sonraki açıklama. Açılınca görünür alana kayar (uzun soruda altta kalıyordu). */
function Aciklama({ dogruMu, dogruSik, xp = 0, cozum, ipucu }: {
  dogruMu: boolean; dogruSik: string | null; xp?: number; cozum: string | null; ipucu?: string | null
}) {
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => { kutu.current?.scrollIntoView({ block: 'nearest' }) }, [])
  return (
    <div ref={kutu} className="cz-aciklama" role="status">
      <h2>{dogruMu ? (xp > 0 ? `Doğru, +${xp} XP` : 'Doğru') : dogruSik ? `Doğru cevap ${dogruSik}` : 'Bu sefer olmadı'}</h2>
      {ipucu && <p>{ipucu}</p>}
      {cozum ? <MathMarkdown>{cozum}</MathMarkdown> : !ipucu && <p>Bu sorunun yazılı çözümü yok.</p>}
    </div>
  )
}

/** Cevap gitmedi ya da sıradaki soru gelmedi: söz sorunun altında, uzun soruda da görünür alana kayar. */
function Uyari({ children, sakin }: { children: ReactNode; sakin?: boolean }) {
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => { kutu.current?.scrollIntoView({ block: 'nearest' }) }, []) // yalnız belirdiğinde: süre sayacı her saniye çizer
  return <div ref={kutu} className={cn('cz-not', sakin && 'sakin')} role={sakin ? 'status' : 'alert'}>{children}</div>
}

/** Çıkış onayı — Radix Dialog (frontend.md-6: yıkıcı eylem asla window.confirm). */
function CikisOnay({ onCik, onAcikDegisti, aciklama, children }: {
  aciklama: string
  onCik: () => void
  /** Açıklık durumu YUKARI taşınır: klavye dinleyicisi modal açıkken kapatılmalı. */
  onAcikDegisti?: (acik: boolean) => void
  children: ReactNode
}) {
  return (
    <Dialog.Root onOpenChange={onAcikDegisti}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="cz-overlay" />
        <Dialog.Content className="cz-modal" aria-describedby="cz-cik-aciklama">
          <Dialog.Title asChild><h2>Testten çıkıyorsun</h2></Dialog.Title>
          <Dialog.Description id="cz-cik-aciklama">{aciklama}</Dialog.Description>
          <div className="cz-eylem">
            <Dialog.Close asChild><button type="button" className="dugme">Devam et</button></Dialog.Close>
            <Dialog.Close asChild><button type="button" className="cz-yazi" onClick={onCik}>Çık</button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/* ═══ SET AKIŞI — ai / osym / review / tanisma ═══════════════════════════════ */

function SetCozumu({ spec, kaynak }: { spec: CozSpec | null; kaynak: CozKaynak }) {
  const nav = useNavigate()
  const loc = useLocation()
  const [sorular, setSorular] = useState<HavuzSoru[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState('')
  const [deneme, setDeneme] = useState(0)
  const [idx, setIdx] = useState(spec?.startIndex ?? 0)
  const [secili, setSecili] = useState<string | null>(null)
  const [asama, setAsama] = useState<'soru' | 'geri'>('soru')
  const [dogruMu, setDogruMu] = useState(false)
  // Geri bildirim malzemesi SUNUCUDAN gelir (soru artık doğru şıkkı taşımıyor).
  const [dogruSik, setDogruSik] = useState<string | null>(null)
  const [cozum, setCozum] = useState<string | null>(null)
  const [kontrolEdiliyor, setKontrolEdiliyor] = useState(false)
  const [gonderimHatasi, setGonderimHatasi] = useState('')
  /** Sunucu bu soruyu hiç kabul etmeyecekse (ör. bu arada ödeve girdi) öğrenci sette takılıp kalmasın. */
  const [atlanabilir, setAtlanabilir] = useState(false)
  const [cikisAcik, setCikisAcik] = useState(false)
  const kalemlik = useKalemlik()
  const onceki = spec?.ilerleme
  const [istatistik, setIstatistik] = useState({ dogru: onceki?.dogru ?? 0, toplam: onceki?.toplam ?? 0, xp: onceki?.xp ?? 0, coin: onceki?.coin ?? 0 })
  const buyume = useBuyume(sorular.length > 0 && idx >= sorular.length)
  const [sonXp, setSonXp] = useState(0)
  const [sesli, setSesli] = useState(sesAcikMi)
  const basladi = useRef(Date.now())
  const [gecen, setGecen] = useState(0)
  // Per-ders döküm — GERÇEK cevaplardan biriktirilir (özet ekranı); uydurma yok.
  const dersDurum = useRef<Map<string, { dogru: number; toplam: number }>>(new Map(onceki?.dokum))
  /**
   * Yanlış yapılan sorular — Koç analizinin ham malzemesi.
   *
   * ⚠️ YALNIZ YANLIŞLAR ve KIRPILMIŞ metin tutulur. Doğru çözülen soruların tam metnini
   * biriktirmek, analize hiçbir şey katmadan sohbete taşınacak istemi (ve LLM faturasını)
   * şişirirdi. Analizin konusu hatadır.
   */
  const yanlislar = useRef<TestYanlis[]>([...(onceki?.yanlislar ?? [])])

  const testModu = kaynak === 'osym' // ÖSYM = test: geri bildirim sona kadar SESSİZ

  // Soru kronometresi — mono sayaç (saniyede bir)
  useEffect(() => {
    const t = setInterval(() => setGecen(Math.floor((Date.now() - basladi.current) / 1000)), 1000)
    return () => clearInterval(t)
  }, [])

  // Soruları yükle
  useEffect(() => {
    let alive = true
    setYukleniyor(true); setHata('')

    const yukle = async (): Promise<HavuzSoru[]> => {
      if (spec?.questions?.length) return spec.questions
      if (kaynak === 'osym') {
        const r = await apiGet('/questions/osym', {
          subject: spec?.subject, year: spec?.year, label: spec?.label, limit: 10,
        })
        return r.questions ?? []
      }
      // Konular ekranından gelen seçim: konu → kazanımlar → sorular (sunucu çözer).
      // subject GÖNDERİLMEZ: konu zaten tek derse ait; ders adında harf farkı olursa
      // AND filtresi havuzu sessizce boşaltırdı (aynı tuzak kazanimId dalında da var).
      if (kaynak === 'konu' && spec?.konuId) {
        const r = await apiGet('/questions/ai', { konuId: spec.konuId, limit: spec.adet ?? 20 })
        return r.questions ?? []
      }
      if (kaynak === 'review') {
        const r = await apiGet('/practice/review')
        return r.questions ?? []
      }
      if (kaynak === 'tanisma') {
        // Set sunucuda kurulur: TYT derslerine dengeli, her denemede farklı.
        const r = await apiGet('/practice/tanisma')
        return r.questions ?? []
      }
      // ai: kazanım varsa ona göre, yoksa öneriye düş
      let kazanimId = spec?.kazanimId
      let subject = spec?.subject
      if (!kazanimId) {
        const s = await apiGet('/practice/suggest')
        if (s?.kazanim) { kazanimId = s.kazanim.kazanimId; subject = s.kazanim.subject }
      }
      // kazanimId varken subject'i EKLEME: harf uyuşmazlığında AND filtresi havuzu boşaltır.
      const r = await apiGet('/questions/ai', { ...(kazanimId ? { kazanimId } : { subject }), limit: spec?.adet ?? 10 })
      return r.questions ?? []
    }

    yukle()
      .then((qs) => { if (alive) { setSorular(qs); setYukleniyor(false); basladi.current = Date.now() } })
      .catch((e) => { if (alive) { setHata(e?.message || 'Sorular yüklenemedi'); setYukleniyor(false) } })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deneme])

  const soru = sorular[idx]
  const geri = asama === 'geri'

  // Yarım kalan set: cevaplanan soru bir daha gelmesin diye her cevaptan sonra yazılır (lib/devam.ts).
  const biten = idx + (geri ? 1 : 0)
  useEffect(() => {
    devamYaz(loc.key, { ...spec, source: kaynak }, sorular, biten, { ...istatistik, dokum: [...dersDurum.current], yanlislar: yanlislar.current })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biten, sorular])

  /**
   * Sunucu-otoriter puanlama VE doğruluk hükmü (havuzdan okur, LLM yok).
   *
   * ⚠️ Artık yalnız "puanlama" değil: doğru/yanlış kararı da buradan gelir. Soru nesnesi
   * `correct_option` taşımıyor (uçlar göndermiyor) — çünkü öğrenci daha cevaplamadan
   * doğru şıkkı okuyabiliyordu. Karşılığında geri bildirim bir sunucu turu bekler.
   */
  const puanla = async (q: HavuzSoru, sik: string): Promise<CevapSonucu | string> => {
    try {
      return await apiPost('/answers', {
        questionId: q.id,
        subject: q.subject,
        kazanimId: q.kazanim_id ?? null,
        selectedOption: sik,
        durationSec: Math.round((Date.now() - basladi.current) / 1000),
        difficulty: q.difficulty ?? null,
        // Tanışma = yerleştirme: BKT K=0.3 (hızlı yakınsama) — harita ilk setten belirir
        placement: kaynak === 'tanisma' || undefined,
      }) as CevapSonucu
    } catch (e) { return (e as Error)?.message || KOPTU }
  }

  const dersEkle = (q: HavuzSoru, dogru: boolean) => {
    const dm = dersDurum.current
    const cur = dm.get(q.subject) ?? { dogru: 0, toplam: 0 }
    dm.set(q.subject, { dogru: cur.dogru + (dogru ? 1 : 0), toplam: cur.toplam + 1 })
  }

  const kontrol = async () => {
    if (!secili || !soru || geri || kontrolEdiliyor) return
    setKontrolEdiliyor(true); setGonderimHatasi('')
    const r = await puanla(soru, secili)
    setKontrolEdiliyor(false)

    // Sunucuya ulaşılamadı ya da doğruluk çözülemedi → HÜKÜM VERMEYİZ.
    // Eskiden doğruluk istemcide hesaplandığı için ağ hatası bile "sonuç" üretiyordu;
    // artık uydurulmuş bir doğru/yanlış göstermektense öğrenciden tekrar denemesini isteriz.
    if (typeof r === 'string' || r?.isCorrect == null) {
      // ⚠️ `hata` DEĞİL: o durum tam ekran hata dalını çizip öğrenciyi sorudan atardı.
      // Bu şerit sorunun üstünde belirir, "Kontrol Et" tıklanabilir kalır.
      const neden = typeof r === 'string' ? r : 'Bu soru şu an değerlendirilemiyor.'
      const kopuk = neden.startsWith('Sunucuya ulaşılamadı')
      setGonderimHatasi(kopuk ? KOPTU : neden); setAtlanabilir(!kopuk)
      return
    }
    setGonderimHatasi('')

    const dogru = r.isCorrect === true
    setIstatistik((s) => ({
      ...s, dogru: s.dogru + (dogru ? 1 : 0), toplam: s.toplam + 1, xp: s.xp + (r.xpGained || 0), coin: s.coin + (r.coinGained || 0),
    }))
    dersEkle(soru, dogru)
    if (!dogru) {
      yanlislar.current.push({
        soru: soru.question_text.slice(0, 160),
        subject: soru.subject,
        konu: soru.topic ?? null,
        secilen: secili,
        dogruSik: r.correctOption ?? '?',
      })
    }

    if (testModu) {
      // TEST modu: ses YOK, şık rengi YOK, açıklama YOK — sessizce kaydet ve ilerle.
      ilerle()
      return
    }
    // PRATİK modu: anlık geri bildirim (malzeme sunucudan)
    setDogruMu(dogru); setDogruSik(r.correctOption); setCozum(r.solution)
    setSonXp(r.xpGained || 0); setAsama('geri')
    if (dogru) sesDogru(); else sesYanlis()
  }

  const ilerle = () => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setSonXp(0); setDogruSik(null); setCozum(null); setGonderimHatasi('')
    if (idx + 1 >= sorular.length) { setIdx(sorular.length); return } // özet
    setIdx((i) => i + 1); setSecili(null); setAsama('soru'); basladi.current = Date.now(); setGecen(0)
  }

  const cikis = () => nav(donusYeri().yol)

  // Klavye: A–E seç · Enter/→ kontrol/devam
  useEffect(() => {
    const dinle = (e: KeyboardEvent) => {
      // Basılı tutulan Enter soru atlatmasın, odaktaki düğmeye de art arda basmasın.
      if (e.repeat && e.key === 'Enter') { e.preventDefault(); return }
      if (yukleniyor || !soru || idx >= sorular.length || kontrolEdiliyor) return
      if (e.ctrlKey || e.metaKey || e.altKey) return // Ctrl+C kopyalamadır, şık değil
      // ⚠️ MODAL AÇIKKEN KLAVYE SUSAR. Dinleyici window'a bağlı ve çıkış onayı açıkken de
      // çalışıyordu: öğrenci ✕'e basıp "Testten çık?" diyaloğunda kararsız kalıp Enter'a
      // bastığında (odak "Devam et" butonundadır) arkadaki soru CEVAPLANIYOR, /answers'a
      // POST gidiyor ve sayaç artıyordu — diyalog Enter'ı yutamadığı için kullanıcı ne
      // olduğunu görmüyordu.
      if (cikisAcik) return
      const hedef = e.target as HTMLElement | null
      // Enter odaktaki düğmenindir: Çık çıkar, şık seçilir. Seçili şıkta Enter kontrol eder.
      if (e.key === 'Enter' && hedef?.closest('button') && !hedef.closest('.cz-sik.secili')) return
      const k = e.key.toUpperCase()
      if (!geri && (HARFLER as readonly string[]).includes(k) && soru.options?.[k] != null) {
        setSecili(k)
        hedef?.blur() // odak başka düğmede kalırsa sıradaki Enter ona giderdi
        return
      }
      if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); if (geri) ilerle(); else void kontrol() }
      // ArrowLeft: doğrusal set akışında geri-düzenleme yok — bilinçli olarak devre dışı.
    }
    window.addEventListener('keydown', dinle)
    return () => window.removeEventListener('keydown', dinle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yukleniyor, soru, geri, secili, idx, sorular.length, cikisAcik, kontrolEdiliyor])

  /* ── Durumlar ── */
  if (yukleniyor) return (
    <Merkez>
      <p role="status">Sorular hazırlanıyor…</p>
      <div className="cz-eylem"><button type="button" className="cz-yazi" onClick={cikis}>Çık</button></div>
    </Merkez>
  )
  if (hata) return (
    <Merkez>
      <h1>Sorular gelmedi.</h1>
      <p>{hata}</p>
      <div className="cz-eylem">
        <button type="button" className="dugme" onClick={() => setDeneme((n) => n + 1)}>Yeniden dene</button>
        <button type="button" className="cz-yazi" onClick={cikis}>{donusYeri().ad}</button>
      </div>
    </Merkez>
  )
  if (!sorular.length) return (
    <Merkez>
      <h1>{kaynak === 'review' ? 'Bugün tekrar edecek sorun yok.' : kaynak === 'tanisma' ? 'Tanışma sınavı henüz hazır değil.' : 'Burada henüz soru yok.'}</h1>
      <p>
        {kaynak === 'review' ? 'Çözdüğün sorular zamanı gelince burada yeniden karşına çıkar.'
          : kaynak === 'osym' ? 'Bu seçime uyan çıkmış soru bulunamadı. Başka bir yıl ya da ders dene.'
          : kaynak === 'tanisma' ? 'Soru havuzu dolunca sınavın kendiliğinden açılır. Bu sırada konulara göz atabilirsin.'
          : 'Bu konunun soruları hazırlanınca burada açılır. O zamana kadar başka bir konu seçebilirsin.'}
      </p>
      <div className="cz-eylem">
        {/* Sıradaki adım: soru olmayan yerden soru seçilecek yere. Zaten oradan geldiyse yalnız dönüş kalır. */}
        {kaynak === 'review' || donusYeri().yol.startsWith('/konular')
          ? <button type="button" className="dugme" onClick={cikis}>{donusYeri().ad}</button>
          : <>
            <button type="button" className="dugme" onClick={() => nav('/konular')}>Konu seç</button>
            <button type="button" className="cz-yazi" onClick={cikis}>{donusYeri().ad}</button>
          </>}
      </div>
    </Merkez>
  )

  /* ── Özet ── */
  if (idx >= sorular.length) {
    return (
      <Ozet
        istatistik={istatistik}
        buyume={buyume}
        kaynak={kaynak}
        dokum={[...dersDurum.current.entries()].map(([subject, s]) => ({ subject, ...s }))}
        onTekrar={() => {
          setIdx(0); setSecili(null); setAsama('soru')
          setIstatistik({ dogru: 0, toplam: 0, xp: 0, coin: 0 })
          dersDurum.current = new Map()
          yanlislar.current = []   // ⚠️ yoksa ikinci turun yanlışları birincininkilere eklenir
          basladi.current = Date.now(); setGecen(0)
          window.scrollTo({ top: 0, behavior: 'instant' })
        }}
        onBitir={cikis}
        onGit={(yol) => nav(yol)}
        onDersTekrar={(subject) => nav('/coz', { state: { source: 'ai', subject, title: subject } })}
        /**
         * Koç'a dönüş — YALNIZ sohbetten gelindiyse (spec.donusSession dolu).
         * Yoksa ve yanlışı varsa düğme "Yanlışlarını Koç'a sor" olur, yeni sohbet açılır.
         * Başka yerden (Arşiv, Rota, komut paleti) gelen öğrenciye "Koç'a dön" demek,
         * hiç açılmamış bir konuşmaya "dön" demek olurdu.
         */
        sohbetten={!!spec?.donusSession}
        onKoca={spec?.donusSession || (yanlislar.current.length > 0 && kaynak !== 'tanisma') ? () => nav('/kaptan', {
          state: {
            donusSession: spec?.donusSession,
            testOzeti: {
              kaynak,
              baslik: spec?.title,
              dogru: istatistik.dogru,
              toplam: istatistik.toplam,
              dokum: [...dersDurum.current.entries()].map(([subject, s]) => ({ subject, ...s })),
              // Uzun bir testte 20 yanlışın tamamını taşımak istemi şişirir; ilk 8'i
              // örüntüyü göstermeye yeter (Koç zaten "ortak hata nedir" diye bakıyor).
              yanlislar: yanlislar.current.slice(0, 8),
            } satisfies TestOzeti,
          },
        }) : undefined}
      />
    )
  }

  const sinav = soru.exam_label || soru.exam_year
  const yer = [testModu && (sinav ? `ÖSYM ${sinav}` : 'ÖSYM çıkmış soru'), kaynak === 'review' && 'Tekrar', soru.topic || soru.subject]
    .filter(Boolean).join(', ')
  const son = idx + 1 >= sorular.length

  return (
    <div className="cz-ekran">
      <header className="cz-ust">
        <CikisOnay onCik={cikis} onAcikDegisti={setCikisAcik}
          aciklama={biten >= sorular.length ? 'Cevapların kaydedildi.' : biten > 0 ? 'Cevapladığın sorular kaydedildi. Kalanlara Bugün ekranından dönebilirsin.' : 'Henüz soru cevaplamadın, kaybedeceğin bir şey yok.'}>
          <button type="button" className="cz-yazi">Çık</button>
        </CikisOnay>
        <Yol toplam={sorular.length} biten={biten} simdi={idx} />
        <div className="cz-sag">
          <span aria-label="Geçen süre">{Math.floor(gecen / 60)}:{String(gecen % 60).padStart(2, '0')}</span>
          <button type="button" className="cz-ses" onClick={() => setSesli(sesToggle())} aria-label={sesli ? 'Sesi kapat' : 'Sesi aç'}>
            <Icon name={sesli ? 'volume' : 'volumeOff'} size={19} color="currentColor" />
          </button>
        </div>
      </header>

      <main className="cz-govde" key={idx}>
        <p className="cz-konu">{yer ? `${yer}, ` : ''}{idx + 1}. soru</p>
        <SoruMetni>{soru.question_text}</SoruMetni>
        <Siklar
          siklar={HARFLER.filter((L) => soru.options?.[L] != null).map((L) => [L, String(soru.options[L])])}
          secili={secili} geri={geri} dogruSik={dogruSik} onSec={(L) => { if (!kontrolEdiliyor) setSecili(L) }}
        />
        {/* Gönderilemedi: öğrenci soruda kalır, seçimi durur, düğme yeniden denenebilir */}
        {gonderimHatasi && (
          <Uyari>{gonderimHatasi}{atlanabilir && <button type="button" className="cz-yazi" onClick={ilerle}>Bu soruyu geç</button>}</Uyari>
        )}
        {geri && <Aciklama dogruMu={dogruMu} dogruSik={dogruSik} xp={sonXp} cozum={cozum} />}
        <CizimAlani k={kalemlik} soru={String(soru.id)} />
      </main>

      <footer className="cz-alt"><div>
        {geri
          ? <button type="button" className="dugme" onClick={ilerle}>{son ? 'Sonucu gör' : 'Sonraki soru'}</button>
          : (
            <button type="button" className="dugme" disabled={!secili || kontrolEdiliyor} onClick={kontrol}>
              {kontrolEdiliyor ? 'Kontrol ediliyor…' : !secili ? 'Bir şık seç' : testModu ? (son ? 'Cevapla ve bitir' : 'Cevapla') : 'Kontrol et'}
            </button>
          )}
        <KalemKutusu k={kalemlik} soru={String(soru.id)} />
      </div></footer>
    </div>
  )
}

/* ═══ ANTRENMAN — adaptif /practice/next döngüsü ════════════════════════════ */

/** ⚠️ correct_answer/explanation YOK — /practice/next artık cevabı göndermiyor (bkz. HavuzSoru). */
interface AntrenmanSoru {
  id: string | null
  question_text: string
  options: string[]
  subject: string | null
  difficulty: string | null
  kazanim_id?: number | null
}

function Antrenman({ spec, cikis }: { spec: CozSpec | null; cikis: () => void }) {
  const nav = useNavigate()
  const [soru, setSoru] = useState<AntrenmanSoru | null>(null)
  const [seviye, setSeviye] = useState(2)
  const [ipucu, setIpucu] = useState<string | null>(null)
  const [secili, setSecili] = useState<number | null>(null)
  const [asama, setAsama] = useState<'yukleniyor' | 'soru' | 'geri'>('yukleniyor')
  const [dogruMu, setDogruMu] = useState(false)
  const [istatistik, setIstatistik] = useState({ dogru: 0, toplam: 0, xp: 0, coin: 0 })
  const [bitti, setBitti] = useState(false)
  const buyume = useBuyume(bitti)
  const [hata, setHata] = useState('')
  // Geri bildirim malzemesi SUNUCUDAN (soru artık cevabı taşımıyor)
  const [dogruSik, setDogruSik] = useState<string | null>(null)
  const [cozum, setCozum] = useState<string | null>(null)
  const [kontrolEdiliyor, setKontrolEdiliyor] = useState(false)
  /** Havuz tükendi: mevcut soru cevaplandı ama SIRADAKİ yok → akış dürüstçe biter. */
  const [havuzBitti, setHavuzBitti] = useState(false)
  /** Sıradaki soru ağ yüzünden gelmedi: havuz bitmiş sayılmaz, yeniden istenebilir. */
  const [koptu, setKoptu] = useState(false)
  const kalemlik = useKalemlik()
  const basladi = useRef(Date.now())
  const subject = spec?.subject ?? 'Matematik'

  const getir = async (cevap?: { isCorrect: boolean; givenAnswer: string }) => {
    setAsama('yukleniyor')
    setIpucu(null); setKoptu(false); setHata('')
    try {
      const r = await apiPost('/practice/next', {
        subject,
        topic: spec?.title ?? subject,
        questionId: soru?.id ?? null,
        questionText: soru?.question_text ?? null,
        duration: Math.round((Date.now() - basladi.current) / 1000),
        ...(cevap ? { isCorrect: cevap.isCorrect, givenAnswer: cevap.givenAnswer } : {}),
      })
      if (r?.pedagogicalHint) setIpucu(String(r.pedagogicalHint))
      if (typeof r?.stats?.currentLevel === 'number') setSeviye(r.stats.currentLevel)
      if (r?.nextQuestion) {
        setHata('')          // başarılı çağrı önceki hatayı TEMİZLER (eskiden hiç temizlenmiyordu)
        setHavuzBitti(false)
        setSoru(r.nextQuestion as AntrenmanSoru)
        // Cevap sonrasında seçim DURUR: geri bildirimde "Senin cevabın" görünsün (devamEt temizler).
        if (!cevap) { setSecili(null); setDogruSik(null); setCozum(null) }
        setAsama(cevap ? 'geri' : 'soru')
        if (!cevap) basladi.current = Date.now()
      } else {
        // ⚠️ Eskiden burada `setAsama('soru')` vardı: ekran AYNI soruyu eski seçimiyle
        // yeniden gösteriyor, "Kontrol Et" tıklanabilir kalıyordu. Öğrenci aynı soruyu
        // tekrar cevaplıyor, sayaç ikinci kez artıyor ve /answers'a ikinci POST gidiyordu.
        // Yazılan hata metni ise hiç görünmüyordu (hata ekranı yalnız `!aktifSoru` iken çizilir).
        setHata(String(r?.bitis ?? 'Bu derste çözülmemiş soru kalmadı.'))
        setHavuzBitti(true)
        setAsama(cevap || soru ? 'geri' : 'soru')
      }
    } catch (e: any) {
      setHata(e?.message || 'Antrenman başlatılamadı')
      setKoptu(true)
      setAsama(cevap || soru ? 'geri' : 'soru')
    }
  }

  // İlk soru
  useEffect(() => { void getir() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [aktifSoru, setAktifSoru] = useState<AntrenmanSoru | null>(null)
  useEffect(() => { if (asama === 'soru' && soru) setAktifSoru(soru) }, [asama, soru])

  const kontrol = async () => {
    // ⚠️ Eski koşul `!aktifSoru?.correct_answer` idi: cevabı boş gelen soruda fonksiyon
    // SESSİZCE dönüyor, buton ise aktif kalıyordu (disabled correct_answer'a bakmıyordu).
    // Öğrenci tıklıyor, hiçbir şey olmuyordu — akış tümüyle kilitleniyordu.
    if (secili == null || !aktifSoru || kontrolEdiliyor) return
    const verilen = aktifSoru.options[secili]

    // Doğruluk hükmü SUNUCUDAN (soru artık cevabı taşımıyor).
    setKontrolEdiliyor(true); setHata('')
    let r: CevapSonucu | null = null
    let neden = KOPTU
    try {
      r = await apiPost('/answers', {
        questionId: aktifSoru.id,
        subject: aktifSoru.subject ?? subject,
        kazanimId: aktifSoru.kazanim_id ?? null,
        selectedOption: HARFLER[secili] ?? null,
        durationSec: Math.round((Date.now() - basladi.current) / 1000),
        difficulty: aktifSoru.difficulty ?? null,
      }) as CevapSonucu
    } catch (e) { const m = (e as Error).message; if (m && !m.startsWith('Sunucuya ulaşılamadı')) neden = m } // ör. soru bu arada ödeve girdi: nedeni sunucu söyler
    setKontrolEdiliyor(false)

    if (!r || r.isCorrect == null) {
      setHata(neden)
      return
    }
    setHata('')

    const dogru = r.isCorrect === true
    setDogruMu(dogru)
    setDogruSik(r.correctOption)
    setCozum(r.solution)
    setIstatistik((s) => ({ dogru: s.dogru + (dogru ? 1 : 0), toplam: s.toplam + 1, xp: s.xp + (r.xpGained || 0), coin: s.coin + (r.coinGained || 0) }))
    if (dogru) sesDogru(); else sesYanlis()
    // Sıradaki soru + ipucu (yanlışta) arka planda gelir; "geri" aşaması gösterilir
    void getir({ isCorrect: dogru, givenAnswer: String(verilen) })
  }

  const devamEt = () => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setSecili(null)
    setDogruSik(null); setCozum(null)
    setAsama('soru')
    basladi.current = Date.now()
  }

  if (hata && !aktifSoru) {
    return (
      <Merkez>
        <h1>{havuzBitti ? 'Yeni soru yok.' : 'Antrenman açılmadı.'}</h1>
        <p>{hata}</p>
        <div className="cz-eylem">
          {koptu && <button type="button" className="dugme" onClick={() => void getir()}>Yeniden dene</button>}
          <button type="button" className={koptu ? 'cz-yazi' : 'dugme'} onClick={cikis}>{donusYeri().ad}</button>
        </div>
      </Merkez>
    )
  }

  if (bitti) return (
    <Ozet istatistik={istatistik} buyume={buyume} kaynak="antrenman" onBitir={cikis} onGit={(yol) => nav(yol)}
      dokum={[{ subject: aktifSoru?.subject ?? subject, dogru: istatistik.dogru, toplam: istatistik.toplam }]} />
  )

  const geri = asama === 'geri'
  // Cevap gönderilip sıradaki soru beklenirken ekran boşalmasın: çözülen soru yerinde kalır.
  const gosterilen = aktifSoru
  const bekliyor = asama === 'yukleniyor'

  return (
    <div className="cz-ekran">
      <header className="cz-ust">
        <CikisOnay onCik={cikis} aciklama="Cevapladığın sorular kaydedildi. Antrenmana istediğin zaman yeniden başlayabilirsin.">
          <button type="button" className="cz-yazi">Çık</button>
        </CikisOnay>
        <div className="cz-zorluk">Zorluk {seviye}/3 <Yol toplam={3} biten={seviye} /></div>
        <div className="cz-sag" aria-label={`${istatistik.toplam} soruda ${istatistik.dogru} doğru`}>{istatistik.dogru}/{istatistik.toplam}</div>
      </header>

      <main className="cz-govde" key={gosterilen?.id ?? gosterilen?.question_text}>
        {!gosterilen ? <p className="cz-konu" role="status">Soru hazırlanıyor…</p> : (
          <>
            <p className="cz-konu">{spec?.title ?? gosterilen.subject ?? subject}, antrenman</p>
            <SoruMetni>{gosterilen.question_text}</SoruMetni>
            <Siklar
              siklar={gosterilen.options.map((o, i) => [HARFLER[i] ?? String(i + 1), String(o)])}
              secili={secili == null ? null : HARFLER[secili] ?? String(secili + 1)}
              geri={geri || bekliyor} dogruSik={dogruSik}
              onSec={(L) => { if (!kontrolEdiliyor) setSecili((HARFLER as readonly string[]).indexOf(L)) }}
            />
            {hata && !geri && <Uyari>{hata}</Uyari>}
            {geri && <Aciklama dogruMu={dogruMu} dogruSik={dogruSik} cozum={cozum} ipucu={ipucu} />}
            {/* Havuzun bitmesi hata değildir; kopmada ise cevap çoktan kaydedildi, yalnız sıradaki soru eksik. */}
            {hata && geri && <Uyari sakin={havuzBitti}>{havuzBitti ? hata : `Bu cevabın kaydedildi, sıradaki soru gelmedi. ${hata}`}</Uyari>}
            <CizimAlani k={kalemlik} soru={gosterilen.id ?? gosterilen.question_text} />
          </>
        )}
      </main>

      <footer className="cz-alt"><div>
        {!geri ? (
          <button type="button" className="dugme" disabled={secili == null || bekliyor || kontrolEdiliyor} onClick={kontrol}>
            {bekliyor || kontrolEdiliyor ? 'Bekle…' : secili == null ? 'Bir şık seç' : 'Kontrol et'}
          </button>
        ) : havuzBitti ? (
          // Sıradaki soru YOK: "Devam" göstermek yalanı sürdürürdü; tek dürüst eylem çıkıştır.
          <button type="button" className="dugme" onClick={() => setBitti(true)}>Bitir</button>
        ) : (
          <>
            {koptu ? <button type="button" className="dugme" onClick={() => void getir()}>Yeniden dene</button>
              : <button type="button" className="dugme" onClick={devamEt}>Sonraki soru</button>}
            <button type="button" className="cz-yazi" onClick={() => setBitti(true)}>Bitir</button>
          </>
        )}
        {gosterilen && <KalemKutusu k={kalemlik} soru={gosterilen.id ?? gosterilen.question_text} />}
      </div></footer>
    </div>
  )
}

/* ═══ SONUÇ ══════════════════════════════════════════════════════════════════ */

const KAYNAK_ETIKET: Record<string, string> = {
  ai: 'Koç pratiği', osym: 'ÖSYM çıkmış soru', review: 'Tekrar seti', tanisma: 'Tanışma sınavı', antrenman: 'Antrenman',
}

function Ozet({ istatistik, buyume, kaynak, dokum, onTekrar, onBitir, onGit, onDersTekrar, onKoca, sohbetten }: {
  istatistik: { dogru: number; toplam: number; xp: number; coin: number }
  /** Bu sette büyüyen ağaç; değişim yoksa null ve hiçbir şey çizilmez. */
  buyume: Buyume | null
  kaynak: string
  dokum: { subject: string; dogru: number; toplam: number }[]
  onTekrar?: () => void
  onBitir: () => void
  onGit: (yol: string) => void
  onDersTekrar?: (subject: string) => void
  /** Sohbetten gelindiyse dolu; yoksa "Koç'a dön" butonu HİÇ çizilmez. */
  onKoca?: () => void
  sohbetten?: boolean
}) {
  // İlk ağacını dikmemiş öğrencide sıradaki adım bellidir: kazandığı coinle bahçeye gitmek.
  const bahce = useBahceOzeti()
  const ilkAgac = kaynak !== 'osym' && !sohbetten && !!bahce?.acik && bahce.agac === 0 && istatistik.dogru > 0
  const yuzde = istatistik.toplam ? Math.round((istatistik.dogru / istatistik.toplam) * 100) : 0

  useEffect(() => {
    if (!istatistik.toplam) return
    sesFanfar()
    // Yaprak konfetisi — hareket-azalt'ta atlanır.
    if (yuzde >= 70 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      void import('canvas-confetti').then(({ default: confetti }) => {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 }, colors: ['#1E4620', '#4FA56F', '#F2B93E', '#ECBA8B'] })
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Merkez>
      <h1>{istatistik.toplam ? `${istatistik.toplam} soruda ${istatistik.dogru} doğru.` : 'Bu sette cevap kaydedilmedi.'}</h1>
      <p>
        {KAYNAK_ETIKET[kaynak] ?? 'Pratik'} bitti{istatistik.xp > 0 ? `, ${istatistik.xp} XP${istatistik.coin > 0 ? ` ve ${istatistik.coin} coin` : ''} kazandın` : ''}.
        {ilkAgac ? ' Coinlerin bahçene ilk ağacını dikmeye yetiyor.'
          : kaynak === 'tanisma' && ' Nereden başlayacağını Analizler’de görebilirsin.'}
      </p>

      {/* Tek derslik sette döküm başlığın aynısını tekrar ederdi. */}
      {dokum.length > 1 && (
        <div className="cz-dokum">
          {dokum.map((d) => (
            <div key={d.subject}>
              <b>{d.subject}</b>
              <Yol toplam={d.toplam} biten={d.dogru} />
              <span>{d.dogru}/{d.toplam} doğru</span>
              {onDersTekrar && d.dogru / d.toplam < 0.7
                ? <button type="button" className="cz-yazi" onClick={() => onDersTekrar(d.subject)}>Tekrar et</button>
                : <span />}
            </div>
          ))}
        </div>
      )}

      {/* Tek birincil eylem. Sohbetten gelindiyse o "Koç'a dön" olur: testi öneren Koç
          sonucu öğrenmezse konuşma yarım kalır. */}
      <div className="cz-eylem">
        {onKoca && sohbetten ? <button type="button" className="dugme" onClick={onKoca}>Koç’a dön</button>
          : ilkAgac ? <button type="button" className="dugme" onClick={() => onGit('/bahce')}>İlk ağacını dik</button>
          : kaynak === 'tanisma' ? <button type="button" className="dugme" onClick={() => onGit('/rota')}>Haftamı planla</button>
          : <button type="button" className="dugme" onClick={onBitir}>{donusYeri().ad}</button>}
        {kaynak === 'tanisma' && <button type="button" className="cz-yazi" onClick={() => onGit('/harita')}>Sonuçlarını incele</button>}
        {(ilkAgac || sohbetten) && kaynak !== 'tanisma' && <button type="button" className="cz-yazi" onClick={onBitir}>{donusYeri().ad}</button>}
        {onKoca && !sohbetten && <button type="button" className="cz-yazi" onClick={onKoca}>Yanlışlarını Koç’a sor</button>}
        {onTekrar && kaynak !== 'tanisma' && !ilkAgac && <button type="button" className="cz-yazi" onClick={onTekrar}>Aynı soruları yeniden çöz</button>}
      </div>
      {buyume && <BuyumeAni b={buyume} bagsiz={ilkAgac} />}
    </Merkez>
  )
}

const Merkez = ({ children }: { children: ReactNode }) => <div className="cz-orta">{children}</div>
