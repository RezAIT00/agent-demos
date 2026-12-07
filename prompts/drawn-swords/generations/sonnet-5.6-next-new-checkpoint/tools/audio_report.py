"""Proof that the soundtrack is gentle on the ear. Writes audio_report/.

    python tools/audio_report.py [soundtrack.wav]
"""
import os
import subprocess
import sys
import wave

import numpy as np
from PIL import Image, ImageDraw
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio_report')
WAV = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'soundtrack.wav')
os.makedirs(OUT, exist_ok=True)


def read(path):
    with wave.open(path) as w:
        sr, n, sw = w.getframerate(), w.getnframes(), w.getsampwidth()
        raw = np.frombuffer(w.readframes(n), np.uint8).reshape(-1, sw)
    ints = np.zeros((len(raw), 4), np.uint8)
    ints[:, 4 - sw:] = raw
    return ints.view('<i4').reshape(-1, 2).astype(float) / 2 ** 31, sr


x, SR = read(WAV)
mono = x.mean(1)
dur = len(x) / SR
lines = [f'file: {os.path.basename(WAV)}', f'duration: {dur:.3f} s, {SR} Hz, stereo, 24-bit']


def ff(args):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *args], capture_output=True, text=True).stderr


ebu = ff(['-i', WAV, '-af', 'ebur128=peak=true', '-f', 'null', '-'])
summary = ebu[ebu.rindex('Summary:'):]
open(os.path.join(OUT, 'ebur128.txt'), 'w').write(ebu)
astats = ff(['-i', WAV, '-af', 'astats=metadata=0', '-f', 'null', '-'])
open(os.path.join(OUT, 'astats.txt'), 'w').write(astats)
lines += ['', 'ffmpeg ebur128=peak=true', summary.strip(), '']


def kweight(v):
    v = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], v, axis=0)
    return signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], v, axis=0)


k = kweight(x)


def loud(win, hop=0.1):
    w, h = int(win * SR), int(hop * SR)
    c = np.concatenate([[0], np.cumsum((k ** 2).sum(1))])
    t = np.arange(w, len(k) + 1, h)
    return t / SR, -0.691 + 10 * np.log10((c[t] - c[t - w]) / w + 1e-12)


ts, st = loud(3.0)
tm, mo = loud(0.4)
jumps = []
for i in range(10, len(st)):
    d = st[i] - st[i - 10]  # change over one second of the 3 s window
    jumps.append(d)
lines += [f'short-term (3 s) loudness: min {st.min():.1f}, median {np.median(st):.1f}, max {st.max():.1f} LUFS',
          f'largest rise of short-term loudness within 1 s: {max(jumps):.1f} dB at {ts[10 + int(np.argmax(jumps))]:.1f} s',
          f'largest fall within 1 s: {min(jumps):.1f} dB at {ts[10 + int(np.argmin(jumps))]:.1f} s']

peak = np.abs(x).max()
clipped = int((np.abs(x) > 0.999).sum())
lines += [f'sample peak: {20 * np.log10(peak):.2f} dBFS, clipped samples: {clipped}',
          f'DC offset: L {x[:, 0].mean():+.6f}  R {x[:, 1].mean():+.6f}']

# mono compatibility
corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
side = (x[:, 0] - x[:, 1]) / 2
msum = 10 * np.log10((mono ** 2).mean() / ((x ** 2).mean()))
lines += [f'L/R correlation: {corr:.3f}', f'mono fold-down level against stereo: {msum:+.2f} dB',
          f'side energy below mid: {10 * np.log10((side ** 2).mean() / (mono ** 2).mean()):.1f} dB']

# octave bands against pink noise (equal energy per octave = a flat line)
f, p = signal.welch(mono, SR, nperseg=16384)
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
bands = []
for c in centres:
    sel = (f >= c / np.sqrt(2)) & (f < c * np.sqrt(2))
    bands.append(10 * np.log10(p[sel].sum() * (f[1] - f[0]) + 1e-15))
ref = np.mean(bands[1:5])
lines += ['', 'octave bands, dB relative to the mean of 125 Hz - 1 kHz (pink noise would read 0 in every band):']
lines += [f'  {c:>6} Hz  {b - ref:+6.1f}' for c, b in zip(centres, bands)]
sub = 10 * np.log10(p[f < 60].sum() / p.sum())
lines += [f'energy below 60 Hz: {sub:.1f} dB below the whole']

# steady tones above 2 kHz: a spectral peak that stands 18 dB over its neighbourhood for more than 0.5 s
f2, t2, S = signal.stft(mono, SR, nperseg=4096, noverlap=3072)
mag = 20 * np.log10(np.abs(S) + 1e-9)
from scipy.ndimage import median_filter
floor = median_filter(mag, size=(41, 1))
hi = (f2 > 2000) & (f2 < 12000)
tonal = ((mag - floor) > 18) & (mag > -66) & hi[:, None]
step = t2[1] - t2[0]
for threshold in (-66, -48):
    tonal = ((mag - floor) > 18) & (mag > threshold) & hi[:, None]
    longest, where = 0.0, None
    for i in np.where(hi)[0]:
        run = 0
        row = tonal[i] | (tonal[i - 1] if i else False) | (tonal[i + 1] if i + 1 < len(f2) else False)
        for j, v in enumerate(row):
            run = run + 1 if v else 0
            if run * step > longest:
                longest, where = run * step, (f2[i], t2[j])
    lines += [f'longest steady tone above 2 kHz (18 dB over its neighbourhood, louder than {threshold} dBFS): {longest:.2f} s'
              + (f' (about {where[0]:.0f} Hz ending {where[1]:.1f} s)' if where else '')]
