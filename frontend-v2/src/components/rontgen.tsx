import { useMemo, useState, type ReactNode } from 'react'
import {
  ResponsiveContainer, ComposedChart, Area, Bar, XAxis, YAxis, Tooltip, ReferenceLine,
} from 'recharts'
import { m } from 'framer-motion'
// gunEtiketi lib/format'tan gelir (GOREV-034 taşıması): buradan re-export edilmez —
// çizelge-dışı bir tüketici onu bu modülden alırsa recharts'ı yine eager grafiğe sokar.
import { dersAnahtar, gunEtiketi } from '../lib/format'
import type { RontgenNode, TrendGunu, Tuzak } from '../lib/types'
import { Icon } from '../ui'
import { SubjectName } from './ui'
import { Meter, IsiHucre } from './cekirdek'

/* ÖĞRENCİ ANALİZİNİN BÖLÜMLERİ (OgrenciRontgeni). Büyüklük tek rengin dört tonudur,
   ölçülmeyen konu kesikli kutudur, 0 değildir. */

const GUN_MS = 86_400_000

const gunFarki = (iso: string): number =>
  Math.floor((Date.now() - +new Date(iso)) / GUN_MS)


function Baslik({ sag, children }: { sag?: ReactNode; children: ReactNode }) {
  return <div className="pn-kbas"><h2>{children}</h2>{sag}</div>
}

function Segment<T extends string | number>({ ad, secenekler, deger, onDegis }: {
  ad: string
  secenekler: ReadonlyArray<readonly [T, string]>
  deger: T
  onDegis: (v: T) => void
}) {
  return (
    <div className="pn-segment" role="group" aria-label={ad}>
      {secenekler.map(([v, etiket]) => (
        <button key={String(v)} type="button" aria-pressed={deger === v} onClick={() => onDegis(v)}>{etiket}</button>
      ))}
    </div>
  )
}

/* ── Cam grafik tooltip'i (recharts content) ──────────────────────────────── */

function CamTooltip({ active, payload, label, satirlar }: {
  active?: boolean
  payload?: Array<{ value: number; dataKey: string; payload: Record<string, unknown> }>
  label?: string
  satirlar: (p: Record<string, unknown>) => Array<{ ad: string; deger: string }>
}) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="glass-solid rounded-lg px-3 py-2 text-[13px] shadow-card">
      <div className="font-semibold" style={{ color: 'var(--metin1)', fontFamily: 'Bricolage, Outfit, sans-serif' }}>
        {typeof label === 'string' ? gunEtiketi(label) : label}
      </div>
      {satirlar(p).map((s) => (
        <div key={s.ad} className="mt-0.5 flex items-center justify-between gap-4">
          <span style={{ color: 'var(--metin3)' }}>{s.ad}</span>
          <span className="font-mono" style={{ color: 'var(--metin2)' }}>{s.deger}</span>
        </div>
      ))}
    </div>
  )
}

/* ── DOĞRULUK TRENDİ — TEK grafik: doğruluk çizgisi + eksensiz hacim çubukları ─
   Kesikli hedef çizgisi GERÇEK bir sayıya bağlanır: öğrencinin yerel günlük
   soru hedefi (hacim ölçeğinde). Uydurma "doğruluk hedefi" çizilmez. */

