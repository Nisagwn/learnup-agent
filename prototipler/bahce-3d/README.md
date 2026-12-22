# Bahçem: 3D gezinti prototipi

Öğrencinin "Kendi Bahçen"inde bir karakterle dolaştığı oyun prototipi. Uygulama koduna bağlı değil, tek başına çalışan bir sayfa. İleride `Bahce3D.tsx` içine taşınması planlanıyor.

## Çalıştırma

Dosyalar `fetch` ile yüklendiği için sayfa bir sunucudan açılmalı:

```bash
cd prototipler/bahce-3d
python3 -m http.server 8766
# http://localhost:8766
```

three.js (0.185.1) jsDelivr'den import map ile gelir, internet bağlantısı gerekir.

## Neler var

- **Bahçe:** 9 ders adacığı (sayısal öğrenci örneği), ünite ağaçları, tohum kulübesi, kuyu, kameriye, göl ve geyik totemi. Kilitli adacıklar çitli ve kilitli.
- **Karakter seçimi:** ilk girişte 5 karakterden biri seçilir (Korucu, Gezgin, Büyücü, Şövalye, Barbar). Seçim tarayıcıda saklanır, "Kişi" düğmesiyle değişir.
- **Hareket:** WASD / ok tuşları, dokunmatik joystick ya da yere dokunup yürüme (A* yol bulma). Shift veya "Koş" ile koşma.
- **Kamera:** çiftçinin gözü ↔ yüksek takip ↔ kuşbakışı. Tekerlek / iki parmak ile yakınlaştırma, Q/E ile 90° dönme, V ile göz hizası.
- **Sulama:** kuyudan coinle su alınır (prototipte 10 coin), kova susamış ağaca götürülüp sulanır ve ağaç yeniden yeşerir. Bahçede soru çözülmez.
- **Künye:** ağaca yaklaşınca ünite kartı, açılınca evre ve ustalık bilgisi.

Ünite adları, ustalık oranları ve coin bakiyesi örnek veridir.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `index.html` | Sayfa, oyun döngüsü, arayüz |
| `bahce.gltf.json` | Blender'dan dışa aktarılan bahçe sahnesi (meshopt + WebP) |
| `ornek_kit.gltf.json`, `ornekler.json` | Çim, çiçek ve çam örnekleri: prototip modeller ve 3×4 dönüşüm matrisleri |
| `harita.json` | Yükseklik haritası, çarpışma şekilleri, adacık sınırları, ağaç ve yer bilgileri |
| `k_*.gltf.json` | Karakterler |
| `anim_genel.gltf.json`, `anim_hareket.gltf.json` | Bekleme, yürüme, koşma ve etkileşim animasyonları |

glTF dosyaları `.gltf.json` olarak, ikili veri base64 gömülü tutulur. Sayfa bunları bellekte GLB'ye çevirip yükler (`glbYap`).

## Kaynaklar ve lisanslar

- Karakterler ve animasyonlar: [KayKit Adventurers 2.0](https://kaylousberg.itch.io/kaykit-adventurers), Kay Lousberg, CC0.
- Bitki ve doğa modelleri: Quaternius Stylized Nature MegaKit, CC0.
- Bahçe yerleşimi ve Blender sahnesi: `learnup-render/deneme_bahce.blend` (repoda değil).
