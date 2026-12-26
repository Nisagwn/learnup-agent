import { apiGet } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import type { AdminOzgunlukYaniti } from '../../lib/types.admin'
import { Sayfa, PanoIskeleti } from '../../components/RolGecidi'
import { EsikTablosu } from '../../components/kule'
import { Bolum, Gelmedi, HataEkrani, Masa, PanoBas } from '../../components/masa'
import '../../components/pano-ekran.css'

/**
 * ÖZGÜNLÜK: üretilen sorular birbirinin kopyası mı? "Ölçülmedi" ile "0 kopya" asla aynı şey gibi yazılmaz.
 */
export function OzgunlukBariyeri() {
  const oz = useAsync<AdminOzgunlukYaniti>(() => apiGet('/admin/ozgunluk'), [])

  if (oz.loading && !oz.data) return <PanoIskeleti sutun={2} />
  if (oz.error || !oz.data) return <HataEkrani ne="Özgünlük ölçümü" hata={oz.error} yenile={oz.reload} />

  const o = oz.data
  const olcum = o.snapshot
  const kopya = olcum?.nnKopya
  const olculmedi = olcum === null
  const havuzToplam = o.esikler?.reduce((s, e) => s + (e.havuzAdedi ?? 0), 0)

  return (
    <Sayfa>
      <PanoBas
        baslik={kopya == null ? (olculmedi ? 'Kopya kontrolü henüz yapılmadı.' : 'Özgünlük') : kopya === 0 ? 'Kopya soru yok.' : `${kopya} soru başka bir soruya çok benziyor.`}
        soz={kopya === 0 && havuzToplam ? `Üretilen ${havuzToplam} sorudan hiçbiri kendi dersindeki sınırı aşmıyor.` : 'Bir soru, aynı dersteki başka bir soruya çok benziyorsa havuza alınmaz.'}
        yan={olcum?.tarih && <span>Ölçüm {new Date(olcum.tarih).toLocaleDateString('tr-TR')}</span>}
        resim="solved_500"
      />
      <Masa>
        {kopya == null && (
          <section className="pn-kart">
            {olculmedi
              ? <p className="pn-uyari">Ölçüm yapılmadığı için kaç kopya olduğu bilinmiyor. Bu, kopya yok demek değil. Ölçümü Ayarlar ekranından başlatabilirsin.</p>
              : <Gelmedi ne="Son ölçüm" yenile={oz.reload} />}
          </section>
        )}
        <div className="pn-iki">
          <Bolum ne="Derslerin sınırları" gerek={[o.esikler]} yenile={oz.reload}>{() => <EsikTablosu esikler={o.esikler} tabanEsik={o.tabanEsik} />}</Bolum>
          <div>
            <section className="pn-kart">
              <h2 className="mb-2">Üretimde elenenler</h2>
              {o.engel ? (
                <dl className="ka-son">
                  <div><dt>Son 7 gün</dt><dd>{o.engel.son7GunElenen} soru</dd></div>
                  <div><dt>Son 30 gün</dt><dd>{o.engel.son30GunElenen} soru</dd></div>
                </dl>
              ) : o.engel === null ? <p className="pn-alt">Kaç sorunun elendiği henüz sayılmıyor.</p> : <Gelmedi ne="Elenen soru sayısı" yenile={oz.reload} />}
            </section>
            <section className="pn-kart">
              <h2 className="mb-2">Nasıl ölçülüyor?</h2>
              <ul className="oz-yontem">
                <li>Sorular kelime kelime değil, birkaç harflik parçalarla karşılaştırılır. Türkçede ek değişse de benzerlik yakalanır.</li>
                <li>Sayılar yok sayılır. Yalnız sayısı değişen soru yine kopya sayılır.</li>
                <li>"Aşağıdakilerden hangisi" gibi kalıplar çıkarılır.</li>
                <li>Sınırı aşan soru düzeltilmez, doğrudan elenir.</li>
              </ul>
            </section>
          </div>
        </div>
      </Masa>
    </Sayfa>
  )
}
