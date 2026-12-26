import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { GIZLILIK as B } from '../lib/gizlilikBilgi'
import { donusYeri } from '../lib/yon'
import './kapi.css'
import './gizlilik.css'

/**
 * GİZLİLİK — herkese açık okuma sayfası; oturumlu da oturumsuz da açılır, kabuğun dışında durur.
 * Bölümler solda ipten sarkan tabelalarda, uzun metin ortak kâğıdın üstünde.
 *
 * ⚠️ İÇERİK SÖZLEŞMESİ: burada yalnız kodun gerçekten yaptığı yazar. Yeni bir alan toplanır, yeni
 * bir dış hizmet eklenir ya da bir silme davranışı değişirse bu metin de aynı değişiklikte güncellenir.
 * Koddan bilinemeyen bilgi `lib/gizlilikBilgi.ts`tedir.
 */
const BOLUMLER: { id: string; ad: string; baslik: string; icerik: ReactNode }[] = [
  {
    id: 'saklanan', ad: 'Neyi saklıyoruz', baslik: 'Hangi bilgilerini saklıyoruz',
    icerik: <>
      <p>Bilgilerin üç yoldan gelir: senin yazdıkların, uygulamayı kullanırken oluşanlar ve bunlardan çıkardığımız sonuçlar.</p>
      <h3>Hesabın</h3>
      <p>Kayıt olurken adını, e-postanı ve bir şifre istiyoruz. Öğrenci misin öğretmen mi, onu da seçiyorsun. İstersen alanını ve öğretmeninin verdiği sınıf kodunu ekliyorsun. Bahçede seçtiğin karakter ve günlük hedefin de hesabında durur.</p>
      <h3>Çözdüğün sorular</h3>
      <p>Her soruda hangi şıkkı seçtiğini, doğru olup olmadığını, ne kadar sürdüğünü ve ne zaman çözdüğünü kaydederiz. Bunlardan hangi konuyu ne kadar bildiğini, hangi hatayı tekrarladığını ve haftalık planını çıkarırız. Serin, puanın, rozetlerin ve ödev sonuçların da burada birikir.</p>
      <h3>Koç’la konuşmaların</h3>
      <p>Koç’a yazdıkların ve onun cevapları kaydedilir. Koç her çalışmadan sonra kısa bir özet çıkarır. Hedeflediğin bölüm gibi kalıcı şeyleri hatırlamak için ayrı bir not tutar.</p>
      <p>Bir de ruh hali notu var. Koç’a “bunaldım” gibi bir şey yazarsan, art arda çok yanlış yaparsan ya da gece geç saatte zorlanırsan yapay zekâ o gün kaygılı mı yorgun mu olduğunu tahmin eder. Koç seninle ona göre konuşur, planın da hafifleyebilir. Bu bir tahmindir, sağlık değerlendirmesi değildir.</p>
      <h3>Bahçen</h3>
      <p>Diktiğin ağaçlar, süslerin, coin’lerin ve onları nereye koyduğun saklanır.</p>
      <h3>Girişlerin</h3>
      <p>Hangi cihazdan ve tarayıcıdan girdiğini, internet adresini (IP) ve son giriş zamanını tutarız. Profilindeki cihaz listesi buradan gelir. Sunucumuz, gelen isteklerin adresini ve saatini ayrıca günlüğe yazar.</p>
    </>,
  },
  {
    id: 'neden', ad: 'Neden', baslik: 'Bunları neden kullanıyoruz',
    icerik: <>
      <p>Çözdüğün sorular sana uygun soruyu seçmek, planını kurmak ve tekrar zamanını bulmak için kullanılır. Koç’un notları, her seferinde kendini baştan anlatmayasın diye vardır. E-postanla hesabını onaylar, şifreni unutursan yenilersin. Giriş kayıtları hesabına başkası girerse fark edebilmen içindir.</p>
      <p>Sitede reklam yok, ziyaretçi izleyen bir reklam ya da ölçüm aracı da yok.</p>
      {B.hukukiSebep && <p>{B.hukukiSebep}</p>}
    </>,
  },
  {
    id: 'nereye', ad: 'Nereye gidiyor', baslik: 'Bilgilerin nereye gidiyor',
    icerik: <>
      <p>LearnUp bazı işleri başka şirketlerin hizmetleriyle yapıyor. Bilgilerinin ulaştığı yerler şunlar.</p>
      <h3>Yapay zekâ hizmetleri</h3>
      <img className="gz-koc" src="/dunya/koc/ranger-dinle.webp?v=1" alt="" loading="lazy" width={860} height={860} />
      <p>Koç bir insan değil, yapay zekâdır. Ona yazdığın mesaj OpenRouter adlı hizmete gider, o da mesajı bir yapay zekâ modeline iletir. Kullandığımız modelleri DeepSeek, NVIDIA, Google, Meta ve OpenAI geliştirdi.</p>
      <p>Mesajınla birlikte son konuşmaların, zorlandığın konular ve Koç’un senin hakkındaki notları da gider. Hatalarının sebebini bulurken ve sana soru hazırlarken de zorlandığın konular aynı yoldan iletilir.</p>
      <p>Adını ve e-postanı biz eklemeyiz. Ama sohbete kendin yazarsan mesajının içinde gider. Bu yüzden Koç’a telefonunu, adresini, sağlık bilgilerini ya da başkalarının özel bilgilerini yazma.</p>
      <h3>Supabase</h3>
      <p>Hesabın, soru kayıtların ve sohbetlerin Supabase adlı hizmette durur. Giriş işlemini de o yapar; şifren LearnUp’ta kimseye görünmez. Kayıt onayı ve şifre yenileme e-postaları da oradan başlar.</p>
      {B.ulke && <p>{B.ulke}</p>}
      <h3>Google Fonts</h3>
      <p>Sayfadaki bir yazı tipi Google’dan yüklenir. Bu sırada tarayıcın Google’a internet adresini bildirir. Google’a hesabınla ilgili bir şey göndermeyiz.</p>
    </>,
  },
  {
    id: 'kimler', ad: 'Kim görüyor', baslik: 'Seni kimler görebilir',
    icerik: <>
      <table>
        <thead><tr><td /><th scope="col">Öğretmenin</th><th scope="col">Ligdekiler</th><th scope="col">Bahçe linkin olan</th></tr></thead>
        <tbody>
          <tr><th scope="row">Adın</th><td>görür</td><td>görür</td><td>yalnız ilk adın</td></tr>
          <tr><th scope="row">Soru sonuçların</th><td>görür</td><td>yalnız haftalık puanın</td><td className="yok">görmez</td></tr>
          <tr><th scope="row">Ağaçların, süslerin</th><td className="yok">görmez</td><td className="yok">görmez</td><td>görür</td></tr>
          <tr><th scope="row">Koç sohbetlerin</th><td className="yok">görmez</td><td className="yok">görmez</td><td className="yok">görmez</td></tr>
        </tbody>
      </table>
      <h3>Öğretmenin</h3>
      <p>Bir sınıfa katılırsan öğretmenin sorularda verdiğin cevapları, ne kadar sürdüğünü, son çalıştığın günü, zorlandığın konuları ve yapay zekânın bulduğu olası kavram hatalarını görür. Sınıfa katılmak zorunda değilsin. Katılmak istersen öğretmeninin verdiği kodu kendin yazarsın, öğretmenin seni kendisi ekleyemez.</p>
      <p>Profilinden sınıftan ayrıldığında ilerlemen ona kapanır. Sana daha önce özel olarak verdiği ödevlerin puanı, adın yazmadan onun listesinde kalır.</p>
      <p>Öğretmensen adın ve varsa okulun, sınıfına katılan öğrencilere görünür.</p>
      <h3>Lig</h3>
      <p>Soru çözüp puan kazandığın hafta lige girersin. İlk ona girersen aynı ligdeki öğrenciler adını kayıtta yazdığın gibi ve haftalık puanını görür. Soyadın görünmesin istersen kayıt olurken yalnız adını yaz.</p>
      <h3>Bahçe linkin</h3>
      <p>Bahçen sen paylaşana kadar yalnız sana açıktır. Paylaşırsan linki bilen ve LearnUp’a giriş yapan herkes gezebilir. Paylaşımı kapattığında eski link çalışmaz.</p>
      <h3>LearnUp yöneticisi</h3>
      <p>Siteyi yöneten kişi, destek ve güvenlik için adını, e-postanı, sınıfını, kaç soru çözdüğünü, giriş yaptığın cihazları ve internet adresini görebilir. Bir sınıfı seçerek öğretmenin gördüğü ekranlara da girebilir.</p>
    </>,
  },
  {
    id: 'tarayici', ad: 'Tarayıcında', baslik: 'Tarayıcında ne kalıyor',
    icerik: <>
      <p>Oturumunun açık kalması için tarayıcına bir giriş anahtarı kaydederiz. Yarım kalan testin, günlük hedefin, sınav tarihin ve odak süren de tarayıcında durur. Çıkış yaptığında bunların hepsi silinir.</p>
      <p>Gece ya da gündüz görünümü, ses ayarların, seçtiğin karakter ve bahçede daha önce gördüğün kutlamalar çıkıştan sonra da o cihazda kalır. Ortak bir bilgisayar kullanıyorsan bunları tarayıcının site verilerini temizleyerek silebilirsin.</p>
    </>,
  },
  {
    id: 'silmek', ad: 'Silmek', baslik: 'Ne kadar kalıyor, nasıl siliniyor',
    icerik: <>
      <p>Hesabın açık olduğu sürece kayıtların durur; bir süre sonra kendiliğinden silinmezler. Yalnız cihaz listesindeki bir cihaz, 30 gün hiç kullanılmazsa listeden düşer.</p>
      {B.saklamaSuresi && <p>{B.saklamaSuresi}</p>}
      <h3>Bir sohbeti silersen</h3>
      <p>Mesajlar silinir. Koç’un o konuşmadan çıkardığı kısa özet ve seninle ilgili notları kalır.</p>
      <h3>Hesabını silersen</h3>
      {B.silmeTam
        ? <p>Profilindeki “Hesabımı sil” düğmesi hesabını ve sana ait bütün kayıtları siler. Bu işlem geri alınamaz.</p>
        : <>
          <p>Profilindeki “Hesabımı sil” düğmesi adını, e-postanı, girişini, verdiğin cevapları, ödev sonuçlarını, lig kaydını ve bahçeni siler. Bu işlem geri alınamaz.</p>
          <p className="gz-dikkat">Koç’la sohbetlerin, Koç’un notları ve özetleri, konu ustalığın ve planın şu an bu düğmeyle silinmiyor. Adın ve e-postan silinmiş olsa da sohbette yazdıkların olduğu gibi durur. Sohbetlerini de silmek istiyorsan hesabını kapatmadan önce Koç ekranından tek tek silmen gerekir.</p>
        </>}
      <p>Hesabın yönetici tarafından durdurulduysa bu düğme çalışmaz. Yöneticinin hesabında yaptığı değişikliklerin kaydı da silinmez; o kayıtta e-postan geçebilir.</p>
    </>,
  },
  {
    id: 'veli', ad: '18 yaş altı', baslik: '18 yaşından küçüksen',
    icerik: <>
      <p>Kayıt olurken yaşını sormuyoruz, yani kaç yaşında olduğunu bilmiyoruz. 18 yaşından küçüksen hesap açmadan önce bu sayfayı annenle, babanla ya da velinle birlikte oku.</p>
      <p>Özellikle şu üçünü konuşun: Koç’a yazdıklarının yapay zekâ hizmetlerine gitmesi, adının ligde görünmesi ve öğretmeninin sonuçlarını görmesi.</p>
      {B.veliOnayi && <p>{B.veliOnayi}</p>}
    </>,
  },
  {
    id: 'haklar', ad: 'Hakların', baslik: 'Bilgilerin üzerindeki hakların',
    icerik: <>
      <p>Kişisel Verilerin Korunması Kanunu’nun 11. maddesine göre hakkında bilgi tutulup tutulmadığını, neden tutulduğunu ve kimlere gönderildiğini sorabilirsin. Yanlış bir bilginin düzeltilmesini, silinmesini ve bunun bilgiyi alan yerlere de bildirilmesini isteyebilirsin.</p>
      <p>Yalnız otomatik bir hesapla aleyhine çıkan sonuca itiraz edebilir, bilgilerin Kanun’a aykırı kullanıldığı için zarar gördüysen bunun giderilmesini isteyebilirsin.</p>
      {B.basvuru && <>
        <h3>Nasıl başvurursun</h3>
        <p><a href={`mailto:${B.basvuru}`}>{B.basvuru}</a> adresine yaz. En geç 30 gün içinde cevap veririz. Cevabı yeterli bulmazsan ya da cevap alamazsan Kişisel Verileri Koruma Kurulu’na şikâyet edebilirsin.</p>
      </>}
      {B.sorumlu && <>
        <h3>Bilgilerinden kim sorumlu</h3>
        <p>{B.sorumlu.ad}, {B.sorumlu.adres}</p>
      </>}
      <h3>Hemen kendin yapabileceklerin</h3>
      <p>Koç ekranından sohbetlerini silebilir, bahçenden paylaşımı kapatabilirsin. Profilinden sınıftan ayrılabilir, başka cihazlardaki oturumlarını kapatabilir ya da hesabını silebilirsin.</p>
    </>,
  },
]

