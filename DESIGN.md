---
name: LearnUp — Kendi Bahçen
description: Öğrencinin kendi kurduğu, üniteleri öğrendikçe büyüyen ve tekrar vakti susayan bahçe; tanıtım sayfası bu bahçede günün beş saatinde dolaşmaktır. FİDAN v1.2 çekirdeği üstünde doygun "Bahçe Saatleri" renkleri.
colors:
  ground: "#FFD3A8"
  ink: "#183121"
  accent: "#1E4620"
  kraft: "#D4A373"
  noon: "#B5E08C"
  afternoon: "#F4B23E"
  dusk: "#1F5F66"
  dusk-ink: "#FFF6E6"
  night: "#0C120E"
  night-ink: "#E6EFE7"
  firefly: "#F2D06B"
  outside: "#F4F7F4"
typography:
  display:
    fontFamily: "Outfit, Outfit Fallback, sans-serif"
    fontSize: "104px"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "-0.035em"
  h2:
    fontFamily: "Outfit, Outfit Fallback, sans-serif"
    fontSize: "52px"
    fontWeight: 800
    lineHeight: 1.0
    letterSpacing: "-0.025em"
  h3:
    fontFamily: "Outfit, Outfit Fallback, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, Inter Fallback, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, Inter Fallback, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.06em"
rounded:
  control: "12px"
  card: "20px"
  modal: "24px"
  pill: "999px"
spacing:
  unit: "4px"
  gutter: "60px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "#FFFFFF"
    rounded: "{rounded.control}"
    padding: "1rem 1.75rem"
  button-primary-dusk:
    backgroundColor: "{colors.afternoon}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  button-primary-night:
    backgroundColor: "{colors.firefly}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  section-noon:
    backgroundColor: "{colors.noon}"
    textColor: "{colors.ink}"
  section-dusk:
    backgroundColor: "{colors.dusk}"
    textColor: "{colors.dusk-ink}"
  section-night:
    backgroundColor: "{colors.night}"
    textColor: "{colors.night-ink}"
  section-outside:
    backgroundColor: "{colors.outside}"
    textColor: "{colors.ink}"
  kunye-card:
    backgroundColor: "{colors.kraft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
---

# LearnUp — Kendi Bahçen · design system

> **Kapsam ve konum.** Bu dosya `AWARDS.md` yön sözleşmesinin ("Kendi Bahçen", 2026-12-18) görsel sistemidir. FİDAN v1.2'nin (`docs/design/TASARIM-DILI.md`) yerine geçmez. FİDAN çekirdeği (orman yeşili mürekkep ve buton, toprak sarısı, radius ve boşluk dili, Outfit + Inter, "her ekranda tek birincil eylem", "asla yalnız renk", "null ≠ 0") aynen geçerli. Bahçe mekaniği (tohum, coin, büyüme, susama) `docs/design/BAHCE-KURALLARI.md` dosyasındadır; çelişkide o geçerlidir. Bu dosya üstüne şunları ekler: **Bahçe Saatleri** renk setleri, tanıtımın büyük tip ölçeği, susan bitki imzası, parsel kurma kesintisi ve künye kartı.
>
> **Durum.** Plan aşaması. `tokens.css`, `fonts.css` ve kod dosyaları yazılmadı. Değerler uygulama kartında `frontend-v2/src/index.css` katmanına birebir taşınır. Bu sürüm, önceki "Tohum Künyesi" `DESIGN.md`'nin yerini alır.

## Overview

- **Creative north star: Kendi Bahçen.** Öğrenci bahçesini kendisi kurar ve süsler:
  - Soru çözmek coin kazandırır. Bir ünitede ilk doğru cevap o ünitenin tohumunu kulübede açar; tohum coinle alınır.
  - Bir ünitenin ağacı yalnız o ünitenin konularında ustalaştıkça büyür.
  - Tekrar vakti gelen bitki **susar**: solar, boynu bükülür, sulanmayı bekler. Su kuyudan coinle alınır; bahçede soru çözülmez.
  - Ağaca dokununca künye kartı açılır; bu ikincil bir ayrıntıdır.
