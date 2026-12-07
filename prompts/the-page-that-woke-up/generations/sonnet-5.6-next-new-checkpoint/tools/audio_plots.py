"""Spectrogram, short-term loudness curve and octave-band balance of the soundtrack (numpy + PIL only)."""
import sys, struct, math, json, os
import numpy as np
from scipy import signal
from PIL import Image, ImageDraw, ImageFont

path, out = sys.argv[1], sys.argv[2]
raw = open(path, 'rb').read()
sr = struct.unpack('<I', raw[24:28])[0]
x = np.frombuffer(raw[44:], dtype='<f4').reshape(-1, 2).astype(np.float64)
mono = x.mean(axis=1)

try:
    font = ImageFont.truetype('segoeui.ttf', 18)
    small = ImageFont.truetype('segoeui.ttf', 14)
except OSError:
    font = small = ImageFont.load_default()
BG, FG, GRID = (14, 14, 24), (230, 230, 240), (60, 60, 82)


def canvas(w, h, title):
    im = Image.new('RGB', (w, h), BG)
    d = ImageDraw.Draw(im)
    d.text((16, 8), title, fill=FG, font=font)
    return im, d


# ---------- spectrogram, log frequency ----------
nfft, hop = 8192, 1024
f, t, Z = signal.stft(mono, sr, window='hann', nperseg=nfft, noverlap=nfft - hop, boundary='zeros', padded=True)
mag = 20 * np.log10(np.abs(Z) + 1e-9)
W, H = 1500, 700
fmin, fmax = 30.0, 20000.0
ys = np.exp(np.linspace(math.log(fmax), math.log(fmin), H))
cols = np.linspace(0, len(t) - 1, W).astype(int)
img = np.zeros((H, W))
for i, c in enumerate(cols):
    img[:, i] = np.interp(ys, f, mag[:, c])
lo, hi = -110.0, -20.0
v = np.clip((img - lo) / (hi - lo), 0, 1)
stops = np.array([[8, 8, 18], [44, 22, 96], [130, 30, 120], [230, 80, 70], [255, 180, 60], [255, 250, 220]], float)
xs = np.linspace(0, 1, len(stops))
rgb = np.stack([np.interp(v, xs, stops[:, k]) for k in range(3)], axis=-1).astype(np.uint8)
im, d = canvas(W + 90, H + 70, 'Spectrogram of the full soundtrack (mono sum), log frequency, -110 to -20 dB')
im.paste(Image.fromarray(rgb), (70, 36))
for hz in [60, 125, 250, 500, 1000, 2000, 5000, 12000]:
    y = 36 + int((math.log(fmax) - math.log(hz)) / (math.log(fmax) - math.log(fmin)) * H)
    d.line([(64, y), (70, y)], fill=FG)
    d.text((10, y - 9), f'{hz} Hz', fill=FG, font=small)
for s in range(0, 61, 4):
    X = 70 + int(s / 60 * (W - 1))
    d.line([(X, 36 + H), (X, 42 + H)], fill=FG)
    d.text((X - 8, 44 + H), f'{s}s', fill=FG, font=small)
im.save(os.path.join(out, 'spectrogram.png'))

# ---------- short-term (3 s) and momentary (0.4 s) loudness ----------
def kweight(y):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], y, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], y, axis=0)

