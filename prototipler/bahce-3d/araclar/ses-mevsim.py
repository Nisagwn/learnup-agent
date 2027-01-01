"""Mevsim ve canlı sesleri: rüzgâr ve ilkbahar kuşu döngüsü + tek dosyada baykuş, kanat, kar adımları.

Kaynaklar (hepsi Freesound, CC0): 546759 rüzgâr (Nox_Sound), 565058 karatavuk (Cinetony), 465697 baykuş (Breviceps),
561009 kanat (TurboFool), 559459 kar adımı (mshahen).
Kullanım: python ses-mevsim.py <mp3 klasörü: 546759.mp3 ...> <çıktı klasörü>
"""
import json, subprocess, sys
import numpy as np
SR, PAY = 44100, .25
kay, cik = sys.argv[1:]
def oku(no, kanal):
    k = ['ffmpeg', '-v', 'error', '-i', f'{kay}/{no}.mp3', '-ac', str(kanal), '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(k, capture_output=True, check=True).stdout, np.float32).reshape(-1, kanal).copy()
def yaz(ad, x, hiz):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-c:a', 'aac', '-b:a', hiz, '-movflags', '+faststart', f'{cik}/{ad}.m4a'], input=x.astype(np.float32).tobytes(), check=True)
def dongu(no, bas, L, ad, rms):
    x = oku(no, 2)[int(bas * SR):]; n, m = int(L * SR), 3 * SR
    assert len(x) >= n + m, (no, len(x) / SR)
    a = np.sin(np.linspace(0, np.pi / 2, m))[:, None]
    y = x[:n].copy(); y[:m] = x[:m] * a + x[n:n + m] * a[::-1]
    y *= rms / np.sqrt((y ** 2).mean()); y = np.clip(y, -.95, .95); p = int(PAY * SR)
    yaz(ad, np.concatenate([y[-p:], y, y[:p]]), '64k')
dongu(546759, .5, 24, 'ruzgar', .07)
dongu(565058, 5, 30, 'karatavuk', .05)
def kirp(x, tepe=.7):
    s = np.nonzero(np.abs(x[:, 0]) > .02 * np.abs(x).max())[0]; x = x[s[0]:s[-1] + 1].copy()
    x *= tepe / np.abs(x).max(); u = min(len(x), int(.04 * SR)); x[-u:] *= np.linspace(1, 0, u)[:, None]
    return x
E = {'baykus': kirp(oku(465697, 1)), 'kanat': kirp(oku(561009, 1)[:int(1.3 * SR)])}
# kar adımları: uzun yürüyüş kaydındaki en belirgin, birbirinden ayrık beş basış
k = oku(559459, 1); pen = int(.02 * SR); z = np.sqrt((k[:len(k) // pen * pen, 0].reshape(-1, pen) ** 2).mean(1)); z = np.convolve(z, np.ones(9) / 9, 'same')
sec = []
for i in np.argsort(z)[::-1]:
    if 40 < i < len(z) - 40 and z[i] < np.percentile(z, 99.5) and all(abs(i - j) > 60 for j in sec): sec.append(i)
    if len(sec) == 5: break
for n, i in enumerate(sec): E[f'kar{n}'] = kirp(k[int((i - 9) * pen):int((i + 11) * pen)])
parca, harita, t = [np.zeros((int(.05 * SR), 1))], {}, .05
for ad, x in E.items():
    harita[ad] = [round(t, 4), round(len(x) / SR, 4)]; parca += [x, np.zeros((int(.08 * SR), 1))]; t += (len(x) + int(.08 * SR)) / SR
yaz('canli', np.concatenate(parca), '80k'); json.dump(harita, open(f'{cik}/canli.json', 'w')); print(harita)