- **Colour strategy: theme-per-section, "Bahçe Saatleri".** Tanıtım sayfası bahçede bir gündür: şafak → öğle → ikindi → akşam → gece. Her bölüm bir saattir ve kendi doygun zeminini giyer. Kullanıcı kararıyla **soluk ya da pastel değil**: zeminler gerçek renklerdir (kayısı, taze yaprak, bal, göl turkuazı, orman gecesi). Ziyaretçi kaydırdıkça ışık değişir; ayrı bir dünyada yürüdüğü hissi buradan gelir.
  - **Açık mı koyu mu:** Sayfa gündüz açılır, çünkü öğrenci tanıtımı gündüz, telefonda ya da masa başında görür. Akşam ve gece yalnız birer bölümdür, günün doğal sırasıyla kazanılmıştır.
  - **Sabit kalanlar:** FİDAN çekirdeği her saatte sabittir: gündüz saatlerinde mürekkep `#183121`, buton orman/700 `#1E4620`; künye kraftı `#D4A373`.
  - **Bahçenin dışı:** Öğretmen bölümü bahçenin dışıdır ve FİDAN Gün Işığı zemininde (`#F4F7F4`) durur.
- **What this world refuses:**
  - **Kategori:** telefon maketi, rakam şeridi, derece öğrencisi yorumu, maskot, XP çubuğu, konfeti.
  - **Ödül sitesi kalıbı:** tüm sayfa gece ve neon, partikül alanı, dönen tek 3D ağaç, imleç yaprak izi.
  - **Şablon iskeleti:** sol alt başlık ve buton ikilisi.
  - **Eklentinin kendi kalıbı:** kaydırmaya bağlı büyüme, kenarda sayaç, kodla çizilmiş her görsel, açık zemine tek vurgu.
- **Calibration:**
  - [site:agrumeafarm]: statik olan önceden render edilmiş görsel kalır; hareket yalnız tek yüzeyde. Burada diorama katmanları render; hareket yalnız rüzgâr, susan bitki ve kaydırıcıdaki ağaçta.
  - [site:eugeniagrab]: konu tek doygun şeydir ve rengi emekle kazanır. Burada zemin de doygun olduğu için kural tersine işler: susan bitki zeminin en soluk şeyidir ve sulanınca bahçenin geri kalanı kadar renklenir.
  - [site:why-zero]: her jestin klavye ikizi var. Burada sulama, parsel kurma ve kaydırıcı native kontrollerdir.

## Colors

**Bahçe Saatleri** (`data-theme` değerleri; her blok yalnız `--ground`, `--ink`, `--accent` atar):

| Saat (`data-theme`) | Bölüm | ground | ink | accent (tek birincil buton dolgusu · metni) | Not |
|---|---|---|---|---|---|
| `safak` | 1 Bahçe kapısı | `#FFD3A8` kayısı | `#183121` | `#1E4620` · beyaz | hero; render'ın gök tonu bu zemine erir |
| `ogle` | 2 Tohum kulübesi | `#B5E08C` taze yaprak | `#183121` | `#1E4620` · beyaz | |
| `ikindi` | 3 Tarhlar · 4 Parselin | `#F4B23E` bal | `#183121` | `#1E4620` · beyaz | iki bölüm aynı saat; düzen değişir |
| `aksam` | 5 Susan bitki | `#1F5F66` göl turkuazı | `#FFF6E6` | `#F4B23E` · `#183121` | buton bal rengine döner |
| `gece` | 6 Gece bahçesi ve kapanış | `#0C120E` (FİDAN Gece Ormanı) | `#E6EFE7` | `#F2D06B` ateşböceği · `#183121` | |
| `disari` | 7 Öğretmenler · altbilgi | `#F4F7F4` (FİDAN Gün Işığı) | `#183121` | `#1E4620` · beyaz | bahçenin dışı, sade |

- **Ton sayısı:** dosyada altı ton ailesi var: kayısı, yeşil, bal, turkuaz, gece yeşili, kraft. C03 sınırında; yeni ton eklenmez.
- **Türetilmiş değerler:** `--muted` ve `--line` her saatte `color-mix(in oklab, var(--ink) 72% / 14%, var(--ground))` ile türetilir, yeni ton değildir.
- **Kroma nereden gelir:** zeminden ve 3D render'lardan (Akçaağaç turuncusu, Mavi Çam, çiçekli tarhlar, göl). Ders renkleri (FİDAN §2) yalnız künye kartındaki ve analiz ekranlarındaki çiplerde kullanılır.
- **Susan bitki:** render'da %35 doygunlukla; sulanınca %100.

