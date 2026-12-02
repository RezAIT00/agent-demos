"""Spectrogram images (log frequency) of the soundtrack, whole loop and section by section.
    python spectro.py in.wav info.json outdir"""
import sys, json, pathlib
import numpy as np
from scipy.io import wavfile
from PIL import Image, ImageDraw

wav, info, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
sr, x = wavfile.read(wav)
x = x.astype(np.float64) / (2 ** 31 if x.dtype == np.int32 else 32768.0)
mono = x.mean(axis=1)
meta = json.loads(pathlib.Path(info).read_text())
cross = meta['crossings']

STOPS = np.array([[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]], float)

def colour(v):
    v = np.clip(v, 0, 1) * (len(STOPS) - 1)
    i = np.minimum(v.astype(int), len(STOPS) - 2)
    f = (v - i)[..., None]
    return (STOPS[i] * (1 - f) + STOPS[i + 1] * f).astype(np.uint8)

def spec(sig, width, height, nfft=4096, fmin=30, fmax=16000, floor=-100, top=-25):
    win = np.hanning(nfft)
    centres = np.linspace(0, len(sig) - 1, width).astype(int)
    pad = np.concatenate([sig[-nfft:], sig, sig[:nfft]])      # wrap: the signal is a loop
    S = np.empty((width, nfft // 2 + 1))
    for k, c in enumerate(centres):
        seg = pad[c + nfft - nfft // 2: c + nfft + nfft // 2] * win
        S[k] = np.abs(np.fft.rfft(seg)) / (win.sum() / 2)
    freqs = np.fft.rfftfreq(nfft, 1 / sr)
    rows = fmin * (fmax / fmin) ** np.linspace(1, 0, height)
    db = 20 * np.log10(np.stack([np.interp(rows, freqs, S[k]) for k in range(width)], axis=1) + 1e-12)
    return Image.fromarray(colour((db - floor) / (top - floor)))

def framed(img, t0, t1, title, marks=()):
    W, H = img.size
    canvas = Image.new('RGB', (W + 56, H + 40), (18, 14, 12))
    canvas.paste(img, (48, 18))
    d = ImageDraw.Draw(canvas)
    d.text((50, 4), title, fill=(235, 225, 210))
    for f in [50, 100, 200, 500, 1000, 2000, 5000, 10000]:
        y = 18 + int((1 - np.log(f / 30) / np.log(16000 / 30)) * (H - 1))
        d.line([(44, y), (48, y)], fill=(200, 190, 175)); d.text((6, y - 5), f'{f}', fill=(200, 190, 175))
    step = 5 if t1 - t0 > 12 else 1
    t = np.ceil(t0 / step) * step
    while t <= t1 + 1e-9:
        px = 48 + int((t - t0) / (t1 - t0) * (W - 1))
        d.line([(px, 18 + H), (px, 22 + H)], fill=(200, 190, 175)); d.text((px - 6, 24 + H), f'{t:g}', fill=(200, 190, 175))
        t += step
    for tm, label in marks:
        if t0 <= tm <= t1:
            px = 48 + int((tm - t0) / (t1 - t0) * (W - 1))
            for y in range(18, 18 + H, 8):
                d.line([(px, y), (px, y + 3)], fill=(120, 230, 255))
            d.text((px + 3, 22), label, fill=(150, 235, 255))
    return canvas

marks = [(c['t'], c['name']) for c in cross]
framed(spec(mono, 1600, 520), 0, 40, 'whole loop (mono sum); dashed lines = doorway crossings', marks).save(out / 'spectrogram_full.png')
edges = [0.0] + [c['t'] for c in cross] + [40.0]
names = ['courtyard', 'gallery', 'courtyard-2', 'gravity-court', 'aqueduct-and-stair', 'stair-after-join', 'library', 'library-after-window', 'inside-model']
tiles = []
for i in range(len(edges) - 1):
    a, b = edges[i], edges[i + 1]
    if b - a < 0.2:
        continue
    seg = mono[int(a * sr):int(b * sr)]
    im = framed(spec(seg, 760, 300, nfft=2048), a, b, f'{i + 1}. {names[i]}  {a:.2f}-{b:.2f} s')
    im.save(out / f'section_{i + 1}_{names[i]}.png')
    tiles.append(im)
cols = 2
w, h = tiles[0].size
sheet = Image.new('RGB', (w * cols, h * ((len(tiles) + 1) // cols)), (0, 0, 0))
for i, im in enumerate(tiles):
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(out / 'spectrogram_sections.png')
# the join, played twice: the last and first two seconds
two = np.concatenate([mono[-sr * 2:], mono[:sr * 2]])
framed(spec(two, 1200, 400, nfft=2048), -2, 2, 'across the loop join (…38-40 s | 0-2 s…)', [(0.0, 'join')]).save(out / 'spectrogram_join.png')
print('spectrograms written to', out)
