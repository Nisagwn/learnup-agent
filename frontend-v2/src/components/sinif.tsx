import { Fragment, type ReactNode } from 'react'
import { Icon } from '../ui'
import { Meter, PanelBaslik } from './cekirdek'
import type { OgrenciSatiri } from '../lib/types.teacher'

/** "Deniz Kaya" → "DK" (tek kelimede tek harf; boşsa '?'). */
const basHarfler = (ad: string | null): string => {
  const parcalar = (ad ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parcalar.length) return '?'
  return parcalar.map((p) => p.charAt(0)).slice(0, 2).join('').toLocaleUpperCase('tr-TR')
}

/**
 * Öğrenci kimlik kartı — FİDAN başlık (GOREV-036, onaylı önizleme:
 * docs/design/onizleme/ogrenci-rontgeni.html). Tek cam kart: ← Pano · avatar ·
 * ad + sınıf çipi + altBilgi · sağ slot (gezinme + ekranın TEK birincil eylemi).
 */
export function OgrenciBaslik({ ad, grade, onGeri, sag, altBilgi, ustalik }: {
  ad: string | null
  grade: string | null
  onGeri: () => void
  sag?: ReactNode
  /** Sınıf çipinin yanına satır içi ek bilgi (son aktivite, hafta hacmi…) — yalnız GERÇEK veri. */
  altBilgi?: ReactNode
  /** 0–1; verilirse öğrencinin adası çizilir (sınıf bahçesiyle aynı evreler). */
  ustalik?: number
}) {
  return (
    <section
      className="pn-bas pn-ogr"
      aria-label="Öğrenci kimliği"
    >
      <button
        type="button"
        onClick={onGeri}
        aria-label="Sınıf panosuna dön"
        className="pn-geri"
      >
        <Icon name="chevronLeft" size={14} color="currentColor" /> Sınıf
      </button>
      <div className="min-w-0">
        <h1
          className="truncate"
        >
          {ad ?? 'İsimsiz öğrenci'}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-[#cfe0da]">
          {grade && (
            <span>
              {grade}. sınıf
            </span>
          )}
          {altBilgi}
        </div>
      </div>
      {ustalik != null && <img className="pn-ada" src={`/dunya/ada/u0${ustalik < 0.25 ? 0 : ustalik < 0.45 ? 1 : ustalik < 0.65 ? 2 : 3}.webp?v=1`} alt="" width={190} height={190} />}
      {sag && <div className="ml-auto flex flex-wrap items-center gap-2">{sag}</div>}
    </section>
  )
}

/** ← / → gezinme — roster sırasında komşu öğrenciye (FİDAN ok tuşları). */
export function OgrenciGezinme({ onOnceki, onSonraki }: {
  onOnceki: (() => void) | null
  onSonraki: (() => void) | null
}) {
  return (
    <div className="flex items-center gap-1.5">
      {([['chevronLeft', onOnceki, 'Önceki öğrenci'], ['chevronRight', onSonraki, 'Sonraki öğrenci']] as const).map(
        ([ikon, fn, etiket]) => (
          <button
            key={ikon}
            type="button"
            onClick={fn ?? undefined}
            disabled={!fn}
            aria-label={etiket}
            className="grid size-[34px] cursor-pointer place-items-center rounded-[11px] border transition-colors hover:[color:var(--metin1)] hover:[border-color:var(--adacayi)] disabled:cursor-default disabled:opacity-30"
            style={{ background: 'var(--v0)', borderColor: 'var(--cam-kenar)', color: 'var(--metin2)' }}
          >
            <Icon name={ikon} size={16} color="currentColor" />
          </button>
        ),
      )}
    </div>
  )
}

/* ═══════════════ ÖĞRENCİ SEÇİCİ (karşılaştırma) ═══════════════
   FİDAN çipleri (GOREV-038): avatar + ad; seçili dolu, kapasite dolunca kalan
   çipler soluk/pasif. Tık hedefi ≥44px (min-h). */

export function OgrenciSecici({ ogrenciler, secili, enFazla = 4, onDegis }: {
  ogrenciler: OgrenciSatiri[]
  secili: string[]
  enFazla?: number
  onDegis: (ids: string[]) => void
}) {
  const dolu = secili.length >= enFazla
  const cevir = (id: string): void => {
    if (secili.includes(id)) onDegis(secili.filter((x) => x !== id))
    else if (secili.length < enFazla) onDegis([...secili, id])
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {ogrenciler.map((o) => {
        const aktif = secili.includes(o.studentId)
        const pasif = dolu && !aktif
        return (
          <button
            key={o.studentId}
            type="button"
            aria-pressed={aktif}
            disabled={pasif}
            onClick={() => cevir(o.studentId)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-[14px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: aktif ? 'var(--v1)' : 'transparent',
              borderColor: aktif ? 'var(--adacayi)' : 'var(--cam-kenar)',
              color: aktif ? 'var(--vurgu)' : 'var(--metin2)',
            }}
          >
            <span
              className="grid size-6 shrink-0 place-items-center rounded-lg text-[13px] font-bold"
              style={{
                background: aktif ? 'var(--yaprak)' : 'var(--v2)',
                color: aktif ? '#fff' : 'var(--vurgu)',
                fontFamily: 'Bricolage, Outfit, sans-serif',
              }}
              aria-hidden
            >
              {basHarfler(o.name)}
            </span>
            {o.name ?? 'İsimsiz'}
          </button>
        )
      })}
    </div>
  )
}

/* ═══════════════ KARŞILAŞTIRMA IZGARASI ═══════════════ */

type Olcut = {
  ad: string
  deger: (o: OgrenciSatiri) => number | null
  bicim: (n: number | null) => string
  /** 'yuksek' → büyük olan iyidir. Renk değil, ikon+renk birlikte kullanılır. */
  iyiYon: 'yuksek' | 'dusuk'
}

const OLCUTLER: Olcut[] = [
  { ad: 'Ortalama ustalık', deger: (o) => o.avgMastery, bicim: (n) => (n === null ? 'ölçüm yok' : `%${Math.round(n * 100)}`), iyiYon: 'yuksek' },
  { ad: 'Doğruluk', deger: (o) => o.basariOrani, bicim: (n) => (n === null ? 'veri yok' : `%${Math.round(n * 100)}`), iyiYon: 'yuksek' },
  { ad: 'Çözülen soru', deger: (o) => o.solved, bicim: (n) => String(n ?? 0), iyiYon: 'yuksek' },
  { ad: 'Takip edilen konu', deger: (o) => o.trackedNodes, bicim: (n) => String(n ?? 0), iyiYon: 'yuksek' },
  { ad: 'Açık yanılgı', deger: (o) => o.openMisconceptions, bicim: (n) => String(n ?? 0), iyiYon: 'dusuk' },
  { ad: 'XP', deger: (o) => o.xp, bicim: (n) => String(n ?? 0), iyiYon: 'yuksek' },
]

/** İlk ad (çip/başlık için) — "Deniz Kaya" → "Deniz". */
const ilkAd = (ad: string | null): string => (ad ?? 'İsimsiz').trim().split(/\s+/)[0] || 'İsimsiz'

export function KarsilastirmaIzgarasi({ ogrenciler, olcutler = OLCUTLER, sinifOrtalama }: {
  ogrenciler: OgrenciSatiri[]
  olcutler?: Olcut[]
  /** Verilirse "Sınıf ort." kesikli toprak sanal sütunu çizilir. Ortalama TÜM
      roster'dan GERÇEK hesaplanır (uydurma yok); bir metrikte hiç değer yoksa
      "veri yok" der. Boş dizi/undefined → sütun HİÇ çizilmez (null ≠ 0). */
  sinifOrtalama?: OgrenciSatiri[]
}) {
  const ortVar = !!sinifOrtalama?.length
  // Sınıf ortalaması metrik başına: roster'daki tüm geçerli değerlerin ortalaması.
  const sinifDeg = (m: Olcut): number | null => {
    if (!ortVar) return null
    const vs = sinifOrtalama!.map((o) => m.deger(o)).filter((v): v is number => v !== null)
    return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null
  }
  const kolonlar = `minmax(120px,180px) repeat(${ogrenciler.length}, minmax(84px,1fr))${ortVar ? ' minmax(84px,1fr)' : ''}`
  const stickyStil = { background: 'var(--glass-solid-bg)' } as const

  return (
    <div className="glass-solid overflow-x-auto rounded-[20px] px-6 py-5 shadow-card">
      <PanelBaslik icon="gauge">Ölçütler</PanelBaslik>
      <div className="grid items-center gap-x-3.5 gap-y-2" style={{ gridTemplateColumns: kolonlar, minWidth: 480 }}>
        {/* Başlık satırı */}
        <span className="sticky left-0 z-10" style={stickyStil} />
        {ogrenciler.map((o) => (
          <span key={o.studentId} className="flex flex-col items-center gap-1 pb-1.5">
            <span
              className="grid size-8 place-items-center rounded-[10px] text-[13px] font-bold"
              style={{ background: 'var(--v2)', color: 'var(--vurgu)', fontFamily: 'Bricolage, Outfit, sans-serif' }}
              aria-hidden
            >
              {basHarfler(o.name)}
            </span>
            <span className="max-w-full truncate text-[14px] font-bold" style={{ color: 'var(--metin1)', fontFamily: 'Bricolage, Outfit, sans-serif' }}>
              {ilkAd(o.name)}
            </span>
          </span>
        ))}
        {ortVar && (
          <span className="flex flex-col items-center gap-1 pb-1.5">
            <span
              className="grid size-8 place-items-center rounded-[10px] border border-dashed text-[13px] font-bold"
              style={{ background: 'var(--v1)', color: 'var(--toprak)', borderColor: 'var(--toprak)', fontFamily: 'Bricolage, Outfit, sans-serif' }}
              aria-hidden
            >
              Σ
            </span>
            <span className="text-[14px] font-bold" style={{ color: 'var(--toprak)', fontFamily: 'Bricolage, Outfit, sans-serif' }}>
              Sınıf ort.
            </span>
          </span>
        )}

        {olcutler.map((m) => {
          const degerler = ogrenciler.map((o) => m.deger(o))
          const gecerli = degerler.filter((d): d is number => d !== null)
          // Kazanan YALNIZ seçili öğrenciler arasında (sınıf ort. yarışmaz).
          const enIyi = gecerli.length
            ? (m.iyiYon === 'yuksek' ? Math.max(...gecerli) : Math.min(...gecerli))
            : null
          const ortMean = sinifDeg(m)
          const yuzdeMi = m.bicim(0.5).includes('%')
          const ortRaw = ortMean == null ? null : yuzdeMi ? ortMean : Math.round(ortMean)
          // Ölçek SATIR BAŞINA (yatay taramayı dürüst kılan kural); sınıf ort. da
          // aynı ölçeğe girsin ki çubuğu taşmasın — ama kazanan seçimine karışmaz.
          const enBuyuk = Math.max(0, ...gecerli, ortRaw ?? 0)
          return (
            <Fragment key={m.ad}>
              <span className="col-span-full h-px" style={{ background: 'var(--cizgi)' }} />
              <span
                className="sticky left-0 z-10 self-center truncate pr-2 text-[14px]"
                style={{ ...stickyStil, color: 'var(--metin2)' }}
              >
                {m.ad}
                {m.iyiYon === 'dusuk' && <span className="ml-1 text-[13px]" style={{ color: 'var(--metin3)' }}>(az olan iyi)</span>}
              </span>
              {ogrenciler.map((o, i) => {
                const d = degerler[i]
                const kazanan = d !== null && enIyi !== null && d === enIyi && gecerli.length > 1
                return (
                  <span key={o.studentId} className="min-w-0">
                    <span
                      className="flex items-center justify-center gap-1 font-mono text-[14px]"
                      style={{ color: kazanan ? 'var(--dogru)' : 'var(--metin2)', fontWeight: kazanan ? 700 : 400 }}
                    >
                      {m.bicim(d)}
                      {/* Asla yalnız renk — kazananın yanında ikon da var. */}
                      {kazanan && <Icon name="check" size={12} color="currentColor" strokeWidth={2.6} />}
                    </span>
                    {d !== null && enBuyuk > 0 && (
                      <div className="mt-1.5"><Meter oran={Math.max(0, d) / enBuyuk} yukseklik={5} /></div>
                    )}
                  </span>
                )
              })}
              {ortVar && (
                <span className="min-w-0">
                  <span className="flex items-center justify-center font-mono text-[14px]" style={{ color: 'var(--toprak)' }}>
                    {m.bicim(ortRaw)}
                  </span>
                  {ortRaw !== null && enBuyuk > 0 && (
                    <div className="mt-1.5">
                      <Meter oran={Math.max(0, ortRaw) / enBuyuk} yukseklik={5} renk="color-mix(in srgb, var(--toprak) 55%, transparent)" />
                    </div>
                  )}
                </span>
              )}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

/* ═══════════════ ETKİNLİK ÖZETİ (karşılaştırma yardımcısı) ═══════════════
   GOREV-038 · DÜRÜSTLÜK NOTU: roster'da öğrenci başına GÜNLÜK seri YOK
   (`OgrenciSatiri` yalnız pencere-agregatı tutar). Bu yüzden önizlemedeki
   "son 14 gün nokta ızgarası" UYDURULMAZ; onun yerine her satır GERÇEK
   alanları gösterir: son etkinliğin tazeliği (lastActive'den 4-ton çip),
   çözülen soru, doğruluk (yoksa "veri yok"). Günlük seri ucu gelirse nokta
   ızgarası eklenebilir (RAPOR'da BACKEND önerisi). */

const GUN_MS_AKT = 86_400_000

/** lastActive → { ton (4-ton tazelik), etiket }. Veri yoksa nötr. */
function tazelik(lastActive: string | null): { ton: string; etiket: string } {
  if (!lastActive) return { ton: 'var(--v0)', etiket: 'hiç' }
  const t = new Date(lastActive)
  if (Number.isNaN(+t)) return { ton: 'var(--v0)', etiket: '—' }
  const gun = Math.floor((Date.now() - +t) / GUN_MS_AKT)
  if (gun <= 0) return { ton: 'var(--v4)', etiket: 'bugün' }
  if (gun === 1) return { ton: 'var(--v3)', etiket: 'dün' }
  if (gun <= 3) return { ton: 'var(--v2)', etiket: `${gun} gün önce` }
  if (gun <= 7) return { ton: 'var(--v1)', etiket: `${gun} gün önce` }
  return { ton: 'var(--v0)', etiket: `${gun} gün önce` }
}

export function SonAktiflikSeridi({ ogrenciler }: { ogrenciler: OgrenciSatiri[] }) {
  return (
    <div className="glass-solid rounded-[20px] px-6 py-5 shadow-card">
      <PanelBaslik icon="pulse">Son çalışmalar</PanelBaslik>
      <ul>
        {ogrenciler.map((o, i) => {
          const t = tazelik(o.lastActive)
          return (
            <li
              key={o.studentId}
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5"
              style={i > 0 ? { borderTop: '1px solid var(--cizgi)' } : undefined}
            >
              <span
                className="grid size-[30px] shrink-0 place-items-center rounded-[9px] text-[13px] font-bold"
                style={{ background: 'var(--v2)', color: 'var(--vurgu)', fontFamily: 'Bricolage, Outfit, sans-serif' }}
                aria-hidden
              >
                {basHarfler(o.name)}
              </span>
              <span className="min-w-[110px] flex-1 truncate text-[14px] font-semibold" style={{ color: 'var(--metin1)' }}>
                {o.name ?? 'İsimsiz'}
              </span>
              {/* GERÇEK sayılar — sıfır çizilmez ilkesi: doğruluk yoksa "veri yok" */}
              <span className="shrink-0 font-mono text-[13px]" style={{ color: 'var(--metin2)' }}>
                {o.solved} soru
              </span>
              <span className="shrink-0 font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
                {o.basariOrani === null ? 'doğruluk: veri yok' : `%${Math.round(o.basariOrani * 100)} doğru`}
              </span>
              {/* Tazelik: TEK gerçek recency göstergesi (4-ton), kelime + renk birlikte */}
              <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 font-mono text-[13px]" style={{ color: 'var(--metin3)' }}>
                <span className="inline-block size-2.5 rounded-[3px]" style={{ background: t.ton, border: '1px solid var(--cam-kenar)' }} aria-hidden />
                {t.etiket}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
