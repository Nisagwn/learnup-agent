import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AgacSahnesi } from '../components/AgacSahnesi'
import './kapi.css'
import './tanitim.css'

/**
 * Tanıtım: kimliksiz kök `/`. Ziyaretçi okumaz, dener: soruyu çözdükçe ada yeşerir, bahçenin ilk
 * gününü son hâline sürükler, kaydırdıkça bahçede yürür ve bir günü sabahtan geceye yaşar.
 * Zemin sitenin ortak bahçesidir (Zemin.tsx); sayfa kendi göğünü boyamaz, yalnız bahçeyi kaydırır.
 *
 * İçerik sözleşmesi (EKRAN-HARITASI §0): uydurma sosyal kanıt YOK (kullanıcı sayısı, yorum,
 * istatistik eklenmez); çıkmış soru YAYINI vaadi YOK (telif kararı 2026-07-22); "ÖSYM
 * formatına en yakın" yalnız BİÇİM iddiasıdır. Sorular bize aittir, örnek veriye "örnek" denir.
 *
 * Chunk disiplini: yalnız react + react-router (three/katex/framer-motion ÇEKMEZ).
 */
const KAYIT = '/giris?sekme=kayit'

/** Ortak zemine söz geçirir: `yol` bahçede ne kadar yüründüğü, `gece` akşamın ne kadar indiği (0 ile 1 arası). */
const zemineYaz = (ad: '--yol' | '--gece', deger: number | null) => {
  const i = document.querySelector<HTMLElement>('.zemin i')
  if (deger == null) i?.style.removeProperty(ad)
  else i?.style.setProperty(ad, deger.toFixed(4))
}

export function Tanitim() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const bak = () => zemineYaz('--yol', scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))
    bak()
    addEventListener('scroll', bak, { passive: true })
    return () => { removeEventListener('scroll', bak); zemineYaz('--yol', null) }
  }, [])
  return (
    <div className="kp tn ekran">
      <nav className="kp-ust tn-nav" aria-label="Site">
        <span className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</span>
        <a href="#bahce">Bahçe</a>
        <a href="#gun">Bir gün</a>
        <a href="#ogretmen">Öğretmenler</a>
        <i />
        <Link to="/giris">Giriş yap</Link>
        <Link className="dugme az" to={KAYIT}>Ücretsiz başla</Link>
      </nav>
      <main>
        <Deneme />
        <Bahce />
        <Gun />
        <Sinif />
      </main>
      <footer className="tn-son">
        <AgacSahnesi />
        <div>
          <h2 className="b2">İlk tohumu bugün dik.</h2>
          <p>Hesap açmak bir dakika sürer. Tanışma sınavı on soru.</p>
          <Link className="dugme" to={KAYIT}>Ücretsiz başla</Link>
          <small>LearnUp, 2026 <Link className="yazi-dugme" to="/giris">Giriş yap</Link> <Link className="yazi-dugme" to="/gizlilik">Gizlilik</Link></small>
        </div>
      </footer>
    </div>
  )
}

/* ═══ 1. DENEME: üç soru, dört evreli ada ════════════════════════════════════ */

interface Ornek { ders: string; soru: ReactNode; siklar: ReactNode[]; dogru: number; cozum: ReactNode }
const SORULAR: Ornek[] = [
  {
    ders: 'Matematik',
    soru: <><span className="kesir"><span>2<sup>8</sup> · 2<sup>7</sup></span><span>2<sup>9</sup></span></span> işleminin sonucu kaçtır?</>,
    siklar: ['16', '32', '64', '128', '256'], dogru: 2,
    cozum: <>Tabanlar aynı: çarpmada üsler toplanır, bölmede çıkarılır. 8 + 7 − 9 = 6 ve 2<sup>6</sup> = 64.</>,
  },
  {
    ders: 'Türkçe',
    soru: '“Bizi kapıda soğuk bir yüzle karşıladı.” cümlesinde “soğuk” hangi anlamda kullanılmıştır?',
    siklar: ['Gerçek', 'Mecaz', 'Terim', 'Yansıma', 'Eş anlam'], dogru: 1,
    cozum: 'Yüzün ısısından değil, sevgi göstermeyen bir tavırdan söz ediliyor. Sözcük gerçek anlamından çıkmış, mecaz olmuş.',
  },
  {
    ders: 'Biyoloji',
    soru: 'Bir hücrede protein sentezinin yapıldığı yapı hangisidir?',
    siklar: ['Lizozom', 'Koful', 'Sentrozom', 'Ribozom', 'Golgi'], dogru: 3,
    cozum: 'Protein ribozomda üretilir. Golgi üretileni paketler, lizozom hücre içi sindirimi yapar.',
  },
]
const EVRELER = ['Boş bir ada', 'Filiz çıktı', 'Fidan oldu', 'Ağacın büyüdü']

