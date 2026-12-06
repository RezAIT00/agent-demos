"""Waveform and log-frequency spectrogram of audio.wav with every score.json note drawn
on top, to check by eye that sound and score agree.   python spectrogram.py"""
import json
import numpy as np
from PIL import Image, ImageDraw

SR = 48000
x = np.frombuffer(open('audio.wav', 'rb').read(), dtype='<f4', offset=44).reshape(-1, 2).mean(axis=1)
score = json.load(open('../score.json', encoding='utf-8'))

W, HW, HS = 2250, 200, 700          # 50 px per second
FMIN, FMAX = 90.0, 2600.0
N, HOP = 4096, SR // 50
win = np.hanning(N)
pad = np.concatenate([np.zeros(N // 2), x, np.zeros(N)])
cols = np.stack([np.abs(np.fft.rfft(pad[i * HOP:i * HOP + N] * win)) for i in range(W)], axis=1)
db = 20 * np.log10(cols + 1e-6)
db = np.clip((db - (db.max() - 66)) / 66, 0, 1)
freqs = FMIN * (FMAX / FMIN) ** (1 - np.arange(HS) / (HS - 1))
bins = freqs / (SR / N)
lo = np.floor(bins).astype(int)
fr = (bins - lo)[:, None]
img = db[lo] * (1 - fr) + db[lo + 1] * fr
rgb = np.stack([img ** 1.1 * 255, img ** 2.0 * 220, img ** 0.6 * 120], axis=2).astype(np.uint8)

out = Image.new('RGB', (W, HW + HS), (10, 10, 14))
d = ImageDraw.Draw(out)
per = len(x) // W
for i in range(W):
    seg = x[i * per:(i + 1) * per]
    d.line([(i, HW / 2 - seg.max() * HW / 2), (i, HW / 2 - seg.min() * HW / 2)], fill=(210, 180, 110))
out.paste(Image.fromarray(rgb), (0, HW))
d = ImageDraw.Draw(out)
y_of = lambda f: HW + (1 - np.log(f / FMIN) / np.log(FMAX / FMIN)) * (HS - 1)
for n in score['notes']:
    t, f = n['time'], n['frequencyHz']
    if FMIN <= f <= FMAX:
        y = y_of(f)
        d.line([(t * 50, y - 4), (t * 50, y + 4)], fill=(90, 255, 140), width=2)
for s in range(0, 46, 5):
    d.text((s * 50 + 2, HW + HS - 12), f'{s}s', fill=(255, 255, 255))
out.save('shots/spectrogram.png')
print('wrote shots/spectrogram.png', len(score['notes']), 'notes marked')
