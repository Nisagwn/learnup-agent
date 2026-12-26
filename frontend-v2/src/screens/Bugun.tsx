import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { gunlukHedef, useAuth } from '../lib/auth'
import { useVeri } from '../lib/useAsync'
import { blokOturumu } from '../lib/plan'
import { GUNLUK, HAVUZ, ONERI, PLAN, RONTGEN, TEKRAR } from '../lib/veriler'
import { selam, dersAnahtar, sayi } from '../lib/format'
import { kalanGun } from '../lib/hedefTarih'
import { useBahceOzeti } from '../lib/bahceOzet'
import { TANISMA_YOLU } from '../lib/yon'
import { TIER_TR, type CozSpec } from '../lib/types'
import { OdakZamanlayici } from '../components/OdakZamanlayici'
import { Durum } from '../components/Durum'

/*
 * BUGÜN: bahçenin önünde duran ağaç. Tek soru: "bugün ne yapacağım?" Başlık onu söyler, tek ana düğme
 * onu başlatır. Güneş = günlük hedef (çözdükçe dolar), fenerler = bugünün planı (plan yoksa öneriler).
 * Aşağıda: tekrar, derslerin ustalığı, odak süresi, sayılar.
 */

/** Dar fener yazısında uzun sözcük heceden bölünür; tarayıcıların çoğunda Türkçe heceleme sözlüğü yok. */
const hecele = (s: string) => s.replace(/\p{L}{11,}/gu, (w) => w.slice(0, 2) + w.slice(2).replace(/([aeıioöuü][^aeıioöuü]*)(?=[^aeıioöuü][aeıioöuü].)/gi, '$1\u00AD'))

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

/** Fenerlerin geniş ekranda ağaçtaki yeri (resmin yüzdesi) ve ip uzunluğu. Yazıları gövdeye ve filize değmez. */
const DALLAR = [{ x: 20, y: 50, ip: 44 }, { x: 70.5, y: 53, ip: 14 }, { x: 86, y: 43.5, ip: 118 }]