export function TrendPaneli({ trend, sinifOrt }: {
  trend: TrendGunu[]
  /** Sınıf doğruluk ortalaması (0–100) — Öğretmen Röntgeni geçer, kesikli referans
      çizgisi çizilir. Verilmezse yok: öğrenci Analizler yüzeyi ETKİLENMEZ (GOREV-036). */
  sinifOrt?: number | null
}) {
  const [aralik, setAralik] = useState<28 | 84>(28)

  const veri = useMemo(() => {
    // Boş günler 0 ile doldurulur — "hiç çözmedim" günü grafikte kaybolmasın
    const map = new Map(trend.map((g) => [g.date, g]))
    const bugun = new Date()
    const dizi: Array<TrendGunu & { acc: number | null }> = []
    for (let i = aralik - 1; i >= 0; i--) {
      const d = new Date(+bugun - i * GUN_MS)
      const key = d.toLocaleDateString('en-CA')
      const g = map.get(key) ?? { date: key, solved: 0, correct: 0, xp: 0 }
      dizi.push({ ...g, acc: g.solved ? Math.round((g.correct / g.solved) * 100) : null })
    }
    return dizi
  }, [trend, aralik])

  const toplamCozulen = veri.reduce((s, g) => s + g.solved, 0)

  const hacimMax = Math.max(1, ...veri.map((g) => g.solved))
  const tikAralik = Math.max(1, Math.floor(veri.length / 6))

  return (
    <section className="pn-kart" aria-label="Doğruluk trendi">
      <Baslik sag={<Segment ad="Süre" secenekler={[[28, '4 hafta'], [84, '12 hafta']] as const} deger={aralik} onDegis={setAralik} />}>Doğruluğu</Baslik>

      {toplamCozulen === 0 ? (
        <p className="pn-alt">
          Bu aralıkta soru çözmedi.
        </p>
      ) : (
        <>
          <div className="mt-1 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={veri} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <defs>
                  <linearGradient id="trendAlan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--adacayi)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--adacayi)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date" axisLine={false} tickLine={false} interval={tikAralik}
                  tick={{ fill: 'var(--metin3)', fontSize: 13, fontFamily: 'Inter, sans-serif' }}
                  tickFormatter={(v: string) => gunEtiketi(v)}
                />
                <YAxis
                  yAxisId="acc" domain={[0, 100]} ticks={[0, 50, 100]} axisLine={false} tickLine={false}
                  tick={{ fill: 'var(--metin3)', fontSize: 12.5, fontFamily: 'Inter, sans-serif' }}
                  tickFormatter={(v: number) => `%${v}`}
                />
                {/* Gizli hacim ölçeği — dual-axis DEĞİL: çubuklar eksensiz arka katman.
                    2.4 çarpanı çubukları alt üçte-bire bastırır (önizleme dili). */}
                <YAxis yAxisId="hacim" hide domain={[0, hacimMax * 2.4]} />
                <Tooltip
                  cursor={{ stroke: 'var(--adacayi)', strokeWidth: 1 }}
                  content={<CamTooltip satirlar={(p) => [
                    { ad: 'doğruluk', deger: p.acc == null ? 'çözmedi' : `%${p.acc}` },
                    { ad: 'çözülen', deger: String(p.solved) },
                    { ad: 'XP', deger: `+${p.xp}` },
                  ]} />}
                />
                {sinifOrt != null && sinifOrt > 0 && (
                  <ReferenceLine
                    yAxisId="acc" y={Math.min(100, sinifOrt)}
                    stroke="var(--toprak)" strokeWidth={1.5} strokeDasharray="6 5"
                    label={{ value: `sınıf ort. %${Math.round(sinifOrt)}`, position: 'insideTopRight', fill: 'var(--toprak)', fontSize: 12.5, fontWeight: 600 }}
                  />
                )}
                <Bar
                  yAxisId="hacim" dataKey="solved"
                  fill="var(--adacayi)" fillOpacity={0.28}
                  radius={[4, 4, 0, 0]} maxBarSize={aralik <= 30 ? 14 : 6}
                />
                <Area
                  yAxisId="acc" type="monotone" dataKey="acc" connectNulls
                  stroke="var(--yaprak)" strokeWidth={2.5} fill="url(#trendAlan)"
                  dot={aralik <= 30 ? { r: 2.5, fill: 'var(--yaprak)', strokeWidth: 0 } : false}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--mat)' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="pn-alt mt-2">Çizgi doğruluğu, sütunlar çözdüğü soru sayısını gösterir.{sinifOrt != null && sinifOrt > 0 && ' Kesikli çizgi sınıfın ortalaması.'}</p>
        </>
      )}
    </section>
  )
}

/* ── ÇALIŞMA TAKVİMİ — son 6 hafta, gün etiketli, bugün halkalı ısı ────────── */

const HAFTA_GUN = ['Pzt', '', 'Çar', '', 'Cum', '', 'Paz']

