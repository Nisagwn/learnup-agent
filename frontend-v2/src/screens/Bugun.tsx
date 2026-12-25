import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SUBJECTS } from '../ui'
import { gunlukHedef, useAuth } from '../lib/auth'
import { useVeri } from '../lib/useAsync'
import { GUNLUK, HAVUZ, ONERI, PLAN, RONTGEN, TEKRAR } from '../lib/veriler'
import { selam, dersAnahtar, sayi } from '../lib/format'
import { kalanGun } from '../lib/hedefTarih'
import { NAV_H } from '../lib/layout'
import { useBahceOzeti } from '../lib/bahceOzet'
import { TANISMA_YOLU } from '../lib/yon'
import { TIER_TR, type ReviewYaniti, type RontgenYanit, type CozSpec } from '../lib/types'
import { OdakZamanlayici, bugunkuOdakDk } from '../components/OdakZamanlayici'

/* ═══════════════════════════════════════════════════════════════════════════
   BUGÜN — "gökyüzündeki ağaç". Kart yok; veri manzaranın kendisi:
   güneş = günlük hedef (çözdükçe dolar) · dallardaki fenerler = bugünün planı
   (plan yoksa öneriler) ·
   ağacın altındaki koru = derslerdeki ustalık. Koyu temada aynı sahnenin gecesi.
   Veri: /agents/roadmap · /gamification/daily · /practice/suggest · /questions/ai/topics ·
   /mastery/rontgen · /practice/review.
   ═══════════════════════════════════════════════════════════════════════════ */

const kisalt = (s: string, n = 44) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

const buyukHarf = (s: string) =>
  s.split(' ').map((w) => (w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : w)).join(' ')

/** Çöz'ün yazdığı yarım-blok oturumu (localStorage) — hero'daki "yarım kalan test". */
export interface DevamKaydi {
  spec: CozSpec
  idx: number
  toplam: number
  zaman: number
}

export function devamKaydiOku(): DevamKaydi | null {
  try {
    const raw = localStorage.getItem('learnup.devam')
    if (!raw) return null
    const d = JSON.parse(raw) as DevamKaydi
    if (!d?.spec || Date.now() - (d.zaman ?? 0) > 24 * 3_600_000) return null
    if (typeof d.idx !== 'number' || d.idx <= 0 || d.idx >= (d.toplam ?? 0)) return null
    return d
  } catch { return null }
}

/** Ders → ağaç türü. Boyu ustalıkla uzar; ölçüm yoksa yerinde yalnız filiz durur. */
const KORU: { key: string; ad: string; agac: string }[] = [
  { key: 'mat', ad: 'Matematik', agac: 'burgu' }, { key: 'Coğrafya', ad: 'Coğrafya', agac: 'mavi_cam' },
  { key: 'fiz', ad: 'Fizik', agac: 'dev_agac' }, { key: 'kim', ad: 'Kimya', agac: 'isik_agaci' },
  { key: 'bio', ad: 'Biyoloji', agac: 'sogut' }, { key: 'trk', ad: 'Türkçe', agac: 'egri_agac' },
  { key: 'tar', ad: 'Tarih', agac: 'akca_agac' },
]

/** Fenerlerin ağaçtaki yeri (resmin yüzdesi) ve ip uzunluğu. */
const DALLAR = [{ x: 27, y: 53, ip: 40 }, { x: 67.5, y: 54.5, ip: 26 }, { x: 83.5, y: 50.5, ip: 104 }]

interface PlanDuragi { id: string; baslik: string; ders: string; adet: number; basla: () => void }

