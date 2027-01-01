import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
import { toast } from 'sonner'
import * as Dialog from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { Icon } from '../ui'
import { cn } from '../lib/cn'
import { NAV_H } from '../lib/layout'
import { useVeri } from '../lib/useAsync'
import { ONERI } from '../lib/veriler'
import { useIsDesktop } from '../lib/responsive'
import { apiGet, apiDelete, streamChat } from '../lib/api.js'
import type { SohbetGecmisi, SohbetOzeti, EylemTarifi, TestOzeti } from '../lib/types'
import { useAgentTaskStatus } from '../lib/useAgentTaskStatus'
import { useBahce } from '../components/bahce-oyun/durum'
import { VARSAYILAN_KARAKTER } from '../components/bahce-oyun/veri'
import { MathMarkdown } from '../components/MathMarkdown'
import './koc.css'

/* ═══════════════════════════════════════════════════════════════════════════
   KOÇ — bahçede elinde feneriyle Koç (stil: koc.css). Görünüşü öğrencinin
   bahçede seçtiği karakterdir; dinlerken bekler, düşünürken elini çenesine götürür,
   anlatırken kolunu açar. Koç'un sözü balonsuz yazılır,
   öğrencininki kâğıttadır. Eski sohbetler sağda sessizce durur, telefonda çekmecededir.
   KORUNAN DAVRANIŞLAR (sunum değişti, davranış değişmedi):
   · SÜREKLİLİK: açılışta son oturum yüklenir (GET /chat/history); "yeni sohbet"
     temiz sessionId açar.
   · Akış SIRASINDA ham metin, bitince MathMarkdown (KaTeX titremesi önlenir —
     yarım "$\fra" her token'da yeniden ayrıştırılırsa formül titrer).
   · İlerleme adımları: sunucunun DUYURDUĞU olaylardan çizilir (uydurma sahne yok);
     tur bitince yalnız gerçekten çalışmış araç satırları kalır.
   · Bağlam-duyarlı öneri çipleri: zayıf konu adı gerçek sinyalden enjekte edilir
     (sabitlenmedi — önizlemedeki üç sabit çipten iyidir, karar kartta).
   · Soru bağlamı çipi [HAZIR köprü — GOREV-008 tarafı]: nav('/kaptan', { state:
     { soruBaglami: { ozet, istem } } }) ile gelinirse toprak-tonlu çip görünür ve
     ilk istemin başına bağlam eklenir; bağlam yoksa çip HİÇ render edilmez.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ─── Akış adımları (ilerleme bildirimleri) ──────────────────────────────────
   Koç yanıt üretirken sohbete düşen satırlar: "Verilerin okunuyor" → "Koç
   düşünüyor" → araç satırları → "Yanıt hazırlanıyor".

   ⚠️ ETİKETLER BURADA, ANAHTARLAR SUNUCUDA. Backend yalnız anahtar yollar
   (agents/kaptan.ts · DurumAdi); cümle istemcinin işi — arayüz dilini değiştirmek
   servis deploy'u gerektirmemeli.

   ⚠️ 'analiz' SUNUCUDAN GELMEZ, gönderim anında istemci basar. Kapattığı boşluk
   gerçek: fetch açılıp ilk SSE olayı dönene kadar geçen sürede ekranda hiçbir şey
   olmuyordu ve mesaj gitmemiş gibi duruyordu.
   ─────────────────────────────────────────────────────────────────────────── */

/** 'durum' = boru hattının kendisi, 'arac' = modelin çağırdığı araç. Ayrım görsel
 *  değil davranışsal: tur bitince durum satırları düşer, araç satırları KALIR
 *  (öğrencinin gördüğü "ne yapıldı" kaydı odur). */
type AdimTuru = 'durum' | 'arac'
interface Adim { anahtar: string; etiket: string; tur: AdimTuru; bitti: boolean }

const DURUM_ADIMI: Record<string, { etiket: string }> = {
  analiz: { etiket: 'Mesajın inceleniyor' },
  veri: { etiket: 'Verilerin okunuyor' },
  model: { etiket: 'Koç düşünüyor' },
  yanit: { etiket: 'Yanıt hazırlanıyor' },
}

/**
 * Araç adı → satır. Eşleşmeyen ad için satır ÜRETİLMEZ (`null`): eskiden yedek dal
 * ham adı basıyordu ve öğrenci sohbetinde "oneri_ver…" gibi iç isimler görünüyordu —
 * backend'e yeni araç eklendiğinde arayüz sızdırmasın.
 */
/** `bitti`: cevabın üstünde kalan geçmiş zamanlı not; boşsa iş bitince satır düşer. */
const ARAC_ADIMI: Record<string, { etiket: string; bitti: string }> = {
  get_student_snapshot: { etiket: 'Verilerine bakıyor', bitti: 'Verilerine baktı' },
  generate_practice: { etiket: 'Sorular hazırlanıyor', bitti: 'Sorularını hazırladı' },
  search_curriculum: { etiket: 'Müfredatı tarıyor', bitti: 'Müfredatı taradı' },
  save_to_canvas: { etiket: 'Nota işliyor', bitti: 'Not aldı' },
  load_from_canvas: { etiket: 'Notlarını okuyor', bitti: 'Notlarını okudu' },
  recall_memory: { etiket: 'Geçmişi hatırlıyor', bitti: 'Önceki konuşmalarınıza baktı' },
  request_plan_update: { etiket: 'Planın güncelleniyor', bitti: 'Planını yeniletti' },
  eylem_oner: { etiket: 'Kısayol hazırlanıyor', bitti: '' },
  oneri_ver: { etiket: 'Takip önerileri hazırlanıyor', bitti: '' },
}

