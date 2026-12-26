import type { ReactNode } from 'react'
import { Icon } from '../ui'
import { Meter } from './cekirdek'
import type { OgrenciSatiri } from '../lib/types.teacher'

/** Öğrenci analizinin başlığı: geri yolu, ad, öğrencinin adası ve gezinme. */
export function OgrenciBaslik({ ad, grade, onGeri, sag, altBilgi, ustalik }: {
  ad: string | null
  grade: string | null
  onGeri: () => void
  sag?: ReactNode
  altBilgi?: ReactNode
  /** 0–1; verilirse öğrencinin adası çizilir (sınıf bahçesiyle aynı evreler). */
  ustalik?: number
}) {
  return (
    <header className="pn-bas">
      <div>
        <button type="button" onClick={onGeri} className="pn-geri -mt-3">
          <Icon name="chevronLeft" size={16} color="currentColor" /> Sınıfa dön
        </button>
        <h1>{ad ?? 'İsimsiz öğrenci'}</h1>
        <p className="flex flex-wrap gap-x-4">
          {grade && <span>{grade}. sınıf</span>}
          {altBilgi}
        </p>
      </div>
      {ustalik != null && <img className="pn-ada" src={`/dunya/ada/u0${ustalik < 0.25 ? 0 : ustalik < 0.45 ? 1 : ustalik < 0.65 ? 2 : 3}.webp?v=1`} alt="" width={190} height={190} />}
      {sag && <div className="pn-yan">{sag}</div>}
    </header>
  )
}

/** Listedeki komşu öğrenciye geçiş (klavyede sol ve sağ ok). */
export function OgrenciGezinme({ onOnceki, onSonraki }: {
  onOnceki: (() => void) | null
  onSonraki: (() => void) | null
}) {
  return (
    <>
      <button type="button" className="yazi-dugme" disabled={!onOnceki} onClick={onOnceki ?? undefined} aria-label="Önceki öğrenci">Önceki</button>
      <button type="button" className="yazi-dugme" disabled={!onSonraki} onClick={onSonraki ?? undefined} aria-label="Sonraki öğrenci">Sonraki</button>
    </>
  )
}

/* ── karşılaştırma ── */

export function OgrenciSecici({ ogrenciler, secili, enFazla = 4, onDegis }: {
  ogrenciler: OgrenciSatiri[]
  secili: string[]
  enFazla?: number
  onDegis: (ids: string[]) => void
}) {
  const dolu = secili.length >= enFazla
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {ogrenciler.map((o) => {
          const aktif = secili.includes(o.studentId)
          return (
            <button
              key={o.studentId}
              type="button"
              className="pn-cip disabled:opacity-45"
              aria-pressed={aktif}
              disabled={dolu && !aktif}
              onClick={() => onDegis(aktif ? secili.filter((x) => x !== o.studentId) : [...secili, o.studentId])}
            >
              {o.name ?? 'İsimsiz'}
            </button>
          )
        })}
      </div>
      {dolu && <p className="pn-alt mt-3">En fazla {enFazla} öğrenci seçilir. Başkasını seçmek için birini çıkar.</p>}
    </>
  )
}

type Olcut = {
  ad: string
  deger: (o: OgrenciSatiri) => number | null | undefined
  yuzde?: boolean
  /** Bu ölçütte küçük sayı daha iyi. */
  azIyi?: boolean
}

const OLCUTLER: Olcut[] = [
  { ad: 'Ortalama ustalık', deger: (o) => o.avgMastery, yuzde: true },
  { ad: 'Doğruluk', deger: (o) => o.basariOrani, yuzde: true },
  { ad: 'Çözülen soru', deger: (o) => o.solved },
  { ad: 'Çalışılan konu', deger: (o) => o.trackedNodes },
  { ad: 'Açık yanılgı', deger: (o) => o.openMisconceptions, azIyi: true },
  { ad: 'XP', deger: (o) => o.xp },
]