export function Bugun() {
  const nav = useNavigate()
  const { profile, user } = useAuth()
  const ad = buyukHarf((profile?.name || user?.user_metadata?.name || user?.email?.split('@')[0] || 'Öğrenci').split(' ')[0])

  const gami = useVeri(GUNLUK)
  const haftam = useVeri(PLAN)
  const oneri = useVeri(ONERI)
  const konular = useVeri(HAVUZ)
  const rontgen = useVeri(RONTGEN)
  const review = useVeri(TEKRAR)

  const G = gami.data?.gamification
  const odak = oneri.data?.kazanim
  const seri = G?.streak?.count ?? 0
  const devam = useMemo(devamKaydiOku, [])
  const hedef = gunlukHedef(profile)
  const odakDk = bugunkuOdakDk()
  // Yalnız çözdüklerin gelmeyince gök kapanır; öteki istekler düşerse kendi yerleri susar.
  const hata = rontgen.error

  const bugun = new Date().toLocaleDateString('en-CA')
  const cozulen = useMemo(() => {
    return (rontgen.data?.trend ?? []).find((g) => g.date === bugun)?.solved ?? 0
  }, [rontgen.data, bugun])
  const dogruluk = (G?.totalSolved ?? 0) > 0 ? Math.round(100 * (G?.correctAnswers ?? 0) / G.totalSolved) : null

  const rontgenBos = !!rontgen.data && (rontgen.data.nodes?.length ?? 0) === 0
  // İlk yolculuk: tanışma sınavı, ilk ağaç, haftalık plan. Ağaç dikilene kadar ekran yalnız
  // sıradaki adımı gösterir; ölçümü olmayan dersler ve 0 XP'lik lig yeni öğrenciye bir şey anlatmaz.
  const bahce = useBahceOzeti()
  const dikilecek = !!rontgen.data && !rontgenBos && !!bahce?.acik && bahce.agac === 0 && (G?.correctAnswers ?? 0) > 0
  const ilkYol = rontgenBos || dikilecek
  const havuzBos = konular.data?.total === 0
  const kalan = Math.max(0, hedef - cozulen)
  const tamam = !!rontgen.data && kalan === 0

  const bloklar = haftam.data?.steps?.days?.find((g) => g.day.slice(0, 10) === bugun)?.blocks ?? []
  const planli = bloklar.length > 0
  const plan: PlanDuragi[] = useMemo(() => {
    if (!rontgen.data || ilkYol || (haftam.loading && !haftam.data)) return [] // ilk günün tek işi sıradaki adım, fenerler ağaç dikilince yanar
    if (planli) return bloklar.slice(0, DALLAR.length).map((b, i) => ({
      id: String(i), baslik: kisalt(b.title), ders: b.subject, adet: b.count,
      basla: () => nav('/coz', { state: b.kazanim_id > 0
        ? { source: 'ai', kazanimId: b.kazanim_id, subject: b.subject, title: b.title, adet: b.count }
        : { source: 'review', title: 'Tekrar', ...(review.data?.questions?.length ? { questions: review.data.questions } : {}) } }),
    }))
    if (!odak) return []
    const hepsi: any[] = (konular.data?.subjects ?? []).flatMap((s: any) => s.topics)
    return [odak, ...hepsi.filter((k) => k.kazanimId !== odak.kazanimId).slice(0, 2)].map((k) => ({
      id: String(k.kazanimId), baslik: kisalt(k.title), ders: SUBJECTS[dersAnahtar(k.subject)]?.short ?? k.subject, adet: Math.min(10, k.count),
      basla: () => nav('/coz', { state: { source: 'ai', kazanimId: k.kazanimId, subject: k.subject, title: k.title } }),
    }))
  }, [odak, ilkYol, konular.data, haftam.data, haftam.loading, bugun, review.data, rontgen.data, nav])

  const koru = useMemo(() => KORU.map((d) => {
    const dn = (rontgen.data?.nodes ?? []).filter((n) => dersAnahtar(n.subject) === d.key)
    return { ...d, oran: dn.length ? dn.reduce((t, n) => t + n.mastery, 0) / dn.length : null }
  }), [rontgen.data])

  const basla = () => {
    if (havuzBos) return nav('/konular')
    if (rontgenBos) return nav(...TANISMA_YOLU)
    if (dikilecek) return nav('/bahce')
    if (plan[0]) return plan[0].basla()
    nav('/coz', { state: { source: 'ai' } })
  }

  const [baslik, soz] = hata
    ? ['Gökyüzü şu an kapalı.', 'Sunucuya ulaşamadık. Bağlantını kontrol edip yeniden dene.']
    : !rontgen.data
      ? ['Bahçen uyanıyor.', '']
      : havuzBos
        ? ['Sorular yolda.', 'Soru havuzu henüz boş. Konulara bakıp istediğini sıraya aldırabilirsin.']
      : rontgenBos
        ? ['İlk güneşini doğuralım.', 'On karma soruyla başla. Hangi konuda ne durumda olduğun ortaya çıksın.']
        : dikilecek
          ? ['İlk ağacını dikme vakti.', 'Doğru yaptığın derslerin adacıkları açıldı, coinin de hazır. Bir tohum seç ve bahçene dik.']
        : tamam
          ? ['Bugünün güneşi doldu.', 'Günlük hedefini tamamladın. Devam edersen ağaçların biraz daha büyür.']
          : [`Güneşi doldurmana ${kalan} soru kaldı.`, plan[0]
            ? `Dallardaki fenerler ${planli ? 'bugünkü planın' : 'sana önerdiğimiz konular'}. Işığı yanan sırada.`
            : oneri.error ? 'Önerilerin şu an gelmedi. Yine de soru çözmeye başlayabilirsin.'
            : haftam.loading || oneri.loading || konular.loading ? '' : 'Önerdiğimiz konular, soru havuzu dolunca dallarda belirir.']

  const haftalik = (G?.league?.weeklyXP ?? 0) > 0
    ? `${TIER_TR[G.league.tier] ?? G.league.tier} Ligi’ndesin, bu hafta ${sayi(G.league.weeklyXP)} XP topladın.` : ''
  const genel = dogruluk != null ? ` Toplam doğruluğun %${dogruluk}.` : ''

  return (
    <div className="bd" style={{ '--nav': `${NAV_H}px` } as React.CSSProperties}>
      <section className="bd-sahne" aria-label="Bugün">
        <div className="bd-soz">
          <div className="bd-selam">{selam()}, {ad}</div>
          <h1>{baslik}</h1>
          {soz && <p>{soz}</p>}
          <div className="bd-eylem">
            {hata ? (
              <button className="bd-dugme" onClick={() => { gami.reload(); haftam.reload(); oneri.reload(); konular.reload(); rontgen.reload() }}>Yeniden dene</button>
            ) : (
              <button className="bd-dugme" onClick={basla} style={rontgen.data ? undefined : { visibility: 'hidden' }}>
                {havuzBos ? 'Konulara bak' : rontgenBos ? 'Tanışma sınavına başla' : dikilecek ? 'Bahçeme git' : plan[0] ? `Başla: ${plan[0].baslik}` : 'Soru çöz'}
              </button>
            )}
            {devam && (
              <button className="bd-ikinci" onClick={() => nav('/coz', { state: { ...devam.spec, startIndex: devam.idx } })}>
                Yarım kalan teste dön ({devam.idx}/{devam.toplam})
              </button>
            )}
          </div>
        </div>

        <div className="bd-gok">
          <div className="bd-agac">
            <img className="gunduz" src="/dunya/agac.webp?v=1" alt="" />
            <img className="gece" src="/dunya/agac-gece.webp?v=1" alt="" loading="lazy" />
            <Gunes cozulen={rontgen.data ? cozulen : null} hedef={rontgenBos ? 10 : hedef} />
            {plan.map((d, i) => (
              <button key={d.id} className={`bd-fener${i === 0 ? ' sirada' : ''}`} onClick={d.basla}
                style={{ left: `${DALLAR[i].x}%`, top: `${DALLAR[i].y}%` }}>
                <Fener ip={DALLAR[i].ip} r={i === 0 ? 30 : 21} yanik={i === 0} />
                <span><b>{d.baslik}</b>{d.adet} soru{i === 0 ? ', sırada' : ''}</span>
              </button>
            ))}
          </div>
        </div>

        {plan.length > 0 && (
          <div className="bd-plan">
            <h2>{planli ? 'Bugünün planı' : 'Sana önerilenler'}</h2>
            <ol>
              {plan.map((d, i) => (
                <li key={d.id}><button onClick={d.basla}>
                  <Fener ip={0} r={18} yanik={i === 0} />
                  <span><b>{d.baslik}</b>{d.adet} soru{i === 0 ? ', sırada' : ''}</span>
                </button></li>
              ))}
            </ol>
          </div>
        )}

        <div className="bd-sayilar">
          {seri > 0 && <span><b>{seri} gün</b>aralıksız çalıştın</span>}
          <span><b>{kalanGun()} gün</b>YKS’ye kaldı</span>
          {odakDk > 0 && <span><b>{odakDk} dk</b>bugün odaklandın</span>}
        </div>
      </section>

      {ilkYol ? <IlkYol adim={rontgenBos ? 0 : 1} /> : (
      <section className="bd-alt" aria-label="Derslerin ve odak süresi">
        {/* Koşul SERVİS EDİLEBİLEN soru sayısıdır, vadeli kart sayısı değil: kartlar elemede
            düşünce buton boş bir Çöz ekranı açıyordu. */}
        {(review.data?.count ?? 0) > 0 && (
          <div className="bd-tekrar">
            <h2>{review.data!.count} sorunun tekrar vakti geldi.</h2>
            <button className="bd-koyu" onClick={() => nav('/coz', { state: { source: 'review', title: 'Tekrar Zamanı', questions: review.data!.questions } })}>
              Tekrarı başlat
            </button>
          </div>
        )}
        <div>
          <h2>Derslerin</h2>
          <div className="bd-dersler">
            {koru.map((d) => (
              <span className="bd-ders" key={d.key}>
                <span className="bd-yer">
                  {!rontgen.data ? null : d.oran == null
                    ? <img src="/bahce-oyun/arayuz/filiz.webp" alt="" style={{ height: '17%' }} />
                    : <img src={`/bahce-oyun/arayuz/agac_${d.agac}.webp`} alt="" style={{ height: `${34 + d.oran * 64}%` }} />}
                </span>
                <b>{d.ad}</b>{!rontgen.data ? null : d.oran == null ? 'ölçüm yok' : `%${Math.round(d.oran * 100)}`}
              </span>
            ))}
          </div>
          <p style={{ marginTop: 20 }}>{!rontgen.data && (hata ? 'Ağaçların şu an gelmedi. ' : 'Ağaçların yükleniyor. ')}{haftalik}{genel}</p>
          <button className="bd-ikinci" onClick={() => nav('/harita')}>Analizlere bak</button>
        </div>
        <div className="bd-odak">
          <h2>Odaklan</h2>
          <OdakZamanlayici />
        </div>
      </section>
      )}
    </div>
  )
}

