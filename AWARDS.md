# AWARDS.md — award-level build contract

<!-- awards:schema 1 · written and read by the awards skills · keep the sections in this order -->

## Status
- [ ] Brief captured
- [x] Direction contract locked (concept) — yeniden kilitlendi 2026-12-18 (kullanıcı yön değişikliği: "Kendi Bahçen")
- [ ] Visual system written (system → DESIGN.md, tokens.css) — DESIGN.md yazıldı; tokens.css kullanıcı kararıyla plan aşamasında bekliyor
- [ ] Page map and skeleton built (structure)
- [ ] Stack booted (stack)
- [ ] Motion score authored and built (motion)
- [ ] WebGL layer built or explicitly declined (webgl)
- [ ] Jury disposition: —
- [ ] Shipped (ship)

## Brief
- **Subject:** LearnUp (YKS hazırlık uygulaması): tanıtım sayfası ve öğrenci paneli için oyunlaştırılmış konsept. Öğretmen paneli kapsam dışı; tanıtımdaki öğretmen bölümü kapsamda (sade, sonda).
- **Unique mechanism (what only this subject can prove):**
- **Inventory (eight to twelve things that belong to this client and no competitor, separated by semicolons: the name and what it means, the place, the numbers, the one constraint, materials, rituals, printed things, people):** LearnUp = "yukarı doğru öğrenmek", tema adı FİDAN (öğrenme = büyüme); sekiz ağaç türü (Söğüt, Akçaağaç, Mavi Çam, Eğri Ağaç, Dev Ağaç, Burgu, Işık Ağacı, Parıltı) ve dekorlar (mantarlar, geyik/kurt/ejder/insan totemi, kameriye, Ent); tohum → yetişkin ürün yaşamı (`_seed` / `_mature`); soru başına coin, fiyat ve kilit otoritesi sunucuda; beş nadirlik kelimesi (yaygın · az bulunur · nadir · destansı · efsanevi); 5 kademeli Streak Fidanı ve dondurma hakkı; 14 rozet, ikisi bahçe ağacı kilidi (Özel Ağaç, Efsanevi Ağaç); Büyüme Halkası (seviye halkası); kazanım bazlı ustalık haritası, tek renk 4 adaçayı tonu; ÖSYM biçimine en yakın, çift geçişli doğrulanmış soru havuzu; yedi ders kodu ve ders renkleri; Gün Işığı / Gece Ormanı iki teması, göl kıyısı ve ateşböcekleri
- **Audience and their real scene:**
- **Stakes and conversion (what a visitor should do, matched to the price of the decision):** ücretsiz kayıt, birincil eylem "Kendi bahçeni kur"; "Giriş yap" ikincil
- **Assets on hand:** 3D bahçe modelleri (mevcut `Bahce3D` sahnesi: 8 ağaç türü, dekorlar, göl, kumsal); başka foto/video yok. Bu modellerden üretilecek render'lar sentetik diye etiketlenir.
- **Binding constraints:** FİDAN v1.2 marka çekirdeği (orman yeşili, adaçayı, toprak sarısı; Outfit + Inter); uydurma sosyal kanıt yasak; çıkmış soru yayını vaadi yasak (2026-07-22 telif kararı); "ÖSYM formatına en yakın" biçim iddiası serbest, resmî bağ iması yok; plan aşaması: kod yazılmaz
- **Routes:** tanıtım tek sayfa + 404; öğrenci paneli mevcut rotalar (Bahçem `/bahce` merkezde)
- **Sound:** none
- **Visitor mode:** persuade, experience-led
- **References the user likes:** none