**Kontrast (hesaplandı, WCAG):**

| Çift | Oran | Durum |
|---|---|---|
| `#183121` / şafak `#FFD3A8` | 10.09:1 | gövde ✓ |
| `#1E4620` buton kenarı / şafak | 7.75:1 | ✓ |
| `#183121` / öğle `#B5E08C` | 9.34:1 | ✓ |
| `#1E4620` / öğle | 7.17:1 | ✓ |
| `#183121` / ikindi `#F4B23E` | 7.52:1 | ✓ |
| `#1E4620` / ikindi | 5.78:1 | ✓ |
| beyaz / `#1E4620` (buton metni) | 10.76:1 | ✓ |
| `#FFF6E6` / akşam `#1F5F66` | 6.78:1 | gövde ✓ |
| `#F4B23E` buton ve odak / akşam | 3.91:1 | büyük metin ve odak halkası ✓; **gövde metni olarak kullanılmaz** |
| `#183121` / `#F4B23E` (akşam buton metni) | 7.52:1 | ✓ |
| `#E6EFE7` / gece `#0C120E` | 16.12:1 | ✓ |
| `#F2D06B` / gece | 12.64:1 | buton ve odak ✓ |
| `#183121` / `#F2D06B` (gece buton metni) | 9.34:1 | ✓ |
| `#183121` / dışarı `#F4F7F4` | 12.97:1 | ✓ |
| `#183121` / kraft `#D4A373` | 6.19:1 | künye kartı ✓ |

- **Tek uyarı:** FİDAN'ın gece CTA'sı `#2E6B47`, gece zemininde 2.99:1 kalıyor ve buton sınırı olarak yetersiz. Tanıtımın gece bölümünde bu yüzden ateşböceği sarısı kullanılır. Panelin Gece Ormanı teması FİDAN'da kalır; orada buton zaten cam kart üstünde duruyor.

## Typography

- **Ses:** Bahçe geniş, yuvarlak ve sıcak konuşur; kalın ve büyük, bir bahçe kapısındaki boyalı tabela gibi. Gövde sakin ve okunur.
- **Kontrat (iki yüz):**

| Rol | Yüz | Kaynak · lisans |
|---|---|---|
| Başlık | **Outfit** 700/800 | Google Fonts · OFL-1.1 · self-host woff2 |
| Gövde, etiket, künye rakamları | **Inter** 400/600 (tablo rakamları `tnum`) | rsms/Google Fonts · OFL-1.1 · self-host |

- **AhmiCode bırakıldı:** künye artık ikincil bir kart ve üçüncü bir yüzü taşımıyor. Önceki specimen `.awards/type/specimen.png` dosyasında arşiv olarak duruyor.
- **T01:** Outfit ve Inter reflex listesinde. Marka taahhüdü olarak kalıyorlar; istisna `AWARDS.md ## Exceptions`'a yazıldı.

**Ölçek (artboard 1440, vw-lock; 768 altında sabit):**

| Token | clamp() | 1440 | 390 | Ayar |
|---|---|---|---|---|
| `--display` | `clamp(2.75rem, 7.2222vw, 6.5rem)` | 104 px | 44 px | 800 · 0.94 · −0.035em |
| `--h2` | `clamp(2rem, 3.6111vw, 3.25rem)` | 52 px | 32 px | 800 · 1.0 · −0.025em |
| `--h3` | `1.5rem` | 24 px | 24 px | 700 · 1.2 · −0.01em |
| `--body` | `clamp(1rem, 1.25vw, 1.125rem)` | 18 px | 16 px | 400 · 1.6 |
| `--label` | `0.75rem` | 12 px | 12 px | Inter 600 · büyük harf · +0.06em |

- **Başlık kompozisyonu:** "Kendi bahçeni kur." iki satırda, hero'nun gök boşluğuna (sol 7 sütun) sığar. 104 px, 7.2 vw; 13 vw tavanının altında.
- **Etiket kuralı:** Etiketler yalnız künye kartında ve "örnek bahçe" ibaresinde; başlıkların üstünde etiket yok.
- **Matematik:** KaTeX kendi fontunda kalır.
- **Yükleme:**
  - 3 dosya: Outfit 800, Outfit 700, Inter variable. Toplam 400 KB'ın altında.
  - `font-display: swap` ve `size-adjust` ile ölçüleri eşlenmiş fallback'ler; yalnız Outfit 800 preload edilir.
  - Satır bölme ancak `document.fonts.ready` sonrası.