export function TakvimIsi({ trend }: { trend: TrendGunu[] }) {
  const { haftalar, maks } = useMemo(() => {
    const map = new Map(trend.map((g) => [g.date, g]))
    const bugun = new Date()
    const bugunKey = bugun.toLocaleDateString('en-CA')
    // Bu haftanın pazartesisinden 5 hafta geriye → tam 6 sütun (42 gün).
    const basla = new Date(+bugun)
    basla.setDate(basla.getDate() - ((basla.getDay() + 6) % 7) - 35)
    const gunler: Array<{ date: string; solved: number; correct: number; bugunMu: boolean; gelecek: boolean }> = []
    for (let i = 0; i < 42; i++) {
      const d = new Date(+basla + i * GUN_MS)
      const key = d.toLocaleDateString('en-CA')
      const g = map.get(key)
      gunler.push({
        date: key,
        solved: g?.solved ?? 0,
        correct: g?.correct ?? 0,
        bugunMu: key === bugunKey,
        gelecek: key > bugunKey,
      })
    }
    const haftalar: Array<typeof gunler> = []
    for (let i = 0; i < gunler.length; i += 7) haftalar.push(gunler.slice(i, i + 7))
    const maks = Math.max(1, ...gunler.map((g) => g.solved))
    return { haftalar, maks }
  }, [trend])

  if (!trend.length) return null

  let sira = 0
  return (
    <section className="pn-kart" aria-label="Çalışma takvimi">
      <Baslik sag={<span className="say">son 6 hafta</span>}>Çalışma takvimi</Baslik>
      <div className="flex gap-2.5">
        <div className="grid shrink-0 grid-rows-7 gap-1.5 pt-0.5">
          {HAFTA_GUN.map((g, i) => (
            <span key={i} className="flex h-4 items-center font-mono text-[13px] leading-none" style={{ color: 'var(--metin3)' }}>
              {g}
            </span>
          ))}
        </div>
        <div className="flex flex-1 justify-between gap-1.5">
          {haftalar.map((hafta, hi) => (
            <div key={hi} className="grid grid-rows-7 gap-1.5">
              {hafta.map((g) => {
                const i = sira++
                if (g.gelecek) return <span key={g.date} className="size-4" />
                return (
                  <IsiHucre
                    key={g.date}
                    boyut={16}
                    deger={g.solved / maks}
                    gecikmeMs={i * 8}
                    className={g.bugunMu ? 'outline outline-2 outline-offset-1 outline-[var(--yaprak)]' : undefined}
                    tip={
                      <div>
                        <div className="font-semibold" style={{ fontFamily: 'Bricolage, Outfit, sans-serif' }}>
                          {gunEtiketi(g.date)}{g.bugunMu ? ', bugün' : ''}
                        </div>
                        <div className="mt-0.5 font-mono text-[13px]">
                          {g.solved ? `${g.solved} soru, %${Math.round((g.correct / g.solved) * 100)} doğru` : 'çözüm yok'}
                        </div>
                      </div>
                    }
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
        <span>az</span>
        {['var(--v1)', 'var(--v2)', 'var(--v3)', 'var(--v4)'].map((t) => (
          <span key={t} className="h-2.5 w-5 rounded-[4px]" style={{ background: t }} />
        ))}
        <span>çok</span>
      </div>
    </section>
  )
}

/* ── USTALIK MATRİSİ — ders satırları + kesikli "ölçüm yok" + kazanım drill-down ─ */

export interface DersGrubu {
  subject: string
  nodes: RontgenNode[]
  ortalama: number
  /** O dersin müfredattaki TOPLAM kazanımı — verilirse ölçülmemiş konular kesikli
      hücre olarak görünür (null ≠ 0). Öğretmen yüzeyi vermeden çağırır (geriye-uyumlu). */
  toplam?: number
}

export function UstalikMatrisi({ gruplar, havuzda, onCalis }: {
  gruplar: DersGrubu[]
  havuzda: Set<number>
  onCalis: (n: RontgenNode) => void
}) {
  const [acik, setAcik] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<'ustalik' | 'hacim'>('ustalik')

  const sirali = useMemo(() => {
    const kopya = [...gruplar]
    if (siralama === 'ustalik') kopya.sort((a, b) => a.ortalama - b.ortalama)
    else kopya.sort((a, b) => b.nodes.length - a.nodes.length)
    return kopya
  }, [gruplar, siralama])

  let hucreSira = 0
  return (
    <section className="pn-kart" aria-label="Ustalık matrisi">
      <Baslik sag={<Segment ad="Sıra" secenekler={[['ustalik', 'Zayıftan'], ['hacim', 'Çok konudan']] as const} deger={siralama} onDegis={setSiralama} />}>Konu haritası</Baslik>
      <p className="pn-alt mb-2">Her kutu bir konu. Derse bas, konularını aç.</p>

      <div className="space-y-1">
        {sirali.map((g) => {
          const acikMi = acik === g.subject
          const yok = Math.max(0, (g.toplam ?? 0) - g.nodes.length)
          const yokGoster = yok > 0 ? Math.min(yok, Math.max(1, 12 - g.nodes.length)) : 0
          return (
            <div key={g.subject}>
              {/* Ders satırı */}
              <button
                type="button"
                aria-expanded={acikMi}
                onClick={() => setAcik(acikMi ? null : g.subject)}
                className="flex min-h-11 w-full cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-left sm:flex-nowrap"
              >
                <SubjectName subject={g.subject} anahtar={dersAnahtar(g.subject)} className="w-28 shrink-0" />
                <div className="order-last flex min-w-0 basis-full flex-wrap content-center gap-1.5 sm:order-none sm:flex-1 sm:basis-auto">
                  {g.nodes.map((n) => {
                    const i = hucreSira++
                    const tekrarVakti = gunFarki(n.updatedAt) >= 14
                    return (
                      <IsiHucre
                        key={n.kazanimId}
                        boyut={22}
                        deger={n.mastery}
                        uyari={n.openMisconceptions > 0}
                        gecikmeMs={i * 14}
                        tip={
                          <div>
                            <div className="font-semibold" style={{ fontFamily: 'Bricolage, Outfit, sans-serif' }}>{n.title}</div>
                            <div className="mt-1 font-mono text-[13px]">
                              ustalık %{Math.round(n.mastery * 100)}, {n.correct}/{n.attempts} doğru
                            </div>
                            <div className="mt-0.5 font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
                              son çalışma {gunFarki(n.updatedAt)} gün önce
                              {tekrarVakti ? ', tekrar vakti' : ''}
                              {n.openMisconceptions > 0 ? ', açık yanılgısı var' : ''}
                            </div>
                          </div>
                        }
                      />
                    )
                  })}
                  {Array.from({ length: yokGoster }, (_, i) => (
                    <IsiHucre
                      key={`yok-${i}`}
                      boyut={22}
                      deger={0}
                      olcumYok
                      tip={<span>ölçüm yok, bu dersten {yok} konuya henüz dokunulmadı</span>}
                    />
                  ))}
                </div>
                <span className="ml-auto w-11 shrink-0 text-right font-mono text-[14px] font-semibold" style={{ color: 'var(--metin2)' }}>
                  %{Math.round(g.ortalama * 100)}
                </span>
                <Icon
                  name="chevronDown" size={14} color="currentColor"
                  style={{ opacity: 0.4, transform: acikMi ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                />
              </button>

              {/* Açılır kazanım detayı (ltree drill-down) — en zayıf önce */}
              {acikMi && (
                <m.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  transition={{ duration: 0.24, ease: [0.21, 0.65, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-1.5 px-2 pb-3 pt-1">
                    {[...g.nodes].sort((a, b) => a.mastery - b.mastery).map((n) => {
                      const tekrarVakti = gunFarki(n.updatedAt) >= 14
                      const havuzVar = havuzda.has(n.kazanimId)
                      return (
                        <div key={n.kazanimId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-[15px] font-medium" style={{ color: 'var(--metin2)' }} title={n.title}>
                                {n.title}
                              </span>
                              {n.openMisconceptions > 0 && <span className="pn-rozet uyari">yanılgısı var</span>}
                              {tekrarVakti && <span className="pn-rozet">tekrar vakti</span>}
                            </div>
                            <div className="mt-1.5 flex items-center gap-2.5">
                              <Meter oran={n.mastery} className="max-w-44 flex-1" yukseklik={5} />
                              <span className="font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
                                %{Math.round(n.mastery * 100)}, {n.correct}/{n.attempts}
                              </span>
                            </div>
                          </div>
                          {havuzVar ? (
                            <button type="button" className="pn-btn shrink-0" onClick={() => onCalis(n)} aria-label={`${n.title} konusundan ödev gönder`}>Ödev gönder</button>
                          ) : (
                            <span className="shrink-0">hazır soru yok</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </m.div>
              )}
            </div>
          )
        })}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
        <span>az</span>
        {['var(--v1)', 'var(--v2)', 'var(--v3)', 'var(--v4)'].map((t) => (
          <span key={t} className="h-2.5 w-5 rounded-[4px]" style={{ background: t }} />
        ))}
        <span>çok</span>
        <span className="mx-1.5" />
        <span className="inline-block size-3 rounded-[4px] border border-dashed" style={{ background: 'var(--v0)', borderColor: 'var(--cam-kenar)' }} />
        <span>ölçüm yok</span>
        <span className="mx-1.5" />
        <span>sağdaki sayı dersin ortalaması</span>
      </div>
    </section>
  )
}

/* ── Öncelikli konular: gerekçe yalnız ölçülen sinyallerden yazılır ── */

export function OncelikRadari({ zayiflar, kesfedilmemis, onCalis }: {
  zayiflar: RontgenNode[]
  kesfedilmemis: Array<{ kazanimId: number; title: string; subject: string }>
  onCalis: (n: { kazanimId: number; title: string; subject: string }) => void
}) {
  const neden = (n: RontgenNode): string => [
    `ustalığı %${Math.round(n.mastery * 100)}`,
    n.openMisconceptions > 0 && 'açık yanılgısı var',
    gunFarki(n.updatedAt) >= 14 && 'uzun süredir çalışmadı',
  ].filter(Boolean).join(', ')
  const satirlar = [...zayiflar.map((n) => ({ ...n, soz: neden(n) })), ...kesfedilmemis.map((k) => ({ ...k, soz: 'henüz hiç çalışmadı' }))]
  return (
    <section className="pn-kart" aria-label="Öncelikli konular">
      <h2>Öncelikli konular</h2>
      {satirlar.length === 0 ? <p className="pn-alt">Zayıf görünen konu yok.</p> : (
        <ul className="or-liste">
          {satirlar.map((n) => (
            <li key={n.kazanimId} className="or-satir">
              <div><b>{n.title}</b><span className="pn-alt">{n.subject}, {n.soz}</span></div>
              <button type="button" className="pn-btn" onClick={() => onCalis(n)} aria-label={`${n.title} konusundan ödev gönder`}>Ödev gönder</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ── Tekrarlanan yanlışlar: aynı yanlış şıkkı birden çok kez seçtiği konular ── */

export function TuzakPaneli({ traps }: { traps: Tuzak[] }) {
  if (!traps.length) return null
  return (
    <section className="pn-kart" aria-label="Tekrarlanan yanlışlar">
      <h2>Tekrarlanan yanlışları</h2>
      <ul className="or-liste">
        {traps.map((t) => (
          <li key={`${t.kazanimId}-${t.selectedOption}`}>
            <b>{t.title}</b>
            <span className="pn-alt">{t.subject}, {t.missCount} kez {t.selectedOption} şıkkını seçti</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ── Yavaş çözdüğü konular ── */

export function HizPaneli({ yavaslar }: { yavaslar: RontgenNode[] }) {
  return (
    <section className="pn-kart" aria-label="Yavaş çözdüğü konular">
      <h2>Yavaş çözdüğü konular</h2>
      <ul className="or-liste">
        {yavaslar.map((n) => (
          <li key={n.kazanimId}><b>{n.title}</b><span className="pn-alt">{n.subject}, soru başına {Math.round((n.avgLatencyMs ?? 0) / 1000)} saniye</span></li>
        ))}
      </ul>
    </section>
  )
}
