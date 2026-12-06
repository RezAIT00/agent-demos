"""Checks build/audio.wav against score.json: sample jumps, dropouts, clipping and
whether every note really starts on its release frame.   python audio_check.py [file]
"""
import json
import sys
import numpy as np

SR = 48000
path = sys.argv[1] if len(sys.argv) > 1 else 'audio.wav'
raw = open(path, 'rb').read()
x = np.frombuffer(raw, dtype='<f4', offset=44).reshape(-1, 2).astype(np.float64)
print('samples', len(x), 'seconds', len(x) / SR, 'peak', np.abs(x).max(), 'clipped(>=0.999)', int((np.abs(x) >= 0.999).sum()))

mono = x.mean(axis=1)
d = np.abs(np.diff(x, axis=0)).max(axis=1)
order = np.argsort(d)[::-1]
shown = []
for i in order:
    if all(abs(i - j) > 2400 for j in shown):
        shown.append(i)
    if len(shown) == 6:
        break
print('largest sample-to-sample steps (t, step):', [(round(i / SR, 4), round(float(d[i]), 3)) for i in shown])

# dropouts: 10 ms windows that are essentially silent before the final fade
win = 480
rms = np.sqrt((mono[:len(mono) // win * win].reshape(-1, win) ** 2).mean(axis=1))
quiet = [round(k * 0.01, 2) for k, v in enumerate(rms) if v < 1e-4 and k * 0.01 < 44.6]
print('near-silent 10 ms windows before 44.6 s:', len(quiet), quiet[:8])

# level per 2 s
print('rms dB per 3 s:', [round(float(20 * np.log10(np.sqrt((mono[s * SR:(s + 3) * SR] ** 2).mean()) + 1e-9)), 1) for s in range(0, 45, 3)])

# every note: energy of its fundamental just after release vs just before
score = json.load(open('../score.json', encoding='utf-8'))
N = 2048


def band(t0, f, n=N):
    i = int(round(t0 * SR))
    seg = np.zeros(n)
    a, b = max(i, 0), min(i + n, len(mono))
    if b > a:
        seg[a - i:b - i] = mono[a:b]
    w = np.hanning(n)
    k = np.arange(n)
    return abs(np.dot(seg * w, np.exp(-2j * np.pi * f * k / SR)))


ratios, weak = [], []
for note in score['notes']:
    t, f = note['time'], note['frequencyHz']
    before = band(t - N / SR - 0.001, f)
    after = band(t + 0.002, f)
    r = after / (before + 1e-9)
    ratios.append(r)
    if r < 1.15:
        weak.append((note['towerId'], round(t, 3), note['pitch'], note['role'], round(float(r), 2)))
ratios = np.array(ratios)
print('notes', len(ratios), 'median onset rise x%.2f' % np.median(ratios), 'with rise >1.15:', int((ratios >= 1.15).sum()))
print('weak onsets (re-struck pitches still ringing):', len(weak), weak[:12])

# onset timing: first sample where the high band (pick tick) jumps, for the loud notes
from numpy.fft import rfft, irfft, rfftfreq
spec = rfft(mono)
fr = rfftfreq(len(mono), 1 / SR)
spec[fr < 3500] = 0
hp = np.abs(irfft(spec, len(mono)))
env = np.convolve(hp, np.ones(48) / 48, mode='same')
errs = []
for note in score['notes']:
    t = note['time']
    i = int(round(t * SR))
    seg = env[i - 480:i + 480]
    if len(seg) < 960:
        continue
    base = np.median(env[i - 1440:i - 120]) + 1e-9
    if seg.max() < 3 * base:
        continue
    thr = base + 0.4 * (seg.max() - base)
    j = int(np.argmax(seg > thr)) - 480
    errs.append(j / SR * 1000)
errs = np.array(errs)
print('pick tick onset vs score time, ms: n=%d median=%.2f p10=%.2f p90=%.2f' % (len(errs), np.median(errs), np.percentile(errs, 10), np.percentile(errs, 90)))
frames = np.array([n['time'] * 60 - round(n['time'] * 60) for n in score['notes']])
print('release time offset from frame grid (frames), max abs:', float(np.abs(frames).max()))