## Layout

- **Artboard 1440**, 12 sütun. Metin içeriği en fazla 1152 px; render'lar kenardan kenara.
- **Gutter** `clamp(16px, 4.1667vw, 60px)`; **unit** 4 px.
- **Bölümler:** her bölüm en az 100svh ve kendi saat zemininde. Ardışık iki bölüm aynı düzeni paylaşmaz:

| # | Bölüm · saat | Masaüstü düzen | Telefon |
|---|---|---|---|
| 1 | Bahçe kapısı · şafak | tam ekran diorama; başlık sol üst gök boşluğunda (7 sütun), buton altında; sağ altta "örnek bahçe" | dikey kırpım; gök + başlık, bahçe, altta buton |
| 2 | Tohum kulübesi · öğle | sağda kulübe rafı render'ı (7 sütun), solda üç nokta; sekiz tür rafta kese olarak yan yana | raf yatay ray, noktalar altında |
| 3 | Tarhlar · ikindi | ortada geniş sahne: aynı ağaç, altında ustalık kaydırıcısı; künye kartı ağacın yanında açılır | ağaç tam genişlik, kaydırıcı başparmak hizasında |
| 4 | Senin parselin · ikindi | solda 4×3 parsel ızgarası (yarı yükseklikten bakış), sağda üç öğe ve "Geç" | parsel üstte, öğeler altta yatay |
| 5 | Susan bitki · akşam | göl kıyısı geniş render; bitki ekranın sağ üçte birinde, "Sula" yanında; metin sol altta, üç nokta | bitki ortada, buton altında |
| 6 | Gece bahçesi ve kapanış | ateşböcekli tam ekran gece render'ı; ortada boş parsel ve "Kendi bahçeni kur" | aynı, dikey |
| 7 | Öğretmenler için · dışarı | sade iki sütun: solda başlık ve üç sonuç cümlesi, sağda gerçek pano ekranı (HTML, "örnek veri") | dikey yığın |
| — | Altbilgi | kapı tabelası: tahta tabela biçimli blok, linkler ve "Giriş yap" | aynı |

- **Metin ölçüsü:** gövde en fazla 64 karakter.
- **Kaba imleçte** sürükleme yerine dokunma; paralaks kapalı.
- **Boyut değişiminde** sayfa yeniden yüklenmez.

## Elevation & Depth

- **Malzeme politikası: yumuşak ışıklı render dünyası ve önünde mat kartlar.**
  - Bahçe derinliğini render'ın kendi ışığından ve katman paralaksından alır.
  - DOM kartları (künye kartı, kulübe noktaları) FİDAN `golge/kart` gölgesi ile durur; saatin zemin tonuna göre gölge rengi mürekkepten karıştırılır.
- **Cam:** sayfa başına **tek** cam parça, bahçenin üstünde yüzen nav. Kartlar mattır.
- **Parıltı:** `golge/parilti` yalnız birincil buton hover'ında ve susan bitki doğrulduğu anda.
- **Ateşböcekleri:** yalnız gece bölümünde ve render'ın bir parçası (6–10 tane, yavaş). Partikül alanı değil; tümü `aria-hidden`.
- **Doku:** künye kartında hafif kraft lifi (en fazla %6). Zeminde grain yok; zeminler düz renk ve gök geçişi render'da.

## Shapes

- **Radius:** FİDAN'daki gibi kontroller `12`, kartlar `20`, modal `24`. Tür ve nadirlik çipleri `999` (pill), yalnız kulübe rafında.
- **Künye kartı silüeti:** üst köşeler 45° pah, üstte delik ve ip.
- **Altbilgi tabelası:** iki dikme üstünde tahta levha; köşeler 8 px.
- **İkonlar:** 1.75 px yuvarlak uçlu çizgi (FİDAN seti). Sulama kabı ikonu bu sete eklenecek tek yeni ikon.
- **Kırpım:** render'lar dikdörtgen kırpılır; yırtık ya da organik maske yok.

## Components

