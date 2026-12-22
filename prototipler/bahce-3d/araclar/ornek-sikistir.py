"""ornekler.bin'i küçültür: 12×float32 → 12×int16 ve her tür karıştırılmış sırada.

Karışık sıra sayesinde oyun, cihaz kademesine göre listenin yalnız ilk n örneğini alır;
seyreltme her yerde eşit olur. Hiçbir kademede çizilmeyen örnekler dosyaya hiç yazılmaz.
Kullanım: python ornek-sikistir.py ornekler.bin ornekler.json <çıktı klasörü>
"""
import json, random, struct, sys
import numpy as np
EN_COK = {'Grass': .5, 'Pine': .8}
f = np.fromfile(sys.argv[1], '<f4').reshape(-1, 12); meta = json.load(open(sys.argv[2])); o = 0; cik = []; tur = []
rg = np.random.default_rng(7)
for t in meta['turler']:
    x = f[o:o + t['adet']]; o += t['adet']
    k = next((v for a, v in EN_COK.items() if t['ad'].startswith(a)), 1)
    x = x[rg.permutation(len(x))[:round(len(x) * k)]]
    yer, don = [3, 7, 11], [0, 1, 2, 4, 5, 6, 8, 9, 10]
    oy, od = float(np.abs(x[:, yer]).max()) / 32767, float(np.abs(x[:, don]).max()) / 32767
    y = np.empty(x.shape, '<i2'); y[:, yer] = np.round(x[:, yer] / oy); y[:, don] = np.round(x[:, don] / od)
    cik.append(y); tur.append({'ad': t['ad'], 'adet': len(x), 'yer': oy, 'don': od})
np.concatenate(cik).tofile(sys.argv[3] + '/ornekler.bin'); json.dump({'turler': tur}, open(sys.argv[3] + '/ornekler.json', 'w'), separators=(',', ':'))
print(len(f), '→', sum(t['adet'] for t in tur), 'en büyük konum adımı', max(t['yer'] for t in tur))
