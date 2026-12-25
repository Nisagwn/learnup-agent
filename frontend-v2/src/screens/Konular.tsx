import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { apiPost } from '../lib/api.js'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth'
import { useVeri } from '../lib/useAsync'
import { KONULAR } from '../lib/veriler'
import { cn } from '../lib/cn'
import { sayi } from '../lib/format'
import { Durum } from '../components/Durum'
import type { KonuDersi, KonuUnitesi, KonuOgesi } from '../lib/types'
import './konular.css'

/**
 * KONULAR: bahçenin üstünde yüzen adalar. Ders = ada, ünite = küçük ada, konu = patikadaki durak.
 * (0026 konu katmanı, 0031 üniteler.) Derinlik URL'de yaşar (?ders=&unite=): bağlantı paylaşılabilir,
 * ekrandaki dönüş düğmesi ile tarayıcının geri tuşu aynı yere çıkar.
 *
 * Ünitenin adası ve konunun durağı öğrencinin GERÇEK ilerlemesini gösterir: soru yoksa çorak, hiç
 * çözülmediyse filiz, çözüldükçe fidan ve ağaç. Uydurma metin yok; her sayı sunucudan.
 *
 * ⚠️ BOŞ KONULAR GİZLENMEZ (kullanıcı kararı 2026-07-29: "boş da olsa tüm konular gösterilsin").
 * Liste bir ENVANTER değil MÜFREDAT HARİTASI. Sorusu olmayan konuya dokunmak talep kaydı
 * düşürür (0028 konu_talep); üretim sırasını bu sinyal belirler.
 *
 * ⚠️ MEB HİYERARŞİSİ ÇİZİLMEZ: sınıf (9-12) ve MEB ünite kodları arayüze çıkmaz.
 */
const ALANLAR = [
  { v: 'sayisal', etiket: 'Sayısal' },
  { v: 'esit_agirlik', etiket: 'Eşit ağırlık' },
  { v: 'sozel', etiket: 'Sözel' },
] as const

/** Bu adedin altındaki konu seçilince üretim öncelik sinyali yazılır (0028). */
const SEYREK_ESIK = 10

/** Ders adı → ada görseli ve kısa ad. Bilinmeyen ders "Sosyoloji" adasına değil, nötr adaya düşer. */
const ADA: Record<string, [dosya: string, kisa?: string]> = {
  'Türkçe': ['trk'], 'Matematik': ['mat'], 'Geometri': ['man'], 'Fizik': ['fiz'], 'Kimya': ['kim'], 'Biyoloji': ['bio'],
  'Türk Dili ve Edebiyatı': ['ede', 'Edebiyat'], 'Tarih': ['tar'], 'T.C. İnkılap Tarihi ve Atatürkçülük': ['ink', 'İnkılap Tarihi'],
  'Coğrafya': ['cog'], 'Felsefe': ['fel'], 'Din Kültürü ve Ahlak Bilgisi': ['din', 'Din Kültürü'], 'Mantık': ['man'],
  'Psikoloji': ['psi'], 'Sosyoloji': ['sos'],
}
const adaGorseli = (ders: string) => `/dunya/ada/${ADA[ders]?.[0] ?? 'u03'}.webp?v=3`
export const kisaAd = (ders: string) => ADA[ders]?.[1] ?? ders

/** Adanın evresi: 0 soru yok, 1 başlanmadı ya da bilinmiyor, 2 yarıdan az, 3 yarısı ve fazlası çözüldü. */
const evre = (toplam?: number, cozulen?: number) => (toplam === 0 ? 0 : !toplam || !cozulen ? 1 : cozulen / toplam < 0.5 ? 2 : 3)
const kucukAda = (i: number, toplam?: number, cozulen?: number) => `/dunya/ada/u${i % 3}${evre(toplam, cozulen)}.webp?v=1`
const uniteAnahtari = (u: KonuUnitesi) => `${u.sinav}|${u.ad}`
/** Adanın altındaki tek satır. Sunucunun göndermediği sayı yazılmaz. */
const durumu = (toplam?: number, cozulen?: number) =>
  toplam == null ? '' : !toplam ? 'Henüz soru yok' : cozulen ? `${sayi(toplam)} sorunun ${sayi(cozulen)} tanesi çözüldü` : `${sayi(toplam)} soru`