const ilkAd = (ad: string | null): string => (ad ?? 'İsimsiz').trim().split(/\s+/)[0] || 'İsimsiz'

export function KarsilastirmaIzgarasi({ ogrenciler, sinifOrtalama }: {
  ogrenciler: OgrenciSatiri[]
  /** Bütün sınıf; ortalama sütunu bundan hesaplanır. */
  sinifOrtalama: OgrenciSatiri[]
}) {
  return (
    <section className="pn-kart" aria-labelledby="ka-olcut">
      <h2 id="ka-olcut" className="mb-2">Ölçütler</h2>
      <div className="pn-kay">
        <table className="pn-tablo" style={{ minWidth: 200 + 120 * (ogrenciler.length + 1) }}>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Ölçüt</span></th>
              {ogrenciler.map((o) => <th key={o.studentId} scope="col" className="ka-ad">{ilkAd(o.name)}</th>)}
              <th scope="col">Sınıf ortalaması</th>
            </tr>
          </thead>
          <tbody>
            {OLCUTLER.map((m) => {
              const degerler = ogrenciler.map((o) => m.deger(o) ?? null)
              const gecerli = degerler.filter((d): d is number => d !== null)
              const enIyi = gecerli.length > 1 ? (m.azIyi ? Math.min(...gecerli) : Math.max(...gecerli)) : null
              const hepsi = sinifOrtalama.map((o) => m.deger(o)).filter((v): v is number => v != null)
              const ort = hepsi.length ? hepsi.reduce((a, b) => a + b, 0) / hepsi.length : null
              // Ölçek satır başınadır; ortalama da aynı ölçeğe girer ki çubuğu taşmasın.
              const enBuyuk = Math.max(0, ...gecerli, ort ?? 0)
              const yaz = (n: number | null) => (n === null ? 'ölçüm yok' : m.yuzde ? `%${Math.round(n * 100)}` : String(Math.round(n)))
              const cubuk = (n: number | null, renk?: string) => n !== null && enBuyuk > 0 && <Meter oran={Math.max(0, n) / enBuyuk} yukseklik={6} renk={renk} className="mt-1.5" />
              return (
                <tr key={m.ad}>
                  <th scope="row">{m.ad}{m.azIyi && <span className="block font-normal">az olan iyi</span>}</th>
                  {degerler.map((d, i) => {
                    const kazanan = d !== null && d === enIyi
                    return (
                      <td key={ogrenciler[i].studentId}>
                        <span className={kazanan ? 'ka-iyi' : undefined}>
                          {yaz(d)}
                          {kazanan && <><Icon name="check" size={14} color="currentColor" strokeWidth={2.6} /><span className="sr-only">en iyisi</span></>}
                        </span>
                        {cubuk(d)}
                      </td>
                    )
                  })}
                  <td>{yaz(ort)}{cubuk(ort, 'color-mix(in srgb, var(--toprak) 60%, transparent)')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Liste penceresi 30 gün: tarih yoksa "hiç" değil "30 günden uzun süredir yok". */
function sonCalisma(iso: string | null | undefined): string {
  if (!iso) return '30 günden uzun süredir yok'
  const gun = Math.floor((Date.now() - +new Date(iso)) / 86_400_000)
  return Number.isNaN(gun) ? 'bilinmiyor' : gun <= 0 ? 'bugün' : gun === 1 ? 'dün' : `${gun} gün önce`
}

export function SonAktiflikSeridi({ ogrenciler }: { ogrenciler: OgrenciSatiri[] }) {
  return (
    <section className="pn-kart" aria-labelledby="ka-son">
      <h2 id="ka-son" className="mb-2">Son çalışmalar</h2>
      <dl className="ka-son">
        {ogrenciler.map((o) => (
          <div key={o.studentId}><dt>{o.name ?? 'İsimsiz'}</dt><dd>{sonCalisma(o.lastActive)}</dd></div>
        ))}
      </dl>
    </section>
  )
}
