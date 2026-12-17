"""Looking at sound. Spectrogram + waveform + stem levels as PNGs, and a table of numbers.
python tools/hear.py [t0 t1]  -> out/hear_spec.png, out/hear_stems.png and a report"""
import sys, json, wave, subprocess, os
import numpy as np
from scipy.signal import stft, butter, sosfilt
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SR = 48000
def rd(p):
    w = wave.open(p); b = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 2, 3).astype(np.int32); x = b[:, :, 0] | (b[:, :, 1] << 8) | (b[:, :, 2] << 16); x = np.where(x >= 1 << 23, x - (1 << 24), x); return x / 8388608.0
def png(a, p):
    h, w, _ = a.shape; subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-i', '-', p], input=a.astype(np.uint8).tobytes(), check=True)
x = rd('soundtrack.wav'); t0, t1 = (float(sys.argv[1]), float(sys.argv[2])) if len(sys.argv) > 2 else (0, len(x) / SR); y = x[int(t0 * SR):int(t1 * SR)]; m = y.mean(1)
W, Hh = 2040, 620; f, tm, Z = stft(m, SR, nperseg=4096, noverlap=4096 - max(64, len(m) // W), boundary=None); S = 20 * np.log10(np.abs(Z) + 1e-7); fr = np.geomspace(28, 18000, Hh)[::-1]; fi = np.clip(np.searchsorted(f, fr), 0, len(f) - 1); ti = np.linspace(0, S.shape[1] - 1, W).astype(int); G = np.clip((S[fi][:, ti] + 95) / 75, 0, 1)
pal = np.array([[4, 4, 16], [50, 16, 90], [150, 40, 110], [240, 110, 60], [255, 220, 120], [255, 255, 245]], float); k = G * 5; i = np.minimum(k.astype(int), 4); img = pal[i] + (pal[i + 1] - pal[i]) * (k - i)[..., None]
T = json.load(open('out/timing.json'))['T']
for name, t in T.items():
    if t0 <= t < t1: c = int((t - t0) / (t1 - t0) * W); img[:, c] = img[:, c] * .5 + 90
for s in np.arange(np.ceil(t0), t1, 5 if t1 - t0 > 30 else 1): c = int((s - t0) / (t1 - t0) * W); img[-12:, c:c + 2] = 255
wv = np.zeros((200, W, 3)); n = len(y) // W
for c in range(W): s = y[c * n:(c + 1) * n]; a, b = s.min(), s.max(); r = np.sqrt((s ** 2).mean()); wv[int(100 - b * 98):int(100 - a * 98) + 1, c] = [70, 130, 200]; wv[int(100 - r * 98):int(100 + r * 98) + 1, c] = [190, 225, 255]
png(np.concatenate([img, wv]), 'out/hear_spec.png')
names = ['music', 'glueM', 'keys', 'world', 'glue', 'cursor', 'goats', 'amb']; St = {k: np.load(f'out/stems/{k}.npy') for k in names}; gain = np.load('out/stems/_gain.npy'); rows = []
col = dict(music=(255, 200, 90), glueM=(255, 140, 60), keys=(240, 240, 240), world=(90, 190, 255), glue=(80, 120, 255), cursor=(140, 255, 170), goats=(255, 110, 170), amb=(130, 130, 150))
for k in names:
    z = (St[k] * gain[:, None])[int(t0 * SR):int(t1 * SR)]; h = 72; a = np.zeros((h, W, 3)); e = np.sqrt(np.add.reduceat((z ** 2).mean(1), np.arange(0, len(z), max(1, len(z) // W)))[:W] / max(1, len(z) // W)); db = np.clip((20 * np.log10(e + 1e-6) + 60) / 54, 0, 1)
    for c in range(len(db)): a[h - int(db[c] * (h - 2)):, c] = col[k]
    a[-1] = 60; rows.append(a)
png(np.concatenate(rows), 'out/hear_stems.png')
def db(v): return 20 * np.log10(np.sqrt(np.mean(v ** 2)) + 1e-9)
bands = [(20, 60), (60, 150), (150, 400), (400, 1000), (1000, 2000), (2000, 5000), (5000, 16000)]
print('section            rms    ' + ' '.join(f'{a}-{b}'.rjust(10) for a, b in bands) + '   corr')
for nm, a, b in [('creation', .5, 9), ('perfect', 9, 10.2), ('glue', 10.2, 19.4), ('rip', 19.5, 22.4), ('keyboard', 22.4, 25), ('undo', 25, 28), ('snap', 28, 29), ('no sky', 29, 32), ('goats', 33, 35.5), ('fountains', 35.5, 36.6), ('canyon', 36.6, 38), ('roll', 38, 39.5), ('fps', 39.5, 40.7), ('res', 41, 42.2), ('bridge', 42.5, 45.4), ('B', 46, 47.5), ('dive', 47.7, 51.2), ('wire', 51.3, 53.7), ('silence', 54.18, 55.5), ('blue', 55.5, 60), ('calm', 60.5, 65), ('ship', 65, 68)]:
    s = x[int(a * SR):int(b * SR)]; mo = s.mean(1); P = np.abs(np.fft.rfft(mo)) ** 2; fq = np.fft.rfftfreq(len(mo), 1 / SR); tot = P.sum() + 1e-20; c = np.corrcoef(s[:, 0], s[:, 1])[0, 1] if s.std() > 0 else 0; print(nm.ljust(12), ('%.1f' % db(s)).rjust(8), '  ', ' '.join(('%.1f' % (10 * np.log10(P[(fq >= l) & (fq < h)].sum() / tot + 1e-12))).rjust(10) for l, h in bands), '  %.2f' % c)
print('\nstem levels (dB rms, after master gain)'); secs = [(0.5, 9), (9, 19.4), (19.5, 25), (25, 29), (29, 33), (33, 38), (38, 42.5), (42.5, 47.5), (47.5, 54), (55.5, 61), (61, 68)]; print(' ' * 8, ' '.join(f'{a:g}-{b:g}'.rjust(9) for a, b in secs))
for k in names: z = St[k] * gain[:, None]; print(k.ljust(8), ' '.join(('%.1f' % db(z[int(a * SR):int(b * SR)])).rjust(9) for a, b in secs))
