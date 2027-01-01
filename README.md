# LearnUp

LearnUp, kişiselleştirilmiş ve adapte olan dinamik öğrenme süreçleriyle öğrencilerin sınav maratonunu optimize eden tam teşekküllü bir YKS/LGS hazırlık platformudur.

Proje seti; React + Vite SPA mimarisine sahip frontend bileşenini, Bun/Express mimarisiyle güçlendirilmiş backend/worker mikroservislerini ve Supabase + Redis ile kurgulanmış esnek veri katmanını içeren ölçeklenebilir bir monorepo yapısıdır.

## İçindekiler

- [Genel Bakış](#genel-bakış)
- [Sistem Mimarisi](#sistem-mimarisi)
- [Neler Yapıldı](#neler-yapıldı)
- [Ekranlar](#ekranlar)
- [Teknoloji Yığını](#teknoloji-yığını)
- [Proje Yapısı](#proje-yapısı)
- [Ön Koşullar](#ön-koşullar)
- [Ortam Değişkenleri](#ortam-değişkenleri)
- [Veritabanını Kurma](#veritabanını-kurma)
- [Yerel Geliştirme](#yerel-geliştirme)
- [Canlıya Alma](#canlıya-alma)
- [Bakım](#bakım)
- [Testler](#testler)
- [Sorun Giderme](#sorun-giderme)

## Genel Bakış

- `frontend-v2/` — React 19 + Vite 8 SPA. Build sonucu `nginx` tarafından sunulur.
- `learnup-brain/` — Bun tabanlı API sunucusu ve arka plan worker'ı.
- `supabase/` — Veritabanının ilk şeması ve erişim kuralları.
- `docker-compose.yml` — Yerel çalıştırma. `docker-compose.prod.yml` — canlı ortam (otomatik HTTPS).
- `deploy/` — nginx ve Caddy ayarları.

## Sistem Mimarisi

![Sistem mimarisi](docs/gorseller/01-sistem-mimarisi.png)

İstek akışı:

1. Kullanıcı tarayıcıdan React/Vite SPA'ya erişir.
2. Nginx statik dosyaları sunar ve `/api` isteklerini iki API düğümüne (`brain`, `brain2`) `least_conn` ile dağıtır. Bu strateji, uzun açık kalan SSE sohbet bağlantılarının tek düğümde birikmesini önler.
3. Bun üzerinde çalışan Express API; kimlik doğrulama, yetkilendirme, iş mantığı, LLM çağrıları ve Supabase erişimini yönetir. API düğümleri durumsuzdur, bu yüzden yatay olarak çoğaltılabilir.
4. Uzun süren yapay zeka görevleri Redis Streams kuyruğuna yazılır; iki worker aynı consumer group üzerinden görevleri paylaşır. Görev sahiplenme CAS benzeri bir kontrolle yapılır, zamanlanmış işler Redis leader lock ile tek worker'da koşar.
5. Kalıcı veri Supabase Postgres'tedir (Auth, RLS, pgvector). Redis kalıcı veri deposu değildir; kuyruk, cache, hız sınırı ve oturum defteri için kullanılır.

![Servis topolojisi](docs/gorseller/12-servis-topolojisi.png)

### Backend katmanları (`learnup-brain/src`)

- `routes/` — API uçları, tamamı `/api/v1` altında.
- `middleware/` — `requireAuth` → `oturumKapisi` → `requireAktifHesap` → rol/kapsam kontrolü → hız sınırı zinciri.
- `agents/` — ajan modülleri ve Redis bus katmanı.
- `workers/` — arka plan worker süreci.
- `lib/` — soru üretimi, RAG, model yönlendirici, ustalık (mastery), planlayıcı, oturum ve yetki servisleri.
- `scripts/` — veri aktarımı, seed, eval, etiketleme ve bakım scriptleri.

### Frontend yapısı (`frontend-v2/src`)

- `App.tsx` — rol bazlı rota ağacı, lazy-loaded ekranlar.
- `screens/` — öğrenci ekranları; `screens/sinif/` öğretmen, `screens/kule/` yönetici ekranları.
- `lib/api.js` — Supabase oturumundan JWT alıp backend'e `Authorization: Bearer` ile gönderen API istemcisi.

## Neler Yapıldı

**Yapay zeka soru hattı.** Pratik soruları dil modeli üretiyor; ancak her soru öğrenciye ulaşmadan önce otomatik bir kalite hattından geçiyor: eksik alanlı soruların ayıklanması, benzerlik eşiğiyle çalışan özgünlük bariyeri, LaTeX ve şık dengesi kontrolü, son olarak da soruyu baştan çözüp kök–şık–çözüm tutarlılığına bakan ikinci bir "hakem" modeli. Doğrulanmayan soru havuza giremez, yalnız kayda geçer.

![Soru üretim ve doğrulama hattı](docs/gorseller/07-soru-uretim-dogrulama.png)

**RAG ve maliyet kontrolü.** pgvector ile bağlam getirme; hata durumunda sıradaki modele geçen model zinciri; soru üretiminde önce ücretsiz modeller denenir, paralı model yalnız onlar yetmediğinde devreye girer. Soruyu yazan modelle denetleyen model ayrıdır.

**Veri hatları.** 14 ders ve 907 MEB kazanımlık müfredat aktarımı; 2.210 ham kayıttan tekilleştirilmiş 1.730 çıkmış soru ve 1.695 sorunun zorluk etiketlemesi (kolay / orta / zor). Çıkmış sorular arayüzde yayımlanmaz, yalnız RAG bağlamı olarak kullanılır.

**Üç rol, üç panel.**
- Öğrenci: Bugün (günlük hedef ve sıradaki iş), Konular, Plan, Koç (yapay zeka sohbeti), Bahçem, Analizler, ödevler ve profil.
- Öğretmen: sınıf panosu, kazanım ısı haritası, öğrenci detay görünümü, ödev atölyesi, öğrenci karşılaştırma.
- Yönetici: kullanıcı ve sınıf yönetimi, soru havuzu, özgünlük denetimi, değiştirilemez denetim kaydı.

**3B bahçe oyunu.** Öğrenci seçtiği karakterle bahçesinde gezer. Doğru cevaplar coin kazandırır; coinle tohum, süs ve su alınır. Ağaçlar yalnız o ünitenin konuları öğrenildikçe büyür, tekrar vakti gelince susar. Bahçe bağlantıyla paylaşılabilir. Oyun `BAHCE_OYUNU=on` ile açılır; kuralları [`docs/design/BAHCE-KURALLARI.md`](docs/design/BAHCE-KURALLARI.md) dosyasındadır.

**Plan ve soru ekranı.** Öğrenci hazır bir plan seçer ya da konularını ve süresini kendisi belirler; sunucu konuları günlere dağıtır. Soru ve ödev ekranlarında sorunun üstüne çizim yapmaya yarayan kalemlik vardır (kalem, fosforlu, silgi, geri al).

**Tanıtım ve gizlilik.** Giriş yapmadan açılan tanıtım sayfasında örnek soru çözülebilir. Gizlilik sayfası hangi bilginin nerede tutulduğunu ve hesabın nasıl silineceğini anlatır.

**Ölçeklenebilir altyapı.** Durumsuz iki API düğümü, nginx yük dengeleme, Redis Streams kuyruğu ve iki worker; yerelde toplam 7 servis Docker Compose ile ayağa kalkar. Canlı kurulum tek worker ile başlar, gerekirse `--scale worker=2` ile çoğaltılır.

**Güvenlik.** JWT/JWKS doğrulama, Supabase RLS, rol ve öğretmen kapsam kontrolü, Redis destekli oturum iptali, Helmet ve CORS kısıtları, üç kademeli hız sınırı (nginx IP limiti, Express'te dakikalık sınırlar, sohbet ve üretim için günlük tavanlar). Rol alanı üzerinden yetki yükseltme açığı bulunup kapatıldı.

**Kalite.** GitHub Actions CI hattı (tip denetimi, lint, test, build, bahçe oyunu için gerçek Chrome'da uçtan uca test) ve CI'da koşan 430'dan fazla test. CI ayrıca canlı ortam kurulumunu gerçekten ayağa kaldırıp dener. 84 bulguluk mantık hatası denetimi dört fazda kapatıldı. k6 ile katmanlı yük testi yapıldı (sağlık ucunda 600 istek/sn'de p95 5,8 ms, 0 hata).

## Ekranlar

| Öğrenci — günlük ekran | Öğretmen — kazanım ısı haritası |
| --- | --- |
| ![Öğrenci günlük ekranı](docs/gorseller/20-ogrenci-bugun.png) | ![Öğretmen kazanım ısı haritası](docs/gorseller/31-ogretmen-sinif-isi.png) |

## Teknoloji Yığını

- Frontend: React 19, Vite 8, TypeScript, Tailwind CSS 4, Radix UI, Framer Motion, Three.js / React Three Fiber, Zustand, Recharts
- Backend: Bun, Express, Zod, Supabase JS, OpenRouter, Redis (ioredis), jose, Pino
- Veri: Supabase Postgres, Supabase Auth, RLS, pgvector / embeddings
- Dağıtım ve kalite: Docker Compose (nginx, Caddy, Bun, Redis), GitHub Actions, Playwright, k6

## Proje Yapısı

- `frontend-v2/` — Tarayıcı tarafı uygulama
- `learnup-brain/` — API, worker ve server-side kod
- `learnup-brain/migrations/` — Supabase migration SQL dosyaları
- `supabase/migrations/` — İlk şema (beyin migration'larından önce uygulanır)
- `deploy/` — nginx ve Caddy ayarları

## Ön Koşullar

- Docker Desktop veya Docker Engine
- Bun 1.4.5 veya üstü (1.3'te kapatılan sohbet sunucuya bildirilmiyor, model yazmaya devam ediyor)
- Git
- Supabase projesi ve uygun API anahtarları

## Ortam Değişkenleri

Üç dosya var; her biri yanındaki `.env.example` kopyalanarak oluşturulur ve hiçbiri commit edilmez. Açıklamaların tamamı örnek dosyaların içindedir.

| Dosya | Ne zaman okunur | İçinde |
| --- | --- | --- |
| `.env` | Docker Compose | `ALAN_ADI`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| `learnup-brain/.env` | API ve worker çalışırken | gizli anahtarlar ve ayarlar |
| `frontend-v2/.env` | `bun run dev` / `bun run build` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |

`VITE_*` değerleri tarayıcıya iner; oraya yalnız herkese açık anahtar koy. `service_role` anahtarı yalnız `learnup-brain/.env` içinde durur.

`learnup-brain/.env` değişkenleri:

| Değişken | Zorunlu | Açıklama |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | evet | Veritabanı. Eksikse sunucu açılışta durur. |
| `OPENROUTER_API_KEY` | evet | Dil modeli ve embedding |
| `APP_URL` | canlıda | Sitenin adresi. CORS ve şifre e-postası buna bağlı; üretim dosyası `ALAN_ADI`'ndan yazar. |
| `REDIS_URL`, `SESSION_REDIS_URL` | canlıda | Kuyruk ve hız sınırı / oturum defteri (ayrı db). Compose kendisi verir. |
| `BAHCE_OYUNU` | hayır | `on`: 3B bahçe oyunu açık |
| `NIGHTLY_FORGE` | hayır | `on`: gece soru üretimi. Paralı modeli tavansız kullanır, varsayılan kapalı. |
| `GUNLUK_SOHBET`, `GUNLUK_PLAN`, `GUNLUK_URETIM` | hayır | Hesap başına günlük tavanlar (300 / 40 / 10) |
| `GROQ_API_KEY`, `GOOGLE_API_KEY`, `LLM_CHAIN_*` | hayır | Ek ücretsiz modeller ve model sırası |

## Veritabanını Kurma

Yeni bir Supabase projesinde SQL Editor'de, numara sırasıyla:

1. `supabase/migrations/` (0001 → 0003)
2. `learnup-brain/migrations/` (0001 → 0048)

Mevcut projede yalnız henüz uygulanmamış dosyalar çalıştırılır. Müfredat ve bilgi tabanı `learnup-brain/src/scripts/ingest-*.ts` ile yüklenir.

## Yerel Geliştirme

Üç ayrı terminalde. Redis isteğe bağlıdır; yoksa arka plan işleri API'nin içinde çalışır ve `dev:worker` gerekmez.

```powershell
cd learnup-brain;  bun install;  bun run dev          # API, :8080
cd learnup-brain;  bun run dev:worker                 # arka plan işleri (Redis ister)
cd frontend-v2;    bun install;  bun run dev          # site, http://localhost:5174
```

Hepsini Docker ile yerelde görmek için önce site derlenir, çünkü nginx hazır `frontend-v2/dist` klasörünü gösterir:

```powershell
cd frontend-v2;  bun install;  bun run build;  cd ..
docker compose up --build                             # http://localhost:3000
```

## Canlıya Alma

Gerekenler: en az 4 GB bellekli bir Linux sunucu, Docker, bir alan adı.

1. Alan adının A kaydını sunucuya yönlendir; 80 ve 443 portlarını aç.
2. Depoyu sunucuya al ve ortam dosyalarını doldur:

   ```bash
   cp .env.example .env
   cp learnup-brain/.env.example learnup-brain/.env
   chmod 600 .env learnup-brain/.env
   ```

3. Başlat. Site imajın içinde derlenir, HTTPS sertifikası otomatik alınır:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

4. Supabase panelinde:
   - Authentication → URL Configuration: **Site URL** `https://alan-adin`, **Redirect URLs** `https://alan-adin/**`. Değişmezse onay ve şifre e-postaları `localhost`'a gider.
   - Authentication → Emails: kendi SMTP hesabını bağla. Yerleşik gönderici saatte birkaç e-postayla sınırlı.
   - Security Advisor'da hata kalmadığını kontrol et.
5. OpenRouter panelinde anahtara aylık harcama sınırı koy.
6. Kontrol:

   ```bash
   docker compose -f docker-compose.prod.yml ps
   docker compose -f docker-compose.prod.yml exec brain wget -qO- http://127.0.0.1:8080/health/ready
   ```

   `db` ve `redis` `ok` olmalı.

Dışarıya yalnız Caddy (80, 443) açıktır; API, nginx ve Redis iç ağda kalır.

## Bakım

```bash
git pull && docker compose -f docker-compose.prod.yml up -d --build   # yeni sürüm
docker compose -f docker-compose.prod.yml logs -f brain brain2 worker # kayıtlar
git checkout <önceki-commit> && docker compose -f docker-compose.prod.yml up -d --build   # geri dönüş
```

Yeni bir migration geldiyse önce veritabanına uygulanır, sonra sürüm başlatılır. Yedek Supabase tarafındadır; ücretsiz planda otomatik yedek yoktur, `supabase db dump` ile düzenli alınmalıdır.

## Testler

```powershell
cd learnup-brain;  bun run typecheck;  bun run lint;  bun test src
cd frontend-v2;    bun run typecheck;  bun run lint;  bun run test;  bun run test:oyun
```

## Sorun Giderme

- **Sunucu hemen kapanıyor, `[env] Ortam değişkeni doğrulaması başarısız` yazıyor:** `learnup-brain/.env` içinde eksik değer var; satırda adı yazar.
- **Site açılıyor ama giriş yapılamıyor:** `VITE_*` değerleri derlemeden sonra değişmiştir. Bunlar derlenirken gömülür, siteyi yeniden derle.
- **Tarayıcı konsolunda `Content Security Policy`:** yeni bir dış adres eklendiyse `deploy/nginx/default.conf` içindeki kurala da eklenmeli.
- **HTTPS sertifikası alınamıyor:** A kaydı sunucuyu göstermiyor ya da 80 portu kapalıdır. `docker compose -f docker-compose.prod.yml logs caddy`.
- **Koç "hazırlıyorum" deyip kalıyor:** worker çalışmıyordur, `ps` ile bak.