## Direction contract
- **THESIS:** **Kendi Bahçen.** Her öğrenci kendi bahçesini kurar. Soru çözmek coin kazandırır; bir ünitede ilk doğru cevap o ünitenin tohumunu tohum kulübesinde açar, tohum coinle alınır. Bahçenin yerleşimi ve süsleri öğrencinin kendi kararıdır: tarhı nereye açacağı, kameriyeyi nereye koyacağı, hangi totemi göl kıyısına dikeceği. Bahçeye dikilen her ağaç bir **üniteye** bağlıdır ve **yalnız ustalıkla büyür** (ünitedeki bütün kazanımların ustalığı). Tekrar vakti gelen ünitenin ağacı **susar**: yaprakları düşer, rengi solar ve sulanmayı bekler. Sulamak, o ünitenin tekrar setini çözmektir. Bahçe böylece hem öğrencinin eseri hem de çalışmasının dürüst bir aynası olur. Ağaca dokununca **künye kartı** açılır; bu ikincil bir ayrıntıdır (ünite ve konuları, aşama, ilk soru, aşama atlatan soru, en zor soru). Coin ünite tohumunu, ağacın **türünü**, süs eşyasını ve bahçe alanını alır; büyüme satın almaz. Mekaniğin ayrıntısı: `docs/design/BAHCE-KURALLARI.md`.

  Tanıtım sayfası bu bahçenin içinde bir gün boyu dolaşmaktır: her bölüm bahçede başka bir yer ve günün başka bir saati, kendi rengiyle (şafak, öğle, ikindi, akşam, gece). Sayfa soluk değil, renklidir. Ziyaretçi dolaştıkça ayrı bir dünyada olduğunu hisseder.

  Reddettiği dört kalıp:
  - **Kategori kalıbı:** telefon maketinde panel, "10.000+ soru" şeridi, derece öğrencisi yorumları, YKS geri sayımı; oyunlaştırmada maskot, XP çubuğu, konfeti yağmuru.
  - **Ödül sitesi kalıbı:** gece ormanında parlayan ateşböceği parçacık alanı, neon yeşil dev "BÜYÜ.", ortada dönen tek 3D ağaç, imleci izleyen yaprak izi. Gece burada yalnız tek bölümdür ve ateşböcekleri bahçenin kendi ışığıdır.
  - **Şablon iskeleti:** solda logo, sağda linkler; sol altta iki satır başlık; "Ücretsiz başla" ve "Giriş yap" buton ikilisi. Bugünkü `docs/design/onizleme/tanitim.html` bu iskelet.
  - **Eklentinin kendi kalıbı:** kaydırdıkça bitki büyür, kenarda coin sayacı akar, her görsel kodla çizilir, açık zemine tek renk vurgu. Burada büyüme kaydırmaya bağlı değildir (ziyaretçi bir ustalık kaydırıcısını kendisi çeker); kenarda sayaç yoktur; görseller ürünün kendi 3D bahçesinden render'dır; renk stratejisi tema-per-bölümdür.

  Tek kalan eklenti cihazı "world-entered" engine'idir: gerekçesi, dünyanın LearnUp'ın zaten çalışan 3D bahçesi olmasıdır.

  Competitor test: Forest — ormanı odak dakikalarından doğan, birbirinin aynı ağaçlardan oluşur. Hiçbir ağaç bir konuya bağlı değildir, tekrar vakti gelince susmaz, öğrenci yerleşimi ve süsleri kendisi kurmaz. Doping Hafıza'nın ise bahçesi yoktur.
- **WORLD:**
  - **Colour strategy: theme-per-section, "Bahçe Saatleri".** İlk deal'de `roll.mjs --choose` ile çekilmişti, bu yönde de geçerli. Kullanıcı kararıyla soluk değil, doygun zeminler. Beş saat, beş token seti: şafak (kayısı), öğle (taze yaprak), ikindi (bal), akşam (göl turkuazı), gece (Gece Ormanı). Her bölüm bir saattir; aynı anda iki set canlıdır. Neden: bahçe bir yer, dolaşmak bir zaman; rengin değişmesi ziyaretçiye ayrı bir dünyada yürüdüğünü hissettirir. FİDAN çekirdeği (orman yeşili mürekkep ve buton, toprak sarısı) her saatte sabit kalır. Hex'ler ve kontrastlar `DESIGN.md`'de. Öğretmen bölümü bahçenin dışıdır ve FİDAN Gün Işığı'nda kalır.
  - **Type contract:** Outfit (geniş, yuvarlak, sıcak başlık sesi, 800 ağırlıkta büyük ölçek) ve Inter (gövde). Marka taahhüdü; T01 istisnası aşağıda. Künye kartı rakamları Inter'in tablo rakamlarıyla; üçüncü yüz yok.
  - **Material policy:** yumuşak gölgeli 3D render dünyası ve önündeki mat kâğıt kartlar. Cam yalnız bahçenin üstünde yüzen tek arayüz parçasında.
  - **Imagery: rendered world.** Mevcut `Bahce3D` modellerinden yüksek çözünürlüklü, katmanlı diorama render'ları (gök, uzak ağaçlar, bahçe, ön plan çiçekleri). Her saat için ayrı ışıkla, sentetik diye etiketli. İkincil: künye kartının arka yüzünde açık arşivlerden kamu malı botanik gravürler (BHL, Wikimedia Commons; arama build aşamasında `assets.mjs search` ile). Ürünün kendi ekranları HTML ile, toplamı tutan örnek veriyle.