export function Gizlilik() {
  const { session, loading } = useAuth()
  const [acik, setAcik] = useState(BOLUMLER[0].id)
  // Oturumlu okur geldiği ekrana, ziyaretçi tanıtıma döner.
  const don = session ? donusYeri() : { yol: '/', ad: 'Ana sayfaya dön' }

  // Okunan bölümün tabelası sarıya döner: ekranın üst üçte birini son geçen başlık.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    let kare = 0
    const bak = () => {
      kare = 0
      const sonda = innerHeight + scrollY >= document.documentElement.scrollHeight - 4
      const gecen = BOLUMLER.filter((b) => (document.getElementById(b.id)?.getBoundingClientRect().top ?? Infinity) < innerHeight / 3)
      setAcik((sonda ? BOLUMLER.at(-1)! : gecen.at(-1) ?? BOLUMLER[0]).id)
    }
    const kay = () => { kare ||= requestAnimationFrame(bak) }
    bak()
    addEventListener('scroll', kay, { passive: true }); addEventListener('resize', kay)
    return () => { cancelAnimationFrame(kare); removeEventListener('scroll', kay); removeEventListener('resize', kay) }
  }, [])

  return (
    <div className="kp gz ekran">
      <nav className="kp-ust" aria-label="Site">
        <Link to="/" className="kp-marka"><img src="/ikon/ikon-192.png?v=1" alt="" />LearnUp</Link>
        {!loading && <Link className="yazi-dugme" to={don.yol}>{don.ad}</Link>}
      </nav>
      <header className="gz-ust">
        <div>
          <h1 className="b1">Bilgilerin nerede, kim görüyor?</h1>
          <p>Adını, e-postanı, çözdüğün soruları ve Koç’la yazışmalarını saklıyoruz. Koç’a yazdıkların LearnUp’ın dışındaki yapay zekâ hizmetlerine gidiyor. Öğretmenin soru sonuçlarını görür, sohbetlerini görmez.</p>
          <small>{B.sorumlu && B.basvuru && B.hukukiSebep && 'Kişisel Verilerin Korunması Kanunu kapsamındaki aydınlatma metnimiz. '}Son güncelleme {B.tarih}</small>
        </div>
        <img src="/dunya/ada/sos.webp?v=3" alt="" width={880} height={880} />
      </header>
      <div className="gz-govde">
        <nav className="gz-tabela" aria-label="Bu sayfadaki bölümler">
          {BOLUMLER.map((b) => <a key={b.id} href={`#${b.id}`} aria-current={b.id === acik ? 'true' : undefined}>{b.ad}</a>)}
        </nav>
        <main className="kagit">
          {BOLUMLER.map((b) => <section key={b.id} id={b.id} aria-labelledby={`${b.id}-b`}><h2 className="b2" id={`${b.id}-b`}>{b.baslik}</h2>{b.icerik}</section>)}
          {!loading && <Link className="dugme gz-don" to={don.yol}>{don.ad}</Link>}
        </main>
      </div>
    </div>
  )
}
