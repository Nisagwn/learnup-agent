# Bahçe oyunu — tamamlama planı

> Durum: 2026-12-22'de kilitlendi. Oyun `frontend-v2` içinde `/bahce-oyun` sayfasıdır
> (R3F + bvhecctrl). Mekanik kuralları: `BAHCE-KURALLARI.md`. Prototip: `prototipler/bahce-3d`.
> Oyun mekaniği ve performans kararları Claude'a bırakıldı; aşağıdaki "Kararlar" bölümü
> kullanıcının verdiği kararlardır.

## Kararlar (kullanıcı, 2026-12-22)

- **Gerçek veri:** Faz 1'den sonra bağlanır. Dikme ve yerleştirme önce örnek veriyle oturur.
- **Yerleştirme:** Serbest. Ünite tohumu kendi dersinin adacığında, süs yol ve meydanda istenen yere; çakışma ve sınır kontrolü otomatik.
- **Bahçem sayfası:** Oyun tamamlanınca `/bahce` doğrudan oyunu açar; eski 3D ada kaldırılır.
- **Tam sürümde:** ses ve müzik, günün saatine göre ışık, fotoğraf modu, arkadaşın bahçesini gezme (salt okunur).
- **Bahçede soru çözülmez;** su kuyudan coinle alınır (bkz. `BAHCE-KURALLARI.md`).

## Referans

Bravenbloom (R3F + Rapier, tarayıcıda bahçe oyunu). Alınan dersler: dinamik ışık yerine parlayan
malzeme ve parıltı; bitki, çim ve kumaşı aynı esintiyle sallayan tek rüzgâr fonksiyonu; örnekleme
(instancing); fotoğraf modu. Geliştiricinin sorunu — oyuncunun ilk hasattan sonra bırakması — bizde
tekrar vaktinde susayan ağaçla doğal bir geri dönüş döngüsüne çevrilir.

## Fazlar

### Faz 0 — Sağlam temel ✅ (2026-12-22)
- Kamera çarpışması (yapıların içine girmez)
- Yüzdeli yükleme ekranı, hata ekranı ve yeniden deneme
- Geliştirici FPS göstergesi (`?fps`)
- Erişilebilirlik: klavyeyle tam kullanım, hareket azaltma

### Faz 1 — Dikme ve yerleştirme ✅ (2026-12-22; idol, kameriye ve Ent modelleri bekliyor)
- Ünite tohumu: kendi adacığında yarı saydam önizleme (uygun yeşil / değil kırmızı), onay
- Süs: yerleştir, döndür, taşı, kaldır
- Süs modelleri: elimizdeki CC0 kitten; eksik kalan için hazır paket

### Faz 2 — Ağacın yaşamı ✅ (2026-12-22; bahçe dışı bildirim Faz 6'da menüyle birlikte)
- Evre geçişi (tohum → fidan → ulu ağaç), fidanda sürekli büyüme
- Susama görünümü (solma, yaprak dökme), kilit açılma anı (çit kalkar)
- Bildirim: "Ağacın susadı"
- "Anlar": öğrenci dönünce son gördüğü halden bu yana açılan kilitler ve evre atlayan ağaçlar kamera eşliğinde oynar (en çok 4, atlanabilir). Son görülen hal tarayıcıda, kullanıcı başına saklanır. Örnek bahçede `?anlar` ile izlenir.
- Çitler artık veriye göre kurulur: kilitli her adacık çitli ve geçilmez

### Faz 3 — Gerçek veri (learnup-brain) ✅ (2026-12-22; 0039 ve 0040 migration'ları uygulanmalı)
- Üniteye bağlı ağaçlar, evre, susama (`user_mastery.srs_due_at`), coin
- Uçlar: su satın al, tohum dik, süs yerleştir / taşı / kaldır
- İyimser arayüz ve hata geri alma