- **STORY:** Model **chaptered journey**: bahçede bir gün. Her bölüm bir yer ve bir saattir. Bölümler (giriş · tutunma · çıkış):
  1. **Bahçe kapısı · şafak**: diorama bahçe şafak ışığında açılır, rüzgâr bir kez geçer · başlık "Kendi bahçeni kur." ve buton · güneş yükselir, kapı aralanır.
  2. **Tohum kulübesi · öğle**: kulübenin rafı · üç nokta: her doğru cevap coin, ünitede ilk doğru cevap kulübede tohum hakkı açar; sekiz ağaç türü (tohum coinle, türüne göre fiyatla alınır); süsler ve beş nadirlik kelimesi · tohum keseleri tarhlara taşınır.
  3. **Tarhlar · ikindi başı**: aynı ağaç üç evrede (tohum · fidan · ulu ağaç), fidan evresinde ustalıkla sürekli büyür · ziyaretçi bir **ustalık kaydırıcısını** çeker, ağaç tohumdan ulu ağaca büyür; ağacın künye kartı açılır; ÖSYM biçimine en yakın, doğrulanmış soru havuzu iddiası burada · kamera bahçenin üstüne çıkar.
  4. **Senin parselin · ikindi (KESİNTİ)**: boş bir parsel ve yanında üç öğe (bir tohum kesesi, bir kameriye, bir totem) · ziyaretçi öğeleri sürükleyerek ya da klavyeyle parsele yerleştirir; "Geç" bağlantısı var · parsel akşama döner.
  5. **Susan bitki · akşam (İMZA)**: göl kıyısında boynu bükük, solgun bir bitki · ziyaretçi onu sular, bitki doğrulur ve rengini geri alır; metin: aralıklı tekrar, Koç, çalışma planı · ışık batar.
  6. **Gece bahçesi ve kapanış · gece**: Streak Fidanı, seri, dondurma hakkı (ince örtü), ateşböcekleri bahçenin ışığı · tek birincil eylem tekrarı: boş bir parsel ve "Kendi bahçeni kur" · şafağa dönüş.

  Bahçenin dışında: **Öğretmenler için**. Sade, sonuç odaklı, oyun dili yok; FİDAN Gün Işığı zemininde; tek ikincil eylem. Ardından tasarlanmış altbilgi: bahçe kapısı tabelası.

  Tek kesinti: bölüm 4'teki parsel kurma, ilk içerik bölümünden sonra; klavye karşılığı (ok tuşları ve Enter) ve "Geç" bağlantısı var. Kapanış: açılıştaki dünya tekrar ("the opening world again", gece şafağa döner) ve aynı dünyada bir 404 ("Bu patika bir yere çıkmıyor"). Dönüşüm: ücretsiz kayıt "Kendi bahçeni kur". İki dil kaydı: bahçe bölümlerinde sıcak "sen" dili; öğretmen bölümünde düz, işlevsel dil. Uydurma sosyal kanıt yok; örnek bahçe "örnek bahçe" diye etiketlenir.