function adimYap(anahtar: string, tur: AdimTuru): Adim | null {
  const kaynak = tur === 'durum' ? DURUM_ADIMI : ARAC_ADIMI
  const tarif = kaynak[anahtar]
  return tarif ? { anahtar, etiket: tarif.etiket, tur, bitti: false } : null
}

/**
 * Yeni adımı listeye ekler ve öncekilerin hepsini bitmiş sayar — akış tek şeritli:
 * sunucu bir sonraki adımı duyurduğunda önceki gerçekten bitmiştir.
 *
 * Aynı anahtar ARKA ARKAYA gelirse yok sayılır: 'model' her turda duyuruluyor ve
 * araçsız bir turda arka arkaya iki kez düşebilir — liste kendini tekrar etmesin.
 */
function adimEkle(mevcut: Adim[] | undefined, yeni: Adim | null): Adim[] {
  const liste = mevcut ?? []
  if (!yeni) return liste
  const son = liste[liste.length - 1]
  if (son && son.anahtar === yeni.anahtar && !son.bitti) return liste
  return [...liste.map((a) => ({ ...a, bitti: true })), yeni]
}

/**
 * Tur bitti: durum satırları DÜŞER, araç satırları bitmiş olarak kalır.
 * "Koç düşünüyor ✓" cevabın altında kalsaydı her mesaj üç satır ölü gürültü taşırdı;
 * "Sorular hazırlanıyor ✓" ise kalıcı bilgidir (mevcut davranış da buydu).
 */
function adimlariKapat(mevcut: Adim[] | undefined): Adim[] {
  return (mevcut ?? []).filter((a) => a.tur === 'arac' && ARAC_ADIMI[a.anahtar]?.bitti)
    .map((a) => ({ ...a, bitti: true, etiket: ARAC_ADIMI[a.anahtar].bitti }))
}

interface Msg {
  id: number; role: 'user' | 'kaptan'; text: string
  streaming?: boolean; adimlar?: Adim[]; baglamOzet?: string
  /** Cevap gelmediyse ya da yarıda kaldıysa sebebi; cevabın metnine karışmaz. */
  hata?: string
  /** Mesaj gitmediyse: aynı mesajı yeniden yollar. */
  tekrar?: () => void
  /** Balonun altında çizilen tıklanabilir eylemler (SSE 'eylem' olayı + /chat/history). */
  eylemler?: EylemTarifi[]
}

/** Sonuç ekranındaki "Bu soruyu açıkla" köprüsünün nav-state sözleşmesi. */
interface SoruBaglami { ozet: string; istem: string }

/**
 * Analiz istendiğinde sohbette GÖRÜNEN metin — kısa ve insanca.
 *
 * ⚠️ HAM DÖKÜM ARTIK BURADA DEĞİL. Eskiden 12 satırlık yapısal döküm (skor, ders kırılımı,
 * numaralı yanlış listesi) KULLANICI MESAJI olarak basılıyordu: öğrenci hiç yazmadığı bir
 * duvar metnini kendi balonunda görüyordu ve sohbet okunmaz hale geliyordu. O döküm artık
 * `testOzeti` alanıyla YAPISAL gidiyor, sunucu ondan system katmanında bir yönerge kuruyor
 * (persona/kaptan.charter.ts · testAnaliziIstemi) — modele ulaşır, ekrana çıkmaz.
 *
 * ⚠️ SONUÇ OTOMATİK GÖNDERİLMEZ. Kart belirir, analiz ANCAK butona basılırsa istenir:
 * otomatik olsaydı her test istenmemiş bir LLM çağrısı (ve fatura) üretirdi.
 */
const ANALIZ_METNI = 'Çözdüklerimi analiz eder misin?'

/** Çöz ekranından dönüldüğünde giriş alanının üstünde beliren analiz kartı. */
function TestKarti({ ozet, onAnaliz, onKapat }: {
  ozet: TestOzeti; onAnaliz: () => void; onKapat: () => void
}) {
  return (
    <div className="kc-test">
      <p>
        <strong>{ozet.toplam} soruda {ozet.dogru} doğru.</strong>
        {ozet.yanlislar.length ? 'Yanlışlarına birlikte bakalım mı?' : 'Hepsi doğru. Sırada ne olduğuna bakalım mı?'}
      </p>
      <button type="button" className="dugme az" onClick={onAnaliz}>Birlikte bakalım</button>
      <button type="button" className="yazi-dugme" onClick={onKapat}>Şimdi değil</button>
    </div>
  )
}

/* ─── Eylem butonları ────────────────────────────────────────────────────────
   Kaptan bir şey ÖNERDİĞİNDE artık cümleyle sormuyor ("5 soru atayım mı? Ne dersin?"),
   `eylem_oner` aracını çağırıyor ve buraya bir buton düşüyor. Öğrenci "evet" yazıp
   sonra ekran aramak yerine tek dokunuşla gidiyor.

   ⚠️ BUTON METİNDEN TÜRETİLMEZ. Kaynağı aracın YAPISAL çıktısıdır (kazanimId, zorluk).
   Metinden parse etseydik arayüz modelin kelime seçimine bağlanırdı: model bir gün
   "aralıklı tekrar" derse buton sessizce kaybolurdu.
   ─────────────────────────────────────────────────────────────────────────── */