# resonances: third-octave bands from 2 to 5 kHz against their neighbours
third = [1000 * 2 ** (n / 3) for n in range(1, 10)]
tl3 = [10 * np.log10(p[(f >= c * 2 ** (-1 / 6)) & (f < c * 2 ** (1 / 6))].sum() + 1e-15) for c in third]
bump = [(tl3[i] - (tl3[i - 1] + tl3[i + 1]) / 2, third[i]) for i in range(1, len(third) - 1) if 1900 <= third[i] <= 5100]
worst = max(bump)
lines += [f'third-octave bands 2-5 kHz: largest bump over its two neighbours {worst[0]:+.1f} dB (at {worst[1]:.0f} Hz)']
open(os.path.join(OUT, 'report.txt'), 'w').write('\n'.join(lines) + '\n')
print('\n'.join(lines))


def canvas(w, h):
    im = Image.new('RGB', (w, h), (16, 14, 20))
    return im, ImageDraw.Draw(im)


# spectrogram, log frequency
W, H, L, B = 1800, 760, 70, 40
f3, t3, S3 = signal.stft(mono, SR, nperseg=4096, noverlap=4096 - 1024)
db = 20 * np.log10(np.abs(S3) + 1e-9)
fy = np.geomspace(30, 20000, H - B - 10)[::-1]
col = np.linspace(0, db.shape[1] - 1, W - L - 10).astype(int)
img = np.array([np.interp(fy, f3, db[:, c]) for c in col]).T
v = np.clip((img + 105) / 80, 0, 1)
stops = np.array([[10, 8, 24], [60, 20, 100], [170, 40, 100], [240, 120, 40], [255, 240, 170]], float)
pos = v * (len(stops) - 1)
i = np.clip(pos.astype(int), 0, len(stops) - 2)
rgb = stops[i] + (stops[i + 1] - stops[i]) * (pos - i)[..., None]
im, d = canvas(W, H)
im.paste(Image.fromarray(rgb.astype(np.uint8)), (L, 10))
for hzv in (63, 125, 250, 500, 1000, 2000, 5000, 10000, 20000):
    y = 10 + np.interp(hzv, fy[::-1], np.arange(len(fy))[::-1])
    d.line([(L - 6, y), (L, y)], fill=(200, 200, 210))
    d.text((8, y - 6), f'{hzv} Hz', fill=(200, 200, 210))
for s in range(0, 61, 5):
    xx = L + s / dur * (W - L - 10)
    d.line([(xx, H - B), (xx, H - B + 6)], fill=(200, 200, 210))
    d.text((xx - 6, H - B + 10), f'{s}s', fill=(200, 200, 210))
im.save(os.path.join(OUT, 'spectrogram.png'))

# loudness over time
W, H = 1800, 520
im, d = canvas(W, H)
lo, hi_ = -50, -4
yy = lambda v: 20 + (hi_ - np.clip(v, lo, hi_)) / (hi_ - lo) * (H - 70)
xx = lambda s: 60 + s / dur * (W - 80)
for lv in range(-48, -5, 6):
    d.line([(60, yy(lv)), (W - 20, yy(lv))], fill=(48, 44, 58))
    d.text((12, yy(lv) - 6), f'{lv}', fill=(200, 200, 210))
for s in range(0, 61, 5):
    d.text((xx(s) - 6, H - 40), f'{s}s', fill=(200, 200, 210))
d.line([(xx(a), yy(b)) for a, b in zip(tm, mo)], fill=(110, 120, 170), width=1)
d.line([(xx(a), yy(b)) for a, b in zip(ts, st)], fill=(255, 190, 80), width=3)
d.line([(60, yy(-14)), (W - 20, yy(-14))], fill=(120, 200, 120), width=1)
d.text((70, H - 22), 'orange: short-term (3 s)   blue: momentary (0.4 s)   green: -14 LUFS target', fill=(220, 220, 230))
im.save(os.path.join(OUT, 'loudness.png'))

# octave bands
W, H = 1100, 520
im, d = canvas(W, H)
yy = lambda v: 40 + (12 - np.clip(v, -42, 12)) / 54 * (H - 110)
for lv in range(-42, 13, 6):
    d.line([(60, yy(lv)), (W - 20, yy(lv))], fill=(48, 44, 58))
    d.text((14, yy(lv) - 6), f'{lv:+}', fill=(200, 200, 210))
for i, (c, b) in enumerate(zip(centres, bands)):
    x0 = 90 + i * 110
    d.rectangle([x0, yy(b - ref), x0 + 70, yy(-42)], fill=(230, 150, 70))
    d.text((x0 + 18, H - 52), f'{c}', fill=(220, 220, 230))
    d.text((x0 + 18, yy(b - ref) - 16), f'{b - ref:+.1f}', fill=(240, 240, 245))
d.line([(60, yy(0)), (W - 20, yy(0))], fill=(120, 200, 120), width=2)
d.text((70, 12), 'octave-band level (Hz) against pink noise (green line)', fill=(220, 220, 230))
im.save(os.path.join(OUT, 'octave_bands.png'))