- **FIRST VIEWPORT:** Hero tipi **poster hero**, yaşanmış bir bahçe dioraması. İlk deal'deki operable object, kullanıcı kararıyla bırakıldı: hero'da soru ve operasyon yok.
  - **Masaüstü kompozisyon:** Tam ekran, şafak ışığında yan-üst açıdan bir bahçe dioraması, aylarca bakılmış bir öğrenci bahçesi: farklı aşamalarda 7–9 ağaç (Akçaağaç'ın turuncusu, Mavi Çam, Işık Ağacı), çiçekli tarhlar, göl kıyısında kameriye, geyik totemi, mantarlar, küçük bir patika. Bir köşede **susmuş tek bir bitki** var; ilk dikkatli bakışın ödülü ve sonraki bölümlerin habercisi. Zemin şafak kayısısı, gök render'ın kendisi.
  - **Başlık ve buton:** Başlık "Kendi bahçeni kur." sol üst üçte birde, Outfit 800, iki satır. Altında tek cümle: "Soru çöz, tohum kazan; konunu öğrendikçe ağacın büyüsün." Buton ondan hemen sonra: **"Kendi bahçeni kur"** (orman/700, beyaz metin, tek birincil). Nav: sağ üstte üç kelime ve küçük "Giriş yap".
  - **Etiket:** Bahçenin sağ altında küçük bir "örnek bahçe" etiketi.
  - **Tek hareket:** sayfa açılınca rüzgâr bahçeden bir kez geçer (ağaç katmanları 1.2 s sallanıp durur) ve bir daha tekrarlanmaz. İnce imleç paralaksı yalnız ince imleçlerde, katmanlar arası en fazla 12 px.
  - **Plandan sapma:** Poster hero tipinin planında başlık genellikle görselin altındadır. Burada başlık gökyüzü boşluğundadır, çünkü bahçenin kendisi hiçbir yazının altında kalmamalı.
  - **Telefon:** diorama dikey kırpım; gökte başlık, ortada bahçe, altta başparmak hizasında buton.
  - **Testler:** naming (yaşanmış, öğrenci kurgusu bir 3D bahçe; corpus'ta karşılığı yok) · generator (renkli gündüz zemini, partikül ve neon yok) · strip (yazısız da "birinin kendi bahçesi" okunuyor) · action (native link ve sonucu söyleyen etiket) · cost (LCP sıkıştırılmış render katmanından, WebGL yok) · phone.
- **SIGNATURE:** **Susan bitkiyi sulamak.** Dört işi var:
  1. aralıklı tekrarı (ürünün en zor anlatılan özelliğini) tek bir jestle anlatır;
  2. tanıtımda akşam bölümünün olayıdır;
  3. panelde gerçek tekrar girişidir: susan ağaca dokunmak o ünitenin tekrar setini açar ve set bitince ağaç doğrulur;
  4. hero'daki susmuş bitkiyle sayfanın başını ve ortasını bağlar.

  **Parametreler:**
  - basılı tutma 600 ms, ya da tek tık;
  - sulama kabı eğilir, su çizgisi 400 ms;
  - bitki 900 ms'de doğrulur (organic ease); yaprak doygunluğu %35'ten %100'e;
  - ardından tek bir yaprak açılır.

  **Erişim ve yedekler:**
  - Dokunmatik: dokun ya da basılı tut.
  - Klavye: "Sula" native buton, Enter/Space.
  - Hareket azaltılmış: iki durum arasında kesme; önce ve sonra yan yana statik gösterilir.
  - Maliyet tier'ı: **moments**. Tanıtımda önceden render edilmiş iki-üç kare ve CSS/SVG; panelde mevcut Bahce3D'de bir animasyon klibi.
  - Yedek: JS yoksa önce ve sonra kareleri ile bir cümle.
- **SCROLL MODEL:** native + Lenis. Saat geçişleri bölüm sınırlarında tema değişimi olarak; tek yapışkan sahne bölüm 3'te (kamera bahçenin üstüne çıkar, yaklaşık 120vh). Neden: persuade-experience karışımı, taranabilir okuma. Büyüme kaydırmaya bağlı değil; ziyaretçinin kendi elinde.
- **LOAD & CLOSE:** Preloader yok. Hero'nun gerçek varlıkları: şafak render'ının 3 katmanı (AVIF/WebP, toplam ≤ 450 KB, ilk katman preload), başlık metni HTML'de ve Outfit 800. Açılış `document.fonts.ready` ve ilk katmanı bekler; tavan 1 sn, sonra yine boyanır. Rüzgâr oturum başına bir kez (`sessionStorage`). Diğer saatlerin render'ları `IntersectionObserver` ile yüklenir. Son ekran: gece bahçesi şafağa döner, boş parsel ve "Kendi bahçeni kur", ardından öğretmen bölümü ve kapı tabelası altbilgisi. 404 ilk sürümle birlikte gelir.
- **DIVERGENCE:**
  - [site:agrumeafarm] — take: yalnız hareket etmesi gereken kısmı render et. Bahçe dioraması önceden render edilmiş katmandır; hareket yalnız rüzgâr, susan bitki ve kaydırıcıdaki ağaçtadır. GL bütçesi panelde kalır. refuse: eğik halkadaki kavanozlar, düşen meyve yükleyicisi, turuncu-bordo paleti, dönen dairesel slogan.
  - [site:eugeniagrab] — take: renk dikkatin ödülüdür. Susan bitki solgundur, sulanınca rengini geri kazanır; bahçe emek verildikçe renklenir. refuse: bitki kadrosu ve sırası, "bahçe terapisi" çerçevesi, kâğıt-mürekkep token seti, isim kelime avı yükleyicisi, ağır glb'ler.
  - [site:why-zero] — take: ilerledikçe açılan sistem, oyunların pazarlama sayfasına üstün geldiği tek şeydir; her jestin bir klavye ikizi olur. refuse: sıfır çizme jesti, parçalanan diploma, ZERO tüneli, XP sayacı, buz-nane paleti, içeriğin önündeki geçitler.
- **FINISH:** unreviewed and unshipped is unfinished — this build ends with a jury disposition and a ship report.
- **Seed:** SEED l7z4hh17nfka · DEALT 1 6 7 · ENGINES one-motif visitor-cast collage-to-index · STIMULI allotment-plan luggage-tag · USER OVERRIDE 2026-12-18 (dealt yön 7 "Tohum Künyesi" ikincil karta indirildi; kullanıcı kendi yönünü verdi) · ENGINE world-entered

## Page map
| # | Chapter / route | Beat (entrance · hold · exit) | Layout | Components (recipe id: keep · change · pair) | Notes |
|---|---|---|---|---|---|
| 1 | Bahçe kapısı · şafak | rüzgâr bir kez geçer · "Kendi bahçeni kur." ve buton, yaşanmış örnek bahçe, köşede susmuş bitki · güneş yükselir | | | |
| 2 | Tohum kulübesi · öğle | kulübe rafı · coin, ünite tohumu hakkı, sekiz tür (tohum coinle), süsler ve nadirlik · keseler tarhlara taşınır | | | |
| 3 | Tarhlar · ikindi başı | aynı ağaç üç evrede, fidan sürekli büyür · ustalık kaydırıcısı, künye kartı, doğrulanmış soru havuzu · kamera bahçenin üstüne çıkar | | | |
| 4 | Senin parselin · ikindi (kesinti) | boş parsel ve üç öğe · sürükle/klavye ile yerleştir, "Geç" · akşama dönüş | | | |
| 5 | Susan bitki · akşam (imza) | solgun bitki göl kıyısında · sula, doğrulsun; tekrar, Koç, plan · ışık batar | | | |
| 6 | Gece bahçesi ve kapanış · gece | ateşböcekleri, Streak Fidanı, dondurma örtüsü · boş parsel ve "Kendi bahçeni kur" · şafağa dönüş | | | |
| 7 | Öğretmenler için (bahçenin dışı) | sade giriş · üç sonuç cümlesi ve gerçek pano ekranı · "Öğretmen olarak başvur" (ikincil) | | | |
| — | Altbilgi | bahçe kapısı tabelası: linkler, "Giriş yap", yasal | | | |
| — | 404 | gece patikası · "Bu patika bir yere çıkmıyor" · bahçeye dönüş | | | |

## Motion score
| Moment | Trigger | Vocabulary (ease · duration · stagger) | Reduced-motion tier | Recipe |
|---|---|---|---|---|

## Budgets & tiers
- Entry JS (gz): · GL chunk (gz): tanıtımda 0 · Textures per scene: · Fonts (files / KB): · LCP target: ≤ 2.5 s (hero render katmanı) · Tiers: high / mid / low →
- Deep modes: motion gsap|none · webgl none on landing (önceden render edilmiş diorama) — because three.js 900 kB'lık vendor chunk'ı tanıtımın LCP'sini öldürür; canlı 3D panelde kalır
- Mode: full | quick | redesign from <url or dir>
- Found pictures: search — because botanik gravürler künye kartının arka yüzü için; ana imagery kendi 3D render'larımız

## Jury log
<!-- appended by awards:jury — date · disposition · D/U/C/Co · dev sub-scores · top fixes; component passes are marked `component` and a redesign's first score `baseline`; neither counts as a page round -->

## Ship log
<!-- appended by awards:ship — date · audit summary · captures · performance numbers -->

## Exceptions
- T01 — Outfit (başlık) ve Inter (gövde) reflex listesinde; FİDAN v1.2 marka taahhüdü, kullanıcı onaylı 2026-07-21/22.
