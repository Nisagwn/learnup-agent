# Bahçe oyunu: performans mimarisi

Ölçüm: 2026-12-24, 1280×720, girişteki bakış, gölge tazelenmediği karede. Süreler yazılımla çizimde ölçüldüğü için burada yok; gerçek telefon ölçümü yapılmalı.

| | Önce | Sonra |
|---|---|---|
| Dengeli, üçgen / çizim çağrısı | 1,69 M / 372 | 0,70 M / 195 |
| Hafif, üçgen / çizim çağrısı | 1,51 M / 357 | 0,50 M / 179 |
| İlk açılışta inen (modeller + kod) | 7,9 MB | 3,3 MB |
| Sonraki açılışlar | dosyalar yeniden sorulur | önbellekten |
| Doku belleği (hesap) | ~110 MB | ~35 MB |

"Önce" sütunu gölgeli karedir; eskiden gölge iki üç karede bir, şimdi yalnız bir şey değişince çizilir.

## Gerçek cihaz ölçümü

2026-12-24, Intel UHD (gömülü) dizüstü, Chrome, 1536×561 tuval, `?fps`:

| Kademe | Dururken | Yürürken |
|---|---|---|
| Zengin | 47 kare | ölçülmedi |
| Dengeli | 85 kare | 85–90 kare |
| Hafif | 80 kare | 87 kare |

Gömülü ekran kartında otomatik seçim bu yüzden en çok Dengeli'dir (`kademeBul`).

## Kurallar

1. **Durağan şey bir kez hesaplanır.** Hafif ve Dengeli'de gölge haritası yalnız oyuncu 6 m uzaklaşınca, güneş değişince ya da `golgeTazele()` çağrılınca çizilir. Hareketli canlılar (karakter, tilki) gölge yerine `lekeYap()` lekesi taşır. Sahneye büyüyen ya da inen bir şey eklersen `golgeTazele()` çağır.
2. **Mat yüzey Lambert'tir.** glTF sahnesi kullanılmadan önce `lambertle(scene)`den geçer; aynı adlı dokular dosyalar arasında paylaşılır.
3. **Model ham konmaz.** Blender çıktısı `prototipler/bahce-3d/araclar/hafiflet.mjs` ile işlenir (üçgen payı ve doku boyu orada). Betiği hep ham dosyada çalıştır; işlenmiş dosyada yeniden çalıştırmak modeli bozar. Ham modeller 0c1211e commit'inde.
4. **Adres sürümlüdür.** Oyun dosyası `varlik('ad')` ile istenir; içerik değişince `?v=` değişir. nginx sürümlü dosyayı bir yıl saklar.
5. **Bütçe testtedir.** `bun run test:oyun` üç kademenin üçgen ve çağrı sınırını denetler.

## Sıradaki adaylar

- Gerçek orta sınıf bir Android telefonda `?fps` ile ölçüm.
- KTX2 dokular: bellek 4 kat daha azalır, karşılığında 0,5 MB çözücü iner.
