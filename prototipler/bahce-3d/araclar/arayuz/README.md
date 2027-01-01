# Arayüz görselleri

Oyun arayüzündeki keseler, raf, tabela, sikke, kova, kütük düğmeler ve ağaç/karakter portreleri buradan üretilir.
Hepsi oyunun kendi modellerinden ve aynı ışıktan Blender (Cycles) ile render edilir.

Kurulum: `pip install bpy playwright pillow` · `npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer`
ve `font/` klasöründe `npm i @fontsource/grandstander`. Klasörün içinden sırayla:

1. `mkdir -p glb out && node coz.mjs` — oyun GLB'lerini Blender'ın okuyacağı hale açar
2. `python agaclar.py` ve `python kisi.py` — portreler (`python agaclar.py sogut` yalnız bir tür)
   Çiftçi, Denizci ve onların Koç duruşları: `blender -b -P koylu.py` (sonuç `out/k_*.png` ve `out/koc_*.png`)
3. `python etiket.py` — kese baskıları (`etiket.html`; yeni tür için `V` tablosuna satır ekle)
4. `python nesne.py` — keseler ve ahşap parçalar (`python nesne.py kese raf` yalnız seçilenler)
5. `python paket.py` — kırpıp webp olarak `frontend-v2/public/bahce-oyun/arayuz/` altına yazar
