import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useVeri } from '../lib/useAsync'
import { HAVUZ, RONTGEN } from '../lib/veriler'
import { gunEtiketi } from '../lib/format'
import { bulunma, dersleriKur, durum, siradakiKonu, YETERLI, type AnalizDersi, type Durum } from '../lib/analiz'
import type { RontgenNode, RontgenYanit, TrendGunu } from '../lib/types'
import { cn } from '../lib/cn'
import { NAV_H } from '../lib/layout'
import { gunlukHedef, useAuth } from '../lib/auth'
import { TANISMA_YOLU } from '../lib/yon'
import './analizler.css'

/* ═══════════════════════════════════════════════════════════════════════════
   ANALİZLER — üç soruya cevap: şimdi neye bakmalıyım, derslerim ne durumda, düzenli
   çalışıyor muyum. Her ders bahçedeki ağacı: doğru oranı arttıkça büyür, az soru
   çözülmüşse filizdir (hüküm yok). Ağaca basınca o dersin konuları (?ders=).
   Veri: GET /mastery/rontgen + /questions/ai/topics. Veri yoksa bölüm çizilmez (null ≠ 0).
   Teşhis dili öğrenciye SIZMAZ (ürün kuralı).
   ═══════════════════════════════════════════════════════════════════════════ */

const GUN_MS = 86_400_000
/**
 * Tarih-YALNIZ dizgiler için gün farkı. BUGÜN = 0.
 * ⚠️ Çıpa 12:00 (UTC kaymasına karşı) olduğundan öğleden önce bugünün farkı -1 çıkar ve
 * bugün hiçbir kovaya girmezdi; bu yüzden sonuç sıfıra TABANLANIR.
 */
const gunF = (gun: string): number => Math.max(0, Math.floor((Date.now() - +new Date(gun + 'T12:00:00')) / GUN_MS))

/** Backend trend penceresi 84 gündür; "12 hafta" bu tavana oturur. */
const DONEMLER = [['7', '7 gün', 7], ['30', '30 gün', 30], ['tumu', '12 hafta', 84]] as const

/** Dersin ağacı; Bugün'deki koruyla aynı. */
const AGAC: Record<string, string> = {
  mat: 'burgu', fiz: 'dev_agac', kim: 'isik_agaci', bio: 'sogut', trk: 'egri_agac', tar: 'akca_agac', 'Coğrafya': 'mavi_cam', 'Felsefe': 'parilti',
}
const BOY: Record<Durum, number> = { az: 0, zor: 52, orta: 74, iyi: 100 }

interface Konu { kazanimId: number; title: string; subject: string; count: number }

export function Harita() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const rontgen = useVeri(RONTGEN)
  const konular = useVeri<{ subjects: Array<{ subject: string; topics: Konu[] }> }>(HAVUZ)

  const nodes = useMemo(() => rontgen.data?.nodes ?? [], [rontgen.data])
  const dersler = useMemo(() => dersleriKur(nodes), [nodes])
  const havuz = useMemo(
    () => new Map((konular.data?.subjects ?? []).flatMap((s) => s.topics).map((k) => [k.kazanimId, k])),
    [konular.data],
  )
  const calis = (n: { kazanimId: number; subject: string; title: string }): void => {
    nav('/coz', { state: { source: 'ai', kazanimId: n.kazanimId, subject: n.subject, title: n.title } })
  }

  if (rontgen.loading && !rontgen.data) return <Sahne><p role="status">Analizlerin yükleniyor…</p></Sahne>
  if (rontgen.error) return (
    <Sahne>
      <h1>Analizlerin gelmedi.</h1>
      <p>Bağlantını kontrol edip yeniden dene.</p>
      <button type="button" className="dugme" onClick={() => rontgen.reload()}>Yeniden dene</button>
    </Sahne>
  )
  if (!dersler.length) return (
    <Sahne>
      <h1>Burası sen soru çözdükçe dolar.</h1>
      <p>On soruluk tanışma sınavını çöz, derslerinde nerede olduğunu gör.</p>
      <button type="button" className="dugme" onClick={() => nav(...TANISMA_YOLU)}>Tanışma sınavına başla</button>
    </Sahne>
  )

  // Bilinmeyen ?ders= (eski bağlantı) bütün derslere düşer.
  const ders = dersler.find((d) => d.key === params.get('ders')) ?? null
  if (ders) return <Sahne genis><DersEkrani ders={ders} havuz={havuz} onGeri={() => setParams({})} onCalis={calis} /></Sahne>

  const donem = DONEMLER.find(([k]) => k === params.get('donem')) ?? DONEMLER[1]
  const s = siradakiKonu(nodes, (id) => havuz.has(id))!
  const d = durum(s), hazir = havuz.has(s.kazanimId)
  return (
    <Sahne
      dersler={(
        <ul className="an-koru" aria-label="Derslerin">
          {dersler.map((x) => <li key={x.key}><DersAgaci d={x} onSec={() => setParams({ ders: x.key })} /></li>)}
        </ul>
      )}
      alt={(
        <div className="an-yer">
          <Gunler trend={rontgen.data?.trend ?? []} donem={donem} onDonem={(k) => setParams(k === '30' ? {} : { donem: k }, { replace: true })} />
          <Tuzaklar traps={rontgen.data?.traps ?? []} onCalis={calis} />
        </div>
      )}
    >
      <Link to="/" className="yazi-dugme ekran-geri">Bugün'e dön</Link>
      <h1>{d === 'zor' || d === 'orta' ? `Sırada ${s.title} var.` : d === 'az' ? 'Seni yeni tanıyoruz.' : 'Zorlandığın konu yok.'}</h1>
      <p>{d === 'zor' || d === 'orta' ? `${bulunma(s.subject)} bu konudan ${s.attempts} soruda ${s.correct} doğru yaptın.`
        : d === 'az' ? `Bir dersten ${YETERLI} soru çözünce filizi ağaca dönüşür, doğruların arttıkça ağacın büyür.` : 'Bildiklerini taze tutmak için arada bir tekrar et.'}</p>
      {hazir && <button type="button" className="dugme" onClick={() => calis(s)}>Soru çöz: {s.title}</button>}
    </Sahne>
  )
}