const ILK_ADIMLAR = [
  { gorsel: '/dunya/ada/g1.webp?v=1', ad: 'Tanışma sınavı', soz: 'On soru, yaklaşık on dakika. Yanlış yapmak serbest, plan oradan başlar.' },
  { gorsel: '/bahce-oyun/arayuz/agac_sogut.webp', ad: 'İlk ağacın', soz: 'Doğruların coin kazandırır. Coinle tohum alır, bahçene dikersin.' },
  { gorsel: '/dunya/ada/sinav.webp?v=1', ad: 'Haftalık planın', soz: 'Zayıf konuların öne alınır, yedi günün hazır olur.' },
]

/** Yeni öğrencinin ilk günü: üç adım, biri şimdi. */
function IlkYol({ adim }: { adim: number }) {
  return (
    <section className="bd-ilk" aria-label="İlk günün">
      <h2>{adim ? 'Bir adımı bitirdin.' : 'İlk günün üç adım.'}</h2>
      <ol>
        {ILK_ADIMLAR.map((a, i) => (
          <li key={a.ad} className={i < adim ? 'bitti' : i === adim ? 'simdi' : undefined} aria-current={i === adim ? 'step' : undefined}>
            <img src={a.gorsel} alt="" />
            <div><h3>{a.ad}</h3><p>{i < adim ? 'Tamamlandı.' : a.soz}</p></div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Günlük hedef: güneşin altın kısmı `oran` kadar yükselir, kalanı solgun durur. */
function Gunes({ cozulen, hedef }: { cozulen: number | null; hedef: number }) {
  const oran = hedef > 0 ? Math.min(1, (cozulen ?? 0) / hedef) : 0
  const [o, setO] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setO(oran))
    return () => cancelAnimationFrame(id)
  }, [oran])
  const cevre = 2 * Math.PI * 47
  return (
    <>
      <div className="bd-solgun" aria-hidden><img src="/dunya/gunes-solgun.webp?v=1" alt="" style={{ clipPath: `inset(0 0 ${o * 100}% 0)` }} /></div>
      <div className="bd-gunes" role="img" aria-label={cozulen == null ? 'Günlük hedef henüz okunamadı' : `Günlük hedef: ${hedef} sorudan ${cozulen} tanesi çözüldü`}>
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle className="yol" cx="50" cy="50" r="47" />
          {o > 0 && <circle className="dolu" cx="50" cy="50" r="47" strokeDasharray={cevre} strokeDashoffset={cevre * (1 - o)} transform="rotate(-90 50 50)" />}
        </svg>
        <span><b>{cozulen ?? '–'}/{hedef}</b><small>soru</small></span>
      </div>
    </>
  )
}

function Fener({ ip, r, yanik }: { ip: number; r: number; yanik: boolean }) {
  const g = r * 2 + 8, c = g / 2, y = ip + r + 7, h = ip + r * 2 + 12
  const id = `fener-${r}-${ip}`
  return (
    <svg width={g} height={h} viewBox={`0 0 ${g} ${h}`} aria-hidden style={{ flex: '0 0 auto' }}>
      <defs>
        <radialGradient id={id}><stop stopColor="#fffbe0" /><stop offset=".55" stopColor="#ffd76a" /><stop offset="1" stopColor="#f0a531" /></radialGradient>
        <radialGradient id={id + 'h'}><stop stopColor="#ffd35c" /><stop offset=".45" stopColor="#ffd35c" stopOpacity=".55" /><stop offset="1" stopColor="#ffd35c" stopOpacity="0" /></radialGradient>
      </defs>
      <circle className="bd-hale" cx={c} cy={y} r={r * 2} fill={`url(#${id}h)`} />
      {ip > 0 && <path d={`M${c} 0V${ip}`} stroke="var(--fener-cizgi)" strokeWidth="2.5" />}
      <path d={`M${c - 9} ${ip + 9}q9 -13 18 0z`} fill="var(--fener-cizgi)" />
      <circle cx={c} cy={y} r={r} fill={yanik ? `url(#${id})` : 'var(--fener-sonuk)'} stroke="var(--fener-cizgi)" strokeWidth="2.5" />
      <path d={`M${c - r * .5} ${y - r * .8}Q${c - r * .95} ${y} ${c - r * .5} ${y + r * .8}M${c + r * .5} ${y - r * .8}Q${c + r * .95} ${y} ${c + r * .5} ${y + r * .8}`} stroke="var(--fener-cizgi)" strokeOpacity=".45" strokeWidth="2" fill="none" />
      <path d={`M${c - r * .33} ${y + r - 1}h${r * .66}`} stroke="var(--fener-cizgi)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}