k = kweight(x)
p = np.concatenate([[0], np.cumsum((k ** 2).sum(axis=1))])
def loud(win, step=0.1):
    n = int(win * sr)
    ts = np.arange(0, 60.001, step)
    out_ = []
    for s in ts:
        c = int(s * sr)
        a, b = max(0, c - n // 2), min(len(mono), c + n // 2)
        out_.append(-0.691 + 10 * math.log10((p[b] - p[a]) / n + 1e-12))
    return ts, np.array(out_)

ts, st = loud(3.0)
_, mom = loud(0.4)
W, H = 1500, 460
im, d = canvas(W + 90, H + 70, 'Loudness over the film: short-term 3 s (bright) and momentary 0.4 s (dim), LUFS')
top, bot = 0.0, -60.0
Y = lambda v: 36 + (top - max(bot, min(top, v))) / (top - bot) * H
for lv in range(0, -61, -10):
    d.line([(70, Y(lv)), (70 + W, Y(lv))], fill=GRID)
    d.text((24, Y(lv) - 9), str(lv), fill=FG, font=small)
for s, name in [(0, 'still'), (4, 'notices'), (12, 'inward'), (20, 'breaks out'), (32, 'world'), (46, 'bloom'), (54, 'home')]:
    X = 70 + s / 60 * W
    d.line([(X, 36), (X, 36 + H)], fill=GRID)
    d.text((X + 4, 40), name, fill=(170, 170, 200), font=small)
    d.text((X - 8, 44 + H), f'{s}s', fill=FG, font=small)
d.line([(70 + s / 60 * W, Y(v)) for s, v in zip(ts, mom)], fill=(110, 90, 170), width=1)
d.line([(70 + s / 60 * W, Y(v)) for s, v in zip(ts, st)], fill=(255, 190, 90), width=3)
im.save(os.path.join(out, 'loudness_short_term.png'))
# largest short-term change within one second
jumps = st[10:] - st[:-10]
audible = (st[10:] > -45) & (st[:-10] > -45)
worst = float(np.max(np.where(audible, jumps, -99)))
at = float(ts[10:][np.argmax(np.where(audible, jumps, -99))])

# ---------- octave bands against a pink reference ----------
centres = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
fw, pw = signal.welch(mono, sr, nperseg=16384)
levels = []
for c in centres:
    sel = (fw >= c / math.sqrt(2)) & (fw < c * math.sqrt(2))
    levels.append(10 * math.log10(pw[sel].sum() * (fw[1] - fw[0]) + 1e-20))
# pink noise has equal energy per octave; the reference here falls 3 dB per octave from the 250 Hz level
ref = [levels[2] - 3 * (i - 2) for i in range(len(centres))]
W, H = 1000, 460
im, d = canvas(W + 90, H + 90, 'Octave band levels (bars) against a gently falling pink-like slope (line), dB')
top, bot = max(levels) + 8, max(levels) - 62
Y = lambda v: 36 + (top - max(bot, min(top, v))) / (top - bot) * H
for lv in range(int(top // 10 * 10), int(bot), -10):
    d.line([(70, Y(lv)), (70 + W, Y(lv))], fill=GRID)
    d.text((20, Y(lv) - 9), str(lv), fill=FG, font=small)
bw = W / len(centres)
for i, c in enumerate(centres):
    X = 70 + i * bw
    d.rectangle([X + 14, Y(levels[i]), X + bw - 14, 36 + H], fill=(110, 112, 235))
    d.text((X + bw / 2 - 20, 42 + H), f'{c} Hz', fill=FG, font=small)
    d.text((X + bw / 2 - 20, 62 + H), f'{levels[i]:.1f}', fill=(190, 190, 215), font=small)
d.line([(70 + (i + 0.5) * bw, Y(v)) for i, v in enumerate(ref)], fill=(255, 190, 90), width=3)
im.save(os.path.join(out, 'octave_bands.png'))

# ---------- other numbers ----------
side = (x[:, 0] - x[:, 1]) / 2
mono_loss = 10 * math.log10(np.mean(mono ** 2) / np.mean((x ** 2).mean(axis=1)))
corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
d1 = np.abs(np.diff(x, axis=0))
summary = {
    'sample_rate': sr, 'seconds': len(x) / sr,
    'sample_peak_dbfs': 20 * math.log10(np.abs(x).max()),
    'dc_offset': [float(v) for v in x.mean(axis=0)],
    'clipped_samples': int((np.abs(x) >= 0.999).sum()),
    'largest_sample_step': float(d1.max()),
    'stereo_correlation': corr, 'mono_sum_loss_db': mono_loss,
    'first_100ms_peak_dbfs': 20 * math.log10(np.abs(x[:4800]).max() + 1e-12),
    'last_100ms_peak_dbfs': 20 * math.log10(np.abs(x[-4800:]).max() + 1e-12),
    'largest_short_term_rise_in_1s_lu': worst, 'at_second': at,
    'octave_bands_db': {str(c): round(l, 1) for c, l in zip(centres, levels)},
    'energy_above_12k_db_rel_total': 10 * math.log10(pw[fw > 12000].sum() / pw.sum() + 1e-20),
    'energy_2k_5k_db_rel_total': 10 * math.log10(pw[(fw >= 2000) & (fw < 5000)].sum() / pw.sum() + 1e-20),
    'energy_below_60_db_rel_total': 10 * math.log10(pw[fw < 60].sum() / pw.sum() + 1e-20),
}
# steady whistles: narrow peaks above 2 kHz that stay in one bin and do not decay.
# Window 4096 (85 ms); a run counts while the level stays within 3 dB of the run's first frames.
f2, t2, Z2 = signal.stft(mono, sr, window='hann', nperseg=4096, noverlap=3072, boundary=None, padded=False)
a2 = np.abs(Z2)
db = 20 * np.log10(a2 + 1e-9)
floor = signal.medfilt(db, (31, 1))
hi_bins = np.where(f2 >= 2000)[0]
peak = (db[1:-1] >= db[:-2]) & (db[1:-1] >= db[2:]) & (db[1:-1] > floor[1:-1] + 12) & (db[1:-1] > -62)
peak = np.concatenate([np.zeros((1, db.shape[1]), bool), peak, np.zeros((1, db.shape[1]), bool)])
step = 1024 / sr
longest, where = 0.0, None
for k in hi_bins[:-2]:
    run, ref = 0, 0.0
    for j in range(db.shape[1]):
        near = peak[k - 1:k + 2, j].any()
        lv = db[k - 1:k + 2, j].max()
        if near and (run == 0 or abs(lv - ref) <= 3):
            if run == 0:
                ref = lv
            run += 1
            d_ = run * step
            if d_ > longest:
                longest, where = d_, (float(f2[k]), float(t2[j]), float(lv))
        else:
            run = 0
summary['longest_steady_peak_above_2k_s'] = round(longest, 3)
summary['longest_steady_peak_at'] = None if where is None else {'hz': round(where[0]), 'second': round(where[1], 2), 'level_db': round(where[2], 1)}
sec = {}
for a, b in [(0, 3), (3, 4), (4, 12), (12, 20), (20, 32), (32, 46), (46, 54), (54, 58), (58, 60)]:
    seg = (p[b * sr] - p[a * sr]) / ((b - a) * sr)
    sec[f'{a}-{b}'] = round(-0.691 + 10 * math.log10(seg + 1e-12), 1)
summary['section_loudness_lufs'] = sec
json.dump(summary, open(os.path.join(out, 'numbers.json'), 'w'), indent=1)
print(json.dumps(summary, indent=1))