/** Ortak zemin: oyundan bulanık bir kare. */
function Sahne({ children, dersler, alt, genis }: { children: ReactNode; dersler?: ReactNode; alt?: ReactNode; genis?: boolean }) {
  return (
    <div className="an" style={{ '--nav': `${NAV_H}px` } as CSSProperties}>
      <section className={cn('an-ust', genis && 'genis', !dersler && !genis && 'bos')}>
        {genis ? children : <div className="an-soz">{children}</div>}
        {dersler}
      </section>
      {alt}
    </div>
  )
}

function DersAgaci({ d, onSec }: { d: AnalizDersi; onSec: () => void }) {
  const k = durum(d), soz = `${d.attempts} soruda ${d.correct} doğru`
  return (
    <button type="button" className="an-ders" title={d.ad} aria-label={`${d.ad}: ${soz}. Konularını gör`} onClick={onSec}>
      <span className="an-agac"><img className={k === 'az' ? 'filiz' : undefined} src={`/bahce-oyun/arayuz/${k === 'az' ? 'filiz' : `agac_${AGAC[d.key] ?? 'burgu'}`}.webp`} alt="" style={k === 'az' ? undefined : { height: `${BOY[k]}%` }} /></span>
      <strong>{KISA[d.ad] ?? d.ad}</strong>
      <span>{d.correct}/{d.attempts} doğru</span>
    </button>
  )
}
const KISA: Record<string, string> = { 'Din Kültürü ve Ahlak Bilgisi': 'Din Kültürü', 'T.C. İnkılap Tarihi ve Atatürkçülük': 'İnkılap Tarihi', 'Türk Dili ve Edebiyatı': 'Edebiyat' }

/* ═══ TEK DERS ═══════════════════════════════════════════════════════════════ */

const OBEK: [Durum, string][] = [['zor', 'Zorlandıkların'], ['orta', 'Oturmaya başlayanlar'], ['iyi', 'İyi bildiklerin'], ['az', 'Az soru çözdüklerin']]