### Faz 4 — His ve cila ✅ (2026-12-22)
- Ses efektleri ve ortam sesi (CC0)
- Günün saatine göre ışık (tanıtımdaki "Bahçe Saatleri"), gece ateşböcekleri
- Ortak rüzgâr, ilk giriş turu (3 adım), fotoğraf modu
- Işık: bahçe öğrencinin gerçek saatini izler (beş saat, mevsime göre kayan gün doğumu ve batımı); "Ses ve saat" tabelasından elle seçilebilir
- Ses: ilk dokunuşta başlar, uygulamanın ses ayarıyla ortaktır, müzik / doğa / efekt ayrı ayarlanır; kulübenin içinde dışarısı boğuklaşır
- Müzik: sabit parça değil, oyun içinde kurulan seyrek kalimba cümleleri (gündüz majör, gece minör)
- Fotoğraf: 4:5 kraft kartpostal (tarih, ağaç sayısı, filiz pulu); öğrenci adı yazılmaz

### Faz 5 — Performans ve kalite ✅ (2026-12-22; gerçek telefonda ölçüm bekliyor)
- Cihaz kademeleri: hafif / dengeli / zengin (`kademe.ts`). Otomatik seçilir, oyun yavaşlarsa sonraki girişte iner, "Bahçe ayarları"ndan elle seçilir
- Çim üç seviyeli (tam, sade, seyrek ama geniş yapraklı), orman halkalı; ağır parçalar 18 m'lik bölgelere bölünür; çim gölge haritasına çizilmez; gölge iki karede bir yenilenir
- En ağır karede ölçülen (e2e, 460×500): zengin 8,3 M → 3,2 M üçgen, dengeli 4,2 M → 1,9 M. İndirme 10,8 MB → 5,8 MB (sesler ve arayüz görselleri hariç)
- Uçtan uca test: `bun run test:oyun` (CI'da `oyun` işi). Üçgen ve çizim bütçesini de denetler
- KTX2 yapılmadı: 12 küçük doku (512 px webp) için çözücü ~0,5 MB ek indirme getiriyor, kazancı karşılamıyor. Dokular büyürse yeniden bakılır

### Faz 6 — Yayın ✅ kod hazır (2026-12-22; yayın anahtarı kapalı)
- **Anahtar:** brain ortam değişkeni `BAHCE_OYUNU` (varsayılan `off`). `on` olunca `/bahce` oyunu açar. Ayar kapalıysa, migration eksikse ya da cihaz 3B çizemiyorsa eski Bahçem açılır
- **Eski bitkiler:** yayında ilk girişte çantaya geçer (`bahce_tasin`). Yetişkin ağaçlar istenen yere konan süs ağacı olur; modeli olmayan süsler Çantam'daki sandıkta bekler
- **Bahçeni göster:** paylaşım kapalı başlar, öğrenci açınca tahmin edilemez link üretilir. Ziyaretçi ilk adı, ağaç türlerini, evreleri ve süsleri görür. Ünite adı, ustalık, susama, coin ve kimlik sunucudan hiç gönderilmez. Kapatınca link ölür
- **Menü:** Bahçem yanında susayan ağaç sayısı
- **Ölçüm:** `bahce_gunluk` (öğrenci başına günde bir satır); örnek sorgular 0041'in sonunda

**Yayın sırası**
1. 0039, 0040, 0041 ve **0042** migration'larını uygula (0042: coin kazanma, tekrar tarihi, sürpriz, tür değişimi)
2. brain ve frontend-v2'yi dağıt (anahtar kapalı; öğrenciler fark görmez), `/bahce-oyun` ile dene
3. `BAHCE_OYUNU=on` yapıp brain düğümlerini yeniden başlat
4. Sorun çıkarsa `off`: eski sayfa anında döner. Çantaya geçmiş bitkiler çantada kalır
5. Oyun oturunca eski `Bahce.tsx` ve `Bahce3D.tsx` kaldırılır

### Faz 7 — Görsel yenileme (2027-01-01'de başladı; her aşama ayrı onaylanır)
Hedef: sıcak, stilize, ışığı ve kompozisyonu düşünülmüş bir bahçe. Oyun kuralları ve veri akışı değişmez.

- **A1 Işık ve renk** ✅: güneş başlangıç kamerasının yan arkasında; gündüz, gün batımı ve gece elle ayarlı, şafak ve ikindi bunlardan türer. Parlama bütün ekrana değil, yalnız fener, pencere ve sihirli öğelere hale olarak uygulanır
- **A2 Zemin ve kompozisyon** ✅: öğrenci kulübeye, kuyuya ve göle bakarak girer. Adacıklar hafifçe kabarır, yol kulübeye kıvrılır, çim dört tonda dalgalanır ve öbeklenir, dağınık çakıllar kalktı, ormana geniş yapraklı ağaçlar karıştı, köşelerde bulanık ön plan yaprağı var. Hepsi `duzen.ts` içinde, Blender sahnesinin üstüne işlenir. Ders adacıklarının yeri ve sınırı değişmedi (öğrencilerin ağaçları o konumlarda kayıtlı)
- **A3 Ders adacıkları ve fidanlıklar** ✅: her dersin kendi çiti, çiçek rengi ve küçük süsleri var; adı kapıdaki tabelada yazar. Çukurların yerini ahşap çerçeveli fidanlıklar aldı, yaklaşınca parlar. Kilitli adacıkların içi görünür; kapı açılırken çit toprağa iner. Süsler sınırın hemen dışında durur, adacıkların yeri ve dikim alanı değişmedi (`adacik.ts`, `adacik.test.ts`)
- **A4 Hareket ve oyun hissi** ✅: karakter yumuşak hızlanır ve döner, adımları gerçek hızını izler, dururken yakınındakine bakar (`hareket.ts`). Giriş süzülmesi 3 saniyedir, dokununca geçilir. Baca tüter, kelebekler uçar, göl parıldar, orman da salınır. Toz, duman, su ve ışıltı tek çizim çağrısıdır (`Tanecikler.tsx`; çağıran `tanecik.ts`). En gösterişli an büyümedir: ışık ağaca sarılır, ağaç taşarak uzar, yere bir dalga yayılır. Hareket azaltma açıkken taneciklerin hiçbiri çizilmez, ağaç doğrudan yeni boyuna geçer
- **A5 Gösterge sadeleştirme** ✅: sağda yalnız menü ve kamera döndürme kalır; fotoğraf, göz hizası, bahçeni göster, karakter, ses ve ayarlar tek menüdedir (`Menu.tsx`). Harita, coin, kova ve haberler solda tek gruptur; en önemli haber yazıyla, kalanı simgeyle durur (`Haberler`). Yakındaki nesne için tek ipucu ve tek iş çıkar ("Sula", "Tohum ek"; `Ipucu`). Ağacı taşıma künyeye, süsü çantaya kaldırma yerleştirme çubuğuna geçti
- **Performans düzeltmesi** ✅ (2027-01-02): dolu örnek bahçenin en ağır karesi (1366×768, gölge dahil) Zengin 586 → 418, Dengeli 500 → 332, Hafif 481 → 309 çizim çağrısı. Aynı doku ve renkteki malzemeler tek sayılır, dokusuz eşyaların rengi köşelere yazılır, çam dalları tek yüzlü çizilir. Aynı bilgisayarda kare süresi %11–19 kısaldı (Dengeli 41 → 51 fps); 60 fps gömülü ekran kartında henüz tutmuyor. `test:oyun` bütçeyi artık örnek bahçede ölçer.

**Palet:** güneşli çim `#93B556`, gölgedeki çim `#5B8247`, yol toprağı `#C79F70`, nemli toprak `#7B583B`, sıcak gri taş `#B7AA99`, ahşap `#AB774C`, kiremit `#C9683F`, güneş kremi `#FFE2AC`, ufuk pusu `#D3E2DB`, su ve gök `#74B2C6`. Ders renkleri ve öğrencinin seçtiği türlerin rengi paletin dışındadır.

## Performans bütçesi (hedef)

| Ölçü | Telefon | Masaüstü |
| --- | --- | --- |
| Kare hızı | 50+ | 60 |
| Çizim çağrısı / kare | ≤ 350 | ≤ 500 |
| Üçgen / kare | ≤ 2 M | ≤ 5 M |
| İlk yükleme (sıkıştırılmış) | ≤ 8 MB | ≤ 10 MB |
