"""Oyun seslerini hazırlar: iki doğa döngüsü + tek dosyada kısa efektler (sprite).

Kaynaklar (hepsi CC0): Freesound 414098 ve 476672 (felix.blume), Kenney "Impact Sounds" ve "Interface Sounds".
Kullanım: python ses.py <birds.ogg> <crickets.ogg> <impact/Audio> <interface/Audio> <çıktı klasörü>
Döngü dosyalarının iki ucunda 0,25 sn'lik sarma payı vardır; oyun yalnız ortasını döndürür (dikiş duyulmaz).
"""
import json, subprocess, sys
import numpy as np
SR, PAY = 44100, .25
kus, cirlak, vur, ara, cik = sys.argv[1:]
def oku(f, kanal, bas=0, sure=None):
    k = ['ffmpeg', '-v', 'error', '-ss', str(bas)] + (['-t', str(sure)] if sure else []) + ['-i', f, '-ac', str(kanal), '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(k, capture_output=True, check=True).stdout, np.float32).reshape(-1, kanal).copy()
def yaz(f, x, hiz):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'aac', '-b:a', hiz, '-movflags', '+faststart', f], input=x.astype(np.float32).tobytes(), check=True)
def dongu(f, bas, L, ad, hiz, rms):
    X = 3.
    x = oku(f, 2, bas, L + X + .2); n, m = int(L * SR), int(X * SR)
    a = np.sin(np.linspace(0, np.pi / 2, m))[:, None]
    y = x[:n].copy(); y[:m] = x[:m] * a + x[n:n + m] * a[::-1]
    y *= rms / np.sqrt((y ** 2).mean()); y = np.clip(y, -.95, .95); p = int(PAY * SR)
    yaz(f'{cik}/{ad}.m4a', np.concatenate([y[-p:], y, y[:p]]), hiz)
    print(ad, 'tepe', round(float(np.abs(y).max()), 2), 'dikiş', float(np.abs(y[0] - y[-1]).max()).__round__(4))
dongu(kus, 30, 45, 'kuslar', '72k', .05)
dongu(cirlak, 40, 20, 'cirlak', '72k', .05)
E = {}
for i in range(5):
    E[f'cim{i}'] = [f'{vur}/footstep_grass_00{i}.ogg']; E[f'tas{i}'] = [f'{vur}/footstep_concrete_00{i}.ogg']
E |= {'tahta': [f'{vur}/impactWood_light_001.ogg'], 'kese': [f'{vur}/impactSoft_medium_002.ogg'], 'toprak': [f'{vur}/impactSoft_heavy_001.ogg', f'{vur}/footstep_grass_002.ogg'],
      'koy': [f'{vur}/impactWood_medium_002.ogg'], 'kapi': [f'{vur}/impactPlank_medium_001.ogg'], 'kilit': [f'{vur}/impactMetal_light_002.ogg', f'{vur}/impactPlank_medium_003.ogg'],
      'olmaz': [f'{vur}/impactSoft_medium_004.ogg'], 'deklansor': [f'{ara}/switch_002.ogg', f'{ara}/tick_001.ogg']}
parca, harita, t = [], {}, .05
parca.append(np.zeros((int(.05 * SR), 1)))
for ad, fl in E.items():
    top = np.zeros((int(1.4 * SR), 1))
    for k, f in enumerate(fl):
        x = oku(f, 1); o = int(k * .09 * SR); x = x[:len(top) - o]; top[o:o + len(x)] += x
    son = np.nonzero(np.abs(top) > .003)[0]; top = top[:son[-1] + 1]
    top *= .7 / np.abs(top).max(); u = min(len(top), int(.02 * SR)); top[-u:] *= np.linspace(1, 0, u)[:, None]
    harita[ad] = [round(t, 4), round(len(top) / SR, 4)]
    parca += [top, np.zeros((int(.08 * SR), 1))]; t += (len(top) + int(.08 * SR)) / SR
yaz(f'{cik}/efekt.m4a', np.concatenate(parca), '80k'); json.dump(harita, open(f'{cik}/efekt.json', 'w')); print(harita)