/** `adet` 0: burada sorusu yok, kitaptan çalışılır. null: sunucu göndermedi. */
interface PlanDuragi { id: string; baslik: string; adet: number | null; basla: () => void }
const adetSozu = (n: number | null) => (n == null ? '' : n ? `${n} soru` : 'Kitaptan çalış')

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
  const devam = useMemo(devamKaydiOku, [])
  const hedef = gunlukHedef(profile)
  // Çözdüklerin gelmeyince ekran kapanır; öteki istekler düşerse yalnız kendi yerleri susar.
  // `nodes` hiç yoksa cevap eksiktir: "yeni öğrenci" sanılmaz.
  const hata = rontgen.error || (!!rontgen.data && !rontgen.data.nodes)

  const bugun = new Date().toLocaleDateString('en-CA')
  const cozulen = rontgen.data?.trend ? rontgen.data.trend.find((g) => g.date === bugun)?.solved ?? 0 : null
  const dogruluk = G?.totalSolved > 0 && G.correctAnswers != null ? Math.round((100 * G.correctAnswers) / G.totalSolved) : null

  const rontgenBos = rontgen.data?.nodes?.length === 0
  // İlk yolculuk: tanışma sınavı, ilk ağaç, haftalık plan. Ağaç dikilene kadar ekran yalnız
  // sıradaki adımı gösterir; ölçümü olmayan dersler ve 0 XP'lik lig yeni öğrenciye bir şey anlatmaz.
  const bahce = useBahceOzeti()
  const dikilecek = !!rontgen.data && !rontgenBos && !!bahce?.acik && bahce.agac === 0 && (G?.correctAnswers ?? 0) > 0
  const ilkYol = rontgenBos || dikilecek
  const havuzBos = konular.data?.total === 0
  const kalan = cozulen == null ? null : Math.max(0, hedef - cozulen)
  const tamam = kalan === 0

  const bloklar = useMemo(() => haftam.data?.steps?.days?.find((g) => g.day?.slice(0, 10) === bugun)?.blocks?.filter((b) => !b.bitti) ?? [], [haftam.data, bugun])
  const planli = bloklar.length > 0
  const plan: PlanDuragi[] = useMemo(() => {
    if (!rontgen.data || ilkYol || (haftam.loading && !haftam.data)) return [] // ilk günün tek işi sıradaki adım
    if (planli) return bloklar.slice(0, DALLAR.length).map((b, i) => ({
      id: String(i), baslik: b.title, adet: b.count ?? null,
      // burada sorusu olmayan konu kitaptan çalışılır, işareti Plan'dadır
      basla: () => (b.count ? nav('/coz', { state: blokOturumu(b, review.data) }) : nav('/rota')),
    }))
    if (!odak) return []
    const hepsi: any[] = (konular.data?.subjects ?? []).flatMap((s: any) => s.topics ?? [])
    return [odak, ...hepsi.filter((k) => k.kazanimId !== odak.kazanimId).slice(0, 2)].map((k) => ({
      id: String(k.kazanimId), baslik: k.title, adet: k.count > 0 ? Math.min(10, k.count) : null,
      basla: () => nav('/coz', { state: { source: 'ai', kazanimId: k.kazanimId, subject: k.subject, title: k.title } }),
    }))
  }, [odak, ilkYol, konular.data, haftam.data, haftam.loading, bloklar, planli, review.data, rontgen.data, nav])

  const koru = useMemo(() => KORU.map((d) => {
    const dn = (rontgen.data?.nodes ?? []).filter((n) => dersAnahtar(n.subject) === d.key)
    return { ...d, oran: dn.length ? dn.reduce((t, n) => t + n.mastery, 0) / dn.length : null }
  }), [rontgen.data])

  // Başlık sıradaki işi söyler; iş belli olmadan yazılırsa gözün önünde değişirdi. Yan istek uzarsa beklenmez.
  const [yeter, setYeter] = useState(false)
  useEffect(() => { const t = setTimeout(() => setYeter(true), 2500); return () => clearTimeout(t) }, [])
  const bekliyor = !rontgen.data || (!yeter && !ilkYol && !plan.length && (haftam.loading || oneri.loading))

  if (hata) return (
    <div className="ekran-ust bd">
      <Durum baslik="Bahçene ulaşamadık." soz="Bağlantını kontrol edip yeniden dene." eylem="Yeniden dene"
        yap={() => { gami.reload(); haftam.reload(); oneri.reload(); konular.reload(); rontgen.reload(); review.reload() }} />
    </div>
  )

  const ilk = plan[0]
  const kalanSoz = kalan ? ` Günlük hedefine ${kalan} soru kaldı.` : ''
  const is: { baslik: string; soz: string; eylem: string; yap: () => void } =
    havuzBos ? { baslik: 'Sorular yolda.', soz: 'Soru havuzu henüz boş. Konulara bakıp istediğini sıraya aldırabilirsin.', eylem: 'Konulara bak', yap: () => nav('/konular') }
    : rontgenBos ? { baslik: 'On soruyla başlayalım.', soz: 'Hangi konuda ne durumda olduğun ortaya çıksın, planın ona göre kurulsun.', eylem: 'Tanışma sınavına başla', yap: () => nav(...TANISMA_YOLU) }
    : dikilecek ? { baslik: 'İlk ağacını dikme vakti.', soz: 'Doğru yaptığın derslerin adacıkları açıldı, coinin de hazır. Bir tohum seç ve bahçene dik.', eylem: 'Bahçeme git', yap: () => nav('/bahce') }
    : tamam ? { baslik: 'Bugünün hedefi tamam.', soz: ilk ? `Devam etmek istersen sırada ${ilk.baslik} var.` : 'Devam edersen ağaçların biraz daha büyür.', eylem: 'Devam et', yap: ilk?.basla ?? (() => nav('/coz', { state: { source: 'ai' } })) }
    : ilk ? {
      baslik: `Sırada ${ilk.baslik} var.`,
      soz: (ilk.adet === 0 ? 'Bu konunun burada sorusu yok, kitabından çalışıp planında işaretle.' : `${planli ? 'Bugünkü planından' : 'Sana önerdiğimiz konu'}${ilk.adet ? `, ${ilk.adet} soru` : ''}.`) + kalanSoz,
      eylem: ilk.adet === 0 ? 'Planıma git' : 'Çalışmaya başla', yap: ilk.basla,
    }
    : { baslik: 'Biraz soru çözelim.', soz: `Karışık sorularla başlayabilirsin.${kalanSoz}`, eylem: 'Soru çöz', yap: () => nav('/coz', { state: { source: 'ai' } }) }

  const haftalikXp = G?.league?.weeklyXP ?? 0

  return (
    <div className="ekran-ust bd">
      <section className="bd-sahne" aria-label="Bugün">
        <div className="bd-soz">
          <div>{selam()}, {ad}</div>
          {bekliyor ? <p role="status" className="durum-bekle">Bugünün hazırlanıyor.</p> : (
            <>
              <h1 className={is.baslik.length > 34 ? 'b1 uzun' : 'b1'}>{is.baslik}</h1>
              <p>{is.soz}</p>
              <div className="bd-eylem">
                <button type="button" className="dugme" onClick={is.yap}>{is.eylem}</button>
                {devam && (
                  <button type="button" className="yazi-dugme" onClick={() => nav('/coz', { state: { ...devam.spec, startIndex: devam.idx } })}>
                    Yarım kalan teste dön, {devam.toplam - devam.idx} soru kaldı
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="bd-gok">
          <div className="bd-agac">
            <img className="gunduz" src="/dunya/agac.webp?v=2" alt="" />
            <img className="gece" src="/dunya/agac-gece.webp?v=2" alt="" loading="lazy" />
            <Gunes cozulen={cozulen} hedef={rontgenBos ? 10 : hedef} />
          </div>
          {plan.length > 0 && (
            <div className="bd-plan">
              <h2 className="b2">{planli ? 'Bugünün planı' : 'Sana önerilenler'}</h2>
              <ol>
                {plan.map((d, i) => (
                  <li key={d.id} style={{ '--x': `${DALLAR[i].x}%`, '--y': `${DALLAR[i].y}%`, '--ip': `${DALLAR[i].ip}px` } as CSSProperties}>
                    <button type="button" className={i === 0 ? 'bd-fener sirada' : 'bd-fener'} aria-current={i === 0 ? 'step' : undefined} onClick={d.basla}>
                      <Fener yanik={i === 0} />
                      <b>{hecele(d.baslik)}</b>
                      <span>{adetSozu(d.adet)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>

      {bekliyor ? null : ilkYol ? <IlkYol adim={rontgenBos ? 0 : 1} /> : (
        <div className="bd-alt">
          {/* Koşul SERVİS EDİLEBİLEN soru sayısıdır, vadeli kart sayısı değil: kartlar elemede
              düşünce buton boş bir Çöz ekranı açıyordu. */}
          {(review.data?.count ?? 0) > 0 && (
            <section className="bd-tekrar">
              <h2 className="b2">{review.data!.count} sorunun tekrar vakti geldi.</h2>
              <button type="button" className="bd-tahta" onClick={() => nav('/coz', { state: { source: 'review', title: 'Tekrar Zamanı', questions: review.data!.questions } })}>
                Tekrarı başlat
              </button>
            </section>
          )}
          <section>
            <h2 className="b2">Derslerin</h2>
            <ul className="bd-dersler">
              {koru.map((d) => (
                <li key={d.key}>
                  <span className="bd-yer">
                    {d.oran == null
                      ? <img src="/bahce-oyun/arayuz/filiz.webp" alt="" style={{ height: '17%' }} />
                      : <img src={`/bahce-oyun/arayuz/agac_${d.agac}.webp`} alt="" style={{ height: `${34 + d.oran * 64}%` }} />}
                  </span>
                  <b>{d.ad}</b>{d.oran == null ? 'Başlamadın' : `%${Math.round(d.oran * 100)}`}
                </li>
              ))}
            </ul>
            <button type="button" className="yazi-dugme" onClick={() => nav('/harita')}>Analizlere bak</button>
          </section>
          <section className="bd-odak">
            <h2 className="b2">Odaklan</h2>
            <OdakZamanlayici />
          </section>
          <section className="bd-sayilar" aria-label="Sayıların">
            <span><b>{kalanGun()} gün</b>YKS’ye kaldı</span>
            {dogruluk != null && <span><b>%{dogruluk}</b>toplam doğruluğun</span>}
            {haftalikXp > 0 && <span><b>{sayi(haftalikXp)} XP</b>bu hafta, {TIER_TR[G.league.tier] ?? G.league.tier} Ligi</span>}
          </section>
        </div>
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
      <h2 className="b2">{adim ? 'Bir adımı bitirdin.' : 'İlk günün üç adım.'}</h2>
      <ol>
        {ILK_ADIMLAR.map((a, i) => (
          <li key={a.ad} className={i < adim ? 'bitti' : i === adim ? 'simdi' : undefined} aria-current={i === adim ? 'step' : undefined}>
            <img src={a.gorsel} alt="" />
            <div><h3 className="b3">{a.ad}</h3><p>{i < adim ? 'Tamamlandı.' : a.soz}</p></div>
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
        {cozulen != null && <span><b>{cozulen >= hedef ? sayi(cozulen) : `${cozulen}/${hedef}`}</b><small>soru</small></span>}
      </div>
    </>
  )
}

/** Fener: ipinden sarkar. İpin boyu ve fenerin eni CSS'ten gelir (telefonda kısalır). */
function Fener({ yanik }: { yanik: boolean }) {
  const id = `fener-${yanik ? 1 : 0}`
  return (
    <span className="bd-ip" aria-hidden>
      <svg viewBox="0 0 68 72">
        <defs>
          <radialGradient id={id}><stop stopColor="#fffbe0" /><stop offset=".55" stopColor="#ffd76a" /><stop offset="1" stopColor="#f0a531" /></radialGradient>
          <radialGradient id={id + 'h'}><stop stopColor="#ffd35c" /><stop offset=".45" stopColor="#ffd35c" stopOpacity=".55" /><stop offset="1" stopColor="#ffd35c" stopOpacity="0" /></radialGradient>
        </defs>
        <circle className="bd-hale" cx="34" cy="37" r="60" fill={`url(#${id}h)`} />
        <path d="M25 9q9 -13 18 0z" fill="var(--fener-cizgi)" />
        <circle cx="34" cy="37" r="30" fill={yanik ? `url(#${id})` : 'var(--fener-sonuk)'} stroke="var(--fener-cizgi)" strokeWidth="2.5" />
        <path d="M19 13Q5.5 37 19 61M49 13Q62.5 37 49 61" stroke="var(--fener-cizgi)" strokeOpacity=".45" strokeWidth="2" fill="none" />
        <path d="M24 66h20" stroke="var(--fener-cizgi)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  )
}