export function Konular() {
  const nav = useNavigate()
  const loc = useLocation()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [alanYaziliyor, setAlanYaziliyor] = useState(false)
  const [alanHatasi, setAlanHatasi] = useState(false)
  /** Bu oturumda istenen boş konular: durakta anında geri bildirim. Sunucuda kişi başı tek satır. */
  const [istenen, setIstenen] = useState<Set<number>>(() => new Set())

  const veri = useVeri(KONULAR)
  // ⚠️ `uniteler` TEK NOKTADA normalize edilir: eski bir sunucu imajı alanı göndermezse
  // `uniteler.length` tüm ekranı ErrorBoundary'ye düşürüyordu. Eksik alan boş listedir.
  const dersler = useMemo(() => (veri.data?.dersler ?? []).map((d) => ({
    ...d, uniteler: (d.uniteler ?? []).map((u) => ({ ...u, konular: u.konular ?? [] })),
  })), [veri.data])
  const alan = veri.data?.alan ?? null
  const dersAdi = params.get('ders'), uniteAdi = params.get('unite')
  const ders = dersler.find((d) => d.subject === dersAdi) ?? null
  const uniteNo = ders?.uniteler.findIndex((u) => uniteAnahtari(u) === uniteAdi) ?? -1
  const unite = uniteNo >= 0 ? ders!.uniteler[uniteNo] : null

  const adres = (d?: string, u?: string) => ({ ...(d && { ders: d }), ...(u && { unite: u }) })
  const gir = (d: string, u?: string) => setParams(adres(d, u), { state: { ustten: true } })
  /** Üst derinlik geçmişte hemen arkadaysa oraya dönülür; bağlantıyla gelindiyse adres yerinde değişir. */
  const don = (d?: string) => {
    if (loc.state?.ustten) return nav(-1)
    setParams(adres(d), { replace: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  // Adreste artık olmayan bir ders ya da ünite varsa adres, görünen ekrana iner.
  const adresBozuk = !!veri.data && ((!!dersAdi && !ders) || (!!uniteAdi && !unite))
  useEffect(() => { if (adresBozuk) setParams(adres(ders?.subject), { replace: true }) }, [adresBozuk]) // eslint-disable-line react-hooks/exhaustive-deps

  // Derinlik değişince basılan düğme silinir; klavye ve ekran okuyucu yeni başlıktan devam eder.
  const derinlik = `${ders?.subject ?? ''}|${unite ? uniteAnahtari(unite) : ''}`
  const onceki = useRef(derinlik)
  useEffect(() => {
    if (onceki.current === derinlik) return
    onceki.current = derinlik
    document.getElementById('kn-baslik')?.focus({ preventScroll: true })
  }, [derinlik])

  const alanSec = async (deger: string) => {
    if (!user || alanYaziliyor || deger === alan) return
    setAlanYaziliyor(true); setAlanHatasi(false)
    try {
      const { error } = await supabase.from('profiles').update({ alan: deger }).eq('id', user.id)
      if (error) setAlanHatasi(true); else veri.reload()
    } catch { setAlanHatasi(true) } finally { setAlanYaziliyor(false) }
  }

  const sec = (k: KonuOgesi) => {
    if (!ders) return
    if (k.soruSayisi < SEYREK_ESIK) void apiPost('/questions/ai/konu-talep', { konuId: k.konuId }).catch(() => {})
    if (k.soruSayisi === 0) { setIstenen((s) => new Set(s).add(k.konuId)); return }
    nav('/coz', { state: { source: 'konu', konuId: k.konuId, subject: ders.subject, title: `${ders.subject}, ${k.ad}` } })
  }

  if (veri.loading && !veri.data) return <Ekran><Durum bekle baslik="Dersler yükleniyor." /></Ekran>
  if (veri.error) return (
    <Ekran><Durum baslik="Konular gelmedi." soz="Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene." eylem="Yeniden dene" yap={veri.reload} /></Ekran>
  )
  if (!dersler.length) return (
    <Ekran>
      <Durum baslik="Dersler henüz hazır değil." soz="Konu listesi boş geldi. Bu sırada karışık soru çözebilir, birazdan yeniden bakabilirsin." eylem="Karışık soru çöz" yap={() => nav('/coz', { state: { source: 'ai' } })}>
        <button type="button" className="yazi-dugme kn-yenile" onClick={veri.reload}>Listeye yeniden bak</button>
      </Durum>
    </Ekran>
  )

  if (ders && unite) return (
    <Ekran key="unite">
      <div className="kn-ikili">
        <Yan don={() => don(ders.subject)} yer={`${kisaAd(ders.subject)} ünitelerine dön`} ad={unite.ad} olcu={unite} gorsel={kucukAda(uniteNo, unite.toplam, unite.cozulen)} />
        {unite.konular.length ? (
          <ul className="kn-patika" aria-label="Konular">
            {unite.konular.map((k, i) => {
              const bos = k.soruSayisi === 0, istendi = istenen.has(k.konuId)
              return (
                <li key={k.konuId}>
                  <button type="button" className={cn(bos && 'bos')} disabled={istendi} onClick={() => sec(k)}>
                    <img src={kucukAda(i, k.soruSayisi, k.cozulen)} alt="" width={92} height={92} />
                    <span>
                      <strong>{k.ad}</strong>
                      {istendi ? 'İsteğin alındı, soruları sıraya girdi.' : bos ? <>Henüz soru yok. <u>Soru iste</u></> : durumu(k.soruSayisi, k.cozulen)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : <p className="kn-bos">Bu ünitenin konuları henüz eklenmedi.</p>}
      </div>
    </Ekran>
  )

  if (ders) return (
    <Ekran key="ders">
      <div className="kn-ikili">
        <Yan don={() => don()} yer="Derslere dön" ad={kisaAd(ders.subject)} tam={ders.subject} olcu={ders} gorsel={adaGorseli(ders.subject)} />
        <div className="kn-uniteler">
          {(['TYT', 'AYT'] as const).map((sinav) => {
            const liste = ders.uniteler.map((u, i) => ({ u, i })).filter(({ u }) => u.sinav === sinav)
            if (!liste.length) return null
            return (
              <section key={sinav} aria-label={`${sinav} üniteleri`}>
                <h2 className="b2">{sinav}</h2>
                <ul>
                  {liste.map(({ u, i }) => (
                    <li key={uniteAnahtari(u)}>
                      <button type="button" className={cn('kn-ada', u.toplam === 0 && 'bos')} onClick={() => gir(ders.subject, uniteAnahtari(u))}>
                        <img src={kucukAda(i, u.toplam, u.cozulen)} alt="" width={460} height={460} />
                        <strong>{u.ad}</strong>
                        <span>{durumu(u.toplam, u.cozulen)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {!ders.uniteler.length && <p className="kn-bos">Bu dersin üniteleri henüz eklenmedi.</p>}
        </div>
      </div>
    </Ekran>
  )

  return (
    <Ekran key="dersler">
      <ul className="kn-dersler">
        <li className="kn-soz">
          <h1 className="b1" id="kn-baslik" tabIndex={-1}>Hangi derse çalışacaksın?</h1>
          <div className="kn-alan" role="group" aria-label="Alanın">
            {ALANLAR.map((a) => (
              <button key={a.v} type="button" disabled={alanYaziliyor} aria-pressed={alan === a.v} onClick={() => alanSec(a.v)}>{a.etiket}</button>
            ))}
          </div>
          <p role={alanHatasi ? 'alert' : undefined}>
            {alanHatasi ? 'Alanın kaydedilemedi, yeniden dene.'
              : alan ? 'TYT dersleri herkese açık, AYT dersleri alanına göre gelir.'
              : 'Alanını seçersen AYT dersleri de gelir. Şimdilik yalnız TYT var.'}
          </p>
        </li>
        {dersler.map((d) => <DersAdasi key={d.subject} ders={d} onSec={() => gir(d.subject)} />)}
      </ul>
    </Ekran>
  )
}

function DersAdasi({ ders, onSec }: { ders: KonuDersi; onSec: () => void }) {
  return (
    <li>
      <button type="button" className={cn('kn-ada', ders.toplam === 0 && 'bos')} onClick={onSec}>
        <img src={adaGorseli(ders.subject)} alt="" width={460} height={460} />
        <strong>{kisaAd(ders.subject)}</strong>
        <span>{durumu(ders.toplam, ders.cozulen)}</span>
      </button>
    </li>
  )
}

/** Ders ve ünite derinliğinin sol yanı: dönüş, ad, ilerleme, ada. İki derinlikte de aynı yerde durur. */
function Yan({ don, yer, ad, tam, olcu, gorsel }: { don: () => void; yer: string; ad: string; tam?: string; olcu: { toplam?: number; cozulen?: number; dogru?: number }; gorsel: string }) {
  return (
    <header className="kn-yan">
      <button type="button" className="yazi-dugme" onClick={don}>{yer}</button>
      <h1 className="b1" id="kn-baslik" tabIndex={-1} title={tam}>{ad}</h1>
      <Ilerleme {...olcu} />
      <img src={gorsel} alt="" width={460} height={460} />
    </header>
  )
}

/** ⚠️ Hiç çözülmemişken başarı GÖSTERİLMEZ: 0/0'dan "yüzde 0" basmak denenmemiş derse başarısız demektir. */
function Ilerleme({ toplam, cozulen, dogru }: { toplam?: number; cozulen?: number; dogru?: number }) {
  if (toplam == null) return null
  if (!toplam) return <p>Soruları henüz hazır değil. İstediğin konuyu seç, sıraya girsin.</p>
  if (!cozulen) return <p>{sayi(toplam)} soru seni bekliyor. Çözdükçe adaların yeşerir.</p>
  return <p>{sayi(toplam)} sorunun {sayi(cozulen)} tanesini çözdün{dogru == null ? '' : `, yüzde ${Math.min(100, Math.round((dogru / cozulen) * 100))} doğru`}.</p>
}

const Ekran = ({ children }: { children: ReactNode }) => <div className="ekran-ust kn">{children}</div>