function Deneme() {
  const [no, setNo] = useState(0)
  const [yanlis, setYanlis] = useState<number[]>([])
  const [bildi, setBildi] = useState(false)
  const bitti = no >= SORULAR.length
  const evre = bitti ? 3 : no + (bildi ? 1 : 0)
  const s = SORULAR[no]
  const sec = (i: number) => { if (i === s.dogru) setBildi(true); else setYanlis((y) => [...y, i]) }
  const sonraki = () => {
    setNo(no + 1); setBildi(false); setYanlis([])
    if (no === SORULAR.length - 1) scrollTo({ top: 0 }) // küçük ekranda büyüyen ada görünür kalsın
  }

  return (
    <section className="tn-bas">
      <div className="tn-soz">
        <h1 className="b1">Soru çöz, dünyan yeşersin.</h1>
        <p>ÖSYM formatına en yakın sorularla YKS’ye hazırlan. Üç soru dene, adaya ne olduğuna bak.</p>
        {bitti ? (
          <div className="tn-soru" role="status">
            <h2 className="b2">Üç soruda boş ada böyle değişti.</h2>
            <p>TYT ve AYT’nin her ünitesi böyle bir ağaç olur. Kendi bahçeni şimdi başlat.</p>
            <Link className="dugme" to={KAYIT}>Bahçemi başlat</Link>
          </div>
        ) : (
          <div className="tn-soru" key={no}>
            <span className="yer">{s.ders}, {no + 1}. soru</span>
            <h2>{s.soru}</h2>
            <div className="siklar">
              {s.siklar.map((v, i) => {
                const y = yanlis.includes(i), d = bildi && i === s.dogru
                return (
                  <button key={i} type="button" disabled={bildi || y} className={d ? 'dogru' : y ? 'yanlis' : undefined} onClick={() => sec(i)}>
                    <b>{'ABCDE'[i]}</b>{v}
                  </button>
                )
              })}
            </div>
            <div className="cozum" role="status">
              {bildi ? <><p>{s.cozum}</p><button type="button" className="dugme" onClick={sonraki}>{no === SORULAR.length - 1 ? 'Adama bak' : 'Sıradaki soru'}</button></>
                : yanlis.length > 0 && <p>Bu değil. Bir daha dene, ada seni bekliyor.</p>}
            </div>
          </div>
        )}
      </div>
      <figure className="tn-ada">
        <div>
          {[0, 1, 2, 3].map((e) => <img key={e} src={`/dunya/tanitim/ada${e}.webp?v=1`} alt="" className={e === evre ? 'var' : undefined} />)}
          {evre > 0 && <span className="tn-savrul" key={evre} aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>}
        </div>
        <figcaption aria-live="polite">{EVRELER[evre]}</figcaption>
      </figure>
    </section>
  )
}

/* ═══ 2. BAHÇE: ilk gün ile son hâli arasında sürgü ══════════════════════════ */

function Bahce() {
  const [v, setV] = useState(50)
  const kutu = useRef<HTMLElement>(null)
  // İlk görüldüğünde sürgü bir kez kendiliğinden kayar: sürüklenebildiği anlaşılsın.
  useEffect(() => {
    const el = kutu.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    let kare = 0
    const g = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      g.disconnect()
      const bas = performance.now()
      const adim = (t: number) => {
        const o = Math.min(1, (t - bas) / 2200)
        setV(88 - 46 * (1 - Math.pow(1 - o, 3)))
        if (o < 1) kare = requestAnimationFrame(adim)
      }
      kare = requestAnimationFrame(adim)
    }, { threshold: 0.45 })
    g.observe(el)
    const dur = () => cancelAnimationFrame(kare)
    el.addEventListener('pointerdown', dur)
    return () => { g.disconnect(); dur(); el.removeEventListener('pointerdown', dur) }
  }, [])
  const resim = (ad: string) => (
    <picture>
      <source media="(max-width: 760px)" srcSet={`/dunya/tanitim/bahce-${ad}-dar.webp?v=1`} />
      <img src={`/dunya/tanitim/bahce-${ad}.webp?v=1`} alt="" loading="lazy" draggable={false} />
    </picture>
  )
  return (
    <section className="tn-bahce" id="bahce" ref={kutu} style={{ '--v': `${v}%` } as CSSProperties}>
      <div className="ust">
        <h2 className="b2">Bu bahçe senin çözdüğün sorulardan.</h2>
        <p>İçinde gezdiğin üç boyutlu bir oyun. Her ünitenin bir ağacı var; bilgin arttıkça uzar, tekrarı geciktirirsen susar.</p>
      </div>
      <div className="sahne">
        {resim('son')}
        <div className="once">{resim('ilk')}</div>
        <span className="cizgi" aria-hidden><i /></span>
        <span className="et sol" style={{ opacity: v > 16 ? 1 : 0 }}>İlk gün</span>
        <span className="et sag" style={{ opacity: v < 84 ? 1 : 0 }}>Bütün üniteler dikilince</span>
        <input type="range" min={2} max={98} value={v} onChange={(e) => setV(+e.target.value)} aria-label="Bahçenin ilk günü ile son hâli arasında kaydır" />
      </div>
    </section>
  )
}

