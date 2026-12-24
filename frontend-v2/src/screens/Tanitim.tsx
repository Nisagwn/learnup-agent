import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AgacSahnesi } from '../components/AgacSahnesi'
import './kapi.css'

/**
 * Tanıtım — kimliksiz kök `/`. Her bant ürünün bir ekranının renginde ve onun görseliyle.
 *
 * İçerik sözleşmesi (EKRAN-HARITASI §0): uydurma sosyal kanıt YOK (kullanıcı sayısı, yorum,
 * istatistik eklenmez); çıkmış soru YAYINI vaadi YOK (telif kararı 2026-07-22); "ÖSYM
 * formatına en yakın" yalnız BİÇİM iddiasıdır, resmî bağ iması taşımaz. Örnek soru bize aittir.
 *
 * Chunk disiplini: yalnız react + react-router (three/katex/framer-motion ÇEKMEZ).
 */
export function Tanitim() {
  return (
    <div className="kp">
      <nav className="kp-nav">
        <span className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</span>
        <a href="#dene">Bir soru dene</a>
        <a href="#ogretmen">Öğretmenler</a>
        <i />
        <Link to="/giris">Giriş yap</Link>
      </nav>

      <header className="kp-bas">
        <AgacSahnesi />
        <div>
          <h1>ÖSYM formatına en yakın sorular.</h1>
          <p>Şık düzeni, çeldirici mantığı ve zorluk dengesi gerçek sınav gibi kurulur. Sıradaki soru hep senin zayıf konundan gelir.</p>
          <Link className="kp-dugme" to="/giris?sekme=kayit">Ücretsiz başla</Link>
        </div>
      </header>

      <OrnekSoru />

      <section className="kp-bant konu">
        <div>
          <h2>Her ders bir ada.</h2>
          <p>Konusunu çözdükçe adan yeşerir: önce filiz, sonra fidan, sonra ağaç. TYT ve AYT’nin bütün konuları haritada.</p>
        </div>
        <div className="kp-adalar" aria-hidden>
          {['mat', 'cog', 'kim', 'tar', 'bio', 'trk'].map((a) => <img key={a} src={`/dunya/ada/${a}.webp?v=1`} alt="" loading="lazy" />)}
        </div>
      </section>

      <section className="kp-bant plan">
        <div>
          <h2>Sınava giden yolun yedi günü hazır.</h2>
          <p>Zayıf konun, tekrar zamanı gelen soruların ve yeni konular günlere bölünür. Sen çözdükçe plan yenilenir.</p>
        </div>
        <div className="kp-yol" aria-hidden>
          {[0, 1, 2, 2].map((g, i) => <img key={i} src={`/dunya/ada/g${g}.webp?v=1`} alt="" loading="lazy" />)}
          <img src="/dunya/ada/sinav.webp?v=1" alt="" loading="lazy" />
        </div>
      </section>

      <section className="kp-bant koc">
        <img src="/dunya/koc/mage-anlat.webp?v=1" alt="" loading="lazy" />
        <div>
          <h2>Takıldığında Koç yanında.</h2>
          <p>Çalışmalarını gören bir yapay zekâ rehberi. Yanlışının nedenini anlatır, sana soru hazırlar, bugün neye bakacağını söyler.</p>
        </div>
      </section>

      <section className="kp-bant raf">
        <div>
          <h2>Emeğin rafta birikir.</h2>
          <p>Çalıştığın her gün serin uzar. Rozetler kazanır, haftalık ligde yarışır, kendi üç boyutlu bahçeni büyütürsün.</p>
        </div>
        <div className="kp-raf" aria-hidden>
          {['streak_7', 'solved_100', 'mastery_80', 'level_8', 'bloom_80'].map((r) => <img key={r} src={`/dunya/raf/${r}.webp?v=1`} alt="" loading="lazy" />)}
        </div>
      </section>

      <section className="kp-bant ogretmen" id="ogretmen">
        <h2>Öğretmenler için</h2>
        <p>Sınıf kodunu öğrencilerine ver, sınıfın kendiliğinden kurulsun.</p>
        <dl>
          <div><dt>Sınıf panosu</dt><dd>Kim çalışıyor, kim geride kalıyor, bir bakışta gör.</dd></div>
          <div><dt>Konu haritası</dt><dd>Sınıfın hangi konuda zorlandığını konu konu izle.</dd></div>
          <div><dt>Öğrenci analizi</dt><dd>Yanlışların altındaki kavram yanılgısına kadar in.</dd></div>
          <div><dt>Ödev atölyesi</dt><dd>Konuyu seç, soruları derle, sınıfa ya da tek öğrenciye gönder.</dd></div>
        </dl>
        <Link className="kp-dugme" to="/giris?sekme=kayit">Öğretmen hesabı aç</Link>
      </section>

      <footer className="kp-son">
        <AgacSahnesi />
        <div>
          <h2>İlk tohumu bugün dik.</h2>
          <Link className="kp-dugme" to="/giris?sekme=kayit">Ücretsiz başla</Link>
          <p>LearnUp, 2026</p>
        </div>
      </footer>
    </div>
  )
}

const SIKLAR = [['A', '16'], ['B', '32'], ['C', '64'], ['D', '128'], ['E', '256']] as const

/** Ziyaretçinin gerçekten çözebildiği örnek; ürünün soru ekranıyla aynı dil. Sonuç bir yere yazılmaz. */
function OrnekSoru() {
  const [sec, setSec] = useState<string | null>(null)
  return (
    <section className="kp-soru" id="dene">
      <p>Bir tane dene</p>
      <h2><span className="kesir"><span>2<sup>8</sup> · 2<sup>7</sup></span><span>2<sup>9</sup></span></span> işleminin sonucu kaçtır?</h2>
      <div>
        {SIKLAR.map(([L, v]) => (
          <button key={L} type="button" disabled={!!sec} className={sec ? (L === 'C' ? 'dogru' : L === sec ? 'yanlis' : undefined) : undefined} onClick={() => setSec(L)}>
            <b>{L}</b>{v}{sec && L === 'C' ? <em>{sec === 'C' ? 'Doğru' : 'Doğru cevap'}</em> : sec === L && <em>Senin cevabın</em>}
          </button>
        ))}
      </div>
      <div className="cozum" role="status">
        {sec && (
          <>
            <p>{sec === 'C' ? 'Doğru. ' : 'Bu sefer olmadı. '}Tabanlar aynı: çarpmada üsler toplanır, bölmede çıkarılır. 8 + 7 − 9 = 6 ve 2<sup>6</sup> = 64.</p>
            <Link className="kp-dugme" to="/giris?sekme=kayit">Devamını çöz</Link>
          </>
        )}
      </div>
    </section>
  )
}

export default Tanitim
