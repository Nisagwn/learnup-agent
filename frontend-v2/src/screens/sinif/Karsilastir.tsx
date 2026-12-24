import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSinif } from '../../lib/sinif'
import { Sayfa } from '../../components/RolGecidi'
import { Reveal } from '../../components/fx'
import {
  KarsilastirmaIzgarasi, OgrenciSecici, SonAktiflikSeridi,
} from '../../components/sinif'

const EN_FAZLA = 4

/**
 * ÖĞRENCİ KARŞILAŞTIRMA — FİDAN (GOREV-038; onaylı önizleme:
 * docs/design/onizleme/karsilastirma.html).
 *
 * Seçim URL'de (?ogrenci=a,b,c): karşılaştırmanın KENDİSİ artefakttır; yenilemeyi,
 * yapıştırmayı ve geri tuşunu atlatmalı. Modal olsaydı hiçbiri olmazdı.
 *
 * Ölçek SATIR BAŞINA normalize edilir (KarsilastirmaIzgarasi) — yatay taramayı
 * dürüst kılan şey bu. Tüm ölçütler GERÇEK roster alanlarından; sınıf ortalaması
 * da roster'dan hesaplanır (uydurma yok, null ≠ 0).
 */
export function Karsilastir() {
  const { roster, loading } = useSinif()
  const [params, setParams] = useSearchParams()

  /**
   * ⚠️ TEKİLLEŞTİRME ŞART. Adres elle de kurulabiliyor (`?ogrenci=a,a`) ve o hâlde aynı
   * öğrenci iki özdeş sütun olarak çiziliyordu — üstelik React `key`'leri de yineleniyordu.
   * `Set` hem sütunu hem uyarıyı kapatır; dilim tekilleştirmeden SONRA alınır ki
   * "4 seçili" tavanı yinelenenlerle dolmasın.
   */
  const secili = useMemo(
    () => [...new Set((params.get('ogrenci') ?? '').split(',').filter(Boolean))].slice(0, EN_FAZLA),
    [params],
  )

  const ayarla = (ids: string[]): void => {
    const p = new URLSearchParams(params)
    if (ids.length) p.set('ogrenci', ids.join(','))
    else p.delete('ogrenci')
    // replace: filtre kurcalamak geçmişi doldurmasın.
    setParams(p, { replace: true })
  }

  const secilenler = useMemo(
    () => secili.map((id) => roster.find((o) => o.studentId === id)).filter((o): o is NonNullable<typeof o> => !!o),
    [secili, roster],
  )

  return (
    <Sayfa>
      <style>{`
        .ka-cip { font-family: Inter, sans-serif; font-size: 13px; font-weight: 600;
          letter-spacing: 0; color: var(--vurgu); background: var(--v1); padding: 5px 12px;
          border-radius: 11px; }
        .ka-kod { font-family: Inter, sans-serif; font-size: 13px; background: var(--v1);
          padding: 1.5px 6px; border-radius: 6px; color: var(--vurgu); }
      `}</style>

      {/* ── Başlık ── */}
      <Reveal>
        <section className="pn-bas">
          <div className="min-w-0">
            <h1>
              {secilenler.length < 2 ? 'Kimi karşılaştıralım?' : secilenler.map((o) => (o.name ?? 'İsimsiz').split(' ')[0]).join(secilenler.length === 2 ? ' ve ' : ', ')}
            </h1>
            <p>
              Öğrencileri aynı ölçütlerle yan yana gör.
            </p>
          </div>
          <span className="pn-yan">{secilenler.length}/{EN_FAZLA} seçili</span>
<img className="pn-resim" src="/dunya/raf/level_5.webp?v=1" alt="" width={150} height={150} /></section>
      </Reveal>

      {/* ── Seçici ── */}
      <Reveal delay={0.05}>
        <section className="glass mt-3.5 rounded-[20px] p-[22px] shadow-card">
          <span className="mb-2.5 block text-[13px] font-semibold" style={{ color: 'var(--metin3)' }}>
            Öğrenci seç, en fazla {EN_FAZLA}
          </span>
          {loading && roster.length === 0 ? (
            <p className="text-[14px]" style={{ color: 'var(--metin3)' }}>Sınıf mevcudu yükleniyor…</p>
          ) : roster.length === 0 ? (
            <p className="text-[14px]" style={{ color: 'var(--metin3)' }}>Sınıfında henüz öğrenci yok.</p>
          ) : (
            <OgrenciSecici ogrenciler={roster} secili={secili} enFazla={EN_FAZLA} onDegis={ayarla} />
          )}
        </section>
      </Reveal>

      {secilenler.length < 2 ? (
        <Reveal delay={0.1}>
          <section className="glass mt-3.5 rounded-[20px] px-6 py-10 text-center shadow-card">
            <div className="mx-auto mb-3.5 w-fit"><FidanFiliz /></div>
            <h3 className="text-[15px] font-bold" style={{ color: 'var(--metin2)', fontFamily: 'Bricolage, Outfit, sans-serif' }}>
              En az iki öğrenci seç
            </h3>
            <p className="mx-auto mt-1.5 max-w-sm text-[14px] leading-relaxed" style={{ color: 'var(--metin3)' }}>
              {loading
                ? 'Sınıf mevcudu yükleniyor…'
                : 'Karşılaştırma, iki öğrencinin aynı ölçütteki farkını yan yana gösterir.'}
            </p>
          </section>
        </Reveal>
      ) : (
        <>
          <Reveal delay={0.1}>
            <div className="mt-3.5">
              {/* Sınıf ortalaması TÜM roster'dan hesaplanır (gerçek veri; sağlayıcıda
                  zaten yüklü). Roster tek öğrenciyse ortalama sütunu yine anlamlı. */}
              <KarsilastirmaIzgarasi ogrenciler={secilenler} sinifOrtalama={roster} />
            </div>
          </Reveal>
          <Reveal delay={0.16}>
            <div className="mt-3.5"><SonAktiflikSeridi ogrenciler={secilenler} /></div>
          </Reveal>
        </>
      )}
    </Sayfa>
  )
}

/** FİDAN filizi — boş durum süsü (önizlemedeki inline filiz; recharts çekmez). */
function FidanFiliz() {
  return (
    <svg width="64" height="64" viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="ka-filiz" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--adacayi)" />
          <stop offset="1" stopColor="var(--yaprak)" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#ka-filiz)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 27V14" />
        <path d="M16 17c0-3.6-2.9-5.9-7-5.9 0 3.6 2.9 5.9 7 5.9Z" />
        <path d="M16 15c0-3 2.4-5.1 6-5.1 0 3-2.4 5.1-6 5.1Z" />
      </g>
    </svg>
  )
}
