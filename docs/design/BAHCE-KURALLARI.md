# Bahçe kuralları — Kendi Bahçen

> Durum: kilitlendi, 2026-12-19. Alan bölümü 2026-12-21'de ders adacıklarına göre yenilendi. Sulama 2026-12-22'de coinle alınan suya göre değişti. **Oyun döngüsü 2026-12-24'te baştan gözden geçirilip tamamlandı** (aşağıda "Oyun döngüsü, son hali"). `AWARDS.md` (yön sözleşmesi) ve `DESIGN.md` (görsel sistem) bahçe mekaniği konusunda bu dosyaya uyar. Çelişki olursa bu dosya geçerlidir.

## Üç kural

1. **Coin satın alır:** ünite tohumu, tür değişimi, süs ve kuyudan su.
2. **Öğrenmek büyütür:** ağaç yalnızca o ünitenin konuları öğrenildikçe büyür. Coin büyüme satın almaz.
3. **Tekrar vakti susatır, su coinle alınır:** tekrar vakti gelen ağaç susar. Öğrenci kuyudan coinle su alır, ağacı sular, ağaç canlanır. Bahçede soru çözülmez; sorular uygulamanın diğer ekranlarında çözülür ve coin oradan gelir.

## Bir öğrencinin yolculuğu

1. **Soru çözer, coin kazanır.** Her doğru cevap coin getirir. Zor soru daha çok kazandırır.
2. **Yeni bir üniteye başlar.** O ünitede ilk doğru cevabı verince bildirim gelir: "Analiz tohumu kulübede seni bekliyor."
3. **Kulübeye gider, tohumu coinle alır.** Türü öğrenci seçer: ucuz bir söğüt de olabilir, pahalı bir ışık ağacı da.
4. **Tohumu o dersin adacığına diker.** Adacığın içinde yeri öğrenci seçer.
5. **Çalıştıkça ağaç büyür.** Ağaç, o ünitenin konularını öğrendikçe tohumdan ulu ağaca büyür.
6. **Bir süre sonra ağaç susar.** "Bu üniteyi tekrar etme vakti geldi" demektir. Öğrenci kuyudan coinle su alır, kovayı ağaca götürür, ağaç sulanır.
   Suyu almadan o üniteden soru çözerse de olur: tekrar yapılınca ağaç kendiliğinden yeşerir.
7. **Biriktirdiği coinle bahçesini süsler.** Mantar, totem, kameriye alır.

## Oyun döngüsü, son hali (2026-12-24)

Gözden geçirmede iki temel açık bulundu ve kapatıldı: coin hiçbir yerde kazanılmıyordu, tekrar tarihi hiç yazılmadığı için ağaçlar susamıyordu.

| Kural | Değer | Nerede |
|---|---|---|
| Doğru cevap | kolay 2, orta 3, zor 5 coin | `gamification.ts` → `coinForAnswer` |
| Daha önce doğru çözülmüş soru | 1 coin | aynı |
| Yanlış ya da boş | 0 coin, ceza yok | aynı |
| Hoş geldin | bir kez 20 coin (en ucuz tohumun fiyatı) | `HOS_GELDIN_COIN` |
| Geçmiş doğrular | bir kez, doğru başına 2, hoş geldinle birlikte en çok 400 | 0042, bölüm B |
| Tekrar | vaktinde doğru yapınca aralık uzar; yanlışta ertesi gün | `mastery.ts` → `tekrarTakvimi` |
| Bir kova su | 10 coin, aynı adacıktaki bütün susamış ağaçlara yeter, 3 gün | `/sula` |
| Susamış ağaç yokken | kuyu su satmaz | `/su-al` |
| Tür değişimi | çantadaki bir tohumu harcar; boy ve ustalık kalır | 0042, bölüm D |

### Büyüme anı

Test ya da antrenman bitince sonuç ekranında o ünitenin ağacı eski boyundan yeni boyuna uzar. Yalnız gerçekten değişen bir şey varsa çıkar: önce evre atlayan ağaç, sonra yeni açılan tohum, sonra en çok uzayan ağaç. Değişim yoksa ekran sade kalır; ustalık düştüyse bir şey söylenmez. Soru ekranına hiçbir şey eklenmez.

### Günün sürprizi

Ne olduğunu sunucu, öğrenci ve güne göre belirler; sayfa yenilemek değiştirmez. Görev değildir: listesi, sayacı, kaçırma uyarısı yoktur.