/**
 * Eylemi gezinme hedefine çevirir. `null` → bu tür bu istemcide bilinmiyor, buton çizilmez
 * (backend yeni tür eklediğinde eski istemci ÇÖKMEMELİ; mesaj okunur kalır).
 */
function eylemHedefi(e: EylemTarifi): { yol: string; state?: unknown } | null {
  switch (e.tur) {
    case 'coz':
      if (!e.kazanimId) return null // kazanımsız 'coz' hangi soruyu açacağını bilemez
      return {
        yol: '/coz',
        state: {
          source: 'ai', kazanimId: e.kazanimId, subject: e.subject,
          difficulty: e.difficulty, title: e.baslik ?? 'Koç pratiği',
        },
      }
    case 'tekrar':
      return { yol: '/coz', state: { source: 'review', title: 'Tekrar destesi' } }
    case 'antrenman':
      return { yol: '/coz', state: { source: 'antrenman' } }
    // NOT: /coz hedeflerine `donusSession` EylemSeridi'nde eklenir — hangi sohbetten
    // çıkıldığı bilgisi buraya değil, çağıran bileşene aittir.
    case 'rota':
    case 'plan_bekle':
      return { yol: '/rota' }
    case 'konular':
      return { yol: '/konular' }
    default:
      return null
  }
}

/**
 * Plan görevi butonu — görev bitene kadar BEKLEME göstergesi, bitince tıklanabilir.
 *
 * Kaptan "hazırlayıp haber vereceğim" diyor ama eskiden haber verecek kanalı yoktu:
 * görev worker'da bitiyor, öğrenciye hiçbir şey ulaşmıyordu. Artık görev yoklanıyor
 * (useAgentTaskStatus) ve bittiğinde bu buton canlanıyor — söz verilen yerde tutuluyor.
 */
function PlanBekleButonu({ eylem, git }: { eylem: EylemTarifi; git: () => void }) {
  const gorev = useAgentTaskStatus(eylem.taskId ?? null)
  const hazir = gorev.durum === 'COMPLETED'
  const patladi = gorev.durum === 'FAILED'

  if (patladi) return <span role="status">Plan hazırlanamadı. Birazdan yeniden isteyebilirsin.</span>
  if (!hazir) return <div className="kc-adimlar"><span className="suruyor" role="status">Planın hazırlanıyor…</span></div>
  return <button type="button" className="dugme az" onClick={git}>{eylem.etiket}</button>
}

/** Bir mesajın altındaki buton şeridi. Bilinmeyen türler sessizce atlanır. */
function EylemSeridi({ eylemler, sessionId }: { eylemler: EylemTarifi[]; sessionId: string }) {
  const nav = useNavigate()
  const cizilecek = eylemler.filter((e) => eylemHedefi(e) !== null)
  if (!cizilecek.length) return null

  return (
    <div className="kc-eylemler">
      {cizilecek.map((e, i) => {
        const hedef = eylemHedefi(e)!
        // ⚠️ /coz'e giderken BULUNDUĞUMUZ SOHBETİN kimliği taşınır. Test bitince
        // "Koç'a dön" butonu öğrenciyi bu konuşmaya geri getirir; olmasaydı boş bir
        // sohbete düşerdi (ekran her girişte temiz sohbet açıyor) ve testi öneren
        // konuşma sonucu hiç öğrenmezdi.
        const state = hedef.yol === '/coz'
          ? { ...(hedef.state as object), donusSession: sessionId }
          : hedef.state
        const git = () => nav(hedef.yol, state ? { state } : undefined)
        if (e.tur === 'plan_bekle') {
          return <PlanBekleButonu key={`${e.tur}-${i}`} eylem={e} git={git} />
        }
        return (
          <button key={`${e.tur}-${i}`} type="button" className={i === 0 ? 'dugme az' : 'yazi-dugme'} onClick={git}>{e.etiket}</button>
        )
      })}
    </div>
  )
}

/* ─── Sohbet geçmişi paneli ──────────────────────────────────────────────────
   Öncesinde bu ekranda geçmişe giden HİÇBİR yol yoktu: "yeni sohbet" her basıldığında
   bir öncekine ulaşmak imkânsız hale geliyordu. Veri kaybolmuyordu (chat_messages'ta
   duruyordu) ama öğrenci için yok hükmündeydi.
   ─────────────────────────────────────────────────────────────────────────── */

/** Oturumları "Bugün / Dün / Son 7 gün / Daha eski" başlıklarına ayırır.
 *  Ham tarih listesi ("09.08.2026") tarama yükünü öğrenciye bindirirdi; insan
 *  "dün konuştuğumuz şey" diye hatırlar, tarihle değil. */
function tarihKumesi(iso: string): string {
  const t = new Date(iso)
  const bugun = new Date()
  const gun = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const fark = Math.round((gun(bugun) - gun(t)) / 86_400_000)
  if (fark <= 0) return 'Bugün'
  if (fark === 1) return 'Dün'
  if (fark < 7) return 'Son 7 gün'
  if (fark < 30) return 'Son 30 gün'
  return 'Daha eski'
}

const KUME_SIRA = ['Bugün', 'Dün', 'Son 7 gün', 'Son 30 gün', 'Daha eski']

