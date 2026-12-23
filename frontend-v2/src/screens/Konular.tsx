import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiGet, apiPost } from '../lib/api.js'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../lib/auth'
import { useAsync } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { sayi } from '../lib/format'
import { NAV_H } from '../lib/layout'
import type { KonularYaniti, KonuDersi, KonuUnitesi, KonuOgesi } from '../lib/types'
import './konular.css'

/**
 * KONULAR — gökte yüzen adalar. Ders = ada, ünite = küçük ada, konu = adanın dizini.
 * (0026 konu katmanı, 0031 üniteler.) Seviye URL'de yaşar (?ders=&unite=): geri tuşu bir
 * önceki adaya döner, bağlantı paylaşılabilir.
 *
 * Ünitenin adası öğrencinin GERÇEK ilerlemesini gösterir: soru yoksa çorak, hiç çözülmediyse
 * filiz, çözüldükçe fidan ve ağaç. Uydurma metin yok; her sayı sunucudan.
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
const adaGorseli = (ders: string) => `/dunya/ada/${ADA[ders]?.[0] ?? 'u03'}.webp?v=1`
const kisaAd = (ders: string) => ADA[ders]?.[1] ?? ders

/** Ünite adasının evresi: 0 soru yok, 1 başlanmadı, 2 yarıdan az, 3 yarısı ve fazlası çözüldü. */
const evre = (u: KonuUnitesi) => (u.toplam === 0 ? 0 : u.cozulen === 0 ? 1 : u.cozulen / u.toplam < 0.5 ? 2 : 3)
const uniteAdasi = (u: KonuUnitesi, i: number) => `/dunya/ada/u${i % 3}${evre(u)}.webp?v=1`
const uniteAnahtari = (u: KonuUnitesi) => `${u.sinav}|${u.ad}`