| Sürpriz | Olasılık | Ne olur |
|---|---|---|
| Tilki | %18 | Yakınında dolaşır, yaklaşınca durup bakar. Selam verince 10 coin |
| Yağmur | %14 | O gün hiçbir ağaç susamaz |
| Mantar | %14 | Toplanır, süs olarak çantaya girer |
| Kelebekler | %14 | Yalnız görüntü |
| Kayıp tohum kesesi | %10 | Bir ağaç tohumu |
| Hiçbiri | %30 | Her gün olsaydı sürpriz olmazdı |

### Mevsim ve rüzgâr (2027-01-01)

- Bahçe takvimdeki mevsimi yaşar; öğrenci "Bahçe ayarları"ndan başka mevsim seçebilir.
- Mevsim yalnız görüntü ve sestir. Büyüme, susama ve coin mevsimden etkilenmez.
- Öğrencinin diktiği ağaç kendi rengini korur (kışın karlanır); böylece susamış ağaç sonbaharda da seçilir. Çözülen konunun çiçeği kışın da açık kalır.
- Hareket azaltma açıksa uçuşan yaprak ve kar, rüzgâr salınımı ve kuşlar gösterilmez.

### Sulama ve dikim elle yapılır (2027-01-01)

- Sulama düğmesi basılı tutulur. Bırakınca su durur, yeniden basınca kaldığı yerden sürer. Kova ancak sulama tamamlanınca harcanır.
- Dikim üç adımdır: basılı tutup kaz, tohumu bırak, basılı tutup ört. Tohum ancak üstü örtülünce harcanır; o ana kadar vazgeçmek bedavadır.
- Basılı tutamayan için de yol vardır: ekran okuyucu ya da yardımcı araçla gelen tek tıklama adımı kendiliğinden tamamlar.
- Göl canlıları, ağaç türlerinin küçük etkileri, dağlar ve bulutlar yalnız görüntüdür; coin, büyüme ya da görev vermez.

### Yabani ot ve çiçek

- Bir konuda üst üste aynı yanlış yapılınca o ünitenin ağacının dibinde devedikeni çıkar. Künyede konunun adı ve "Çalış" düğmesi durur.
- Konu düzelince (son 3 cevap doğru) ot gider, yerinde çiçek açar ve bahçeye ilk girişte bu an gösterilir.
- Ot ağacı küçültmez, coin götürmez. En çok 3 ot ve 6 çiçek çizilir.
- Arkadaş bahçesini gezen ot, çiçek, ünite adı ve ustalık görmez.

### Yön: öğrenci bir sonraki adımı hep görür

- Tohumu açılmış, ağacı dikilmemiş her ünite adacığında **ahşap çerçeveli bir fidanlık** olarak durur. Yanına gidince "Buraya dik" ya da "Kulübeye git" çıkar; ünite kulübede yeniden sorulmaz.
- Hiç doğrusu olmayan öğrenci kulübeye değil, soru çözmeye yönlendirilir.
- Kilitli adacıkta "Bu dersten soru çöz", künyede "Bu üniteye çalış" düğmesi vardır. Soru yine bahçenin dışında çözülür.
- Kova yalnız susamış ağaç varken ya da doluyken görünür.

### Siteyle uyum

Oyunun yazısı sitenin başlık yazısı Bricolage'dır; ana düğme her yerde sarı (`#f2b93e`) üstüne koyu yeşil yazıdır, oyunda ahşap dokuludur.

## Birimler

| Bahçede | Veride | Not |
|---|---|---|
| Ağaç | Ünite (`konular.unite`, migration 0031) | Ders başına 3-7 ünite. Sayısal bir öğrencide TYT + AYT toplamı yaklaşık 60. |
| Büyüme | Ünitedeki kazanımların ustalığı (`user_mastery.mastery`) | Kazanım → konu → ünite bağı `kazanim_konu` üzerinden. |
| Susama | Ünitedeki kazanımların tekrar zamanı (`user_mastery.srs_due_at`) | Yeni mekanizma gerekmez; Leitner verisi zaten tutuluyor. |
| Tohum | Ünitede ilk doğru cevap → satın alma hakkı | Hak açılmadan o ünitenin tohumu alınamaz. |

