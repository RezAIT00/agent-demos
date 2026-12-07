"""Checks on the finished film. Writes checks/*.txt.

    python tools/checks.py [film.mp4]

sync     every blow and every change of orchestra lands within one frame of the picture,
         and the same audit fails on a copy of the sound delayed by two frames
flashes  no more than three general or red flashes in any second
luma     no unintended blank or black frames
decode   the file decodes cleanly, 1,440 frames, sound and picture the same length
text     no text-drawing call exists anywhere in the film's code
"""
import json
import os
import re
import subprocess
import sys
import wave

import numpy as np
from scipy import signal

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILM = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'drawn-swords.mp4')
OUT = os.path.join(ROOT, 'checks')
os.makedirs(OUT, exist_ok=True)
FPS, NF, SR = 24, 1440, 48000
verdicts = {}


def save(name, lines, ok):
    verdicts[name] = ok
    text = '\n'.join(lines + ['', f'RESULT: {"PASS" if ok else "FAIL"}']) + '\n'
    open(os.path.join(OUT, name + '.txt'), 'w', encoding='utf-8').write(text)
    print(f'--- {name}: {"PASS" if ok else "FAIL"}')


def run(args):
    return subprocess.run(args, capture_output=True)


def film_audio(path):
    p = run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    return np.frombuffer(p.stdout, np.float32).reshape(-1, 2).mean(1).astype(float)


def read_wav(path):
    with wave.open(path) as w:
        raw = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3)
    i = np.zeros((len(raw), 4), np.uint8)
    i[:, 1:] = raw
    return i.view('<i4').reshape(-1, 2).astype(float).mean(1) / 2 ** 31


# ------------------------------------------------------------------ sync
HOP = 96  # 2 ms


def energy(x, lo=None):
    if lo:
        x = signal.sosfilt(signal.butter(2, lo, 'highpass', fs=SR, output='sos'), x)
    w = 384  # 8 ms, looking forward from each instant
    c = np.concatenate([[0], np.cumsum(x ** 2), np.full(w, (x ** 2).sum())])
    i = np.arange(0, len(x), HOP)
    return (c[i + w] - c[i]) / w


def flux(x):
    f, t, S = signal.stft(x, SR, window='hann', nperseg=1024, noverlap=1024 - HOP, boundary='zeros', padded=True)
    m = np.log1p(np.abs(S) * 2000)
    d = np.maximum(0, m[:, 3:] - m[:, :-3]).sum(0)
    return np.concatenate([np.zeros(2), d, np.zeros(1)])


def onset_near(curve, frame, reach=4):
    """time (in frames) of the steepest rise within +-reach frames"""
    per = SR / FPS / HOP
    a, b = max(0, int((frame - reach) * per)), min(len(curve), int((frame + reach) * per) + 1)
    seg = curve[a:b]
    return (a + int(np.argmax(seg))) / per, float(seg.max())


def hit_rise(e):
    lev = 10 * np.log10(e + 1e-9)
    past = np.concatenate([np.full(4, lev[0]), lev[:-4]])
    return np.maximum(0, lev - past) * np.sqrt(e / e.max())


def audit(mix, music, events, delay=0):
    n = int(delay * SR / FPS)
    if n:
        mix = np.concatenate([np.zeros(n), mix[:-n]])
        music = np.concatenate([np.zeros(n), music[:-n]])
    rise = hit_rise(energy(mix, 150))
    fl = flux(music)
    rows, worst = [], 0.0
    ok = True
    for f, w, name in events['clashes']:
        got, _ = onset_near(rise, f)
        off = got - f
        passed = abs(off) <= 1.0
        ok &= passed
        worst = max(worst, abs(off))
        rows.append(f'  clash  {name:<4} picture frame {f:>5}   sound {got:8.2f}   offset {off:+5.2f}   {"ok" if passed else "FAIL"}')
    for f in events['switches']:
        got, _ = onset_near(fl, f, 3)
        off = got - f
        passed = abs(off) <= 1.0
        ok &= passed
        worst = max(worst, abs(off))
        rows.append(f'  switch      picture frame {f:>5}   music {got:8.2f}   offset {off:+5.2f}   {"ok" if passed else "FAIL"}')
    return rows, ok, worst


events = json.load(open(os.path.join(OUT, 'events.json')))
mix = film_audio(FILM)
music = read_wav(os.path.join(ROOT, '.tmp', 'music_stem.wav'))
rows, ok, worst = audit(mix, music, events)
rows2, ok2, worst2 = audit(mix, music, events, delay=2)
fails2 = sum(r.endswith('FAIL') for r in rows2)
lines = ['Blows are found in the sound track of the finished MP4 (steepest rise in level above 150 Hz).',
         'Changes of orchestra are found in the music-only stem (strongest spectral onset).',
         'Allowed offset: one frame (41.7 ms).', ''] + rows
lines += ['', f'largest offset: {worst:.2f} frames', '',
          'Control: the same audit on a copy of the sound delayed by 2 frames must fail.',
          f'  delayed copy: {fails2} of {len(rows2)} events out of tolerance, largest offset {worst2:.2f} frames -> {"FAILS as it should" if not ok2 else "DID NOT FAIL"}']
save('sync_audit', lines, ok and not ok2)


# ------------------------------------------------------------------ picture
W, H = 192, 108


def frames():
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-threads', '8', '-i', FILM, '-vf', f'scale={W}:{H}:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(float) / 255


vid = np.array(list(frames()))
lin = np.where(vid <= 0.04045, vid / 12.92, ((vid + 0.055) / 1.055) ** 2.4)
lum = lin @ np.array([0.2126, 0.7152, 0.0722])
red = (lin[..., 0] / (lin.sum(-1) + 1e-6) >= 0.8)
red_val = np.maximum(0, (lin[..., 0] - lin[..., 1] - lin[..., 2]) * 320)