### Hero: yaşanmış bahçe
- **Diorama:** üç render katmanı: gök, bahçe, ön plan çiçekleri. Her biri AVIF ve WebP; ilk katman preload. İçeriği:
  - farklı aşamalarda 7–9 ağaç;
  - çiçekli tarhlar ve patika;
  - göl kıyısında kameriye;
  - geyik totemi ve mantarlar;
  - **köşede susmuş tek bir bitki**.
- **Başlık, alt cümle ve buton** DOM'da, gök boşluğunda.
- **Birincil:** `<a href="/kayit">Kendi bahçeni kur</a>`, orman/700, beyaz metin, en az 48 px yükseklik.
- **İkincil:** navda "Giriş yap".
- **Durumlar:** varsayılan · hover (`golge/parilti`, 2 px yükselme) · odak (2 px `#1E4620` halka, 4 px ofset) · basılı.
- **Hareket:** rüzgâr oturum başına bir kez, 1.2 s. İnce imleçte paralaks en fazla 12 px.
- **Erişilebilirlik:** render'lar tek bir `alt` metniyle tanımlanır: "Bir öğrencinin aylar içinde kurduğu örnek bahçe: farklı boylarda ağaçlar, göl kıyısında kameriye, bir köşede susamış bir bitki."

### Tohum rafı (bölüm 2)
- **İçerik:** sekiz tür, sekiz kese, her birinde tür adı. Coinin işi kelimeyle yazılır: "Coin: tohum, tür, süs. Büyüme: yalnız ustalık."
- **Nadirlik:** beş kelime (yaygın → efsanevi) pill çip olarak; kelime ve renk birlikte.
- **Etkileşim:** keseler link değildir, yalnız görseldir; hover'da kese 3° eğilir.

### Ustalık kaydırıcısı (bölüm 3)
- **Kontrol:** native `<input type="range">`, 0–100 arası, 3 evre: tohum · fidan · ulu ağaç. Fidan evresinde ağaç ustalıkla sürekli büyür (bkz. `docs/design/BAHCE-KURALLARI.md`, Evreler).
- **Davranış:** evre değişince ağaç bir sonraki modele geçer (çapraz soluklaşma 300 ms); fidan evresinde kaydırıcı 4–6 ara render karesi arasında akar. Değer metni: "Ustalık %64 · fidan".
- **Klavye:** ok tuşları ve Home/End.
- **Hareket azaltılmış:** anında geçiş.
- **Künye kartı:** ağaçla birlikte açılır.

### Bahçe oyunu arayüzü (2026-12-22)
- **Kural:** sahnenin üstünde beyaz, cam ya da düz panel yok; emoji ve satır satır ürün listesi yok. Arayüz bahçenin kendi nesnelerinden kurulur.
- **Üç malzeme:** tahta (tabela, düğme, raf, çerçeve), kraft etiket (bilgi), kütük dilimi (araç düğmeleri). Yazı ya bu nesnelerin üstündedir ya da koyu konturla doğrudan sahnenin üstünde.
- **Yazı:** başlık, düğme ve sayılar **Grandstander 800** (elle kesilmiş tabela harfi, OFL); açıklamalar Inter. Grandstander yalnız oyunda kullanılır, panel ve tanıtım Outfit'te kalır.
- **Düğme:** birincil yeşil boyalı tahta, ikincil ham tahta. Ekranda tek yeşil tahta.
- **Kulübe:** tam ekran raflı dükkân. Her tür kendi baskılı kesesinde; fiyat rafın alnındaki etikette; seçilen ürün tezgâhtaki kraft etikette. Modeli olmayan süsler tek kapalı sandıkta.
- **Ustalık:** çubuk değil dal; %25 ve %80'de tomurcuk, geçilen yapraklar dolu.
- **Görseller:** oyunun modellerinden aynı ışıkla render (`prototipler/bahce-3d/araclar/arayuz`). Stok ikon seti yalnız kütük düğmelerdeki yön, göz, kilit ve kapatma işaretlerinde.
- **Performans:** kulübe açıkken 3B sahne çizilmez.