/** Silme onayı — Radix Dialog (proje kuralı: yıkıcı eylem asla window.confirm). */
function SilOnay({ baslik, onSil }: { baslik: string; onSil: () => void }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className="kc-gec-sil" aria-label={`"${baslik}" sohbetini sil`}>
          <Icon name="close" size={15} color="currentColor" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="kc-overlay ust" />
        <Dialog.Content className="kagit kc-modal" aria-describedby="kc-sil-aciklama">
          <Dialog.Title asChild><h2 className="b2">Bu sohbeti siliyorsun</h2></Dialog.Title>
          <Dialog.Description id="kc-sil-aciklama">“{baslik}” geri getirilemez. Koç'un seni tanıması değişmez.</Dialog.Description>
          <div>
            <Dialog.Close asChild><button type="button" className="dugme az">Kalsın</button></Dialog.Close>
            <Dialog.Close asChild><button type="button" className="yazi-dugme" onClick={onSil}>Sil</button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

interface PanelProps {
  oturumlar: SohbetOzeti[]
  aktifId: string
  yukleniyor: boolean
  hata: boolean
  onTekrar: () => void
  onSec: (sessionId: string) => void
  /** Boş sohbetteyken yoktur: zaten yeni sohbettesin. */
  onYeni?: () => void
  onSil: (sessionId: string) => void
}

function GecmisPanel({ oturumlar, aktifId, yukleniyor, hata, onTekrar, onSec, onYeni, onSil }: PanelProps) {
  // Kümeleri sırayla gez; boş küme başlık basmaz.
  const kumeler = useMemo(() => {
    const harita = new Map<string, SohbetOzeti[]>()
    for (const o of oturumlar) {
      const k = tarihKumesi(o.son_mesaj_at)
      const liste = harita.get(k) ?? []
      liste.push(o)
      harita.set(k, liste)
    }
    return KUME_SIRA.filter((k) => harita.has(k)).map((k) => [k, harita.get(k)!] as const)
  }, [oturumlar])

  return (
    <div className="kc-gecmis">
      {onYeni && <button type="button" className="yazi-dugme" onClick={onYeni}>Yeni sohbet</button>}
      <div className="kc-gec-liste">
        {yukleniyor && <p>Yükleniyor…</p>}
        {/* ⚠️ "Henüz yok" YALNIZ yükleme bitince: geçmişi olana bir an "hiç konuşmamışsın" demesin. */}
        {hata && oturumlar.length === 0 && (
          <div role="alert"><p>Eski sohbetlerin gelmedi.</p><button type="button" className="yazi-dugme" onClick={onTekrar}>Yeniden dene</button></div>
        )}
        {!yukleniyor && !hata && oturumlar.length === 0 && <p>Konuştukların burada saklanır.</p>}
        {kumeler.map(([kume, liste]) => (
          <section key={kume}>
            <h3>{kume}</h3>
            {liste.map((o) => (
              <div key={o.session_id} className={cn('kc-gec-satir', o.session_id === aktifId && 'acik')}>
                <button type="button" aria-current={o.session_id === aktifId ? 'true' : undefined} onClick={() => onSec(o.session_id)}><span>{o.baslik}</span></button>
                <SilOnay baslik={o.baslik} onSil={() => onSil(o.session_id)} />
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Karşılamadaki başlangıçlar. İlki gerçek sinyalden: zayıf konu biliniyorsa adıyla. */
const baslangiclar = (zayifKonu: string | null): Array<{ ad: string; mesaj: string }> => !zayifKonu ? [
  // Henüz ölçümü olmayan öğrencinin "dünkü çalışması" ya da "zayıf konusu" yoktur.
  { ad: 'Nereden başlamalıyım?', mesaj: 'YKS’ye yeni başlıyorum, nereden başlamalıyım?' },
  { ad: 'Günde kaç saat çalışmalıyım?', mesaj: 'Günde kaç saat, nasıl çalışmalıyım?' },
  { ad: 'TYT ile AYT’yi birlikte nasıl götürürüm?', mesaj: 'TYT ile AYT’yi birlikte nasıl götürmeliyim?' },
  { ad: 'Moralim bozuk, konuşalım', mesaj: 'Moralim bozuk, biraz konuşabilir miyiz?' },
] : [
  { ad: `${zayifKonu} için 5 soru hazırla`, mesaj: `${zayifKonu} konusundan 5 soru hazırla.` },
  { ad: 'Bugünkü planımı çıkar', mesaj: 'Bugünkü çalışma planımı çıkarır mısın?' },
  { ad: 'Dünkü çalışmamı özetle', mesaj: 'Dünkü çalışmamı özetler misin?' },
  { ad: 'Moralim bozuk, konuşalım', mesaj: 'Moralim bozuk, biraz konuşabilir miyiz?' },
]

export function Kaptan() {
  const azalt = useReducedMotion()
  const location = useLocation()
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [gecmisYuklendi, setGecmisYuklendi] = useState(false)
  const [baglam, setBaglam] = useState<SoruBaglami | null>(() => {
    const b = (location.state as { soruBaglami?: Partial<SoruBaglami> } | null)?.soruBaglami
    return b?.ozet && b?.istem ? { ozet: String(b.ozet), istem: String(b.istem) } : null
  })
  /** Çöz ekranından "Koç'a dön" ile gelindiyse dolu — giriş üstünde analiz kartı çizilir. */
  const [testOzeti, setTestOzeti] = useState<TestOzeti | null>(
    () => (location.state as { testOzeti?: TestOzeti } | null)?.testOzeti ?? null,
  )
  const endRef = useRef<HTMLDivElement>(null)
  const sessionId = useRef<string>((globalThis.crypto?.randomUUID?.() ?? String(Date.now())))
  const abortRef = useRef<AbortController | null>(null)

  // ── Sohbet geçmişi (0035) ──
  const masaustu = useIsDesktop()
  const [oturumlar, setOturumlar] = useState<SohbetOzeti[]>([])
  const [oturumlarYukleniyor, setOturumlarYukleniyor] = useState(true)
  const [oturumlarHata, setOturumlarHata] = useState(false)
  const [panelAcik, setPanelAcik] = useState(false)   // yalnız mobil çekmece
  /** Panelde hangi satır işaretli — `sessionId` bir ref olduğu için ayrı state şart
   *  (ref değişimi yeniden çizim tetiklemez, işaret güncellenmezdi). */
  const [aktifId, setAktifId] = useState('')

  const oturumlariYenile = useCallback(async () => {
    try {
      const y = await apiGet('/chat/oturumlar')
      setOturumlar(Array.isArray(y?.oturumlar) ? y.oturumlar : [])
      setOturumlarHata(false)
    } catch {
      // Liste alınamazsa sohbet yine çalışır; eldeki liste silinmez, hiç yoksa gelmediği yazılır.
      setOturumlarHata(true)
    } finally {
      setOturumlarYukleniyor(false)
    }
  }, [])

  useEffect(() => { void oturumlariYenile() }, [oturumlariYenile])

  // Bağlam-duyarlı çip: zayıf konu adı gerçek sinyalden (DİNAMİK — sabitlenmez)
  const oneri = useVeri(ONERI)
  const zayifKonu = oneri.data?.reason === 'weak' ? oneri.data?.kazanim?.title : null

  /** Son turda Koç'un verdiği takipler. null: öneri gelmedi, yedek gösterilir. []: bu turda çip OLMASIN. */
  const [turOnerileri, setTurOnerileri] = useState<string[] | null>(null)

  /**
   * ÇİPLER ARTIK SABİT DEĞİL.
   *
   * ⚠️ ESKİ HÂLİ: `['Bugünkü planım', 'Dünü özetle', 'Moralim bozuk']` + zayıf konu.
   * Sohbet başlarken makuldü ama ilerledikçe alakasızlaşıyordu: öğrenci türev sorusunu
   * tartışırken ekranda hâlâ "Moralim bozuk" duruyordu — üç çipin üçü de o an
   * konuşulanla ilgisizdi ve şerit görsel gürültüye dönüşüyordu.
   *
   * İki kaynak, bu sırayla:
   *  1) TUR ÖNERİLERİ — Koç'un o yanıtta `oneri_ver` ile verdiği takipler. Modelin
   *     METNİNDEN türetilmez, ÇAĞIRDIĞI ARAÇTAN gelir (eylem butonlarıyla aynı ilke).
   *  2) YEDEK — model çağırmadıysa (araç kullanımı garanti değildir) başlangıç çipleri.
   *     Sohbet BOŞKEN zaten doğru olan set budur; doluyken de en azından ilgisiz üç
   *     sabit yerine "konuşmayı sürdüren" genel takipler gösterilir.
   */
  const cipler = useMemo(() => {
    if (msgs[msgs.length - 1]?.hata) return [] // cevap yokken tek iş yeniden denemek
    if (turOnerileri) return turOnerileri

    if (msgs.length === 0) return [] // karşılamada başlangıçlar zaten ekranda
    // Sohbet sürüyor ama model öneri vermedi → konuşmayı sürdüren genel takipler.
    // "Bugünkü planım" burada YANLIŞ olurdu: konuyu değiştirir, sürdürmez.
    return ['Bunu daha basit anlat', 'Bir örnek çöz', 'Neden böyle?']
  }, [turOnerileri, msgs])

  /** Sunucu mesajlarını balon modeline çevirir (hem ilk yükleme hem oturum geçişi kullanır). */
  const mesajlariBas = useCallback((g: SohbetGecmisi) => {
    setMsgs(
      (g.messages ?? []).map((mesaj, i) => ({
        id: i + 1,
        role: mesaj.role === 'user' ? 'user' as const : 'kaptan' as const,
        text: mesaj.content,
        // 0034: butonlar mesajla birlikte yaşar — yenilemede kaybolmaz.
        eylemler: Array.isArray(mesaj.eylemler) ? mesaj.eylemler : undefined,
      })),
    )
  }, [])

  /**
   * AÇILIŞTA HER ZAMAN TEMİZ SOHBET.
   *
   * ⚠️ ESKİ DAVRANIŞ: ekrana her girişte son oturum yüklenirdi ("kaldığın yerden devam").
   * Geçmiş paneli yokken bunun bir gerekçesi vardı — konuşmaya dönmenin BAŞKA yolu yoktu.
   * Panel geldikten sonra aynı davranış ters etki yapıyor: öğrenci Koç'a yeni bir şey
   * sormak için giriyor ve karşısında dünkü konuşmanın kuyruğunu buluyor; yeni sohbet
   * açmak için ayrıca bir düğmeye basması gerekiyor.
   *
   * Artık giriş DAİMA boş sayfa; eskiler soldaki listede duruyor ve tek tıkla açılıyor.
   *
   * ⚠️ TEK İSTİSNA — `donusSession`: Çöz ekranından "Koç'a dön" ile gelindiğinde ÇIKILAN
   * konuşma geri yüklenir. Orada boş sayfa açmak, testi öneren konuşmayı koparmak olurdu:
   * öğrenci Koç'un önerisiyle test çözer, döner ve Koç hiçbir şey bilmiyormuş gibi durur.
   */
  useEffect(() => {
    const donus = (location.state as { donusSession?: string } | null)?.donusSession
    if (!donus) { setGecmisYuklendi(true); return }

    let alive = true
    apiGet('/chat/history', { sessionId: donus })
      .then((g: SohbetGecmisi) => {
        if (!alive || !g?.sessionId) return
        sessionId.current = g.sessionId
        setAktifId(g.sessionId)
        mesajlariBas(g)
      })
      .catch(() => { if (alive) toast.error('Önceki sohbetin açılamadı', { description: 'Yeni bir sohbetle devam edebilirsin.' }) })
      .finally(() => { if (alive) setGecmisYuklendi(true) })
    return () => { alive = false }
    // location.state yalnız mount'ta okunur (gezinme her seferinde yeni bir mount üretir).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Panelden bir sohbet seç — o oturumun dökümü yüklenir. */
  const oturumSec = useCallback(async (hedef: string) => {
    if (hedef === sessionId.current) { setPanelAcik(false); return }
    // ⚠️ Uçuştaki akış İPTAL EDİLİR: yarım bir yanıt, geçiş yapılan sohbetin balonlarına
    // token yazmaya devam ederdi (yanlış konuşmaya yazan bir Koç).
    abortRef.current?.abort()
    setPanelAcik(false)
    try {
      const g: SohbetGecmisi = await apiGet('/chat/history', { sessionId: hedef })
      sessionId.current = hedef
      setAktifId(hedef)
      mesajlariBas(g)
      // Çipler tura özgüdür ve geçmişe yazılmaz → başka sohbete geçince yedeğe düşülür.
      setTurOnerileri(null)
    } catch (err: any) {
      toast.error(err?.message ?? 'Sohbet açılamadı')
    }
  }, [mesajlariBas])

  const oturumSil = useCallback(async (hedef: string) => {
    try {
      await apiDelete(`/chat/oturum/${hedef}`)
      setOturumlar((prev) => prev.filter((o) => o.session_id !== hedef))
      // Açık olan sohbet silindiyse ekran boş bir sohbete düşer — silinmiş bir konuşmanın
      // balonlarını göstermeye devam etmek, silmenin işe yaramadığını düşündürürdü.
      if (hedef === sessionId.current) {
        sessionId.current = globalThis.crypto?.randomUUID?.() ?? String(Date.now())
        setAktifId('')
        setMsgs([])
      }
      toast('Sohbet silindi')
    } catch (err: any) {
      toast.error(err?.message ?? 'Sohbet silinemedi')
    }
  }, [])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: azalt ? 'auto' : 'smooth' }) }, [msgs, azalt])
  useEffect(() => () => abortRef.current?.abort(), [])

  /**
   * @param text  Sohbette GÖRÜNEN ve geçmişe yazılan metin.
   * @param testVerisi  Opsiyonel yapısal test sonucu — modele system katmanında gider,
   *   ekranda GÖRÜNMEZ. Cümleleri sunucu kurar; istemci buradan serbest metin geçiremez.
   */
  const send = async (text: string, testVerisi?: TestOzeti) => {
    const mesaj = text.trim()
    if (!mesaj || gonderiliyor) return
    setInput('')
    setGonderiliyor(true)
    // Önceki turun çipleri DERHAL düşer: akış sürerken eski takipleri tıklanabilir
    // bırakmak, öğrenciyi cevabı gelmemiş bir konuşmanın devamına yönlendirirdi.
    setTurOnerileri([])
    let oneriGeldi = false

    // Soru bağlamı (varsa) yalnız İSTEMİN başına eklenir; balonda çip olarak görünür.
    const aktifBaglam = baglam
    if (aktifBaglam) setBaglam(null)
    const istem = aktifBaglam ? `${aktifBaglam.istem}\n\n${mesaj}` : mesaj

    // ⚠️ İKİ ID TEK ZAMAN DAMGASINDAN TÜRETİLİR.
    // Eskiden kullanıcı balonu `id: Date.now()` ile updater'ın İÇİNDE hesaplanıyordu:
    // `kaptanId` alındıktan sonra React updater'ı çağırana kadar ≥1 ms geçerse (ana iş
    // parçacığı KaTeX render'ı ya da grafik chunk'ıyla meşgulse) `Date.now() === kaptanId`
    // oluyordu. O zaman `guncelle` HER İKİ mesajı da eşleştiriyor ve gelen token'lar
    // kullanıcının kendi balonuna da yazılıyordu — kullanıcı yazmadığı bir metni kendi
    // balonunda görüyordu (üstüne React duplicate-key uyarısı). Deterministik olmadığı için
    // "bazen sohbet karışıyor" diye rapor edilirdi.
    const t = Date.now()
    const kaptanId = t + 1
    setMsgs((prev) => [
      ...prev,
      { id: t, role: 'user', text: mesaj, baglamOzet: aktifBaglam?.ozet },
      // İlk adım gönderim anında basılır — SSE'nin ilk olayı gelene kadar ekran boş kalmasın.
      { id: kaptanId, role: 'kaptan', text: '', streaming: true, adimlar: adimEkle([], adimYap('analiz', 'durum')) },
    ])

    const guncelle = (fn: (msg: Msg) => Msg) =>
      setMsgs((prev) => prev.map((msg) => (msg.id === kaptanId ? fn(msg) : msg)))

    // Aynı mesajı yeniden yollar; yarım kalan soru ve cevap ekrandan kalkar.
    const tekrar = () => { setMsgs((prev) => prev.filter((x) => x.id !== t && x.id !== kaptanId)); void send(mesaj, testVerisi) }

    abortRef.current = new AbortController()
    try {
      await streamChat(
        { sessionId: sessionId.current, message: istem, testOzeti: testVerisi },
        (type: string, data: any) => {
          if (type === 'token') guncelle((msg) => ({ ...msg, text: msg.text + (typeof data === 'string' ? data : '') }))
          // Boru hattının kendisi (bağlam okuma / model bekleme / yazma) — sunucudan anahtar gelir.
          else if (type === 'durum') guncelle((msg) => ({ ...msg, adimlar: adimEkle(msg.adimlar, adimYap(String(data ?? ''), 'durum')) }))
          else if (type === 'tool') guncelle((msg) => ({ ...msg, adimlar: adimEkle(msg.adimlar, adimYap(String(data ?? ''), 'arac')) }))
          // 'eylem' = aracın SONUCU (buton tarifi); 'tool' yalnız aracın ADI'ydı.
          else if (type === 'eylem' && data && typeof data === 'object') {
            guncelle((msg) => ({ ...msg, eylemler: [...(msg.eylemler ?? []), data as EylemTarifi] }))
          }
          // Takip çipleri — bu turun önerileri bir öncekinin yerini alır (biriktirilmez;
          // eski turun çipleri ekranda kalsaydı şerit hızla alakasız metinle dolardı).
          else if (type === 'oneri' && Array.isArray(data)) {
            oneriGeldi = true
            setTurOnerileri((data as unknown[]).map(String).filter(Boolean).slice(0, 3))
          }
          else if (type === 'done') guncelle((msg) => ({ ...msg, streaming: false, adimlar: adimlariKapat(msg.adimlar) }))
          else if (type === 'error') {
            // ⚠️ ADIMLAR BURADA DA KAPANIR: kapanmasaydı kopan bir akıştan sonra "Koç düşünüyor"
            // satırı ekranda sonsuza kadar sürerdi. Sunucunun ayrıntısı öğrenciye gösterilmez.
            guncelle((msg) => ({
              ...msg, streaming: false, adimlar: adimlariKapat(msg.adimlar), tekrar,
              hata: msg.text ? 'Bağlantı koptu, cevabın devamı gelmedi.' : 'Bağlantı koptu, cevap gelmedi.',
            }))
          }
        },
        abortRef.current.signal,
      )
      guncelle((msg) => ({ ...msg, streaming: false, adimlar: adimlariKapat(msg.adimlar), ...(!msg.text && !msg.hata && { hata: 'Koç’tan cevap gelmedi.', tekrar }) }))
    } catch (err: any) {
      if (err?.status === 400) {
        setInput(mesaj) // yazdığı kaybolmasın, düzeltip yeniden göndersin
        guncelle((msg) => ({ ...msg, streaming: false, adimlar: [], hata: err.message }))
      } else if (err?.name !== 'AbortError') {
        guncelle((msg) => ({
          ...msg, streaming: false, adimlar: adimlariKapat(msg.adimlar), tekrar,
          hata: msg.text ? 'Bağlantı koptu, cevabın devamı gelmedi.' : String(err?.message),
        }))
      }
    } finally {
      setGonderiliyor(false)
      if (!oneriGeldi) setTurOnerileri(null)
      // Liste tazelensin: YENİ sohbetin ilk mesajıydıysa panelde henüz satırı yok, ve her
      // mesaj "son mesaj" zamanını değiştirdiği için sıralama da kayar.
      setAktifId(sessionId.current)
      void oturumlariYenile()
    }
  }

  const yeniSohbet = () => {
    abortRef.current?.abort()
    sessionId.current = globalThis.crypto?.randomUUID?.() ?? String(Date.now())
    setAktifId('')
    setMsgs([])
    setPanelAcik(false)
    setTurOnerileri(null)   // yeni sohbet → başlangıç çiplerine dön
  }

  const salt = msgs.length === 0 && gecmisYuklendi

  const sonSoz = msgs[msgs.length - 1]
  const durus: Durus = !sonSoz || input.trim() ? 'dinle' : sonSoz.streaming && !sonSoz.text ? 'dusun' : sonSoz.hata ? 'dinle' : 'anlat'

  const panel = (
    <GecmisPanel
      oturumlar={oturumlar}
      aktifId={aktifId}
      yukleniyor={oturumlarYukleniyor}
      hata={oturumlarHata}
      onTekrar={() => { setOturumlarYukleniyor(true); void oturumlariYenile() }}
      onSec={(id) => void oturumSec(id)}
      onYeni={salt ? undefined : yeniSohbet}
      onSil={(id) => void oturumSil(id)}
    />
  )

  return (
    <div className="kc" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      {masaustu && !salt && <KocFigur durus={durus} />}
      <div className={cn('kc-ana', salt && 'salt')}>
        <div className="kc-ust">
          <button type="button" className="yazi-dugme" onClick={() => setPanelAcik(true)}>Eski sohbetler</button>
          {!salt && !masaustu && <KocFigur durus={durus} />}
          {!salt && <button type="button" className="yazi-dugme" onClick={yeniSohbet}>Yeni sohbet</button>}
        </div>

        <div className="kc-akan">
          {salt ? (
            <div className="kc-bos">
              <div>
                <h1 className="b1">Otur, biraz konuşalım.</h1>
                <p>{zayifKonu && 'Çalışmalarını görebiliyorum. '}Plan çıkarabilir, soru hazırlayabilir ya da takıldığın yeri anlatabilirim.</p>
                <ul>
                  {baslangiclar(zayifKonu).map((b) => (
                    <li key={b.ad}><button type="button" className="yazi-dugme" onClick={() => void send(b.mesaj)}>{b.ad}</button></li>
                  ))}
                </ul>
              </div>
              <KocFigur durus={durus} />
            </div>
          ) : (
            <div className="kc-sozler">
              {!gecmisYuklendi && <p role="status">Sohbetin açılıyor…</p>}
              {msgs.map((msg) => <Soz key={msg.id} msg={msg} son={msg === sonSoz} sessionId={aktifId || sessionId.current} />)}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="kc-giris">
          {/* Test sonucu: analiz İSTEĞE BAĞLI (otomatik LLM çağrısı yok). */}
          {testOzeti && (
            <TestKarti
              ozet={testOzeti}
              onKapat={() => setTestOzeti(null)}
              onAnaliz={() => {
                const veri = testOzeti
                setTestOzeti(null)   // tek kullanımlık
                // Görünen: kısa cümle. Modele giden: `veri` → sunucuda system yönergesi.
                void send(ANALIZ_METNI, veri)
              }}
            />
          )}
          {baglam && (
            <div className="kc-ek">
              <span>Şu soruyu soruyorsun: {baglam.ozet}</span>
              <button type="button" className="yazi-dugme" onClick={() => setBaglam(null)}>Kaldır</button>
            </div>
          )}
          {cipler.length > 0 && (
            <div className="kc-oneri">
              {cipler.map((c) => <button key={c} type="button" className="yazi-dugme" disabled={gonderiliyor} onClick={() => void send(c)}>{c}</button>)}
            </div>
          )}
          <form className="kc-satir" onSubmit={(e) => { e.preventDefault(); void send(input) }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Koç'a mesaj" placeholder={gonderiliyor ? 'Koç cevaplıyor…' : 'Koç’a yaz'} autoComplete="off" />
            <button type="submit" className="dugme az" disabled={!input.trim() || gonderiliyor}>Gönder</button>
          </form>
        </div>
      </div>

      {masaustu && (
        <aside className="kc-yan" aria-label="Eski sohbetler">
          <h2 className="b3">Eski sohbetler</h2>
          {panel}
        </aside>
      )}
      {!masaustu && (
        <Drawer.Root open={panelAcik} onOpenChange={setPanelAcik}>
          <Drawer.Portal>
            <Drawer.Overlay className="kc-overlay" />
            <Drawer.Content className="kagit kc-cekmece" aria-describedby={undefined}>
              <Drawer.Title asChild><h2 className="b2">Eski sohbetler</h2></Drawer.Title>
              {panel}
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}
    </div>
  )
}

type Durus = 'dinle' | 'dusun' | 'anlat'

/** Koç. Üç duruş üst üste durur, etkin olan görünür: geçişte resim yüklenmesi beklenmez. */
function KocFigur({ durus }: { durus: Durus }) {
  const kim = useBahce((s) => s.kayitli) ?? VARSAYILAN_KARAKTER
  return (
    <div className={cn('kc-figur', durus)} aria-hidden>
      {(['dinle', 'dusun', 'anlat'] as const).map((d) => <img key={d} className={d === durus ? 'acik' : undefined} src={`/dunya/koc/${kim}-${d}.webp?v=1`} alt="" />)}
    </div>
  )
}

function Soz({ msg, son, sessionId }: { msg: Msg; son: boolean; sessionId: string }) {
  const kopyala = async () => {
    try { await navigator.clipboard.writeText(msg.text); toast('Kopyalandı') } catch { toast.error('Kopyalanamadı') }
  }

  if (msg.role === 'user') return (
    <div className="kc-ben">
      {msg.baglamOzet && <small>{msg.baglamOzet}</small>}
      <div><span className="sr-only">Sen: </span>{msg.text}</div>
    </div>
  )

  // Adım yoksa ve metin de gelmediyse (yedek yol) boş durmasın.
  const adimlar = msg.adimlar?.length ? msg.adimlar : msg.streaming && !msg.text ? [adimYap('yanit', 'durum')!] : []
  return (
    <div className="kc-koc">
      <span className="sr-only">Koç: </span>
      {adimlar.length > 0 && (
        <div className="kc-adimlar" role="status" aria-live="polite">
          {adimlar.map((a, i) => <span key={`${a.anahtar}-${i}`} className={a.bitti ? undefined : 'suruyor'}>{a.etiket}{!a.bitti && '…'}</span>)}
        </div>
      )}
      {/* Akış sırasında HAM METİN: yarım formül her parçada yeniden ayrıştırılırsa KaTeX titrer. */}
      {msg.text && (msg.streaming ? <span className="ham">{msg.text}</span> : <MathMarkdown>{msg.text}</MathMarkdown>)}
      {/* Eylemler akış BİTİNCE: Koç konuşurken yarım öneri tıklanmasın. */}
      {!msg.streaming && !!msg.eylemler?.length && <EylemSeridi eylemler={msg.eylemler} sessionId={sessionId} />}
      {msg.hata && (
        <div className="kc-hata" role="alert">
          <p>{msg.hata}</p>
          {son && msg.tekrar && <button type="button" className="dugme az" onClick={msg.tekrar}>Yeniden dene</button>}
        </div>
      )}
      {!msg.hata && !msg.streaming && msg.text && <button type="button" className="kc-kopya" onClick={kopyala}>Kopyala</button>}
    </div>
  )
}
