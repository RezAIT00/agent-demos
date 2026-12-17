"""Does every key sound on the frame where the picture strikes it? python tools/align.py"""
import json, os, wave, sys
import numpy as np
from scipy.signal import butter, sosfilt
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); SR = 48000
J = json.load(open('out/timing.json')); T = J['T']; g = np.load('out/stems/_gain.npy')
w = wave.open('soundtrack.wav'); b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 2, 3).astype(np.int32); m = (b[:, :, 0] | (b[:, :, 1] << 8) | (b[:, :, 2] << 16)); m = np.where(m >= 1 << 23, m - (1 << 24), m) / 8388608.0
def onset(x, t, back=.030, fwd=.050):  # steepest rise of a 1 ms high-passed envelope
    y = sosfilt(butter(2, 900, 'hp', fs=SR, output='sos'), x.mean(1) if x.ndim > 1 else x); i0 = max(int((t - back) * SR), 0); s = np.abs(y[max(i0 - 480, 0):int((t + fwd) * SR)]); k = 48; e = np.convolve(s, np.ones(k) / k, 'valid'); d = np.log(e[k:] + 1e-5) - np.log(e[:-k] + 1e-5); return (max(i0 - 480, 0) + np.argmax(d) + k) / SR - t
K = np.load('out/stems/keys.npy') * g[:, None]; W = np.load('out/stems/world.npy') * g[:, None]
P = sorted({round(p["t"], 4) for p in J["press"] if p["t"] >= 0} | {T['home']}); a = np.array([onset(K, t) for t in P]) * 1000; mm = np.array([onset(m, t) for t in P]) * 1000
print('keys: %d presses, stem onset error ms: median %.2f  max |%.2f|' % (len(P), np.median(a), np.abs(a).max())); print('off by more than half a frame in the stem:', [(t, round(e, 1)) for t, e in zip(P, a) if abs(e) > 8.4])
ok = np.abs(mm) <= 16.7; print('audible as its own attack in the finished mix within one frame: %d of %d;' % (ok.sum(), len(P)), 'masked:', [round(t, 2) for t, o in zip(P, ok) if not o])
for n, t in [('sea', T['sea']), ('mountains', T['mountains']), ('rip', T['rip']), ('snap', T['snap']), ('rip of bridge', T['bridgeOff']), ('B', T['snapB']), ('blue', T['blue'])] + [('smash ' + a, b) for a, b in J['smash']]: print(n.ljust(22), '%.3f' % t, 'world onset %+.1f ms' % (onset(W, t) * 1000))
z = m[int(54.17 * SR) + 1:int(T['blue'] * SR)]; print('silence 54.17-55.50: peak sample', np.abs(z).max(), '; first sound after it at', (int(T['blue'] * SR) + np.argmax(np.abs(m[int(T['blue'] * SR):]).max(1) > 1e-4)) / SR)