### Künye kartı (ikincil; tanıtım ve panel)
- **Görünüm:** kraft yüzey, Inter. Bir ağaca dokununca ağacın yanında açılır (panelde mevcut seçili bitki panelinin yerine).
- **Alanlar:** ders çipi · ünite adı ve konuları · aşama · tür · an satırları (ilk soru, aşama atlatan sorular, en zor soru; tarih ve soruya link).
- **Veri:** satırlar yalnız sunucudan gelir; hiç an yoksa "Henüz bir an yok."
- **Süsler künye taşımaz.**
- **Durumlar:** açık · kapalı · odak · boş · uzun ad (iki satır, sonra üç nokta).
- **Erişilebilirlik:** `dialog` değil, ağacın düğmesine bağlı bir disclosure; Esc ile kapanır.

### Parsel kurma (bölüm 4, kesinti)
- **Düzen:** 4×3 boş parsel; üç öğe: Akçaağaç kesesi, kameriye, geyik totemi.
- **Etkileşim:**
  - Fare: sürükle ve bırak.
  - Dokunmatik: öğeye dokun, sonra hücreye dokun.
  - Klavye: öğeyi seç, ok tuşlarıyla hücre seç, Enter ile yerleştir.
  - Her yerleştirmede render hücresi dolar (400 ms).
- **Sonuç:** üçü de yerleşince tek cümle: "İşte senin parselin. Gerisi senin kararın." **"Geç"** bağlantısı her zaman görünür. Bu bölüm bir kapı değildir; sayfa onsuz da akar.
- **Veri:** ziyaretçinin parseli kayda taşınmaz (backend yok); sayfa bunu vaat etmez.
- **Hareket azaltılmış:** anında yerleşim.

### Susan bitki (bölüm 5, imza)
- **Görünüm:** göl kıyısında solgun (%35 doygunluk), boynu bükük bitki. Yanında tek native buton **"Sula"** (akşam saatinde bal rengi dolgu, mürekkep metin).
- **Davranış:** basılı tutma 600 ms ya da tek tık. Sulama kabı eğilir, su çizgisi 400 ms. Bitki 900 ms'de doğrulur, doygunluk %100'e çıkar, bir yaprak açılır.
- **Metin (üç nokta):**
  - "Tekrar vakti gelen ünite susar."
  - "Kuyudan coinle su al, susayan ağacını sula."
  - "Koç ve çalışma planın hangi bitkinin susadığını sana söyler."