/* ═══ 3. BİR GÜN: kaydırdıkça sabahtan geceye ════════════════════════════════ */

const BOLUMLER: { ad: string; baslik: string; soz: string }[] = [
  { ad: 'Sabah', baslik: 'Sabah, planın hazır.', soz: 'Zayıf konun, tekrar zamanı gelen soruların ve yeni konular yedi güne bölünür. Bir güne dokun.' },
  { ad: 'Öğlen', baslik: 'Öğlen, sıradaki adaya geç.', soz: 'Her ders bir ada, her konu o adada bir yer. TYT ve AYT’nin bütün konuları haritada.' },
  { ad: 'Akşam', baslik: 'Akşam, Koç yanında.', soz: 'Çalışmalarını gören bir yapay zekâ rehberi. Bir şey sor.' },
  { ad: 'Gece', baslik: 'Gece, bildiklerin parlar.', soz: 'Çözdüğün her konu bir yıldız olur. Sönük kalanlar yarın çalışacakların. Birini yak.' },
]

function Gun() {
  const kok = useRef<HTMLElement>(null)
  const [i, setI] = useState(0)
  useEffect(() => {
    const el = kok.current
    if (!el) return
    const anlar = [...el.querySelectorAll<HTMLElement>('.an')], azalt = matchMedia('(prefers-reduced-motion: reduce)').matches
    let kare = 0, p = -1, once = 0
    const hedef = () => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))) }
    const ciz = () => {
      zemineYaz('--gece', Math.min(1, Math.max(0, (p - 0.56) * 5)))
      anlar.forEach((a, n) => {
        // Bölümün ortasından uzaklık; ilk bölüm başta, son bölüm sonda sabit durur.
        let d = p * 4 - n - 0.5
        if ((n === 0 && d < 0) || (n === 3 && d > 0)) d = 0
        const o = Math.min(1, Math.max(0, (0.52 - Math.abs(d)) / 0.12))
        a.style.setProperty('--o', o.toFixed(3))
        a.style.setProperty('--y', Math.min(1, Math.max(0, (0.47 - Math.abs(d)) / 0.1)).toFixed(3)) // yazılar üst üste binmez
        a.style.setProperty('--d', (azalt ? 0 : Math.sign(d) * Math.max(0, Math.abs(d) - 0.3)).toFixed(4))
        a.style.visibility = o ? 'visible' : 'hidden'
      })
      setI(Math.min(3, Math.floor(p * 4)))
    }
    // Tekerlek basamak basamak kaydırır; sahne hedefe yumuşayarak yetişir.
    const adim = (t: number) => {
      const h = hedef(), fark = h - p
      const oran = p < 0 || azalt ? 1 : 1 - Math.exp(-(Math.min(50, t - once) || 16) / 95)
      once = t
      p = Math.abs(fark) < 0.0004 ? h : p + fark * oran
      ciz()
      kare = p === h ? 0 : requestAnimationFrame(adim)
    }
    const kay = () => { if (!kare) { once = performance.now(); kare = requestAnimationFrame(adim) } }
    kay()
    addEventListener('scroll', kay, { passive: true }); addEventListener('resize', kay)
    return () => { cancelAnimationFrame(kare); removeEventListener('scroll', kay); removeEventListener('resize', kay); zemineYaz('--gece', null) }
  }, [])
  const git = (n: number) => {
    const el = kok.current
    if (el) scrollTo({ top: scrollY + el.getBoundingClientRect().top + (el.offsetHeight - innerHeight) * (n + 0.5) / 4 })
  }
  const SAHNE = [<Plan key="p" />, <Adalar key="a" />, <Koc key="k" />, <Yildizlar key="y" />]
  return (
    <section className="tn-gun" id="gun" ref={kok} aria-label="LearnUp ile bir gün">
      <div className="kalan">
        <div className="saatler" role="group" aria-label="Günün saati">
          {BOLUMLER.map((b, n) => <button key={b.ad} type="button" aria-current={n === i ? 'step' : undefined} onClick={() => git(n)}>{b.ad}</button>)}
        </div>
        {BOLUMLER.map((b, n) => (
          <div key={b.ad} className="an" inert={n !== i}>
            <div className="soz"><h2 className="b2">{b.baslik}</h2><p>{b.soz}</p></div>
            <div className="gor">{SAHNE[n]}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

const HAFTA: [string, string, string][] = [
  ['Pazartesi', 'Üslü sayılar', 'zayıf konun'], ['Salı', 'Paragrafta ana düşünce', 'yeni konu'], ['Çarşamba', 'Mol kavramı', 'zayıf konun'],
  ['Perşembe', 'Olasılık', 'yeni konu'], ['Cuma', 'Hücre', 'tekrar'], ['Cumartesi', 'Kaldırma kuvveti', 'zayıf konun'], ['Pazar', 'Dinlen', 'yalnız kısa tekrar'],
]
function Plan() {
  const [g, setG] = useState(0)
  return (
    <div className="tn-plan">
      <ol>
        {HAFTA.map(([gun], n) => (
          <li key={gun}><button type="button" aria-pressed={n === g} onClick={() => setG(n)}><img src={`/dunya/ada/g${n === g ? 1 : 2}.webp?v=1`} alt="" loading="lazy" /><span>{gun}</span></button></li>
        ))}
      </ol>
      <p role="status"><strong>{HAFTA[g][1]}</strong>{HAFTA[g][0]}, {HAFTA[g][2]}</p>
    </div>
  )
}

/** Konu sayıları konu sözlüğünden (migration 0032, TYT + AYT). */
const DERSLER: [string, string, number, string][] = [
  ['mat', 'Matematik', 193, 'Sayı kümelerinden integrale'], ['trk', 'Türkçe', 45, 'Sözcükte anlamdan yazım kurallarına'],
  ['fiz', 'Fizik', 80, 'Kuvvetten modern fiziğe'], ['kim', 'Kimya', 71, 'Atomdan organik kimyaya'],
  ['bio', 'Biyoloji', 61, 'Hücreden ekosisteme'], ['cog', 'Coğrafya', 98, 'İklimden küresel ticarete'],
]
function Adalar() {
  const [d, setD] = useState(0)
  const [dosya, ad, konu, soz] = DERSLER[d]
  return (
    <div className="tn-adalar">
      <figure key={dosya}><img src={`/dunya/ada/${dosya}.webp?v=3`} alt="" /><figcaption role="status"><strong>{ad}</strong>{konu} konu. {soz}.</figcaption></figure>
      <ul>{DERSLER.map(([f, a], n) => n !== d && <li key={f}><button type="button" onClick={() => setD(n)} aria-label={`${a} adasına geç`}><img src={`/dunya/ada/${f}.webp?v=3`} alt="" /><span>{a}</span></button></li>)}</ul>
    </div>
  )
}

const KISILER: [string, string][] = [['farmer', 'Çiftçi'], ['sailor', 'Denizci'], ['ranger', 'Korucu'], ['mage', 'Büyücü'], ['knight', 'Şövalye'], ['rogue', 'Gezgin'], ['barbarian', 'Barbar']]
const KONUSMA: [string, string][] = [
  ['Üslü sayılarda hep takılıyorum.', 'Yanlışlarına baktım: tabanları farklıyken üsleri topluyorsun. Önce tabanları eşitle. İstersen bununla ilgili beş soru hazırlayayım.'],
  ['Bugün ne çalışayım?', 'Dün mol kavramında iki soruda durdun, oradan başla. Sonra on dakika paragraf çöz, tekrar zamanı geldi.'],
  ['Moralim bozuk.', 'Olur böyle günler. Bugün yeni konu açma. Bildiğin bir konudan üç soru çöz, gerisi yarına kalsın.'],
]
function Koc() {
  const [kim, setKim] = useState(0)
  const [q, setQ] = useState(0)
  return (
    <div className="tn-koc">
      <div className="kisi">
        <img key={kim} src={`/dunya/koc/${KISILER[kim][0]}-anlat.webp?v=1`} alt="" loading="lazy" />
        <div role="group" aria-label="Koçun görünüşü">{KISILER.map(([k, a], n) => <button key={k} type="button" aria-pressed={n === kim} aria-label={a} onClick={() => setKim(n)}><img src={`/bahce-oyun/arayuz/kisi_${k}.webp`} alt="" loading="lazy" /></button>)}</div>
      </div>
      <div className="konus">
        <blockquote key={q} role="status">{KONUSMA[q][1]}</blockquote>
        {KONUSMA.map(([s], n) => <button key={s} type="button" aria-pressed={n === q} onClick={() => setQ(n)}>{s}</button>)}
        <small>Örnek konuşma</small>
      </div>
    </div>
  )
}

const YILDIZ: [string, number, number, boolean][] = [
  ['Üslü sayılar', 14, 62, true], ['Köklü sayılar', 27, 34, true], ['Mutlak değer', 41, 52, false], ['Denklemler', 55, 24, true],
  ['Fonksiyonlar', 66, 48, false], ['Olasılık', 80, 30, true], ['Türev', 88, 66, false],
]
function Yildizlar() {
  const [yanan, setYanan] = useState(() => YILDIZ.map((y) => y[3]))
  const kalan = yanan.filter((y) => !y).length
  return (
    <div className="tn-yildiz">
      <svg viewBox="0 0 100 80" preserveAspectRatio="none" aria-hidden><polyline points={YILDIZ.map(([, x, y]) => `${x},${y * 0.8}`).join(' ')} vectorEffect="non-scaling-stroke" /></svg>
      {YILDIZ.map(([ad, x, y], n) => (
        <button key={ad} type="button" aria-pressed={yanan[n]} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => setYanan((l) => l.map((v, k) => (k === n ? !v : v)))}>
          <svg viewBox="-12 -12 24 24" aria-hidden><path d="M0-11Q1.6-1.6 11 0 1.6 1.6 0 11-1.6 1.6-11 0-1.6-1.6 0-11Z" /></svg><span>{ad}</span>
        </button>
      ))}
      <p role="status">{kalan ? `${kalan} yıldız sönük.` : 'Gökyüzün pırıl pırıl.'}</p>
    </div>
  )
}

/* ═══ 4. ÖĞRETMEN: örnek sınıf ═══════════════════════════════════════════════ */

const SINIF: [string, string, number, string][] = [
  ['Elif', 'dev_agac', 92, 'Bu hafta 64 soru çözdü. Takıldığı konu yok.'], ['Mert', 'akca_agac', 58, 'Limitte aynı hatayı üç kez yaptı: soldan yaklaşımı atlıyor.'],
  ['Zeynep', 'sogut', 76, 'Paragrafta hızlandı. Ortalaması iki haftadır yükseliyor.'], ['Can', '', 16, 'Altı gündür girmedi. Kısa bir ödevle geri çağırabilirsin.'],
  ['Ada', 'burgu', 84, 'Olasılıkta sınıfın en iyisi.'], ['Emre', 'mavi_cam', 44, 'Mol kavramında birim çevirirken karıştırıyor.'],
]
function Sinif() {
  const [k, setK] = useState(1)
  return (
    <section className="tn-sinif" id="ogretmen">
      <div className="soz">
        <h2 className="b2">Öğretmensen sınıfını bir bakışta gör.</h2>
        <p>Sınıf kodunu ver, öğrencilerin katılsın. Kim ilerliyor, kim nerede takılıyor, hepsi bu sırada. Konuyu seçip ödevi buradan gönderirsin.</p>
        <Link className="dugme" to={KAYIT}>Öğretmen hesabı aç</Link>
      </div>
      <div className="sira">
        <ul>
          {SINIF.map(([ad, tur, boy], n) => (
            <li key={ad}><button type="button" aria-pressed={n === k} onClick={() => setK(n)}><span><img src={`/bahce-oyun/arayuz/${tur ? `agac_${tur}` : 'filiz'}.webp`} alt="" loading="lazy" style={{ height: `${boy}%` }} /></span>{ad}</button></li>
          ))}
        </ul>
        <p role="status"><strong>{SINIF[k][0]}</strong>{SINIF[k][3]}</p>
        <small>Örnek sınıf</small>
      </div>
    </section>
  )
}
