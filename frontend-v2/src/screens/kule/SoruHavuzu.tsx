import { useState } from 'react'
import { apiGet } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import { dersAnahtar } from '../../lib/format'
import type { AdminHavuzYaniti } from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { SubjectName } from '../../components/ui'
import { Sayi } from '../../components/cekirdek'
import { DersKapsamaTablosu, KaliteHistogrami, OlcumYok, ZorlukDagilimi } from '../../components/kule'
import { Bolum, HataEkrani, Masa, PanoBas, Say } from '../../components/masa'
import '../../components/pano-ekran.css'
import { SorularSekmesi, KapsamaSekmesi } from '../../components/havuz-moderasyon'

/**
 * SORU HAVUZU: üç sekme. Özet sayar, Sorular tek tek müdahale eder, Konular sorusu eksik konuları gösterir.
 * Çıkmış soru sayısı yalnız yöneticinin iç bilgisidir, hiçbir öğrenci ya da öğretmen ekranına çıkmaz.
 */
export function SoruHavuzu() {
  const [sekme, setSekme] = useState<'ozet' | 'sorular' | 'kapsama'>('ozet')
  const havuz = useAsync<AdminHavuzYaniti>(() => apiGet('/admin/havuz'), [])

  if (havuz.loading && !havuz.data) return <PanoIskeleti sutun={2} />
  if (havuz.error || !havuz.data) return <HataEkrani ne="Soru havuzu" hata={havuz.error} yenile={havuz.reload} />

  const h = havuz.data
  const { ai, osym, kapsama } = h
  const yenile = havuz.reload
  const toplam = ai?.toplam != null && osym?.toplam != null ? ai.toplam + osym.toplam : null

  // Ders başına toplam soru; iki kaynaktan biri gelmediyse sütun çizilmez (yarım toplam yanıltır).
  const soruSayilari: Record<string, number> | undefined = ai?.dersler && osym?.dersler ? {} : undefined
  if (soruSayilari) for (const d of [...osym.dersler, ...ai.dersler]) soruSayilari[d.subject] = (soruSayilari[d.subject] ?? 0) + d.count

  return (
    <Sayfa>
      <PanoBas
        baslik={toplam == null ? 'Soru havuzu' : toplam === 0 ? 'Havuz henüz boş.' : `Havuzda ${toplam.toLocaleString('tr-TR')} soru var.`}
        soz={sekme === 'ozet' ? 'Kaç soru var, ne kadar iyi, hangi konular eksik.' : sekme === 'sorular' ? 'Soruyu aç, etiketini düzelt, bozuksa havuzdan çek.' : 'Hangi konuların sorusu eksik, kaç öğrenci bekliyor.'}
        yan={ai && <span>{ai.sonUretim ? `Son üretim ${new Date(ai.sonUretim).toLocaleDateString('tr-TR')}` : 'Henüz soru üretilmedi'}</span>}
        resim="solved_100"
      />
      <Masa>
        {/* Ölçüme bakarken yanlışlıkla soru düşürülmesin diye özet ile müdahale ayrı sekmede. */}
        <div className="pn-segment mb-5" role="group" aria-label="Bölüm">
          {([['ozet', 'Özet'], ['sorular', 'Sorular'], ['kapsama', 'Konular']] as const).map(([v, etiket]) => (
            <button key={v} type="button" aria-pressed={sekme === v} onClick={() => setSekme(v)}>
              {etiket}{v === 'sorular' && (ai?.karantinada ?? 0) > 0 && ` (${ai.karantinada} karantinada)`}
            </button>
          ))}
        </div>

        {sekme === 'sorular' ? <SorularSekmesi dersler={(ai?.dersler ?? []).map((x) => x.subject)} /> : sekme === 'kapsama' ? <KapsamaSekmesi /> : (
          <>
            <div className="pn-serit">
              <div className="pn-stat">
                <div className="etiket">Çıkmış soru</div>
                <div className="deger"><Say v={osym?.toplam} /></div>
                <div className="alt">öğrenciye gösterilmez</div>
              </div>
              <div className="pn-stat">
                <div className="etiket">Üretilen soru</div>
                <div className="deger"><Say v={ai?.toplam} /></div>
                {ai?.verifiedOrani != null && <div className="alt">%{Math.round(ai.verifiedOrani * 100)} kontrolden geçti</div>}
              </div>
              <div className="pn-stat">
                <div className="etiket">Ortalama kalite</div>
                <div className="deger">
                  {ai?.ortKalite != null ? <Sayi value={ai.ortKalite} format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }} /> : <OlcumYok not={ai && ai.ortKalite === null ? 'ölçülmedi' : 'gelmedi'} />}
                </div>
                <div className="alt">5 üzerinden</div>
              </div>
              <div className="pn-stat">
                <div className="etiket">Sorusu olan konu</div>
                <div className="deger"><Say v={kapsama?.herhangiKapsanan} /></div>
                {kapsama?.kazanimToplam != null && kapsama.herhangiKapsanan != null && <div className="alt">{kapsama.kazanimToplam - kapsama.herhangiKapsanan} konuda hiç soru yok</div>}
              </div>
            </div>

            <div className="pn-iki esit">
              <Bolum ne="Kalite puanları" gerek={[ai?.kaliteHistogram]} yenile={yenile}>{() => <KaliteHistogrami veri={ai} />}</Bolum>
              <Bolum ne="Zorluk dağılımı" gerek={[ai?.zorluk]} yenile={yenile}>{() => <ZorlukDagilimi zorluk={ai.zorluk} />}</Bolum>
            </div>
            <Bolum ne="Derslerin durumu" gerek={[kapsama?.dersBazli]} yenile={yenile}>{() => <DersKapsamaTablosu satirlar={kapsama.dersBazli} soruSayisi={soruSayilari} />}</Bolum>
            <div className="pn-iki esit">
              <Bolum ne="Üretilen sorular" gerek={[ai?.dersler]} yenile={yenile}>{() => (
                <section className="pn-kart">
                  <h2 className="mb-2">Derslere göre üretilen</h2>
                  {ai.dersler.length === 0 ? <p className="pn-alt">Henüz üretilen soru yok.</p> : (
                    <dl className="ka-son">
                      {ai.dersler.map((d) => (
                        <div key={d.subject}><dt><SubjectName subject={d.subject} anahtar={dersAnahtar(d.subject)} className="!text-[15px]" /></dt><dd>{d.count} sorudan {d.verified} geçti</dd></div>
                      ))}
                    </dl>
                  )}
                  {ai.kazanimsiz > 0 && <p className="pn-uyari mt-3">{ai.kazanimsiz} soru hiçbir konuya bağlı değil, öğrenciye gösterilemiyor.</p>}
                  {ai.karantinada > 0 && <p className="pn-uyari mt-2">{ai.karantinada} soru karantinada. Bu sayılara dahil değil.</p>}
                </section>
              )}</Bolum>
              <Bolum ne="Çıkmış sorular" gerek={[osym?.yillar]} yenile={yenile}>{() => (
                <section className="pn-kart">
                  <h2 className="mb-2">Yıllara göre çıkmış</h2>
                  {osym.yillar.length === 0 ? <p className="pn-alt">Çıkmış soru yok.</p> : (
                    <dl className="ka-son">{osym.yillar.map((y) => <div key={y.year}><dt>{y.year}</dt><dd>{y.count} soru</dd></div>)}</dl>
                  )}
                </section>
              )}</Bolum>
            </div>
          </>
        )}
      </Masa>
    </Sayfa>
  )
}
