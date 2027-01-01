# Bahçe oyunu varlıkları

- `karakter-farmer.glb`, `karakter-sailor.glb`, `anim-koylu.glb`: Cozy Chibi ücretsiz örnekleri (Farm & Fishing v1.0.5, Modular Characters v1.0.6), CozyChibi 3D Studio. **CC0 DEĞİL** (https://gyugyugaga.itch.io)
  - Ticari web uygulamasında kullanılabilir ve değiştirilebilir, atıf gerekmez.
  - Ham ya da değiştirilmiş modeller ayrı varlık olarak paylaşılamaz, yapay zekâ eğitiminde kullanılamaz. Bu yüzden **depo gizli kalmalıdır**.
  - Yapımcı, modellerin yapay zekâ yardımıyla yazılmış Blender betikleriyle üretildiğini bildirir.
  - Hazırlama betiği: prototipler/bahce-3d/araclar/koylu-karakter.mjs. Bunlardan render edilen görseller: `arayuz/kisi_farmer|sailor.webp`, `public/dunya/koc/farmer|sailor-*.webp`.
- Diğer `karakter-*.glb`, `anim-genel.glb`, `anim-hareket.glb`: KayKit Adventurers 2.0, Kay Lousberg — CC0 1.0 (https://kaylousberg.itch.io/kaykit-adventurers)
- `bahce.glb`, `ornek-kit.glb`: LearnUp bahçe sahnesi (Blender, `learnup-render/deneme_bahce.blend`); bitki ve doğa modelleri Quaternius Stylized Nature MegaKit — CC0 1.0
- `harita.json`, `ornekler.*`: sahneden üretilen yükseklik, engel ve örnek (instance) verisi
- `agac-kit.glb`: dikilebilir ağaç türleri, filiz ve mantarlar — Quaternius Stylized Nature MegaKit (ücretsiz sürüm), CC0 1.0 (https://quaternius.com)
- `ada-kit.glb`: ders adacıklarının çit ve süsleri; hepsi CC0 1.0. Hazırlama betiği: prototipler/bahce-3d/araclar/ada-kit.mjs
  - Quaternius, Fantasy Props MegaKit (ücretsiz sürüm), OpenGameArt: kasa, fıçı, kazan, şişe, kitap, örs, küp, kalkan ve benzeri eşyalar
  - Quaternius, poly.pizza: çitler (U7g0Wxpt63, e02PFKKhbr, r0n40F7FKx), sütun (n8ZvVFcJhl), pusula (LlnxQPETHh)
  - Kay Lousberg, poly.pizza: demir çit (aE3GIx8jIH), fener (ZSQ65S4lEu)
  - CreativeTrio, poly.pizza: küre (Y4Dof9b2p5), teleskop (RjyTCQvA8b)
- `on-yaprak.webp`: ekranın köşelerindeki bulanık yaprak; `agac-kit.glb` içindeki ağacın tacından render edildi, CC0 1.0
- `tilki.glb` ("Fox"): model PixelMannen — CC0 1.0; iskelet ve hareketler tomkranis — CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); glTF dönüşümü @AsoboStudio ve @scurest — CC BY 4.0. Kaynak: Khronos glTF Sample Assets. Oyunda ölçeklendi. Atıf oyunda "Bahçe ayarları" penceresinde de görünür.

## ses/

- `kuslar.m4a`: "Forest quiet atmosphere with some birds", felix.blume, freesound.org/s/414098, CC0.
- `cirlak.m4a`: "Crickets (close recording)", felix.blume, freesound.org/s/476672, CC0.
- `ruzgar.m4a`: "Ambiance_Wind_Trees_Leaves_Moderate_Loop_Stereo", Nox_Sound, freesound.org/s/546759, CC0.
- `karatavuk.m4a`: "Blackbird singing in garden with rustling trees in background", Cinetony, freesound.org/s/565058, CC0. Yalnız ilkbaharda iner.
- `canli.m4a`: baykuş (Breviceps, freesound.org/s/465697), kanat (TurboFool, freesound.org/s/561009), kar adımları (mshahen, freesound.org/s/559459); hepsi CC0. Betik: ses-mevsim.py.
- `efekt.m4a`: Kenney, Impact Sounds ve Interface Sounds (kenney.nl), CC0.
- Su, yağmur, coin sesi ve müzik dosya değildir; oyun içinde üretilir (`sesler.ts`).
- Hazırlama betiği: prototipler/bahce-3d/araclar/ses.py

## arayuz/

- Görseller: yukarıdaki modellerden ve bu repodaki betiklerden render edildi (prototipler/bahce-3d/araclar/arayuz).
- Yazı yüzü sitenin kendisidir: Bricolage Grotesque (`public/yazi/BRICOLAGE-LISANS.txt`).

Konular ekranındaki Biyoloji adası (`public/dunya/ada/bio.webp`, hazır görüntü):
- Geyik: Quaternius, CC0 1.0. Baykuş: "Free CC0 low-poly animals" (Vuena), CC0 1.0. Atıf gerekmez. Ördekler, kurbağa, tavşanlar ve kelebekler LearnUp için modellendi.
