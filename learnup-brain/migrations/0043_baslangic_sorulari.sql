-- =============================================================================
-- 0043: BAŞLANGIÇ SORU SETİ (93 özgün soru, 31 konu, 9 TYT dersi)
--
-- NEDEN: çıkmış ÖSYM soruları öğrenciye gösterilmiyor (telif kararı 2026-07-22) ve özgün
-- havuz boş kurulunca ürünün hiçbir akışı çalışmıyor: tanışma sınavı "soru yok" ile bitiyor,
-- Bugün'ün planı çizilmiyor, coin kazanılamadığı için bahçe kilitli kalıyor.
-- `kazanim_konu`da karşılığı olmayan kazanımlar da eşlenir: bahçe adacıkları bundan türer.
--
-- KAYNAK: data/baslangic-sorulari.json. Sorular elle yazıldı, çıkmış sorudan alınmadı.
-- Üretim hattının bağımsız denetçisinden GEÇMEDİ; düzeltilecek soru yönetimden karantinaya
-- alınabilir. Idempotent: aynı metin ikinci kez yazılmaz, var olan eşlemeye dokunulmaz.
-- GERİ ALMA: delete from yks_ai_questions where content_hash in (md5(<soru metni>)...);
-- =============================================================================
set search_path to public, extensions;

begin;