- **Panelde:** öğrenci kuyudan coinle su alır, kovayı susan ağaca götürür; sulayınca ağaç doğrulur (mevcut Bahce3D'ye bir animasyon klibi). Bahçede soru çözülmez.
- **Durumlar:** susuz · sulanıyor · doğrulmuş · hareket azaltılmış (önce ve sonra yan yana statik, buton "Doğrulmuş halini gör").
- **Erişilebilirlik:** durum `aria-live="polite"` ile okunur: "Ağaç sulandı."

### Gece bahçesi ve kapanış (bölüm 6)
- **İçerik:** Streak Fidanı, seri sayısı ve dondurma hakkı (bitkinin üstünde ince bir örtü). Örnek sayılar "örnek" diye etiketli.
- **Kapanış:** ortada boş parsel ve tek birincil **"Kendi bahçeni kur"** (ateşböceği sarısı dolgu, mürekkep metin).
- **Çıkış:** tema şafağa döner ve öğretmen bölümüne bağlanır.

### Öğretmenler için (bölüm 7)
- **Ton:** Bahçenin dışı. FİDAN Gün Işığı; oyun dili, render, saat değişimi ve hareket yok (ekran görüntüsü yalnız bir kez maskeyle belirir).
- **Başlık:** "Sınıfını tek panodan izle."
- **Üç sonuç cümlesi:** kazanım ısı haritası · öğrenci analizi · ödev atölyesi. Sayı uydurulmaz.
- **Görsel:** sağda gerçek Sınıf Panosu, HTML ile ve "örnek veri" etiketli.
- **Eylem:** tek ikincil (outline) "Öğretmen olarak başvur".

### Altbilgi ve 404
- **Altbilgi:** kapı tabelası; linkler, "Giriş yap", yasal metinler. Sosyal ikon satırı yok.
- **404:** gece patikası render'ı ve "Bu patika bir yere çıkmıyor", bahçeye dönüş linki.

### Buton ve link
- **FİDAN §7 aynen:** her bölümde tek birincil; ikincil outline mürekkep rengi; radius 12.
- **Linkler:** mürekkep rengi, altı çizili. Akşam ve gecede link rengi zemin mürekkebidir; vurgu rengi metinde kullanılmaz.

## Motion

- **Register: organic** (bahçe, rüzgâr, su).
  - `--ease-out-expo: cubic-bezier(0.33, 1, 0.68, 1)` (varışlar)
  - `--ease-in-out-expo: cubic-bezier(0.45, 0, 0.55, 1)` (yolculuk)
  - `--ease-theme: cubic-bezier(0.45, 0, 0.55, 1)` (saat geçişi)
  - `--dur-feedback: 160ms` · `--dur-routine: 400ms` · `--dur-hero: 1200ms`
  - stagger `0.06s`
- **Saat geçişi:** bölüm sınırında zemin token'ları 700 ms'de geçer; `theme-color` aynı anda güncellenir. Render'ın gök katmanı yeni saatin karesine çapraz soluklaşır.
- **Bölüm başına tek an:**
  1. rüzgâr
  2. keselerin tarhlara kayması
  3. kaydırıcıyla büyüme (ziyaretçinin elinde)
  4. parsel hücrelerinin dolması
  5. **sulama (imza)**
  6. ateşböcekleri ve şafağa dönüş
  7. öğretmen bölümünde hareket yok
- **Hareket azaltılmış katmanlar:**
  - **full:** yukarıdaki her şey.
  - **reduced:** rüzgâr ve paralaks yok; saat geçişi 120 ms; sulama ve büyüme kesme.
  - **static:** her bölüm son durumunda; susan bitki önce ve sonra yan yana.
- **Süreler kısalır** (feedback 0, routine 120 ms, hero 200 ms). Genel animasyon kapatma yok.

## Browser surfaces

| Yüzey | Gündüz saatleri | Akşam | Gece |
|---|---|---|---|
| `::selection` | zemin `#1E4620`, metin beyaz | zemin `#F4B23E`, metin `#183121` | zemin `#F2D06B`, metin `#183121` |
| `caret-color` | `#1E4620` | `#F4B23E` | `#F2D06B` |
| `:focus-visible` | 2 px `#1E4620`, 4 px ofset | 2 px `#F4B23E` | 2 px `#F2D06B` |
| scrollbar | ince, başparmak mürekkep %35 | `#FFF6E6` %35 | `#E6EFE7` %35 |
| `color-scheme` | `light` | `dark` | `dark` |
| `theme-color` | o saatin zemini (`#FFD3A8` / `#B5E08C` / `#F4B23E`) | `#1F5F66` | `#0C120E` |

- **Favicon:** mürekkep rengiyle tek bir filiz silüeti.
- **OG görseli:** şafak dioramasının kırpımı ve "Kendi bahçeni kur." Sonradan üretilecek.
- **404:** aynı dünyada, gece patikası.

## Do's and Don'ts

- **Do** her bölümü bahçede bir yer ve günün bir saati olarak tasarla; ardışık iki bölüm aynı düzeni paylaşmasın.
- **Do** zeminleri doygun tut: kayısı, taze yaprak, bal, göl turkuazı, orman gecesi. Soluk adaçayı yalnız bahçenin dışında (öğretmen bölümü).
- **Do** büyümeyi yalnız ustalığa bağla. Coin süs ve ağaç türü alır; "coinle büyüt" hiçbir yerde yazmaz.
- **Do** susan bitkiyi hero'da sessizce göster; akşam bölümünde ziyaretçiye sulat.
- **Do** örnek bahçeyi, örnek sayıları ve örnek verileri "örnek" diye etiketle.
- **Don't** hero'ya soru, oyun ya da kapı koyma. Hero: yaşanmış bahçe, başlık, "Kendi bahçeni kur".
- **Don't** künyeyi öne çıkarma. Künye ağaca dokununca açılan bir karttır.
- **Don't** tanıtıma canlı three.js yükleme; diorama önceden render edilmiş katmanlardır, canlı 3D panelde kalır.
- **Don't** akşamda bal rengini (3.91:1) gövde metni olarak kullanma; geceyi partikül alanına, ateşböceklerini dekora çevirme.
- **Don't** öğretmen bölümüne bahçe dili, render ya da saat değişimi taşıma.

## Açık riskler ve backend notları

### Açık riskler

- **Render seti için model yok.**
  - **Durum:** Mevcut Bahce3D modelleri kodla üretilmiş basit primitiflerdir; dosya tabanlı model (glb/fbx) yoktur. Bu primitiflerden alınan render'lar, hero'nun istediği "zengin, yaşanmış bahçe" düzeyine ulaşmaz.
  - **Gereken:** Render seti için daha kaliteli modeller, Blender'da modelleme ya da Meshy ile üretim:
    - sekiz ağaç türü, her biri üç evrede (tohum · fidan · ulu ağaç; tohum bütün türlerde ortak) ve susuz hali. Kaynak: Quaternius Stylized Nature MegaKit (CC0), `learnup-render/assets/quaternius`;
    - dekorlar: kameriye, totemler, mantarlar;
    - zemin, patika, göl kıyısı ve çiçekli tarhlar;
    - sulama kabı.
  - **Sonra:** beş saat için ışık ayarı ve katmanlı diorama render'ı: hero, kulübe rafı, üç evreli büyüyen ağaç dizisi, parsel hücreleri, susan bitkinin iki-üç karesi, gece ve 404.
  - **Etiket ve lisans:** Üretilen ya da Meshy'den alınan modeller sentetik diye etiketlenir. Meshy çıktılarının lisans ve ticari kullanım koşulları kullanılmadan önce kontrol edilir.
  - **Stil birliği:** Panelde canlı 3D'nin de aynı modellere geçmesi istenirse, glb + Draco/KTX2 boru hattı ve poligon bütçesi ayrı bir karar. Tanıtım render'ları ile paneldeki primitifler arasındaki stil farkı ayrı bir risk.
- **Hero testi bekleniyor.** Hero görünümü kullanıcı tarafından Blender'da test ediliyor. `awards:structure` ve sonraki adımlar bu sonuca kadar beklemede. Test sonucu renk saatlerini, kompozisyonu ya da render katmanlarını değiştirirse bu dosya önce güncellenir.

### Backend notları

- **Tohum hakkı (kullanıcı kararı, 2026-12-19):** Bir **ünitede** ilk doğru cevap verildiğinde o ünitenin tohumu tohum kulübesinde açılır; tohum coinle, türüne göre fiyatla alınır. Öğrenci nereye dikeceğini kendisi seçer (mevcut "Dik → yerleştirme modu → zemine tıkla" akışı). Her ünitenin tek ağacı olur; sonraki doğru cevaplar ustalığı artırır. Ayrıntı: `docs/design/BAHCE-KURALLARI.md`.
- **Coin:** ünite tohumunu, tür değiştirmeyi, süs eşyasını ve bahçe genişletmeyi alır. Coin kuyudan su da alır (susamış ağacı canlandırır). Coin büyüme ya da evre satın almaz. Fiyat ve kilit otoritesi sunucuda kalır.
- **Ünite ağacı:** ağaç ile ünite bağı (`konular.unite`); evre ve evre içi boy, ünitedeki kazanımların ustalığından sunucuda hesaplanır (üç evre, fidanda sürekli büyüme); tekrar motorundan "susuz" durumu gelir ve ağaç coinle alınan suyla sulanınca kalkar. Künye anları (ilk soru, aşama atlatan sorular, en zor soru) sunucuda kaydedilir.
- **Geçiş kuralı (kullanıcı kararı):** Bugüne kadar coinle satın alınmış ağaçlar **silinmez**. Bahçede **"süs ağacı"** olarak kalırlar:
  - üniteye bağlanmazlar, büyümezler, susamazlar ve künye taşımazlar;
  - yerleri ve türleri korunur, taşınabilir ve sökülebilirler (mevcut Taşı/Sök akışı);
  - ağaca dokununca künye yerine standart eşya paneli açılır, "Süs ağacı" diye kelimeyle etiketlenir.
  - Veri modelinde konu ağacı ile süs ağacı ayrı bir alanla ayrılır (ör. `kind: 'unite' | 'sus'` ya da nullable ünite alanı). Mevcut kayıtlar migration'da süs ağacı olarak işaretlenir.
- **Market:** `_seed` ürünleri **ünite tohumu** olarak kalır, ama yalnız hakkı açılmış bir ünite için satın alınabilir. Market ayrıca süs eşyalarını, tür değiştirmeyi ve bahçe genişletmeyi satar. Mevcut `_mature` ürünlerinin süs ağacı olarak satılmaya devam edip etmeyeceği açık bir ürün kararı.