export function Konular() {
  const nav = useNavigate()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [alanYaziliyor, setAlanYaziliyor] = useState(false)
  const [alanHatasi, setAlanHatasi] = useState(false)
  /** Bu oturumda istenen boş konular: satırda anında geri bildirim. Sunucuda kişi başı tek satır. */
  const [istenen, setIstenen] = useState<Set<number>>(() => new Set())

  const veri = useAsync<KonularYaniti>(() => apiGet('/questions/ai/konular', { tumu: 1 }), [])
  // ⚠️ `uniteler` TEK NOKTADA normalize edilir: eski bir sunucu imajı alanı göndermezse
  // `uniteler.length` tüm ekranı ErrorBoundary'ye düşürüyordu. Eksik alan boş listedir.
  const dersler = useMemo(() => (veri.data?.dersler ?? []).map((d) => ({ ...d, uniteler: d.uniteler ?? [] })), [veri.data])
  const alan = veri.data?.alan ?? null
  const ders = dersler.find((d) => d.subject === params.get('ders')) ?? null
  const uniteNo = ders?.uniteler.findIndex((u) => uniteAnahtari(u) === params.get('unite')) ?? -1
  const unite = uniteNo >= 0 ? ders!.uniteler[uniteNo] : null

  const git = (d?: string, u?: string) => {
    setParams({ ...(d && { ders: d }), ...(u && { unite: u }) })
    window.scrollTo(0, 0)
  }

  const alanSec = async (deger: string) => {
    if (!user || alanYaziliyor) return
    setAlanYaziliyor(true); setAlanHatasi(false)
    try {
      const { error } = await supabase.from('profiles').update({ alan: deger }).eq('id', user.id)
      if (error) setAlanHatasi(true); else veri.reload()
    } finally { setAlanYaziliyor(false) }
  }

  const sec = (k: KonuOgesi) => {
    if (!ders) return
    if (k.soruSayisi < SEYREK_ESIK) void apiPost('/questions/ai/konu-talep', { konuId: k.konuId }).catch(() => {})
    if (k.soruSayisi === 0) { setIstenen((s) => new Set(s).add(k.konuId)); return }
    nav('/coz', { state: { source: 'konu', konuId: k.konuId, subject: ders.subject, title: `${ders.subject}, ${k.ad}` } })
  }

  if (veri.loading && !veri.data) return <Gok><div className="kn-tek"><p role="status">Adalar yükleniyor…</p></div></Gok>
  if (veri.error) return (
    <Gok>
      <div className="kn-tek">
        <h1>Konular gelmedi.</h1>
        <p>Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.</p>
        <button type="button" className="kn-dugme" onClick={() => veri.reload()}>Yeniden dene</button>
      </div>
    </Gok>
  )

  if (ders && unite) return (
    <Gok key="unite" acik>
      <div className="kn-ikili">
        <header className="kn-yan">
          <button type="button" className="kn-yazi" onClick={() => git(ders.subject)}>{kisaAd(ders.subject)} adasına dön</button>
          <h1>{unite.ad}</h1>
          <Ilerleme toplam={unite.toplam} cozulen={unite.cozulen} dogru={unite.dogru} />
          <img src={uniteAdasi(unite, uniteNo)} alt="" />
        </header>
        <ul className="kn-konular">
          {unite.konular.map((k) => {
            const bos = k.soruSayisi === 0, istendi = istenen.has(k.konuId)
            return (
              <li key={k.konuId}>
                <button type="button" className={cn(bos && 'bos')} disabled={istendi} onClick={() => sec(k)}>
                  <span>
                    <strong>{k.ad}</strong>
                    {bos
                      ? (istendi ? 'İsteğin alındı, soruları sıraya girdi.' : 'Henüz sorusu yok.')
                      : [k.kolay && `${k.kolay} kolay`, k.orta && `${k.orta} orta`, k.zor && `${k.zor} zor`].filter(Boolean).join(', ')}
                  </span>
                  <em>{bos ? (istendi ? 'İstendi' : 'Soru iste') : k.cozulen ? `${k.cozulen}/${k.soruSayisi} çözüldü` : `${k.soruSayisi} soru`}</em>
                  {!bos && <i aria-hidden><b style={{ width: `${Math.min(100, (k.cozulen / k.soruSayisi) * 100)}%` }} /></i>}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </Gok>
  )

  if (ders) return (
    <Gok key="ders" acik>
      <div className="kn-ikili">
        <header className="kn-yan">
          <button type="button" className="kn-yazi" onClick={() => git()}>Bütün derslere dön</button>
          <h1 title={ders.subject}>{kisaAd(ders.subject)}</h1>
          <Ilerleme toplam={ders.toplam} cozulen={ders.cozulen} dogru={ders.dogru} />
          <img src={adaGorseli(ders.subject)} alt="" />
        </header>
        <div className="kn-uniteler">
          {(['TYT', 'AYT'] as const).map((sinav) => {
            const liste = ders.uniteler.map((u, i) => ({ u, i })).filter(({ u }) => u.sinav === sinav)
            if (!liste.length) return null
            return (
              <section key={sinav} aria-label={`${sinav} üniteleri`}>
                <h2>{sinav}</h2>
                <ul>
                  {liste.map(({ u, i }) => (
                    <li key={uniteAnahtari(u)}>
                      <button type="button" className={cn('kn-ada kucuk', !u.toplam && 'bos')} onClick={() => git(ders.subject, uniteAnahtari(u))}>
                        <img src={uniteAdasi(u, i)} alt="" />
                        <strong>{u.ad}</strong>
                        <span>{u.konular.length} konu, {u.toplam ? (u.cozulen ? `${u.cozulen}/${u.toplam} çözüldü` : `${u.toplam} soru`) : 'henüz soru yok'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
          {!ders.uniteler.length && <p>Bu dersin üniteleri henüz eklenmedi.</p>}
        </div>
      </div>
    </Gok>
  )

  return (
    <Gok key="dersler">
      <ul className="kn-dersler">
        <li className="kn-soz">
          <h1>Hangi derse çalışacaksın?</h1>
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
        {dersler.map((d) => <DersAdasi key={d.subject} ders={d} onSec={() => git(d.subject)} />)}
      </ul>
    </Gok>
  )
}

function DersAdasi({ ders, onSec }: { ders: KonuDersi; onSec: () => void }) {
  return (
    <li>
      <button type="button" className={cn('kn-ada', !ders.toplam && 'bos')} onClick={onSec} aria-label={`${ders.subject}: ${ders.konuSayisi} konu, ${ders.toplam} soru`}>
        <img src={adaGorseli(ders.subject)} alt="" />
        <strong>{kisaAd(ders.subject)}</strong>
        <span>{ders.toplam ? (ders.cozulen ? `${sayi(ders.cozulen)}/${sayi(ders.toplam)} soru çözüldü` : `${ders.konuSayisi} konu, ${sayi(ders.toplam)} soru`) : `${ders.konuSayisi} konu, henüz soru yok`}</span>
      </button>
    </li>
  )
}

/** ⚠️ Hiç çözülmemişken başarı GÖSTERİLMEZ: 0/0'dan "yüzde 0" basmak denenmemiş derse başarısız demektir. */
function Ilerleme({ toplam, cozulen, dogru }: { toplam: number; cozulen: number; dogru: number }) {
  if (!toplam) return <p>Soruları henüz hazır değil. İstediğin konuyu seç, sıraya girsin.</p>
  if (!cozulen) return <p>{sayi(toplam)} soru seni bekliyor. Çözdükçe adaların yeşerir.</p>
  return <p>{sayi(toplam)} sorudan {sayi(cozulen)} tanesini çözdün, yüzde {Math.min(100, Math.round((dogru / cozulen) * 100))} doğru.</p>
}

const Gok = ({ children, acik }: { children: ReactNode; acik?: boolean }) => (
  <div className={cn('kn', acik && 'acik')} style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
    <div className="kn-bulut" aria-hidden><i /><i /><i /><i /></div>
    {children}
  </div>
)