def transitions(series, mask_extra=None, thresh=0.1, red_mode=False):
    """frames where a quarter of the picture swings; a run of swings the same way is one transition"""
    out = []
    last_sign = 0
    ref = series[0]
    for i in range(1, len(series)):
        d = series[i] - ref
        if red_mode:
            m = (np.abs(d) > 20) & (red[i] | red[i - 1])
        else:
            m = (np.abs(d) >= thresh) & (np.minimum(series[i], ref) < 0.8)
        up, down = float((m & (d > 0)).mean()), float((m & (d < 0)).mean())
        sign = 1 if up >= 0.25 else -1 if down >= 0.25 else 0
        if sign and sign != last_sign:
            out.append((i, sign))
            last_sign = sign
            ref = series[i]
        elif sign == last_sign and sign:
            ref = series[i]
        elif np.abs(series[i] - series[i - 1]).mean() < 0.02:
            ref = series[i]
    return out


def worst_window(tr):
    # transitions alternate in direction, so every two inside one second make a flash
    best, at_ = 0, 0
    for f in range(0, NF):
        c = sum(f <= x < f + FPS for x, _ in tr) // 2
        if c > best:
            best, at_ = c, f
    return best, at_, len(tr) // 2


tg, tr_ = transitions(lum), transitions(red_val, red_mode=True)
g, gat, gn = worst_window(tg)
r, rat, rn = worst_window(tr_)
lines = ['A general flash is a pair of opposite luminance swings (10% or more, darker state under 0.8)',
         'over at least a quarter of the frame. A red flash is the same for saturated red.',
         'The limit is three in any one second.', '',
         f'general flashes in the film: {gn}; most in any second: {g} (from frame {gat})',
         f'red flashes in the film: {rn}; most in any second: {r} (from frame {rat})',
         'general swings (frame, direction): ' + ', '.join(f'{f}{"+" if s > 0 else "-"}' for f, s in tg)]
save('flashes', lines, g <= 3 and r <= 3)

y = vid @ np.array([0.2126, 0.7152, 0.0722])
mean = y.reshape(len(y), -1).mean(1) * 255
std = y.reshape(len(y), -1).std(1) * 255
IMPACT = {552, 553, 554, 948, 949, 950, 1272, 1273, 1274}
blank = [int(i) for i in np.where(std < 6)[0] if int(i) not in IMPACT]
black = [int(i) for i in np.where(mean < 16)[0] if int(i) not in IMPACT]
lines = [f'frames: {len(y)}', f'mean luma over the film: {mean.mean():.1f} of 255',
         f'darkest frame: {int(mean.argmin())} ({mean.min():.1f}); brightest: {int(mean.argmax())} ({mean.max():.1f})',
         f'least contrast: frame {int(std.argmin())} (standard deviation {std.min():.1f})',
         f'blank frames outside the impact frames: {blank if blank else "none"}',
         f'black frames outside the impact frames: {black if black else "none"}', '', 'mean luma per second:']
lines += [f'  {s:>2}s  {mean[s * FPS:(s + 1) * FPS].mean():6.1f}' for s in range(60)]
save('luma_audit', lines, not blank and not black and len(y) == NF)

# ------------------------------------------------------------------ decode
lines = []
okd = True
for path in (FILM, os.path.join(ROOT, 'drawn-swords_x.mp4')):
    if not os.path.exists(path):
        lines.append(f'{os.path.basename(path)}: missing')
        okd = False
        continue
    err = run(['ffmpeg', '-v', 'error', '-threads', '8', '-i', path, '-f', 'null', '-']).stderr.decode(errors='replace').strip()
    pr = json.loads(run(['ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', path]).stdout)
    v = next(s for s in pr['streams'] if s['codec_type'] == 'video')
    a = next(s for s in pr['streams'] if s['codec_type'] == 'audio')
    nf, vd, ad = int(v['nb_read_frames']), float(v['duration']), float(a['duration'])
    good = not err and nf == NF and abs(vd - 60) < 1e-3 and abs(ad - 60) < 0.05
    okd &= good
    lines += [f'{os.path.basename(path)}',
              f'  decode errors: {err if err else "none"}',
              f'  video {v["codec_name"]} {v.get("profile")} {v["width"]}x{v["height"]} {v["pix_fmt"]} {v["r_frame_rate"]} fps, {nf} frames, {vd:.3f} s',
              f'  audio {a["codec_name"]} {a["sample_rate"]} Hz {a["channels"]} ch {int(a.get("bit_rate", 0)) // 1000} kbit/s, {ad:.3f} s',
              f'  size {int(pr["format"]["size"]) / 1e6:.1f} MB, {int(pr["format"]["bit_rate"]) / 1e6:.1f} Mbit/s']
save('decode', lines, okd)

# ------------------------------------------------------------------ text
page = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
hits = re.findall(r'fillText|strokeText|\.font\s*=|FontFace|TextGeometry|@font-face', page)
urls = sorted(set(re.findall(r'https?://[^\s\'"\)]+', page)))
loads = re.findall(r'new Image|\.png[\'"]|\.jpg[\'"]|\.mp3[\'"]|\.wav[\'"]|\.glb|\.gltf|\.ttf|\.woff|fetch\(|XMLHttpRequest|TextureLoader', page)
lines = [f'text-drawing calls or font loading in index.html: {hits if hits else "none"}',
         f'file, image, audio or model loading in index.html: {loads if loads else "none"}',
         'external addresses in index.html:'] + [f'  {u}' for u in urls]
save('no_text_no_assets', lines, not hits and not loads and all('three@0.170.0' in u or 'w3.org' in u for u in urls))

print(json.dumps(verdicts))
