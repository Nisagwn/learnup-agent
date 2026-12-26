import { useState } from 'react'
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts'
import { dersAnahtar } from '../lib/format'
import { useTheme } from '../lib/theme'
import { SubjectName } from './ui'
import { Meter, Sayi } from './cekirdek'
import type {
  AdminGorevlerYaniti, AdminHavuzYaniti, AdminOzgunlukYaniti, EvalAnlik,
} from '../lib/types.admin'

/* ═══════════════════════════════════════════════════════════════════════════
   YÖNETİM BİLEŞENLERİ — yalnız /kule ekranlarınca import edilir (ayrı chunk).
   Öğrenci ve öğretmen bu koddan tek bayt indirmez.
   ═══════════════════════════════════════════════════════════════════════════ */

/** Ölçülmemiş metrik için ortak gösterim — asla 0 çizilmez (null ≠ 0). FİDAN silik ton. */
export function OlcumYok({ not = 'ölçüm yok' }: { not?: string }) {
  return <span className="pn-yok">{not}</span>
}

/**
 * Kule tooltip'i.
 *
 * rontgen.tsx'teki CamTooltip KULLANILMAZ: o, etiketi `gunEtiketi()` ile TARİH olarak
 * biçimlendiriyor. Buradaki etiketler tarih değil (kalite 1–5, ders adı) — geçirsek
 * "Invalid Date" yazardı.
 */
function KuleTooltip({ active, payload, label, birimler }: {
  active?: boolean
  payload?: Array<{ value: number | null; dataKey: string }>
  label?: string | number
  birimler: Record<string, string>
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="glass-solid rounded-lg px-3 py-2 text-[13px] shadow-card">
      <div className="font-display font-semibold text-slate-700 dark:text-slate-200">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className="mt-0.5 flex items-center justify-between gap-4">
          <span className="text-slate-400 dark:text-slate-500">{birimler[p.dataKey] ?? p.dataKey}</span>
          <span className="font-mono text-slate-600 dark:text-slate-300">
            {p.value == null ? 'ölçülmedi' : p.value}
          </span>
        </div>
      ))}
    </div>
  )
}