Kazanım ve MEB ünite yapısı arayüze çıkmaz (0026 ve 0031'deki ilke). Öğrenci yalnızca ders, ünite ve konu adlarını görür.

## Evreler

Üç evre, fidan evresinde sürekli büyüme (kullanıcı kararı, 2026-12-20):

1. **Tohum:** dikildi, henüz büyüme yok. Toprak tümseği ve künye. Bütün türlerde ortak.
2. **Fidan:** büyüyor. Ustalık arttıkça küçük bir fideden neredeyse ağaç boyuna kadar **sürekli** büyür; her çalışmanın küçük ama görünür bir karşılığı olur.
3. **Ulu ağaç:** ünite ustalıkla tamamlandı. Tam boy, tam taç. Tek büyük evre atlama anı budur.

Türe özel model yalnız fidan ve ulu ağaçtır (8 tür × 2 = 16 model). 5 evrelik eski tanım (tohum · filiz · fidan · genç ağaç · ulu ağaç) kaldırıldı; Streak Fidanı'nın kendi 5 kademesi bundan etkilenmez.

## Alan ve ders adacıkları

Kullanıcı kararı, 2026-12-21. Önceki "meydan + serbest çayır + kendiliğinden genişleme" tanımının ve aynı gün denenen "pasta dilimi" bölünmesinin yerini alır (dilimler beğenilmedi: bahçe bir pasta grafiği gibi okunuyordu).

- **Bütün alan baştan görünür.** Genişleme yoktur. Öğrenci ilk günden bahçenin tamamını görür; büyüyen şey alan değil, içindeki ağaçlardır.
- **Ders = adacık, ünite = ağaç.** Her ders, çayırın içinde yuvarlak hatlı, kendine ait bir tarhtır (adacık). Adacıkların arası toprak yollardır; yollar girişteki taş meydandan adacıklara dağılır. Bir ünitenin ağacı yalnızca kendi dersinin adacığına dikilir; adacığın içinde yeri öğrenci seçer. Dikerken ağacın ulu hali kadar alan ayrılır.
- **Açık adacık:** Kenarı taşla çevrilidir; girişinde dersin renginde bir tabela kemeri durur.
- **Kilitli adacık:** Henüz başlanmamış dersin adacığı dersin kendi çitiyle çevrilidir; kapısı kapalıdır ve üstünde asma kilit durur. Adacık, o derste ilk doğru cevap verildiğinde **bedava** açılır: çit kalkar, kapı açılır. Kilit coinle açılmaz (büyüme ve erişim coinle alınmaz). Ünite tohum hakkı bundan ayrı, ünite başına açılmaya devam eder.
- **Giriş:** Tohum kulübesi ve kuyu bahçenin girişinde, küçük taş meydanın iki yanındadır; kulübenin kapısı bahçeye bakar. Bahçeyi dışta bir çalı çiti çevreler; çamlar dünyanın sınırıdır.
- **Ölçek:** Ulu ağacın tacı yaklaşık 2,6 m çapındadır, boyu kulübenin yaklaşık iki katıdır. Ulu ağaçlar arasında en az ~3,2 m bırakılır.
- **Çevre:** Çitin dışındaki orman seyrektir ve çamlar ağırlıklıdır. Ünite ağaçları yalnızca adacıkların içinde durur.
- **Adacık boyutu:** Adacığın alanı öğrencinin o dersteki ünite sayısıyla orantılıdır. Hangi derslerin adacık alacağı öğrencinin alanına (sayısal, EA, sözel) göre belirlenir. Bahçe (çitin içi) yaklaşık 16 m yarıçaplıdır; adacıklarda ünite başına 7–9 m² düşer, ulu ağaçlar sıkışmadan sığar. Adacıkların yerleşimi, alanları ünite sayısına göre ayarlanan ağırlıklı bir Voronoi bölünmesinden türetilir; kenarlar yumuşatılır, aralarında ~1,6 m yol kalır.

Kapasite (0031 verisine göre, ders başına ünite, TYT + AYT): Matematik 12, Fizik 11, Biyoloji 10, Tarih 10, Coğrafya 10, Türkçe + Edebiyat 10, Kimya 9, Din Kültürü 9, Felsefe grubu 9.

Örnek, sayısal öğrenci (9 adacık, toplam 62 ünite): Matematik 12, Fizik 11, Biyoloji 10, Kimya 9 (AYT dahil); Coğrafya 5, Türkçe 4, Tarih 4, Din Kültürü 4, Felsefe 3 (yalnız TYT). Deneme sahnesi (`learnup-render/deneme_bahce.blend`) bu dağılımla kuruldu.

## Tohum ve coin

- **Hak ve satın alma ayrıdır.** İlk doğru cevap tohumu bedava vermez, satın alma hakkını açar. Çalışılmamış ünitenin ağacı alınamaz.
- **Fiyatı tür belirler.** Mevcut katalog (`learnup-brain/src/lib/market-catalog.ts`) aynen kullanılır: yaygın 20, az bulunur 50, nadir 120, destansı 300, efsanevi 800 coin. Işık Ağacı ve Parıltı rozet kilitli kalır.
- **En ucuz tohum ulaşılabilir olmalı.** Bir ünitede birkaç soru çözen öğrencinin kazandığı coin en ucuz tohuma yetmeli. Kimse çalıştığı ünitenin ağacını para yüzünden bekletmemeli.
- **Geç dikilen ağaç birikmiş evresine geçer.** Tohum geç alınsa da o ana kadarki ustalık sayılır.
- **Tür sonradan değiştirilebilir.** Coinle; büyüme evresi korunur, yalnızca görünüm değişir.

## Coinin harcandığı yerler

1. Ünite tohumları (ana harcama, her ünitede bir kez)
2. Tür değiştirme
3. Süs ve dekor (mantarlar, totemler, kameriye, Ent)
4. Kuyudan su (susamış ağacı sulamak için)

Coinle ağaç büyütmek yasaktır. Su yalnız susamış ağacı canlandırır; büyüme ya da evre vermez. "Coinle büyüt" hiçbir metinde yazmaz.

## Mevcut bahçe

- `garden` tablosundaki coinle alınmış ağaçlar silinmez. Bir üniteye bağlı olmadıkları için büyümezler, **süs ağacı** olarak kalırlar.
- Eski x/y koordinatları taşınmaz (yeni düzende yol ya da adacık üstüne düşebilirler). Bitkiler öğrencinin çantasına geçer, süs ağacını istediği yere kendisi koyar (2026-12-22).

## Coin kasmaya karşı

- Aynı soru ikinci kez doğru yapılınca 1 coin verir.
- Coin ve fiyat yalnız sunucuda hesaplanır; kazanç kilitli satırdaki güncel bakiyeye eklenir, aynı anda yapılan alışveriş geri sarılmaz.
- Sürpriz günde bir kez alınabilir.

## Oyun mekaniği kararları (2026-12-22)

Kullanıcı oyun mekaniği kararlarını Claude'a bıraktı; aşağıdakiler bu yetkiyle verildi ve `learnup-brain/src/lib/bahce-oyunu.ts` ile `migrations/0039_bahce_oyunu.sql` içinde uygulandı.

- **Ünite kimliği:** ders + sınav + ünite (`konular.subject`, `sinav`, `unite`). TYT ve AYT aynı adacığı paylaşır; adacık içinde ayrı bölge yok.
- **Ustalık:** ünitedeki kazanımların ortalaması; hiç çalışılmamış kazanım **0** sayılır (`user_mastery` varsayılanı 0,25 bir tahmin, bilgi değil).
- **Evre eşikleri:** ustalık < 0,25 tohum · 0,25–0,80 fidan (boy sürekli büyür) · ≥ 0,80 ulu ağaç.
- **Susama eşiği:** çalışılan kazanımların en az üçte biri (en az 1) tekrar vaktindeyse ağaç susar. Tohum susamaz.
- **Su:** bir kova 10 coin, fiyat sunucuda. Elde bir kova varken ikincisi alınmaz.
- **Tekrarla bağ:** sulanan ağaç **3 gün** canlı kalır; o sürede tekrar yapılmadıysa yeniden susar.
- **Tohum hakkı:** ünitede en az bir doğru cevap. **Adacık kilidi:** derste ilk doğru cevap.
- **Ders → adacık:** Türk Dili ve Edebiyatı Türkçe adacığına; Mantık, Psikoloji, Sosyoloji Felsefe adacığına; Din Kültürü ve Ahlak Bilgisi Din Kültürü adacığına düşer.

## Kapanan sorular (2026-12-24)

- **Konuların görünürlüğü ve ara anlar:** konu başına çiçek yerine, düzelen takılma başına çiçek. Künye bütün konuları değil yalnız takılınanları listeler.
- **Toplu sulama:** bir kova bir adacığa yeter.

## Açık kalanlar

- **Fiyat dengesi:** coin miktarları ve 10 coin'lik su gerçek kullanımda ölçülecek.
- **Alan değişirse:** öğrenci sayısaldan EA'ya geçerse dikili ağaçların nereye taşınacağı belirlenmedi.