function DersEkrani({ ders, havuz, onGeri, onCalis }: { ders: AnalizDersi; havuz: Map<number, Konu>; onGeri: () => void; onCalis: (n: RontgenNode) => void }) {
  const obek = OBEK.map(([k, ad]) => ({ k, ad, l: ders.nodes.filter((n) => durum(n) === k).sort((a, b) => a.correct / a.attempts - b.correct / b.attempts) })).filter((o) => o.l.length)
  return (
    <div className="an-tek">
      <button type="button" className="yazi-dugme" onClick={onGeri}>Bütün dersler</button>
      <h1>{ders.ad}</h1>
      <p>{ders.attempts} soruda {ders.correct} doğru yaptın. Bir konuya basıp çalışabilirsin.</p>
      <div className="an-obekler">
        {obek.map((o) => (
          <section key={o.k} className={o.k}>
            <h2>{o.ad}</h2>
            <ul>
              {o.l.map((n) => {
                const var_ = havuz.has(n.kazanimId)
                return (
                  <li key={n.kazanimId}>
                    <button type="button" disabled={!var_} title={var_ ? undefined : 'Bu konunun soruları hazırlanıyor'} onClick={() => onCalis(n)}>
                      <strong>{n.title}</strong><span>{n.correct}/{n.attempts} doğru</span>
                      <i aria-hidden><b style={{ width: `${(n.correct / n.attempts) * 100}%` }} /></i>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

/* ═══ ÇALIŞMA DÜZENİ ═════════════════════════════════════════════════════════ */

const topla = (gunler: TrendGunu[]) => gunler.reduce((t, g) => ({ s: t.s + g.solved, d: t.d + g.correct }), { s: 0, d: 0 })
const yuzde = (t: { s: number; d: number }) => (t.s ? Math.round((t.d / t.s) * 100) : null)

/** Günler: her gün bir ot. Boyu çözülen soru, parlak kısmı doğrular; boş gün boş toprak kalır. */
function Gunler({ trend, donem, onDonem }: {
  trend: TrendGunu[]; donem: (typeof DONEMLER)[number]; onDonem: (k: string) => void
}) {
  const [, , gun] = donem
  const hedef = gunlukHedef(useAuth().profile)
  const gunler = useMemo(() => {
    const m = new Map(trend.map((g) => [g.date, g]))
    return Array.from({ length: gun }, (_, i) => {
      const date = new Date(Date.now() - (gun - 1 - i) * GUN_MS).toLocaleDateString('en-CA')
      return m.get(date) ?? { date, solved: 0, correct: 0, xp: 0 }
    })
  }, [trend, gun])
  if (!trend.some((g) => g.solved > 0)) return null

  const bu = topla(trend.filter((g) => gunF(g.date) < 7)), gecen = topla(trend.filter((g) => gunF(g.date) >= 7 && gunF(g.date) < 14))
  const fark = bu.s - gecen.s, y = yuzde(bu), yg = yuzde(gecen)
  const maks = Math.max(hedef, ...gunler.map((g) => g.solved))
  const calisilan = gunler.filter((g) => g.solved > 0).length

  return (
    <section>
      <div className="an-bas">
        <div>
          <h2>{bu.s ? `Son 7 günde ${bu.s} soru çözdün.` : 'Son 7 günde soru çözmedin.'}</h2>
          <p>
            {gecen.s > 0 && (fark === 0 ? 'Önceki 7 günle aynı. ' : `Önceki 7 günden ${Math.abs(fark)} ${fark > 0 ? 'fazla' : 'az'}. `)}
            {y != null && `Yüzde ${y} doğru${yg != null && yg !== y ? `, önceki hafta yüzde ${yg}` : ''}.`}
          </p>
        </div>
        <div className="an-donem" role="group" aria-label="Gösterilen süre">
          {DONEMLER.map(([k, ad]) => <button key={k} type="button" aria-pressed={k === donem[0]} onClick={() => onDonem(k)}>{ad}</button>)}
        </div>
      </div>
      <div className="an-cayir" role="img" aria-label={`Son ${gun} günün ${calisilan} gününde soru çözdün. Günlük hedefin ${hedef} soru.`}>
        <div className="an-hedefcizgi" style={{ bottom: `${(hedef / maks) * 100}%` }}><span>hedef {hedef}</span></div>
        {gunler.map((g) => (
          <div key={g.date} className="an-gun" title={`${gunEtiketi(g.date)}: ${g.solved ? `${g.solved} soru, ${g.correct} doğru` : 'çalışma yok'}`}>
            {g.solved > 0 && <i style={{ height: `${(g.solved / maks) * 100}%` }}><b style={{ height: `${(g.correct / g.solved) * 100}%` }} /></i>}
          </div>
        ))}
      </div>
      <div className="an-eksen"><span>{gunEtiketi(gunler[0].date)}</span><span className="an-renk"><i />doğru <i className="yanlis" />yanlış</span><span>bugün</span></div>
    </section>
  )
}

/** Aynı yanlış şıkka tekrar tekrar gidilen konular. */
function Tuzaklar({ traps, onCalis }: { traps: RontgenYanit['traps']; onCalis: (n: { kazanimId: number; subject: string; title: string }) => void }) {
  if (!traps.length) return null
  return (
    <section>
      <h2>Aynı şıkka takıldıkların</h2>
      <ul className="an-tuzak">
        {traps.slice(0, 3).map((t) => (
          <li key={`${t.kazanimId}${t.selectedOption}`}>
            <b aria-hidden>{t.selectedOption}</b>
            <span><strong>{t.title}</strong>Yanlışlarının {t.missCount} tanesinde {t.selectedOption} dedin.</span>
            <button type="button" className="yazi-dugme" onClick={() => onCalis(t)} aria-label={`${t.title} çalış`}>Çalış</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