export function KaliteHistogrami({ veri }: { veri: AdminHavuzYaniti['ai'] }) {
  const kovalar = [1, 2, 3, 4, 5].map((q) => ({
    q,
    sayi: veri.kaliteHistogram.find((k) => k.quality === q)?.count ?? 0,
  }))
  const enBuyuk = Math.max(0, ...kovalar.map((k) => k.sayi))
  return (
    <section className="pn-kart">
      <div className="pn-kbas">
        <h2>Kalite puanları</h2>
        <span className="say">4 ve üstü kabul edilir</span>
      </div>
      {enBuyuk === 0 ? (
        <p className="pn-alt">Henüz puanlanan soru yok.</p>
      ) : (
        <div className="sh-histo">
          {kovalar.map((k) => (
            <div key={k.q} className="bar">
              <span className="adet">{k.sayi}</span>
              {/* Yükseklik = adet / en büyük kova (dürüst oran; tam sayı üstte görünür). */}
              <div className="cubuk" style={{ height: `${(k.sayi / enBuyuk) * 100}%` }} />
              <span className="etk">{k.q}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

const ZORLUK_ADI: Record<string, string> = {
  kolay: 'Kolay', orta: 'Orta', zor: 'Zor', etiketsiz: 'Etiketsiz',
}

const ZORLUK_RENK: Record<string, string> = {
  kolay: 'var(--v3)', orta: 'var(--yaprak)', zor: 'var(--toprak)', etiketsiz: 'var(--v2)',
}

export function ZorlukDagilimi({ zorluk }: { zorluk: AdminHavuzYaniti['ai']['zorluk'] }) {
  const toplam = Object.values(zorluk).reduce((a, b) => a + (b ?? 0), 0)
  const enBuyuk = Math.max(0, ...Object.values(zorluk))
  // "Etiketsiz" yalnız GERÇEKTEN varsa gösterilir (null ≠ 0); kolay/orta/zor daima.
  const anahtarlar = (['kolay', 'orta', 'zor', 'etiketsiz'] as const).filter(
    (k) => k !== 'etiketsiz' || (zorluk.etiketsiz ?? 0) > 0,
  )
  return (
    <section className="pn-kart">
      <div className="pn-kbas">
        <h2>Zorluk</h2>
        <span className="say">üretilen sorular</span>
      </div>
      {toplam === 0 ? (
        <p className="pn-alt">Henüz üretilen soru yok.</p>
      ) : (
        <div>
          {anahtarlar.map((k) => (
            <div key={k} className="sh-zor">
              <span className="et">{ZORLUK_ADI[k]}</span>
              <Meter oran={enBuyuk ? zorluk[k] / enBuyuk : 0} renk={ZORLUK_RENK[k]} yukseklik={14} className="flex-1" />
              <span className="n"><Sayi value={zorluk[k]} /></span>
            </div>
          ))}
        </div>
      )}
      {zorluk.zor === 0 && toplam > 0 && (
        <p className="pn-uyari mt-3">Havuzda hiç zor soru yok.</p>
      )}
    </section>
  )
}

export function DersKapsamaTablosu({ satirlar, soruSayisi }: {
  satirlar: AdminHavuzYaniti['kapsama']['dersBazli']
  /** Ders başına toplam soru (ÖSYM+AI). Verilirse "Soru" sütunu çizilir; eşleşmezse "—". */
  soruSayisi?: Record<string, number>
}) {
  return (
    <section className="pn-kart">
      <div className="pn-kbas">
        <h2>Derslere göre</h2>
        <span className="say">kaç konunun sorusu var</span>
      </div>
      {!satirlar.length && <p className="pn-alt">Henüz sorusu olan ders yok.</p>}
      <div className="pn-kay" hidden={!satirlar.length}>
      <table className="pn-tablo">
        <thead>
          <tr>
            <th scope="col">Ders</th>
            <th scope="col">Sorusu olan konu</th>
            <th scope="col">Oran</th>
            {soruSayisi && <th scope="col" className="sag">Soru</th>}
          </tr>
        </thead>
        <tbody>
          {satirlar.map((d) => {
            const dusuk = d.oran < 0.2
            const soru = soruSayisi?.[d.subject]
            return (
              <tr key={d.subject}>
                <td className="ders">
                  <SubjectName subject={d.subject} anahtar={dersAnahtar(d.subject)} className="!text-[14px]" />
                </td>
                <td className={dusuk ? 'pn-hata' : undefined}>{d.kazanim} konudan {d.kapsanan}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Meter oran={d.oran} className="w-24" yukseklik={8} />
                    <span>
                      %{Math.round(d.oran * 100)}
                    </span>
                  </div>
                </td>
                {soruSayisi && <td className="sag">{soru ?? 'bilinmiyor'}</td>}
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
    </section>
  )
}

/* ── Arka plan işleri: durum ve takılan ya da başarısız işi yeniden başlatma ── */

const IS_ADI: Record<string, string> = {
  topup: 'Soru üretimi', forge_topup: 'Soru üretimi', plan: 'Çalışma planı', roadmap: 'Çalışma planı', diagnose: 'Yanılgı analizi',
  affect: 'Motivasyon notu', compact: 'Sohbet özeti', nudge: 'Hatırlatma', closure_check: 'Yanılgı kontrolü', session: 'Çalışma oturumu', eval: 'Kalite ölçümü',
}

/** İyimser güncelleme yok: düğme dönerken kapalı kalır, gerçek durum sunucudan yeniden gelir. */
export function AjanSagligi({ veri, onYeniden }: {
  veri: AdminGorevlerYaniti
  onYeniden: (id: string) => Promise<void>
}) {
  const [soz, ton] = veri.saglik === 'iyi' ? ['yolunda', 'iyi'] : veri.saglik === 'uyari' ? ['dikkat', 'uyari'] : veri.saglik === 'kritik' ? ['sorun var', 'kotu'] : ['bilinmiyor', '']
  return (
    <section className="pn-kart">
      <div className="pn-kbas"><h2>Arka plan işleri</h2><span className={`pn-rozet ${ton}`}>{soz}</span></div>
      {veri.takilanlar.length > 0 && (
        <>
          <h3>Takılan işler</h3>
          <ul className="or-liste">
            {veri.takilanlar.slice(0, 5).map((t) => <IsSatiri key={t.id} id={t.id} tur={t.kind} soz={`${t.yasDk} dakikadır bitmedi, ${t.attempts} deneme`} onYeniden={onYeniden} />)}
          </ul>
        </>
      )}
      {veri.sonHatalar.length > 0 && (
        <>
          <h3 className="mt-5">Başarısız işler</h3>
          <ul className="or-liste">
            {veri.sonHatalar.slice(0, 5).map((t) => <IsSatiri key={t.id} id={t.id} tur={t.kind} soz={`${t.attempts} deneme, ${t.error ?? 'nedeni yazılmamış'}`} onYeniden={onYeniden} />)}
          </ul>
        </>
      )}
      {!veri.takilanlar.length && !veri.sonHatalar.length && <p className="pn-alt">Takılan ya da başarısız iş yok.</p>}
      <dl className="ka-son mt-4">
        {([['Bekleyen', veri.durum.PENDING], ['Çalışan', veri.durum.RUNNING], ['Tamamlanan', veri.durum.COMPLETED], ['Başarısız', veri.durum.FAILED]] as Array<[string, number | undefined]>).map(([ad, n]) => (
          <div key={ad}><dt>{ad}</dt><dd>{n == null ? 'gelmedi' : n.toLocaleString('tr-TR')}</dd></div>
        ))}
      </dl>
      {veri.son24Saat && <p className="pn-alt mt-3">Son 24 saatte {veri.son24Saat.olusturulan} iş açıldı, {veri.son24Saat.tamamlanan} tanesi bitti.</p>}
    </section>
  )
}

function IsSatiri({ id, tur, soz, onYeniden }: { id: string; tur: string; soz: string; onYeniden: (id: string) => Promise<void> }) {
  const [mesgul, setMesgul] = useState(false)
  const ad = IS_ADI[tur] ?? tur
  return (
    <li className="or-satir">
      <div><b>{ad}</b><span className="pn-alt">{soz}</span></div>
      <button type="button" className="pn-btn" disabled={mesgul} aria-label={`${ad}, yeniden başlat`} onClick={() => { setMesgul(true); void onYeniden(id).finally(() => setMesgul(false)) }}>
        {mesgul ? 'Başlatılıyor' : 'Yeniden başlat'}
      </button>
    </li>
  )
}

/* ── Eval trendi ────────────────────────────────────────────────────────── */

export function EvalTrendi({ trend, uyari }: { trend: EvalAnlik[]; uyari?: string | null }) {
  const { theme } = useTheme()
  const eksen = theme === 'dark' ? '#aac0b8' : '#4f6858' // --metin3 (recharts tick fill hex ister)
  const veri = trend.map((t) => ({
    tarih: new Date(t.tarih).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' }),
    sizinti: t.ai?.sizintiOrani == null ? null : Math.round(t.ai.sizintiOrani * 100),
    nnP90: t.ai?.nnP90 == null ? null : Math.round(t.ai.nnP90 * 100),
  }))
  return (
    <section className="pn-kart">
      <div className="pn-kbas"><h2>Kalite ölçümleri</h2>{trend.length > 0 && <span className="say">son {trend.length} ölçüm</span>}</div>
      {uyari && <p className="pn-uyari mb-3">{uyari}</p>}
      {veri.length < 2 ? (
        <p className="pn-alt">Grafik için en az iki ölçüm gerekiyor. {veri.length ? 'Şu an bir tane var.' : 'Henüz hiç ölçüm yok.'} Ölçümü Ayarlar ekranından başlatabilirsin.</p>
      ) : (
        <>
        <p className="pn-alt mb-3"><span className="ka-im" style={{ background: 'var(--uyari)' }} /> uzunluğundan belli olan şık <span className="ka-im ml-4" style={{ background: 'var(--data-hue)' }} /> en benzer soruya yakınlık. İkisi de düşük olmalı.</p>
        <div style={{ height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={veri} margin={{ top: 4, right: 6, bottom: 0, left: -24 }}>
              <CartesianGrid strokeDasharray="2 4" stroke={eksen} strokeOpacity={0.18} vertical={false} />
              <XAxis dataKey="tarih" tick={{ fill: eksen, fontSize: 14, fontFamily: 'Inter, sans-serif' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: eksen, fontSize: 14, fontFamily: 'Inter, sans-serif' }} axisLine={false} tickLine={false} />
              <Tooltip
                content={<KuleTooltip birimler={{
                  sizinti: 'uzunluğundan belli olan şık %',
                  nnP90: 'en benzer soruya yakınlık %',
                }} />}
              />
              {/* Sızıntı ters ölçüt (yükseliş kötü) → uyarı tonu; nnP90 → veri tonu. İkisi de tema ile döner. */}
              <Line type="monotone" dataKey="sizinti" stroke="var(--uyari)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              <Line type="monotone" dataKey="nnP90" stroke="var(--data-hue)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
        </>
      )}
    </section>
  )
}

const ondalik = (n: number, basamak: number): string =>
  (n ?? NaN).toLocaleString('tr-TR', { minimumFractionDigits: basamak, maximumFractionDigits: basamak })

export function EsikTablosu({ esikler, tabanEsik }: {
  esikler: AdminOzgunlukYaniti['esikler']
  tabanEsik: number | null
}) {
  return (
    <section className="pn-kart">
      <div className="pn-kbas"><h2>Derslere göre sınır</h2></div>
      <div className="pn-kay">
        <table className="pn-tablo">
          <thead>
            <tr><th scope="col">Ders</th><th scope="col">En fazla benzerlik</th><th scope="col" className="sag">Havuzdaki soru</th></tr>
          </thead>
          <tbody>
            {esikler.map((e) => (
              <tr key={e.subject}>
                <td className="ders"><SubjectName subject={e.subject} anahtar={dersAnahtar(e.subject)} className="!text-[15px]" /></td>
                <td>{e.esik == null ? 'gelmedi' : ondalik(e.esik, 2)}{e.taban && ', ortak sınır'}</td>
                <td className="sag">{e.havuzAdedi ?? 'gelmedi'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tabanEsik != null && <p className="pn-alt mt-3">Kendi ölçümü olmayan derslerde ortak sınır ({ondalik(tabanEsik, 2)}) kullanılır.</p>}
    </section>
  )
}