create temporary table t_soru on commit drop as
select * from jsonb_to_recordset($soru$
  [
  {
  "ders": "Matematik",
  "konu": "Üslü Sayılarda Çarpma ve Bölme İşlemi",
  "kazanim": "MAT.9.1.1",
  "soru": "$\\dfrac{3^{7}\\cdot 3^{4}}{3^{8}}$ işleminin sonucu kaçtır?",
  "siklar": {
  "A": "3",
  "B": "9",
  "C": "27",
  "D": "81",
  "E": "243"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Tabanlar aynı: çarpmada üsler toplanır, bölmede çıkarılır. $7+4-8=3$ olduğundan sonuç $3^{3}=27$ olur."
  },
  {
  "ders": "Matematik",
  "konu": "Üslü Sayılarda Çarpma ve Bölme İşlemi",
  "kazanim": "MAT.9.1.1",
  "soru": "$4^{5}+4^{5}+4^{5}+4^{5}$ toplamı aşağıdakilerden hangisine eşittir?",
  "siklar": {
  "A": "$4^{6}$",
  "B": "$4^{20}$",
  "C": "$16^{5}$",
  "D": "$2^{10}$",
  "E": "$8^{5}$"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "Dört tane $4^{5}$ toplanıyor: $4\\cdot 4^{5}=4^{1+5}=4^{6}$. Üsleri toplamak yalnız çarpmada geçerlidir, $4^{20}$ bu yüzden yanlıştır."
  },
  {
  "ders": "Matematik",
  "konu": "Üslü Sayılarda Çarpma ve Bölme İşlemi",
  "kazanim": "MAT.9.1.1",
  "soru": "$2^{x}=5$ olduğuna göre $8^{x}$ kaçtır?",
  "siklar": {
  "A": "15",
  "B": "25",
  "C": "40",
  "D": "75",
  "E": "125"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "$8=2^{3}$ olduğundan $8^{x}=(2^{3})^{x}=(2^{x})^{3}=5^{3}=125$ bulunur."
  },
  {
  "ders": "Matematik",
  "konu": "En Büyük Ortak Bölen ve En Küçük Ortak Kat",
  "kazanim": "MAT.10.3.2",
  "soru": "48 ve 72 sayılarının en büyük ortak böleni kaçtır?",
  "siklar": {
  "A": "6",
  "B": "8",
  "C": "12",
  "D": "24",
  "E": "36"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "$48=2^{4}\\cdot 3$ ve $72=2^{3}\\cdot 3^{2}$. Ortak asalların küçük üsleri alınır: $2^{3}\\cdot 3=24$."
  },
  {
  "ders": "Matematik",
  "konu": "En Büyük Ortak Bölen ve En Küçük Ortak Kat",
  "kazanim": "MAT.10.3.2",
  "soru": "Boyları 60 cm ve 84 cm olan iki çubuk, hiç parça artmayacak biçimde eşit uzunlukta parçalara ayrılacaktır. Parçalar olabildiğince uzun olacağına göre toplam kaç parça elde edilir?",
  "siklar": {
  "A": "10",
  "B": "12",
  "C": "14",
  "D": "16",
  "E": "24"
  },
  "dogru": "B",
  "zorluk": "orta",
  "cozum": "En uzun parça 60 ile 84’ün en büyük ortak bölenidir: 12 cm. $60:12=5$ ve $84:12=7$ parça çıkar, toplam 12 parça olur."
  },
  {
  "ders": "Matematik",
  "konu": "En Büyük Ortak Bölen ve En Küçük Ortak Kat",
  "kazanim": "MAT.10.3.2",
  "soru": "İki otobüs aynı duraktan 12 ve 18 dakikada bir geçmektedir. Saat 09.00’da birlikte geçtiklerine göre durakta bir sonraki karşılaşmaları saat kaçtadır?",
  "siklar": {
  "A": "09.30",
  "B": "09.36",
  "C": "09.54",
  "D": "10.12",
  "E": "12.36"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "12 ile 18’in en küçük ortak katı 36’dır. 36 dakika sonra, 09.36’da yeniden birlikte geçerler."
  },
  {
  "ders": "Matematik",
  "konu": "Bölünebilme Kuralları",
  "kazanim": "MAT.10.3.3",
  "soru": "Dört basamaklı $5a34$ sayısı 3 ile tam bölünebildiğine göre $a$ yerine yazılabilecek rakamların toplamı kaçtır?",
  "siklar": {
  "A": "6",
  "B": "9",
  "C": "12",
  "D": "15",
  "E": "18"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Rakamların toplamı $12+a$ olur. 12 zaten 3’ün katı olduğundan $a$ da 3’ün katı olmalıdır: 0, 3, 6 ya da 9. Toplamları $0+3+6+9=18$ bulunur."
  },
  {
  "ders": "Matematik",
  "konu": "Bölünebilme Kuralları",
  "kazanim": "MAT.10.3.3",
  "soru": "Bir sayının 9 ile bölümünden kalan 7 olduğuna göre bu sayının 3 katının 9 ile bölümünden kalan kaçtır?",
  "siklar": {
  "A": "0",
  "B": "1",
  "C": "3",
  "D": "5",
  "E": "7"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Kalan 7 yerine sayının kendisi gibi işlem görür: $3\\cdot 7=21$ ve $21=2\\cdot 9+3$. Kalan 3’tür."
  },
  {
  "ders": "Matematik",
  "konu": "Bölünebilme Kuralları",
  "kazanim": "MAT.10.3.3",
  "soru": "Aşağıdaki sayılardan hangisi hem 4 hem 5 ile tam bölünür?",
  "siklar": {
  "A": "1230",
  "B": "2150",
  "C": "3140",
  "D": "4310",
  "E": "5205"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "5 ile bölünmesi için son rakam 0 ya da 5, 4 ile bölünmesi için son iki basamak 4’ün katı olmalıdır. Yalnız 3140 sayısında son iki basamak (40) 4’ün katıdır."
  },
  {
  "ders": "Matematik",
  "konu": "Mutlak Değerli Denklemler",
  "kazanim": "MAT.9.2.2",
  "soru": "$|x-3|=5$ denklemini sağlayan $x$ değerlerinin toplamı kaçtır?",
  "siklar": {
  "A": "2",
  "B": "4",
  "C": "6",
  "D": "8",
  "E": "10"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "$x-3=5$ ise $x=8$, $x-3=-5$ ise $x=-2$ olur. Toplam $8+(-2)=6$."
  },
  {
  "ders": "Matematik",
  "konu": "Mutlak Değerli Denklemler",
  "kazanim": "MAT.9.2.2",
  "soru": "$|2x+1|=9$ denkleminin çözüm kümesi aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "$\\{4\\}$",
  "B": "$\\{-5,4\\}$",
  "C": "$\\{-4,5\\}$",
  "D": "$\\{-5\\}$",
  "E": "$\\{-4,4\\}$"
  },
  "dogru": "B",
  "zorluk": "orta",
  "cozum": "$2x+1=9$ ise $x=4$; $2x+1=-9$ ise $x=-5$ bulunur. Çözüm kümesi $\\{-5,4\\}$ olur."
  },
  {
  "ders": "Matematik",
  "konu": "Mutlak Değerli Denklemler",
  "kazanim": "MAT.9.2.2",
  "soru": "$a<0<b$ olduğuna göre $|a|+|b|-|a-b|$ ifadesinin sonucu kaçtır?",
  "siklar": {
  "A": "0",
  "B": "$2a$",
  "C": "$2b$",
  "D": "$-2a$",
  "E": "$a-b$"
  },
  "dogru": "A",
  "zorluk": "zor",
  "cozum": "$a$ negatif olduğundan $|a|=-a$, $b$ pozitif olduğundan $|b|=b$. $a-b$ negatiftir, $|a-b|=b-a$. Toplam: $-a+b-(b-a)=0$."
  },
  {
  "ders": "Matematik",
  "konu": "Birinci Dereceden Bir Bilinmeyenli Denklemler",
  "kazanim": "MAT.9.2.3",
  "soru": "$3(x-2)+4=2x+5$ denklemini sağlayan $x$ kaçtır?",
  "siklar": {
  "A": "3",
  "B": "5",
  "C": "7",
  "D": "9",
  "E": "11"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "$3x-6+4=2x+5$ eşitliğinden $3x-2=2x+5$, buradan $x=7$ bulunur."
  },
  {
  "ders": "Matematik",
  "konu": "Birinci Dereceden Bir Bilinmeyenli Denklemler",
  "kazanim": "MAT.9.2.3",
  "soru": "$\\dfrac{x}{3}+\\dfrac{x}{4}=14$ olduğuna göre $x$ kaçtır?",
  "siklar": {
  "A": "12",
  "B": "18",
  "C": "21",
  "D": "24",
  "E": "28"
  },
  "dogru": "D",
  "zorluk": "orta",
  "cozum": "Paydalar 12’de eşitlenir: $\\dfrac{4x+3x}{12}=14$, yani $7x=168$ ve $x=24$ olur."
  },
  {
  "ders": "Matematik",
  "konu": "Birinci Dereceden Bir Bilinmeyenli Denklemler",
  "kazanim": "MAT.9.2.3",
  "soru": "Bir kitabın önce üçte birini, sonra 40 sayfasını okuyan Ela’nın geriye kitabın yarısı kalmıştır. Kitap kaç sayfadır?",
  "siklar": {
  "A": "120",
  "B": "180",
  "C": "210",
  "D": "240",
  "E": "300"
  },
  "dogru": "D",
  "zorluk": "orta",
  "cozum": "Okunan kısım kitabın yarısıdır: $\\dfrac{x}{3}+40=\\dfrac{x}{2}$. Buradan $\\dfrac{x}{6}=40$ ve $x=240$ bulunur."
  },
  {
  "ders": "Matematik",
  "konu": "Olasılık",
  "kazanim": "MAT.9.7.2",
  "soru": "Hilesiz bir zar atıldığında üst yüze gelen sayının asal olma olasılığı kaçtır?",
  "siklar": {
  "A": "$\\dfrac{1}{6}$",
  "B": "$\\dfrac{1}{3}$",
  "C": "$\\dfrac{1}{2}$",
  "D": "$\\dfrac{2}{3}$",
  "E": "$\\dfrac{5}{6}$"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "1 ile 6 arasındaki asallar 2, 3 ve 5’tir. İstenen 3 durum, tüm 6 durum: $\\dfrac{3}{6}=\\dfrac{1}{2}$. 1 asal değildir."
  },
  {
  "ders": "Matematik",
  "konu": "Olasılık",
  "kazanim": "MAT.9.7.2",
  "soru": "Bir torbada 4 kırmızı, 6 mavi bilye vardır. Art arda, geri konmadan çekilen iki bilyenin ikisinin de kırmızı olma olasılığı kaçtır?",
  "siklar": {
  "A": "$\\dfrac{2}{15}$",
  "B": "$\\dfrac{4}{25}$",
  "C": "$\\dfrac{1}{5}$",
  "D": "$\\dfrac{4}{15}$",
  "E": "$\\dfrac{2}{5}$"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "İlk çekilişte $\\dfrac{4}{10}$, ikincide torbada 9 bilye ve 3 kırmızı kaldığından $\\dfrac{3}{9}$. Çarpım: $\\dfrac{4}{10}\\cdot\\dfrac{3}{9}=\\dfrac{2}{15}$."
  },
  {
  "ders": "Matematik",
  "konu": "Olasılık",
  "kazanim": "MAT.9.7.2",
  "soru": "İki madeni para birlikte atılıyor. En az birinin tura gelme olasılığı kaçtır?",
  "siklar": {
  "A": "$\\dfrac{1}{4}$",
  "B": "$\\dfrac{1}{3}$",
  "C": "$\\dfrac{1}{2}$",
  "D": "$\\dfrac{2}{3}$",
  "E": "$\\dfrac{3}{4}$"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Hiç tura gelmemesi, ikisinin de yazı gelmesidir: $\\dfrac{1}{4}$. En az bir tura için $1-\\dfrac{1}{4}=\\dfrac{3}{4}$."
  },
  {
  "ders": "Matematik",
  "konu": "Pisagor Bağıntısı",
  "kazanim": "MAT.9.4.4",
  "soru": "Dik kenarlarının uzunlukları 9 cm ve 12 cm olan dik üçgenin hipotenüsü kaç cm’dir?",
  "siklar": {
  "A": "13",
  "B": "14",
  "C": "15",
  "D": "18",
  "E": "21"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "$9^{2}+12^{2}=81+144=225$ ve $\\sqrt{225}=15$ cm."
  },
  {
  "ders": "Matematik",
  "konu": "Pisagor Bağıntısı",
  "kazanim": "MAT.9.4.4",
  "soru": "13 metre uzunluğundaki bir merdiven, alt ucu duvardan 5 metre uzakta olacak biçimde dik bir duvara dayanmıştır. Merdivenin üst ucu yerden kaç metre yüksektedir?",
  "siklar": {
  "A": "8",
  "B": "10",
  "C": "11",
  "D": "12",
  "E": "14"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Merdiven hipotenüstür: $13^{2}-5^{2}=169-25=144$ ve $\\sqrt{144}=12$ metre."
  },
  {
  "ders": "Matematik",
  "konu": "Pisagor Bağıntısı",
  "kazanim": "MAT.9.4.4",
  "soru": "Köşegen uzunluğu $6\\sqrt{2}$ cm olan karenin alanı kaç $cm^{2}$ dir?",
  "siklar": {
  "A": "18",
  "B": "24",
  "C": "36",
  "D": "48",
  "E": "72"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Kenarı $a$ olan karenin köşegeni $a\\sqrt{2}$ olduğundan $a=6$ cm, alan $6^{2}=36$ olur."
  },
  {
  "ders": "Matematik",
  "konu": "Sayma",
  "kazanim": "MAT.10.5.1",
  "soru": "3 gömleği, 4 pantolonu ve 2 çift ayakkabısı olan biri, her birinden birer tane seçerek kaç farklı biçimde giyinebilir?",
  "siklar": {
  "A": "9",
  "B": "12",
  "C": "18",
  "D": "24",
  "E": "48"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Seçimler birbirinden bağımsızdır, çarpılır: $3\\cdot 4\\cdot 2=24$."
  },
  {
  "ders": "Matematik",
  "konu": "Sayma",
  "kazanim": "MAT.10.5.1",
  "soru": "1, 2, 3, 4, 5 rakamları kullanılarak rakamları farklı, üç basamaklı kaç çift sayı yazılabilir?",
  "siklar": {
  "A": "12",
  "B": "18",
  "C": "24",
  "D": "36",
  "E": "60"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Birler basamağına 2 ya da 4 gelir: 2 seçenek. Yüzler basamağına kalan 4, onlar basamağına 3 rakamdan biri gelir: $4\\cdot 3\\cdot 2=24$."
  },
  {
  "ders": "Matematik",
  "konu": "Sayma",
  "kazanim": "MAT.10.5.1",
  "soru": "5 kişilik bir gruptan bir başkan ve bir başkan yardımcısı kaç farklı biçimde seçilebilir?",
  "siklar": {
  "A": "9",
  "B": "10",
  "C": "15",
  "D": "20",
  "E": "25"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Görevler farklı olduğundan sıra önemlidir. Başkan için 5, yardımcısı için kalan 4 kişi: $5\\cdot 4=20$."
  },
  {
  "ders": "Türkçe",
  "konu": "Anlam Bakımından Sözcükler",
  "kazanim": "TÜR.1.1",
  "soru": "“Ağır” sözcüğü aşağıdaki cümlelerin hangisinde gerçek anlamıyla kullanılmıştır?",
  "siklar": {
  "A": "Koli o kadar ağırdı ki iki kişi zor taşıdı.",
  "B": "Bu ağır sözleri hak etmemişti.",
  "C": "Ağır adımlarla merdivenleri çıktı.",
  "D": "Ağır bir hastalık geçirdiğini anlattı.",
  "E": "Yazarın dili bana biraz ağır geldi."
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "“Ağır” sözcüğünün gerçek anlamı “tartıda çok çeken”dir; koli cümlesinde bu anlamdadır. Diğerlerinde kırıcı, yavaş, tehlikeli ve anlaşılması güç anlamlarında kullanılmıştır."
  },
  {
  "ders": "Türkçe",
  "konu": "Anlam Bakımından Sözcükler",
  "kazanim": "TÜR.1.1",
  "soru": "“Soğuk” sözcüğü aşağıdaki cümlelerin hangisinde mecaz anlamda kullanılmıştır?",
  "siklar": {
  "A": "Soğuk su dişlerimi sızlattı.",
  "B": "Dün gece hava çok soğuktu.",
  "C": "Çorba soğuk olunca tadı kaçıyor.",
  "D": "Soğuk odada çalışmak zordu.",
  "E": "Bizi kapıda soğuk bir yüzle karşıladı."
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "“Soğuk bir yüz” sevgi ve yakınlık göstermeyen bir tavrı anlatır, sözcük ısıyla ilgili gerçek anlamından çıkmıştır. Diğer cümlelerin hepsinde ısı söz konusudur."
  },
  {
  "ders": "Türkçe",
  "konu": "Anlam Bakımından Sözcükler",
  "kazanim": "TÜR.1.1",
  "soru": "“Eli açık bir insandı, kimseyi boş çevirmezdi.” cümlesindeki “eli açık” sözünün anlamı aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Cömert",
  "B": "Becerikli",
  "C": "Dürüst",
  "D": "Savurgan",
  "E": "Güvenilir"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "“Eli açık” deyimi cömert demektir; “kimseyi boş çevirmezdi” sözü de bunu destekler. Savurganlık, parayı gereksiz yere harcamaktır ve cümlede böyle bir anlam yoktur."
  },
  {
  "ders": "Türkçe",
  "konu": "Paragrafta Konu, Ana Düşünce ve Yardımcı Düşünceler",
  "kazanim": "TÜR.3.3",
  "soru": "Bir kenti tanımak için önce müzelerine değil, sabah saatlerinde pazarına giderim. Satıcının sesinde, alıcının seçişinde, tezgâhın dizilişinde o kentin nasıl yaşadığı saklıdır. Müze kentin geçmişini anlatır; pazar ise bugün nasıl soluk aldığını.\n\nBu parçada asıl anlatılmak istenen aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Müzeler kentlerin geçmişini anlatmakta yetersiz kalır.",
  "B": "Pazarlar kentlerin en kalabalık yerleridir.",
  "C": "Gezilere sabah erken saatte başlanmalıdır.",
  "D": "Her kentin pazarı birbirine benzer.",
  "E": "Bir kentin gündelik yaşamı en iyi pazarında görülür."
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Yazar, kentin bugünkü yaşamını görmek için pazara gittiğini söylüyor. Müzelerin yetersiz olduğunu değil, farklı bir şeyi (geçmişi) anlattığını belirtiyor."
  },
  {
  "ders": "Türkçe",
  "konu": "Paragrafta Konu, Ana Düşünce ve Yardımcı Düşünceler",
  "kazanim": "TÜR.3.3",
  "soru": "İyi bir okur, kitabı bitirdiğinde değil, kitapla tartışmaya başladığında ortaya çıkar. Yazarın her söylediğini onaylayan kişi yalnızca sayfa çevirmiş olur. Oysa kenara düşülen bir soru, katılmadığı bir cümlenin altına çekilen çizgi, okumayı düşünmeye dönüştürür.\n\nBu parçaya göre iyi bir okurun ayırt edici özelliği aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Okuduğunu sorgulaması",
  "B": "Çok sayıda kitap okuması",
  "C": "Kitapları hızlı bitirmesi",
  "D": "Yazarın görüşlerini benimsemesi",
  "E": "Kitaplarını özenle saklaması"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "Parçada iyi okur “kitapla tartışan”, soru soran, katılmadığı yeri işaretleyen kişi olarak tanımlanıyor. Bunların hepsi sorgulamaktır."
  },
  {
  "ders": "Türkçe",
  "konu": "Paragrafta Konu, Ana Düşünce ve Yardımcı Düşünceler",
  "kazanim": "TÜR.3.3",
  "soru": "Uyku, beynin kapandığı bir süre değildir. Gün boyunca öğrenilenler uykuda gözden geçirilir, gereksiz olanlar ayıklanır, kalanlar birbirine bağlanır. Sınavdan önceki gece uykusuz kalan öğrenci, aslında çalıştıklarının yerine oturmasını engellemiş olur.\n\nBu parçanın konusu aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Sınav kaygısının nedenleri",
  "B": "Beynin yapısı",
  "C": "Verimli ders çalışma yöntemleri",
  "D": "Uykusuzluğun yol açtığı hastalıklar",
  "E": "Uykunun öğrenmedeki yeri"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Bütün cümleler uykuda öğrenilenlere ne olduğunu anlatıyor. Sınav örneği de bu düşünceyi desteklemek için verilmiştir, konunun kendisi değildir."
  },
  {
  "ders": "Türkçe",
  "konu": "Yazım Kuralları",
  "kazanim": "TÜR.5.2",
  "soru": "Aşağıdaki cümlelerin hangisinde “de” bağlacının ya da ekinin yazımı yanlıştır?",
  "siklar": {
  "A": "Bu işte onunda payı var.",
  "B": "Kitabı evde unutmuşum.",
  "C": "Sen de bizimle gelmelisin.",
  "D": "Okulda herkes onu tanır.",
  "E": "Gelse de gelmese de başlarız."
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "“Onun da payı var” cümlesindeki “da”, “dahi” anlamı katan bağlaçtır ve ayrı yazılır. “Evde”, “işte” ve “okulda” sözcüklerinde ise yer bildiren hâl eki vardır, bitişik yazılır."
  },
  {
  "ders": "Türkçe",
  "konu": "Yazım Kuralları",
  "kazanim": "TÜR.5.2",
  "soru": "Aşağıdaki cümlelerin hangisinde “ki”nin yazımı doğrudur?",
  "siklar": {
  "A": "Duydumki bugün gelmişsin.",
  "B": "Masada ki defter kimin?",
  "C": "Seninki yeni, benim ki eski.",
  "D": "Akşam ki maçı izledin mi?",
  "E": "Öyle yoruldum ki hemen uyudum."
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "“Öyle yoruldum ki” cümlesinde “ki” bağlaçtır ve ayrı yazılır. Doğruları: “duydum ki”, “masadaki”, “benimki”, “akşamki”."
  },
  {
  "ders": "Türkçe",
  "konu": "Yazım Kuralları",
  "kazanim": "TÜR.5.2",
  "soru": "Aşağıdakilerin hangisinde soru eki “mi” yanlış yazılmıştır?",
  "siklar": {
  "A": "Kapıyı kapattınmı?",
  "B": "Yarın gelecek misin?",
  "C": "Bunu sen mi yaptın?",
  "D": "Hava soğuk mu?",
  "E": "Güzel mi güzel bir evdi."
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Soru eki “mı, mi, mu, mü” kendinden önceki sözcükten her zaman ayrı yazılır. Doğrusu “Kapıyı kapattın mı?” biçimindedir."
  },
  {
  "ders": "Türkçe",
  "konu": "Cümlenin Temel Öğeleri",
  "kazanim": "TÜR.10.1",
  "soru": "“Yağmurdan sonra bahçedeki güller yeniden açtı.” cümlesinin öznesi aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Yağmurdan sonra",
  "B": "Bahçedeki güller",
  "C": "Bahçedeki",
  "D": "Yeniden",
  "E": "Açtı"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Yükleme “açan ne?” diye sorulur: “bahçedeki güller”. “Bahçedeki” sıfatı güllerden ayrılamaz, tamlama bütün olarak özne olur."
  },
  {
  "ders": "Türkçe",
  "konu": "Cümlenin Temel Öğeleri",
  "kazanim": "TÜR.10.1",
  "soru": "Aşağıdaki cümlelerin hangisinde yüklem isim soyludur?",
  "siklar": {
  "A": "Çocuklar parkta koşuyor.",
  "B": "Dün akşam geç yattık.",
  "C": "Mektubu masaya bıraktı.",
  "D": "Yarın yola çıkacağız.",
  "E": "Bu köyün havası çok temizdir."
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "“Temizdir” sözcüğü ek-fiil almış bir isim soylu yüklemdir. Diğer cümlelerin yüklemleri (koşuyor, yattık, bıraktı, çıkacağız) çekimli fiildir."
  },
  {
  "ders": "Türkçe",
  "konu": "Cümlenin Temel Öğeleri",
  "kazanim": "TÜR.10.1",
  "soru": "“Annem, kardeşime doğum gününde bir gitar aldı.” cümlesinde aşağıdaki ögelerden hangisi yoktur?",
  "siklar": {
  "A": "Belirtili nesne",
  "B": "Özne",
  "C": "Yüklem",
  "D": "Belirtisiz nesne",
  "E": "Yer tamlayıcısı"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "Özne “annem”, yer tamlayıcısı “kardeşime”, zarf tamlayıcısı “doğum gününde”, belirtisiz nesne “bir gitar”, yüklem “aldı”dır. Nesne belirtme eki almadığı için cümlede belirtili nesne yoktur."
  },
  {
  "ders": "Fizik",
  "konu": "Kaldırma Kuvveti",
  "kazanim": "FİZ.9.3.5",
  "soru": "Hacmi 200 cm³ olan bir cisim, özkütlesi 1 g/cm³ olan suda tamamen batmış durumdadır. Cisme etki eden kaldırma kuvveti kaç N’dur? ($g=10\\ m/s^{2}$)",
  "siklar": {
  "A": "0,2",
  "B": "2",
  "C": "20",
  "D": "200",
  "E": "2000"
  },
  "dogru": "B",
  "zorluk": "orta",
  "cozum": "Yer değiştiren suyun kütlesi $200\\ g=0,2\\ kg$ olur. Kaldırma kuvveti bu suyun ağırlığıdır: $0,2\\cdot 10=2$ N."
  },
  {
  "ders": "Fizik",
  "konu": "Kaldırma Kuvveti",
  "kazanim": "FİZ.9.3.5",
  "soru": "Suda yüzmekte olan bir tahta parçası için aşağıdakilerden hangisi kesinlikle doğrudur?",
  "siklar": {
  "A": "Özkütlesi suyunkine eşittir.",
  "B": "Kaldırma kuvveti ağırlığına eşittir.",
  "C": "Kaldırma kuvveti ağırlığından büyüktür.",
  "D": "Hacminin tamamı suyun içindedir.",
  "E": "Üzerine kaldırma kuvveti etki etmez."
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Yüzen cisim dengededir, bu yüzden yukarı yönlü kaldırma kuvveti ağırlığına eşittir. Bir kısmı su dışında olduğu için özkütlesi sudan küçüktür."
  },
  {
  "ders": "Fizik",
  "konu": "Kaldırma Kuvveti",
  "kazanim": "FİZ.9.3.5",
  "soru": "Tatlı sudan tuzlu suya geçen, her iki suda da yüzen bir gemi için hangisi söylenebilir?",
  "siklar": {
  "A": "Biraz daha batar, kaldırma kuvveti artar.",
  "B": "Biraz daha batar, kaldırma kuvveti değişmez.",
  "C": "Biraz yükselir, kaldırma kuvveti artar.",
  "D": "Batma miktarı ve kaldırma kuvveti değişmez.",
  "E": "Biraz yükselir, kaldırma kuvveti değişmez."
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Gemi iki suda da yüzdüğünden kaldırma kuvveti hep ağırlığına eşittir, değişmez. Tuzlu suyun özkütlesi büyük olduğu için aynı kuvvet daha az batan hacimle sağlanır; gemi yükselir."
  },
  {
  "ders": "Fizik",
  "konu": "Isı ve Sıcaklık",
  "kazanim": "FİZ.9.4.2",
  "soru": "Isı ve sıcaklıkla ilgili aşağıdaki ifadelerden hangisi doğrudur?",
  "siklar": {
  "A": "Isı, sıcaklık farkı nedeniyle aktarılan enerjidir.",
  "B": "Isı, termometre ile ölçülür.",
  "C": "Sıcaklık bir enerji türüdür.",
  "D": "Isının birimi kelvindir.",
  "E": "Sıcaklığı yüksek olan cismin ısısı fazladır."
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Isı, sıcaklıkları farklı maddeler arasında aktarılan enerjidir ve birimi joule’dür. Termometreyle ölçülen, birimi kelvin ya da celsius olan büyüklük sıcaklıktır."
  },
  {
  "ders": "Fizik",
  "konu": "Isı ve Sıcaklık",
  "kazanim": "FİZ.9.4.2",
  "soru": "Kütlesi 2 kg, öz ısısı 400 J/kg·°C olan bir metalin sıcaklığını 20 °C artırmak için kaç J ısı gerekir?",
  "siklar": {
  "A": "800",
  "B": "4000",
  "C": "8000",
  "D": "16 000",
  "E": "32 000"
  },
  "dogru": "D",
  "zorluk": "orta",
  "cozum": "$Q=m\\cdot c\\cdot\\Delta T=2\\cdot 400\\cdot 20=16\\,000$ J."
  },
  {
  "ders": "Fizik",
  "konu": "Isı ve Sıcaklık",
  "kazanim": "FİZ.9.4.2",
  "soru": "Aynı ortamda, eşit kütleli X ve Y sıvılarına eşit ısı verildiğinde X’in sıcaklığı 10 °C, Y’nin sıcaklığı 30 °C artıyor. X’in öz ısısının Y’nin öz ısısına oranı kaçtır?",
  "siklar": {
  "A": "$\\dfrac{1}{3}$",
  "B": "$\\dfrac{1}{2}$",
  "C": "1",
  "D": "2",
  "E": "3"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "$m\\cdot c_{X}\\cdot 10=m\\cdot c_{Y}\\cdot 30$ olduğundan $\\dfrac{c_{X}}{c_{Y}}=3$ bulunur. Öz ısısı büyük olan madde daha zor ısınır."
  },
  {
  "ders": "Fizik",
  "konu": "Elektrik Akımı, Potansiyel Farkı ve Direnç",
  "kazanim": "FİZ.10.3.3",
  "soru": "Uçları arasındaki potansiyel farkı 12 V olan bir direnç üzerinden 3 A akım geçmektedir. Direncin değeri kaç ohm’dur?",
  "siklar": {
  "A": "3",
  "B": "4",
  "C": "9",
  "D": "15",
  "E": "36"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Ohm Yasası: $R=\\dfrac{V}{I}=\\dfrac{12}{3}=4$ ohm."
  },
  {
  "ders": "Fizik",
  "konu": "Elektrik Akımı, Potansiyel Farkı ve Direnç",
  "kazanim": "FİZ.10.3.3",
  "soru": "Sıcaklığı sabit tutulan bir iletkenin uçları arasındaki potansiyel farkı iki katına çıkarılırsa aşağıdakilerden hangisi olur?",
  "siklar": {
  "A": "Direnç iki katına çıkar.",
  "B": "Akım iki katına çıkar.",
  "C": "Direnç yarıya iner.",
  "D": "Akım yarıya iner.",
  "E": "Akım değişmez."
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Direnç iletkenin kendi özelliğidir ve sıcaklık sabitken gerilimle değişmez. V iki katına çıkınca V/R oranı, yani akım da iki katına çıkar."
  },
  {
  "ders": "Fizik",
  "konu": "Elektrik Akımı, Potansiyel Farkı ve Direnç",
  "kazanim": "FİZ.10.3.3",
  "soru": "Aynı maddeden yapılmış iki telden birincinin boyu ikincinin iki katı, kesit alanı da ikincinin iki katıdır. Birinci telin direncinin ikinci telin direncine oranı kaçtır?",
  "siklar": {
  "A": "$\\dfrac{1}{4}$",
  "B": "$\\dfrac{1}{2}$",
  "C": "1",
  "D": "2",
  "E": "4"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Direnç boyla doğru, kesit alanıyla ters orantılıdır: $R=\\rho\\dfrac{L}{A}$. Boy ve alan birlikte iki katına çıkınca oran değişmez, dirençler eşittir."
  },
  {
  "ders": "Kimya",
  "konu": "Periyodik Sistem",
  "kazanim": "KİM.9.1.6",
  "soru": "Atom numarası 17 olan elementin periyodik sistemdeki yeri aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "2. periyot, 7A grubu",
  "B": "3. periyot, 5A grubu",
  "C": "3. periyot, 7A grubu",
  "D": "4. periyot, 7A grubu",
  "E": "3. periyot, 8A grubu"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Elektronlar 2, 8, 7 biçiminde dizilir. Üç katman 3. periyodu, son katmandaki 7 elektron 7A grubunu gösterir."
  },
  {
  "ders": "Kimya",
  "konu": "Periyodik Sistem",
  "kazanim": "KİM.9.1.6",
  "soru": "Aynı periyotta soldan sağa doğru gidildikçe aşağıdakilerden hangisi genellikle azalır?",
  "siklar": {
  "A": "Atom numarası",
  "B": "Ametallik özellik",
  "C": "Elektron ilgisi",
  "D": "İyonlaşma enerjisi",
  "E": "Atom yarıçapı"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Soldan sağa çekirdek yükü artar, katman sayısı değişmez; elektronlar daha kuvvetli çekilir ve atom yarıçapı küçülür. Diğerleri genellikle artar."
  },
  {
  "ders": "Kimya",
  "konu": "Periyodik Sistem",
  "kazanim": "KİM.9.1.6",
  "soru": "Periyodik sistemin 1A grubunda bulunan bir metal için aşağıdakilerden hangisi yanlıştır?",
  "siklar": {
  "A": "Bileşiklerinde +1 yükseltgenme basamağını alır.",
  "B": "Son katmanında 1 elektron bulunur.",
  "C": "Elektriği iyi iletir.",
  "D": "Kararlı yapıya ulaşmak için elektron alır.",
  "E": "Kesildiğinde yüzeyi parlaktır."
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Alkali metaller kararlı yapıya tek değerlik elektronunu vererek ulaşır, elektron almaz. Diğer ifadeler alkali metaller için doğrudur."
  },
  {
  "ders": "Kimya",
  "konu": "Güçlü Etkileşimler",
  "kazanim": "KİM.9.2.3",
  "soru": "Aşağıdaki bileşiklerden hangisinde atomlar arasında iyonik bağ bulunur?",
  "siklar": {
  "A": "$H_{2}O$",
  "B": "$CO_{2}$",
  "C": "$NH_{3}$",
  "D": "$NaCl$",
  "E": "$CH_{4}$"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "NaCl bir metal (Na) ile bir ametalden (Cl) oluşur; elektron aktarımıyla iyonik bağ kurulur. Diğerleri ametaller arasında kovalent bağ içerir."
  },
  {
  "ders": "Kimya",
  "konu": "Güçlü Etkileşimler",
  "kazanim": "KİM.9.2.3",
  "soru": "$N_{2}$ molekülünde iki azot atomu arasında kaç ortaklanmış elektron çifti vardır? ($_{7}N$)",
  "siklar": {
  "A": "1",
  "B": "2",
  "C": "3",
  "D": "5",
  "E": "6"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Azotun değerlik elektron sayısı 5’tir, sekize tamamlamak için 3 elektrona gereksinim duyar. İki atom 3 çift elektronu ortak kullanır, yani üçlü bağ kurar."
  },
  {
  "ders": "Kimya",
  "konu": "Güçlü Etkileşimler",
  "kazanim": "KİM.9.2.3",
  "soru": "Aynı cins ametal atomları arasında kurulan bağın türü aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Apolar kovalent",
  "B": "Polar kovalent",
  "C": "İyonik",
  "D": "Metalik",
  "E": "Hidrojen bağı"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Aynı cins atomların elektronegatifliği eşittir; ortak elektronlar iki atom tarafından eşit çekilir. Bu bağa apolar kovalent bağ denir."
  },
  {
  "ders": "Kimya",
  "konu": "Mol Kavramı",
  "kazanim": "KİM.10.1.4",
  "soru": "0,5 mol $H_{2}O$ kaç gramdır? (H: 1 g/mol, O: 16 g/mol)",
  "siklar": {
  "A": "8",
  "B": "9",
  "C": "17",
  "D": "18",
  "E": "36"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Suyun mol kütlesi $2\\cdot 1+16=18$ g/mol olduğundan $0,5\\cdot 18=9$ gramdır."
  },
  {
  "ders": "Kimya",
  "konu": "Mol Kavramı",
  "kazanim": "KİM.10.1.4",
  "soru": "2 mol $CO_{2}$ molekülünde toplam kaç mol atom vardır?",
  "siklar": {
  "A": "2",
  "B": "3",
  "C": "4",
  "D": "6",
  "E": "12"
  },
  "dogru": "D",
  "zorluk": "orta",
  "cozum": "Her molekülde 1 karbon ve 2 oksijen, toplam 3 atom bulunur. $2\\cdot 3=6$ mol atom vardır."
  },
  {
  "ders": "Kimya",
  "konu": "Mol Kavramı",
  "kazanim": "KİM.10.1.4",
  "soru": "Normal koşullarda 11,2 litre hacim kaplayan $O_{2}$ gazı kaç gramdır? (O: 16 g/mol)",
  "siklar": {
  "A": "8",
  "B": "16",
  "C": "22,4",
  "D": "32",
  "E": "64"
  },
  "dogru": "B",
  "zorluk": "orta",
  "cozum": "Normal koşullarda 1 mol gaz 22,4 litredir; 11,2 litre 0,5 mol eder. $O_{2}$ 32 g/mol olduğundan $0,5\\cdot 32=16$ gramdır."
  },
  {
  "ders": "Biyoloji",
  "konu": "Canlıların Temel Bileşenleri",
  "kazanim": "BİY.9.1.6",
  "soru": "Hayvan hücrelerinde glikozun depo edilme biçimi aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Nişasta",
  "B": "Glikojen",
  "C": "Selüloz",
  "D": "Kitin",
  "E": "Maltoz"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Hayvanlarda glikozun fazlası karaciğer ve kasta glikojen olarak depolanır. Nişasta bitkilerin depo, selüloz ise yapı polisakkaritidir."
  },
  {
  "ders": "Biyoloji",
  "konu": "Canlıların Temel Bileşenleri",
  "kazanim": "BİY.9.1.6",
  "soru": "Proteinlerle ilgili aşağıdaki ifadelerden hangisi yanlıştır?",
  "siklar": {
  "A": "Yapı birimleri amino asitlerdir.",
  "B": "Peptit bağı içerirler.",
  "C": "Yapılarında azot bulunur.",
  "D": "Enzimlerin yapısına katılırlar.",
  "E": "Vücutta ilk sırada enerji kaynağı olarak kullanılırlar."
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Enerji için önce karbonhidratlar, sonra yağlar, en son proteinler kullanılır. Proteinlerin asıl görevi yapı ve düzenlemedir."
  },
  {
  "ders": "Biyoloji",
  "konu": "Canlıların Temel Bileşenleri",
  "kazanim": "BİY.9.1.6",
  "soru": "Eşit kütlede tüketildiğinde en çok enerji veren organik bileşik aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Yağ",
  "B": "Glikoz",
  "C": "Nişasta",
  "D": "Protein",
  "E": "Vitamin"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Yağların yapısında hidrojen oranı yüksektir; bir gramı yaklaşık 9 kcal verir. Karbonhidrat ve proteinin bir gramı yaklaşık 4 kcal, vitaminler ise enerji vermez."
  },
  {
  "ders": "Biyoloji",
  "konu": "Hücresel Yapılar ve Görevleri",
  "kazanim": "BİY.9.2.1",
  "soru": "Bir hücrede protein sentezinin gerçekleştiği yapı aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Lizozom",
  "B": "Ribozom",
  "C": "Koful",
  "D": "Golgi aygıtı",
  "E": "Sentrozom"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Protein sentezi ribozomda yapılır. Golgi aygıtı üretilen maddeleri paketler, lizozom hücre içi sindirimi, koful depolamayı, sentrozom bölünmede iğ ipliklerini sağlar."
  },
  {
  "ders": "Biyoloji",
  "konu": "Hücresel Yapılar ve Görevleri",
  "kazanim": "BİY.9.2.1",
  "soru": "Aşağıdaki yapılardan hangisi bitki hücresinde bulunur, hayvan hücresinde bulunmaz?",
  "siklar": {
  "A": "Mitokondri",
  "B": "Ribozom",
  "C": "Çekirdek",
  "D": "Hücre zarı",
  "E": "Kloroplast"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Kloroplast fotosentez yapan bitki hücrelerinde bulunur. Diğer yapılar bitki ve hayvan hücresinde ortaktır."
  },
  {
  "ders": "Biyoloji",
  "konu": "Hücresel Yapılar ve Görevleri",
  "kazanim": "BİY.9.2.1",
  "soru": "Kas hücrelerinde yağ hücrelerine göre daha çok sayıda mitokondri bulunması aşağıdakilerden hangisiyle açıklanır?",
  "siklar": {
  "A": "Kas hücrelerinin daha çok enerji harcamasıyla",
  "B": "Kas hücrelerinin daha küçük olmasıyla",
  "C": "Kas hücrelerinin DNA taşımamasıyla",
  "D": "Yağ hücrelerinin zarının olmamasıyla",
  "E": "Yağ hücrelerinin daha hızlı bölünmesiyle"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "Mitokondri oksijenli solunumla ATP üretir. Kasılma çok enerji istediğinden kas hücrelerinde mitokondri sayısı fazladır."
  },
  {
  "ders": "Biyoloji",
  "konu": "Ekosistem Ekolojisi",
  "kazanim": "BİY.10.2.3",
  "soru": "Ot, çekirge, kurbağa, yılan sırasıyla ilerleyen bir besin zincirinde birincil tüketici hangisidir?",
  "siklar": {
  "A": "Ot",
  "B": "Çekirge",
  "C": "Kurbağa",
  "D": "Yılan",
  "E": "Ayrıştırıcılar"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Ot üreticidir. Üreticiyle beslenen ilk canlı, yani çekirge birincil tüketicidir; kurbağa ikincil, yılan üçüncül tüketicidir."
  },
  {
  "ders": "Biyoloji",
  "konu": "Ekosistem Ekolojisi",
  "kazanim": "BİY.10.2.3",
  "soru": "Bir besin zincirinde üreticilerden son tüketiciye doğru gidildikçe aşağıdakilerden hangisi artar?",
  "siklar": {
  "A": "Aktarılan enerji miktarı",
  "B": "Toplam biyokütle",
  "C": "Dokularda biriken zehirli madde miktarı",
  "D": "Birey sayısı",
  "E": "Üretilen organik besin miktarı"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Vücuttan atılamayan zehirli maddeler her basamakta birikir ve son tüketicide en yüksek değere ulaşır. Enerji, biyokütle ve genellikle birey sayısı ise azalır."
  },
  {
  "ders": "Biyoloji",
  "konu": "Ekosistem Ekolojisi",
  "kazanim": "BİY.10.2.3",
  "soru": "Arı ile çiçek arasında, ikisinin de yarar sağladığı ilişkiye ne ad verilir?",
  "siklar": {
  "A": "Kommensalizm",
  "B": "Parazitlik",
  "C": "Rekabet",
  "D": "Av-avcı ilişkisi",
  "E": "Mutualizm"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Arı besin alırken çiçeğin tozlaşmasını sağlar; iki taraf da yarar görür. Bu ilişki mutualizmdir. Kommensalizmde bir taraf yarar sağlar, diğeri etkilenmez."
  },
  {
  "ders": "Coğrafya",
  "konu": "Atmosfer ve İklim",
  "kazanim": "COĞ.9.3.2",
  "soru": "Türkiye’de güneyden kuzeye doğru gidildikçe sıcaklığın genel olarak azalmasının temel nedeni aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Enlem",
  "B": "Denize uzaklık",
  "C": "Rüzgâr yönü",
  "D": "Bitki örtüsü",
  "E": "Toprak türü"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Güneyden kuzeye enlem derecesi büyür, güneş ışınları daha eğik gelir ve sıcaklık azalır."
  },
  {
  "ders": "Coğrafya",
  "konu": "Atmosfer ve İklim",
  "kazanim": "COĞ.9.3.2",
  "soru": "Yazları sıcak ve kurak, kışları ılık ve yağışlı geçen, doğal bitki örtüsü maki olan iklim aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Karasal iklim",
  "B": "Akdeniz iklimi",
  "C": "Karadeniz iklimi",
  "D": "Muson iklimi",
  "E": "Savan iklimi"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Yaz kuraklığı, kış yağışı ve maki Akdeniz ikliminin ayırt edici özellikleridir. Karadeniz iklimi her mevsim yağışlıdır, karasal iklimde kışlar soğuktur."
  },
  {
  "ders": "Coğrafya",
  "konu": "Atmosfer ve İklim",
  "kazanim": "COĞ.9.3.2",
  "soru": "Deniz seviyesinde sıcaklığın 24 °C olduğu bir anda, 1600 metre yükseklikteki bir noktada sıcaklık yaklaşık kaç °C’dir? (Sıcaklık her 200 metrede 1 °C azalır.)",
  "siklar": {
  "A": "8",
  "B": "12",
  "C": "14",
  "D": "16",
  "E": "20"
  },
  "dogru": "D",
  "zorluk": "orta",
  "cozum": "$1600:200=8$ olduğundan sıcaklık 8 °C düşer: $24-8=16$ °C."
  },
  {
  "ders": "Coğrafya",
  "konu": "Nüfus",
  "kazanim": "COĞ.9.4.3",
  "soru": "Tabanı geniş, tepesi dar bir nüfus piramidine sahip ülke için aşağıdakilerden hangisi söylenebilir?",
  "siklar": {
  "A": "Yaşlı nüfus oranı yüksektir.",
  "B": "Ortalama yaşam süresi uzundur.",
  "C": "Doğum oranı yüksektir.",
  "D": "Nüfusu azalmaktadır.",
  "E": "Genç nüfus oranı düşüktür."
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Piramidin tabanı çocuk nüfusu gösterir. Geniş taban doğum oranının ve genç nüfusun yüksek olduğunu, dar tepe yaşlı nüfusun az olduğunu anlatır."
  },
  {
  "ders": "Coğrafya",
  "konu": "Nüfus",
  "kazanim": "COĞ.9.4.3",
  "soru": "Yüz ölçümü 50 000 km², nüfusu 4 000 000 olan bir ilin aritmetik nüfus yoğunluğu kaç kişi/km²’dir?",
  "siklar": {
  "A": "8",
  "B": "12,5",
  "C": "40",
  "D": "80",
  "E": "125"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Aritmetik yoğunluk toplam nüfusun yüz ölçümüne oranıdır: $4\\,000\\,000:50\\,000=80$ kişi/km²."
  },
  {
  "ders": "Coğrafya",
  "konu": "Nüfus",
  "kazanim": "COĞ.9.4.3",
  "soru": "Aşağıdakilerden hangisi bir yerin göç almasına yol açan çekici etkenlerden biridir?",
  "siklar": {
  "A": "İşsizlik",
  "B": "Tarım alanlarının bölünmesi",
  "C": "Sık yaşanan doğal afetler",
  "D": "Eğitim olanaklarının fazlalığı",
  "E": "Sağlık hizmetlerinin yetersizliği"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Çekici etkenler insanları bir yere yönelten olanaklardır; eğitim olanakları bunlardandır. Diğerleri insanları yaşadıkları yerden uzaklaştıran itici etkenlerdir."
  },
  {
  "ders": "Coğrafya",
  "konu": "İç Kuvvetler",
  "kazanim": "COĞ.10.3.1",
  "soru": "Aşağıdakilerden hangisi iç kuvvetlerden biridir?",
  "siklar": {
  "A": "Akarsular",
  "B": "Rüzgârlar",
  "C": "Buzullar",
  "D": "Dalgalar",
  "E": "Volkanizma"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "İç kuvvetler enerjisini yerin içinden alır: orojenez, epirojenez, volkanizma ve depremler. Akarsu, rüzgâr, buzul ve dalgalar dış kuvvetlerdir."
  },
  {
  "ders": "Coğrafya",
  "konu": "İç Kuvvetler",
  "kazanim": "COĞ.10.3.1",
  "soru": "Yer kabuğunun kırılması sonucu yükselen kısma ve alçalan kısma sırasıyla ne ad verilir?",
  "siklar": {
  "A": "Horst, graben",
  "B": "Antiklinal, senklinal",
  "C": "Senklinal, antiklinal",
  "D": "Graben, horst",
  "E": "Krater, kaldera"
  },
  "dogru": "A",
  "zorluk": "orta",
  "cozum": "Kırılmalarda yükselen blok horst, çöken blok grabendir. Antiklinal ve senklinal ise kırılmayla değil, kıvrılmayla oluşur."
  },
  {
  "ders": "Coğrafya",
  "konu": "İç Kuvvetler",
  "kazanim": "COĞ.10.3.1",
  "soru": "Türkiye’de deprem riskinin yüksek olmasının temel nedeni aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Üç tarafının denizlerle çevrili olması",
  "B": "Genç ve kırıklı bir arazi yapısına sahip olması",
  "C": "Ortalama yükseltisinin fazla olması",
  "D": "Orta kuşakta yer alması",
  "E": "Farklı iklimlerin görülmesi"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Türkiye, levhaların etkileşim alanında genç oluşumlu bir arazidedir ve etkin fay hatları bulunur. Deprem riski bu yapıdan kaynaklanır."
  },
  {
  "ders": "Tarih",
  "konu": "Tarih Bilimi",
  "kazanim": "TAR.9.1.2",
  "soru": "Olayın yaşandığı döneme ait belge ve buluntulara ne ad verilir?",
  "siklar": {
  "A": "İkinci el kaynak",
  "B": "Kronoloji",
  "C": "Birinci el kaynak",
  "D": "Hipotez",
  "E": "Tasnif"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Olayın geçtiği dönemden kalan ferman, para, kitabe gibi malzemeler birinci el kaynaktır. O dönemin kaynaklarından yararlanılarak sonradan yazılan eserler ikinci el kaynaktır."
  },
  {
  "ders": "Tarih",
  "konu": "Tarih Bilimi",
  "kazanim": "TAR.9.1.2",
  "soru": "Tarihte deney ve gözlem yönteminin kullanılamamasının nedeni aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Kaynakların yetersiz olması",
  "B": "Olayların birden çok nedeninin bulunması",
  "C": "Tarihçilerin tarafsız kalması",
  "D": "Tarihî olayların tekrarlanamaması",
  "E": "Belgelerin farklı dillerde yazılması"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Tarihî olay bir kez, belli bir yerde ve zamanda yaşanır; laboratuvarda yinelenemez. Bu yüzden tarih, kaynakları inceleyerek ilerler."
  },
  {
  "ders": "Tarih",
  "konu": "Tarih Bilimi",
  "kazanim": "TAR.9.1.2",
  "soru": "Eski paraları inceleyerek tarihe yardımcı olan bilim dalı aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Epigrafi",
  "B": "Paleografya",
  "C": "Antropoloji",
  "D": "Kronoloji",
  "E": "Nümizmatik"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Nümizmatik paraları inceler. Epigrafi kitabeleri, paleografya eski yazıları, antropoloji insan topluluklarını, kronoloji olayların zaman sırasını ele alır."
  },
  {
  "ders": "Tarih",
  "konu": "İslamiyet Öncesi Türk Kültür ve Uygarlığı",
  "kazanim": "TAR.9.2.5",
  "soru": "İlk Türk devletlerinde devlet işlerinin görüşülüp karara bağlandığı meclise ne ad verilir?",
  "siklar": {
  "A": "Kurultay",
  "B": "Divan",
  "C": "Ordu",
  "D": "Balbal",
  "E": "Yuğ"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Devlet işleri kurultayda (toy) görüşülürdü. Yuğ cenaze törenidir, balbal ise mezar başına dikilen taştır."
  },
  {
  "ders": "Tarih",
  "konu": "İslamiyet Öncesi Türk Kültür ve Uygarlığı",
  "kazanim": "TAR.9.2.5",
  "soru": "Türk adıyla kurulan ilk Türk devleti aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Asya Hun Devleti",
  "B": "I. Kök Türk Devleti",
  "C": "Uygur Devleti",
  "D": "Avar Devleti",
  "E": "Hazar Devleti"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "552 yılında Bumin Kağan’ın kurduğu I. Kök Türk Devleti, “Türk” adını devlet adı olarak kullanan ilk devlettir."
  },
  {
  "ders": "Tarih",
  "konu": "İslamiyet Öncesi Türk Kültür ve Uygarlığı",
  "kazanim": "TAR.9.2.5",
  "soru": "Uygurların yerleşik yaşama geçtiğini aşağıdakilerden hangisi en iyi kanıtlar?",
  "siklar": {
  "A": "Atlı birlikler kurmaları",
  "B": "Kurultay toplamaları",
  "C": "Saray ve tapınaklar yapmaları",
  "D": "Hükümdara kağan demeleri",
  "E": "Hayvancılık yapmaları"
  },
  "dogru": "C",
  "zorluk": "orta",
  "cozum": "Saray, tapınak gibi kalıcı mimari eserler yerleşik yaşamın doğrudan göstergesidir. Diğerleri konargöçer Türk devletlerinde de görülür."
  },
  {
  "ders": "Tarih",
  "konu": "Fatih Sultan Mehmet Dönemi",
  "kazanim": "TAR.10.3.1",
  "soru": "İstanbul’un fethinden önce Fatih Sultan Mehmet’in Boğaz’dan geçişi denetlemek için yaptırdığı yapı aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Anadolu Hisarı",
  "B": "Topkapı Sarayı",
  "C": "Yedikule Hisarı",
  "D": "Rumeli Hisarı",
  "E": "Çimenlik Kalesi"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Rumeli Hisarı 1452’de, Yıldırım Bayezid’in yaptırdığı Anadolu Hisarı’nın karşısına inşa edildi. Topkapı Sarayı fetihten sonra yapılmıştır."
  },
  {
  "ders": "Tarih",
  "konu": "Fatih Sultan Mehmet Dönemi",
  "kazanim": "TAR.10.3.1",
  "soru": "İstanbul’un fethinin Türk tarihi açısından sonuçlarından biri aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Osmanlı Devleti’nin kurulması",
  "B": "Halifeliğin Osmanlılara geçmesi",
  "C": "Haçlı Seferleri’nin başlaması",
  "D": "Anadolu’nun kapılarının Türklere açılması",
  "E": "Anadolu ile Rumeli toprakları arasındaki engelin kalkması"
  },
  "dogru": "E",
  "zorluk": "orta",
  "cozum": "Bizans’ın ortadan kalkmasıyla Osmanlı’nın Anadolu ve Rumeli toprakları birleşti. Halifelik Yavuz Sultan Selim döneminde geçti, Anadolu’nun kapıları ise Malazgirt Savaşı ile açıldı."
  },
  {
  "ders": "Tarih",
  "konu": "Fatih Sultan Mehmet Dönemi",
  "kazanim": "TAR.10.3.1",
  "soru": "Fatih Sultan Mehmet’in fetihten sonra Ortodoks Patrikhanesinin varlığını sürdürmesine izin vermesi aşağıdakilerden hangisine kanıt gösterilebilir?",
  "siklar": {
  "A": "Dinî hoşgörü politikası izlediğine",
  "B": "Merkezî otoritenin zayıfladığına",
  "C": "Ekonomik sıkıntı yaşandığına",
  "D": "Fetihlerin durduğuna",
  "E": "Yönetimin Rumlara bırakıldığına"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Farklı inançtan toplulukların kurumlarını korumalarına izin verilmesi, dinî hoşgörünün göstergesidir. Yönetim yine Osmanlı’dadır."
  },
  {
  "ders": "Felsefe",
  "konu": "Felsefenin Konusu",
  "kazanim": "FEL.10.1.1",
  "soru": "Aşağıdaki sorulardan hangisi felsefi bir sorudur?",
  "siklar": {
  "A": "Su kaç derecede kaynar?",
  "B": "Adil bir toplum nasıl olmalıdır?",
  "C": "İstanbul hangi yılda fethedildi?",
  "D": "Dünya’nın Güneş’e uzaklığı ne kadardır?",
  "E": "Kalp dakikada kaç kez atar?"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Felsefi sorular ölçümle ya da belgeyle kesin olarak yanıtlanamaz, akıl yürütmeyi gerektirir. Diğer soruların deney, ölçüm ya da belgeyle bulunan yanıtı vardır."
  },
  {
  "ders": "Felsefe",
  "konu": "Felsefenin Konusu",
  "kazanim": "FEL.10.1.1",
  "soru": "“Felsefede sorular yanıtlardan daha önemlidir ve her yanıt yeni bir soruya dönüşür.” sözü felsefenin hangi özelliğini vurgular?",
  "siklar": {
  "A": "Kesin sonuçlara ulaşması",
  "B": "Deneye dayanması",
  "C": "Sürekli bir sorgulama olması",
  "D": "Günlük yaşamdan kopuk olması",
  "E": "Yalnız filozofları ilgilendirmesi"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Yanıtın yeni bir soruya dönüşmesi, felsefede sorgulamanın bitmediğini anlatır. Bu, felsefenin kesin sonuçlara ulaşma iddiasında olmadığını da gösterir."
  },
  {
  "ders": "Felsefe",
  "konu": "Felsefenin Konusu",
  "kazanim": "FEL.10.1.1",
  "soru": "Bir düşünürün ortaya koyduğu görüşlerin birbiriyle çelişmemesi, felsefi düşüncenin hangi özelliğiyle ilgilidir?",
  "siklar": {
  "A": "Evrensellik",
  "B": "Öznellik",
  "C": "Birikimlilik",
  "D": "Tutarlılık",
  "E": "Eleştirellik"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Görüşlerin kendi içinde çelişmemesi tutarlılıktır. Evrensellik herkesi ilgilendirmesi, birikimlilik öncekilerin üzerine eklenmesi demektir."
  },
  {
  "ders": "Felsefe",
  "konu": "Bilgi Felsefesi",
  "kazanim": "FEL.10.4.1",
  "soru": "“Zihin doğuştan boş bir levhadır, onu deneyim doldurur.” diyen bir düşünür aşağıdaki görüşlerden hangisini savunmaktadır?",
  "siklar": {
  "A": "Rasyonalizm",
  "B": "Şüphecilik",
  "C": "Pragmatizm",
  "D": "Entüisyonizm",
  "E": "Empirizm"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Bilginin kaynağını deneyimde gören görüş empirizmdir; “boş levha” benzetmesi John Locke ile özdeşleşmiştir. Rasyonalizm kaynağı akılda arar."
  },
  {
  "ders": "Felsefe",
  "konu": "Bilgi Felsefesi",
  "kazanim": "FEL.10.4.1",
  "soru": "Bir bilginin doğruluğunu, yaşamda sağladığı yararla ölçen görüş aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Pragmatizm",
  "B": "Rasyonalizm",
  "C": "Empirizm",
  "D": "Kritisizm",
  "E": "Septisizm"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Pragmatizm (faydacılık), işe yarayan bilgiyi doğru kabul eder. Septisizm kesin bilginin elde edilebileceğinden kuşku duyar."
  },
  {
  "ders": "Felsefe",
  "konu": "Bilgi Felsefesi",
  "kazanim": "FEL.10.4.1",
  "soru": "Descartes, her şeyden kuşku duymuş ancak kuşku duyduğundan kuşku duyamayacağını görerek “Düşünüyorum, öyleyse varım.” sonucuna ulaşmıştır.\n\nBu parçaya göre Descartes için kuşku aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Bilginin olanaksızlığının kanıtı",
  "B": "Kesin bilgiye ulaşmanın bir aracı",
  "C": "Deneyin yerine geçen bir yöntem",
  "D": "Kaçınılması gereken bir yanılgı",
  "E": "Yalnız duyularla giderilebilen bir durum"
  },
  "dogru": "B",
  "zorluk": "orta",
  "cozum": "Descartes kuşkuda kalmaz, onu sağlam bir başlangıç noktasına ulaşmak için kullanır. Buna yöntemsel kuşku denir. Kuşkuyu sonuç olarak gören ise septisizmdir."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "İslam ve İbadet",
  "kazanim": "DKAB.9.3.2",
  "soru": "Hem malla hem bedenle yapılan ibadet aşağıdakilerden hangisidir?",
  "siklar": {
  "A": "Namaz",
  "B": "Oruç",
  "C": "Hac",
  "D": "Zekât",
  "E": "Sadaka"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Hac hem yolculuk ve bedensel eylemler hem de mali güç gerektirir. Namaz ve oruç bedenle, zekât ve sadaka malla yapılır."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "İslam ve İbadet",
  "kazanim": "DKAB.9.3.2",
  "soru": "Dinen zengin sayılan Müslümanların, mallarının belli bir bölümünü yılda bir kez ihtiyaç sahiplerine vermesine ne ad verilir?",
  "siklar": {
  "A": "Fitre",
  "B": "Kurban",
  "C": "İnfak",
  "D": "Zekât",
  "E": "Vakıf"
  },
  "dogru": "D",
  "zorluk": "kolay",
  "cozum": "Zekât, nisap miktarı mala sahip olan Müslümanlara yılda bir kez farzdır. Fitre ramazan ayında verilir; infak ise Allah rızası için yapılan her türlü harcamayı kapsayan geniş bir kavramdır."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "İslam ve İbadet",
  "kazanim": "DKAB.9.3.2",
  "soru": "Ramazan orucunun başlangıç ve bitiş vakitleri aşağıdakilerin hangisinde doğru verilmiştir?",
  "siklar": {
  "A": "Gün doğumu, gün batımı",
  "B": "Öğle, gece yarısı",
  "C": "Gün doğumu, yatsı",
  "D": "Gece yarısı, gün batımı",
  "E": "İmsak, gün batımı"
  },
  "dogru": "E",
  "zorluk": "kolay",
  "cozum": "Oruç imsak vaktiyle başlar, güneşin batmasıyla (iftar) sona erer."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "Ahlak ve Değerler",
  "kazanim": "DKAB.9.4.3",
  "soru": "Kişinin sözü ile davranışının birbirine uyması aşağıdaki değerlerden hangisiyle ifade edilir?",
  "siklar": {
  "A": "Doğruluk",
  "B": "Cömertlik",
  "C": "Sabır",
  "D": "Tevazu",
  "E": "Cesaret"
  },
  "dogru": "A",
  "zorluk": "kolay",
  "cozum": "Doğruluk; düşüncede, sözde ve davranışta tutarlı ve dürüst olmaktır. Tevazu alçak gönüllülük, sabır güçlükler karşısında dayanma demektir."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "Ahlak ve Değerler",
  "kazanim": "DKAB.9.4.3",
  "soru": "“Komşusu açken tok yatan bizden değildir.” hadisi aşağıdakilerden hangisini öğütler?",
  "siklar": {
  "A": "İsraftan kaçınmayı",
  "B": "Toplumsal yardımlaşmayı",
  "C": "Erken yatmayı",
  "D": "Sağlıklı beslenmeyi",
  "E": "Misafirperverliği"
  },
  "dogru": "B",
  "zorluk": "kolay",
  "cozum": "Hadis, çevresindeki ihtiyaç sahiplerine karşı duyarlı olmayı, yani yardımlaşma ve dayanışmayı öğütler."
  },
  {
  "ders": "Din Kültürü ve Ahlak Bilgisi",
  "konu": "Ahlak ve Değerler",
  "kazanim": "DKAB.9.4.3",
  "soru": "Kendisine teslim edilen eşyayı koruyup sahibine eksiksiz veren kişi aşağıdaki değerlerden hangisine uygun davranmış olur?",
  "siklar": {
  "A": "Şükür",
  "B": "Tevekkül",
  "C": "Emanete riayet",
  "D": "Kanaat",
  "E": "Merhamet"
  },
  "dogru": "C",
  "zorluk": "kolay",
  "cozum": "Korunması için bırakılan şeye özen gösterip geri vermek emanete riayettir. Kanaat elindekiyle yetinmek, tevekkül gerekeni yaptıktan sonra sonucu Allah’a bırakmaktır."
  }
  ]
$soru$::jsonb) as x(ders text, konu text, kazanim text, soru text, siklar jsonb, dogru text, zorluk text, cozum text);

-- Sözlükte ya da müfredatta karşılığı olmayan soru sessizce kaybolmasın.
do $$
declare eksik text;
begin
  select string_agg(distinct t.ders || ' / ' || t.konu || ' / ' || t.kazanim, '; ') into eksik
    from t_soru t
    left join public.konular k on k.subject = t.ders and k.ad = t.konu and k.sinav = 'TYT'
    left join public.curriculum_nodes n on n.code = t.kazanim and n.node_type = 'kazanim'
   where k.id is null or n.id is null;
  if eksik is not null then raise exception 'Karşılığı bulunamayan konu ya da kazanım: %', eksik; end if;
end $$;

insert into public.kazanim_konu (kazanim_id, konu_id, kaynak)
select distinct on (n.id) n.id, k.id, 'yonetici'
  from t_soru t
  join public.konular k on k.subject = t.ders and k.ad = t.konu and k.sinav = 'TYT'
  join public.curriculum_nodes n on n.code = t.kazanim and n.node_type = 'kazanim'
 order by n.id, k.id
on conflict (kazanim_id) do nothing;

insert into public.yks_ai_questions
  (subject, kazanim_id, konu_id, topic, question_text, options, correct_option, solution, difficulty, verified, content_hash)
select t.ders, n.id, k.id, t.konu, t.soru, t.siklar, t.dogru, t.cozum, t.zorluk, true, md5(t.soru)
  from t_soru t
  join public.konular k on k.subject = t.ders and k.ad = t.konu and k.sinav = 'TYT'
  join public.curriculum_nodes n on n.code = t.kazanim and n.node_type = 'kazanim'
on conflict do nothing;

commit;

-- DOĞRULAMA: select subject, count(*) from yks_ai_questions where verified and not karantina group by 1;
