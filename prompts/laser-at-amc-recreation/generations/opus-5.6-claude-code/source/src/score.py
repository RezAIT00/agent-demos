"""Original score, sound design and mix.  score.py -> work/au/{music,fx,voice}.wav and work/au/mix.wav, mix_novoice.wav (48 kHz stereo float)
Orchestra: VSCO 2 Community Edition samples (CC0).  Everything else is synthesised here.  Narration from voice.py."""
import sys, os, re, glob, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\', '/'); sys.path.insert(0, R + '/src'); sys.path.insert(0, R + '/src/lib')
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly
from scipy.ndimage import map_coordinates
SR = 48000; LEN = 44.5; N = int(SR * (LEN + 3)); rs = np.random.RandomState(12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def M(n):                                                                     # 'F#4' -> midi (C4 = 60)
    m = re.match(r'([A-G])([#b]?)(-?\d)', n); return NOTE[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def hz(m): return 440. * 2 ** ((m - 69) / 12)
def flt(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(o, min(hi, 23000), 'lp', fs=SR, output='sos'), x, axis=0)
    return x
class Bus:
    def __init__(s): s.d = np.zeros((N, 2)); s.w = np.zeros((N, 2))
    def put(s, x, t, g=1., pan=0., send=.3):
        i = int(round(t * SR)); x = np.asarray(x, float)
        if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), N - i)
        if n > 0: s.d[i:i + n] += x[:n] * g; s.w[i:i + n] += x[:n] * g * send
MU, FX = Bus(), Bus()
def env(n, a, r): e = np.ones(n); a, r = min(int(a * SR), n), min(int(r * SR), n); e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; return e
def curve(n, *kv): return np.interp(np.arange(n) / SR, [k for k, _ in kv], [v for _, v in kv])
# ------------------------------------------------------------------ sampler
D = R + '/assets/dl/vsco/'; CA = {}; BANK = {}
INS = dict(vln=('Violin_Section__susVib', 2), vtr=('Violin_Section__Trem', 2), vla=('Viola_Section__susvib', 2), vc=('Cello_Section__susvib', 2), cb=('Contrabass__SusVib.*_v3', 2), hn=('F_Horn__sus.*_v3', 2), hn2=('F_Horn__sus.*_v2', 2),
           tb=('Tenor_Trombone__sus', 2), tu=('Tuba__sus', 2), hp=('Strings__Harp', 1), gl=('Glock', 2), vcs=('Cello_Section__spic', 2), vls=('Viola_Section__spic', 2))
def raw(p):
    if p not in CA:
        x, sr = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1); a = np.abs(x).max(1); j = np.argmax(a > .02 * a.max()); CA[p] = (x[max(0, j - 60):] / (np.sqrt(np.mean(x[j:j + sr] ** 2)) + 1e-9) * .1, sr)
    return CA[p]
def bank(i):
    if i not in BANK:
        pat, o = INS[i]; L = []
        for p in sorted(glob.glob(D + '*.wav')):
            if re.search(pat, p): m = re.search(r'_([A-G])(s?)(\d)(_|\.)', os.path.basename(p)); L.append((NOTE[m[1]] + (m[2] == 's') + 12 * (int(m[3]) + o), p))
        BANK[i] = L
    return BANK[i]
def shift(x, sr, semi, n):
    r = sr / SR * 2 ** (semi / 12); have = len(x); want = int(n * r) + 4
    if want > have:                                                           # crossfaded loop through the steady part
        a, b, f = int(have * .30), int(have * .82), int(.35 * sr); seg = x[a:b].copy(); w = np.linspace(0, 1, f)[:, None]; body = seg[f:].copy(); body[-f:] = body[-f:] * np.sqrt(1 - w) + seg[:f] * np.sqrt(w); y = np.concatenate([x[:a + f], body])
        while len(y) < want: y = np.concatenate([y, body])
        x = y
    q = np.arange(n) * r; q = q[q < len(x) - 2]; return np.stack([map_coordinates(x[:, c], [q], order=2, mode='nearest') for c in (0, 1)], 1)
def play(i, note, t, d, g=1., a=.05, r=.5, pan=0., send=.4, sw=None, bus=MU, rr=0, lp=None):
    m = M(note) if isinstance(note, str) else note; L = bank(i); k = min(abs(z - m) for z, _ in L); C = [x for x in L if abs(x[0] - m) == k]; z, p = C[rr % len(C)]; x, sr = raw(p); n = int((d + r) * SR); y = shift(x, sr, m - z, n); e = env(len(y), a, r)
    if sw: e = e * np.interp(np.arange(len(y)) / SR / max(d, .01), np.linspace(0, 1, len(sw)), sw)
    y = y * e[:, None]
    if lp: y = flt(y, hi=lp)
    bus.put(y * np.array([1 - max(pan, 0) * .7, 1 + min(pan, 0) * .7]), t, g, send=send)
def one(name, t, g=1., d=None, semi=0., send=.4, bus=FX, a=.0, r=.3, rev=False, pan=0., lp=None, hp=None):
    p = [q for q in sorted(glob.glob(D + '*.wav')) if name in q][0]; x, sr = raw(p); n = int((d or len(x) / sr * 2 ** (-semi / 12)) * SR); y = shift(x, sr, semi, n) if d is None or d * sr < len(x) else shift(x, sr, semi, n); y = y * env(len(y), a, r)[:, None]
    if rev: y = y[::-1]
    y = flt(y, hp, lp) if (lp or hp) else y; bus.put(y * np.array([1 - max(pan, 0) * .7, 1 + min(pan, 0) * .7]), t, g, send=send)
# ------------------------------------------------------------------ synths
def noise(n, st=True): return rs.randn(n, 2) if st else rs.randn(n)
def sweep(d, f0, f1, q=.55, sh=1., st=True):                                   # noise with a moving band (state variable filter, block-wise)
    n = int(d * SR); x = noise(n, st); u = (np.arange(n) / n) ** sh; f = f0 * (f1 / f0) ** u; B = 1024; y = np.zeros_like(x); H = np.hanning(2 * B)[:, None] if st else np.hanning(2 * B)
    for i in range(0, n - 2 * B, B):
        c = f[i + B]; X = np.fft.rfft(x[i:i + 2 * B], axis=0); fr = np.fft.rfftfreq(2 * B, 1 / SR); g = np.exp(-(np.log2((fr + 1) / c) / q) ** 2); y[i:i + 2 * B] += np.fft.irfft(X * (g[:, None] if st else g), 2 * B, axis=0) * H
    return y / (np.sqrt(np.mean(y ** 2)) + 1e-9) * .1
def whoosh(t, d, f0, fm, f1, g=1., pk=.6, pan=(0, 0), send=.35):
    n = int(d * SR); a = int(n * pk); y = np.concatenate([sweep(a / SR, f0, fm, .7), sweep((n - a) / SR, fm, f1, .7)])[:n]; u = np.arange(len(y)) / len(y); e = np.where(u < pk, (u / pk) ** 2.2, ((1 - u) / (1 - pk)).clip(0) ** 1.7); p = np.interp(u, [0, 1], pan); th = (p + 1) * np.pi / 4; FX.put(y * e[:, None] * np.stack([np.cos(th), np.sin(th)], 1) * 1.4, t, g, send=send)
def sub(t, d, f0, f1, g=1., k=3.):
    n = int(d * SR); u = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-u * k); x = np.sin(2 * np.pi * np.cumsum(f) / SR); x = np.tanh(x * 1.6) * .62; FX.put(x * np.exp(-u * 3.2 / d) * env(n, .004, .4), t, g, send=.06)
def pad(notes, t, d, g=1., a=.6, r=1.2, cut=(500, 2200, 900), send=.5, det=.09, bright=1.):
    n = int((d + r) * SR); u = np.arange(n) / SR; y = np.zeros((n, 2))
    for q, nt in enumerate(notes):
        f = hz(M(nt))
        for j in range(6):
            ff = f * 2 ** ((rs.rand() - .5) * det * 2 / 6 + .0009 * np.sin(u * (3 + rs.rand() * 2) + j)); ph = np.cumsum(ff) / SR + rs.rand(); s_ = 2 * (ph % 1) - 1; p = rs.rand(); y[:, 0] += s_ * np.sqrt(1 - p); y[:, 1] += s_ * np.sqrt(p)
    y /= np.sqrt(len(notes) * 6); c = np.linspace(0, 1, len(cut)); B = 4096; o = np.zeros_like(y); H = np.hanning(2 * B)[:, None]; fr = np.fft.rfftfreq(2 * B, 1 / SR)
    for i in range(0, n - 2 * B, B): fc = np.interp((i + B) / n, c, cut); o[i:i + 2 * B] += np.fft.irfft(np.fft.rfft(y[i:i + 2 * B], axis=0) * (1 / (1 + (fr / fc) ** 3))[:, None], 2 * B, axis=0) * H
    MU.put(o * env(n, a, r)[:, None], t, g * .16, send=send)
def bell(f, d=1.6, br=1., glass=False):
    n = int(d * SR); u = np.arange(n) / SR; P = ((1, 1, 1), (2.756, .5, .55), (5.404, .28, .32), (8.93, .16, .2)) if not glass else ((1, 1, 1), (2.32, .75, .7), (4.25, .6, .5), (6.63, .42, .36), (9.38, .3, .25), (12.2, .18, .18)); x = np.zeros(n)
    for h, a, k in P:
        if f * h < 19000: x += a * (br if h > 1 else 1) * np.sin(2 * np.pi * f * h * u + rs.rand() * 6.28) * np.exp(-u * 6. / d / k)
    return x * env(n, .0012, .02)
def pluck(f, d=.9, br=1.): n = int(d * SR); u = np.arange(n) / SR; I = 2.4 * br * np.exp(-u * 9); return np.sin(2 * np.pi * f * u + I * np.sin(2 * np.pi * f * 2.001 * u)) * np.exp(-u * 5.2 / d) * env(n, .002, .05)
def boom(t, g=1., big=1.):
    sub(t, 2.6 * big, 118, 31, 1.05 * g, 5.); n = int(1.6 * SR); u = np.arange(n) / SR; x = flt(noise(n), 25, 420, 2) * np.exp(-u * 4.2)[:, None]; FX.put(np.tanh(x * 3) * .5, t, .55 * g, send=.35); c = flt(noise(int(.25 * SR)), 900, 9000) * np.exp(-np.arange(int(.25 * SR)) / SR * 26)[:, None]; FX.put(c, t, .30 * g, send=.35)
def shards(t0, t1, n, g=.05, lo=1500, hi=5200, d=(.15, .8), curve_=None, bus=FX, send=.45):
    for i in range(n):
        u = rs.rand(); u = u if curve_ is None else np.interp(u, *curve_); bus.put(bell(np.exp(rs.uniform(np.log(lo), np.log(hi))), rs.uniform(*d), glass=True), t0 + (t1 - t0) * u, g * np.exp(rs.normal(0, .6)), rs.uniform(-.9, .9), send)
# ------------------------------------------------------------------ tempo map: beats land on the cuts
BT = ([0, 5, 10, 26, 30, 36, 47, 53], [8.46, 11.50, 14.29, 24.0, 26.46, 30.0, 36.62, 40.0])
def B(b): return float(np.interp(b, *BT)) if b <= 53 else 40. + (b - 53) * .62
def ch(i, notes, t, d, g=1., **k):
    for j, n in enumerate(notes): play(i, n, t + rs.uniform(0, .02), d, g / np.sqrt(len(notes)), pan=k.pop('pan', None) or rs.uniform(-.35, .35), **k)
def score():
    # --- hush, first light
    pad(['D2', 'A2'], .25, 2.6, .8, a=1.8, r=.4, cut=(160, 260, 700)); play('vln', 'A5', .9, 1.9, .10, a=1.4, r=.3, send=.8); play('cb', 'D2', .5, 2.2, .35, a=1.4, r=.3)
    pad(['D2', 'A2', 'D3', 'E3', 'A3'], 2.58, 3.0, 1.5, a=.02, r=1.6, cut=(3800, 1500, 700)); ch('vc', ['D2', 'A2'], 2.58, 2.8, .9, a=.03, r=1.2); play('cb', 'D1', 2.58, 2.9, .8, a=.03, r=1.2); ch('hn', ['A3', 'D4', 'E4'], 2.6, 2.3, .55, a=.05, r=1.2, sw=(1, .7, .35)); ch('vtr', ['A4', 'D5', 'E5'], 2.6, 2.7, .34, a=.1, r=1.2, sw=(1, .6, .8, .5)); ch('tb', ['D2', 'A2'], 2.58, 1.6, .42, a=.02, r=1.2, sw=(1, .5, .2))
    for i, (n, t) in enumerate((('A5', 3.3), ('E5', 3.85), ('D6', 4.4), ('A5', 4.95))): MU.put(pluck(hz(M(n)), 1.6, .5), t, .055, (-1) ** i * .4, .8)
    # --- arc: a thin glassy cluster that sags with the lamp
    n = int(2.6 * SR); u = np.arange(n) / SR; bend = np.interp(u, [0, 1.35, 2.45], [0, 0, -9]); x = sum(np.sin(2 * np.pi * np.cumsum(hz(M(k)) * 2 ** (bend / 12)) / SR + rs.rand() * 6) for k in ('A4', 'E5', 'F5', 'B5')); MU.put(x * np.interp(u, [0, .4, 1.4, 2.0, 2.5], [0, 1, .8, .35, 0]), 5.5, .030, 0, .9)
    play('cb', 'D1', 5.55, 1.5, .5, a=.3, r=.7, sw=(.6, 1, .3)); ch('vc', ['D2', 'F2'], 5.6, 1.35, .36, a=.4, r=.7)
    # --- detonation, then the colours race
    t0 = B(0); pad(['Bb1', 'F2', 'D3', 'A3', 'E4'], t0, 2.95, 1.9, a=.01, r=.8, cut=(6000, 1800, 1400, 2600)); ch('tb', ['Bb1', 'F2', 'D3'], t0, 1.7, .95, a=.01, r=.9, sw=(1, .6, .25)); play('tu', 'Bb1', t0, 1.8, .8, a=.01, r=.9); ch('hn', ['F3', 'Bb3', 'D4', 'E4'], t0, 2.0, .9, a=.01, r=1., sw=(1, .6, .4)); ch('vtr', ['D4', 'A4', 'E5', 'A5'], t0, 2.95, .72, a=.03, r=.5, sw=(1, .55, .8, 1.1)); ch('vc', ['Bb1', 'F2'], t0, 2.95, .8, a=.02, r=.4); play('cb', 'Bb1', t0, 2.95, .7, a=.02, r=.4)
    def ost(b0, b1, notes, g0, g1, sub_=4):                                    # spiccato engine
        k = 0
        for j in range(int(round((b1 - b0) * sub_))):
            b = b0 + j / sub_; g = g0 + (g1 - g0) * j / ((b1 - b0) * sub_); nt = notes[k % len(notes)]; ac = 1.3 if j % sub_ == 0 else .8; play('vcs', nt, B(b), .11, g * ac, a=.003, r=.10, rr=j, send=.25, pan=-.25); play('vls', M(nt) + 12, B(b), .10, g * ac * .8, a=.003, r=.10, rr=j + 1, send=.25, pan=.3); k += 1
    ost(2, 5, ['Bb2', 'F3', 'D3', 'F3'], .22, .42); ost(5, 7.6, ['G2', 'D3', 'Bb2', 'D3'], .40, .46); ost(7.6, 10, ['A2', 'E3', 'D3', 'E3'], .46, .62)
    pad(['G1', 'D2', 'Bb2', 'F3', 'A3'], B(5), 1.45, 1.2, a=.05, r=.5, cut=(1200, 2600)); pad(['A1', 'E2', 'D3', 'E3', 'A3'], B(7.6), 1.3, 1.35, a=.05, r=.4, cut=(1600, 4200))
    for b, d, nn, s_ in ((5, 2.6, ['G2', 'D3', 'Bb3'], (.6, 1.)), (7.6, 2.4, ['A2', 'E3', 'D4'], (.7, 1.25))): ch('hn2', nn, B(b), B(b + d) - B(b) - .1, .55, a=.08, r=.3, sw=s_); ch('vla', [nn[1], nn[2]], B(b), B(b + d) - B(b), .4, a=.08, r=.3, sw=s_); play('cb', M(nn[0]) - 12, B(b), B(b + d) - B(b), .6, a=.05, r=.2)
    ar = [M(x) for x in ('G5', 'Bb5', 'D6', 'F6', 'A6', 'F6', 'D6', 'Bb5')]; ar2 = [M(x) for x in ('A5', 'B5', 'D6', 'E6', 'A6', 'E6', 'D6', 'B5')]
    for j in range(20): b = 5 + j / 4; MU.put(pluck(hz((ar if b < 7.6 else ar2)[j % 8]), .7, .9), B(b), .050 + .0016 * j, .7 * np.sin(j * 1.9), .6)
    # --- the light world: D major, harp and a slow violin line
    prog = [(10, 13.6, 'D2', ['D3', 'A3', 'E4', 'F#4']), (13.6, 16.2, 'B1', ['F#3', 'B3', 'D4', 'E4']), (16.2, 18.7, 'G1', ['D3', 'G3', 'B3', 'F#4']), (18.7, 21.4, 'A1', ['E3', 'A3', 'D4', 'E4']), (21.4, 23.6, 'Bb1', ['F3', 'Bb3', 'D4', 'F4']), (23.6, 26, 'C2', ['G3', 'C4', 'E4', 'G4'])]
    for i, (b0, b1, bs, nn) in enumerate(prog):
        t, d = B(b0), B(b1) - B(b0); f = (.75, .8, .9, 1.0, 1.0, 1.25)[i]; pad([bs] + nn, t, d, 1.05 * f, a=.18, r=.7, cut=(900, 1700, 1300) if i < 4 else (1300, 3600)); play('cb', M(bs), t, d, .55 * f, a=.12, r=.4); ch('vc', [M(bs) + 12, nn[0]], t, d, .62 * f, a=.15, r=.5, sw=(.8, 1., .9)); ch('vla', nn[1:3], t, d, .50 * f, a=.15, r=.5); ch('vln', nn[2:], t, d, .36 * f, a=.2, r=.6)
        if i >= 2: ch('hn2', nn[:3], t, d, (.0, .0, .30, .42, .55, .8)[i], a=.2, r=.5, sw=(.7, 1.1))
        ap = [M(bs) + 12, M(nn[0]), M(nn[1]), M(nn[2]), M(nn[3]), M(nn[1]) + 12, M(nn[2]) + 12, M(nn[3]) + 12]; pt = [0, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2]
        for j in range(int(round((b1 - b0) * 4))): play('hp', ap[pt[j % 12]], B(b0 + j / 4), 1.2, .26 + (.08 if j % 4 == 0 else 0), a=.001, r=.5, pan=.3 * np.sin(j), send=.55)
        for j in range(int(round((b1 - b0) * 2))): MU.put(bell(hz(ap[4 + (j * 3) % 4] + 12), 1.8, .5), B(b0 + j / 2 + .25), .020, .8 * np.sin(j * 2.3), .9)
    mel = [(10, 1.5, 'A4'), (11.5, .5, 'B4'), (12, 1.6, 'E5'), (13.6, 1.4, 'D5'), (15, 1.2, 'F#5'), (16.2, 1.6, 'B5'), (17.8, .9, 'A5'), (18.7, 1.4, 'E5'), (20.1, 1.3, 'G5'), (21.4, 1.3, 'F5'), (22.7, .9, 'Bb5'), (23.6, 1.2, 'G5'), (24.8, 1.2, 'C6')]
    for i, (b, d, n) in enumerate(mel): g = .40 + .030 * i; play('vln', n, B(b), B(b + d) - B(b) + .05, g, a=.09, r=.30, send=.55); play('vln', M(n) - 12, B(b), B(b + d) - B(b) + .05, g * .6, a=.09, r=.30, send=.5); (play('hn', M(n) - 12, B(b), B(b + d) - B(b), .30, a=.05, r=.3, send=.5) if b >= 21 else None)
    one('Timpani1_Roll', B(24), .34, d=B(26) - B(24), a=1.1, r=.1, bus=MU)
    # --- crystal flower: arrival
    t = B(26); d = B(30) - t - .10; pad(['D2', 'A2', 'F#3', 'A3', 'D4', 'F#4'], t, d, 1.75, a=.01, r=.12, cut=(5200, 2400, 2000, 3000)); play('cb', 'D1', t, d, .8, a=.02, r=.1); ch('vc', ['D2', 'A2', 'F#3'], t, d, .85, a=.02, r=.12); ch('hn', ['A3', 'D4', 'F#4'], t, d, .85, a=.02, r=.12, sw=(1, .75, .6)); ch('tb', ['D2', 'A2', 'D3'], t, 1.5, .6, a=.02, r=.5, sw=(1, .5, .3)); ch('vln', ['D5', 'F#5', 'A5'], t, d, .62, a=.03, r=.12); ch('vtr', ['D6', 'A5'], t, d, .22, a=.03, r=.1)
    play('vln', 'F#5', B(26), B(27.5) - B(26), .5, a=.04); play('vln', 'A5', B(27.5), B(28.5) - B(27.5), .5, a=.05); play('vln', 'E6', B(28.5), B(30) - B(28.5) - .1, .5, a=.05, r=.1)
    for j in range(16): MU.put(pluck(hz(M(('D6', 'A5', 'F#6', 'E6', 'A6', 'D6', 'E6', 'F#6')[j % 8])), .8, .8), B(26 + j / 4), .060, .75 * np.sin(j * 2.1), .55)
    # --- true black: nearly nothing, a pulse, glass
    t = B(30); pad(['E1', 'B1', 'F#3'], t, B(33) - t, .95, a=.02, r=.3, cut=(700, 260, 380)); play('cb', 'E1', t, B(33) - t, .6, a=.02, r=.4, sw=(1, .5, .6))
    for j in range(12): sub(B(30 + j / 4), .22, 60, 41, .30 if j % 4 == 0 else .16, 12)
    for j, n in enumerate(('B5', 'F#6', 'E6', 'G6', 'B6', 'F#6')): MU.put(bell(hz(M(n)), 2.2, .8, True), B(30.5 + j * .5), .034, (-1) ** j * .6, .9)
    # --- prism storm: climbing
    for (b0, b1, bs, nn, g) in ((33, 34.5, 'F1', ['C3', 'F3', 'A3', 'E4'], .9), (34.5, 36, 'G1', ['D3', 'G3', 'Bb3', 'F4'], 1.2)):
        t, d = B(b0), B(b1) - B(b0); pad([bs] + nn, t, d, 1.3 * g, a=.06, r=.35, cut=(900, 3600)); play('cb', M(bs), t, d, .7 * g, a=.05, r=.2); ch('vc', [M(bs) + 12, nn[0]], t, d, .7 * g, a=.05, r=.2, sw=(.7, 1.1)); ch('vtr', [M(x) + 12 for x in nn[1:]], t, d, .55 * g, a=.06, r=.25, sw=(.6, 1.1)); ch('hn2', nn[:3], t, d, .6 * g, a=.06, r=.25, sw=(.6, 1.2))
    ost(33, 36, ['F2', 'C3', 'A2', 'C3', 'G2', 'D3', 'Bb2', 'D3'], .34, .62)
    for j in range(24): MU.put(pluck(hz(M('F5') + [0, 4, 7, 11, 12, 16, 19, 23][j % 8] + (2 if j >= 12 else 0)), .5, 1.), B(33 + j / 8), .030 + .0014 * j, .8 * np.sin(j * 2.6), .6)
    # --- leaf: a breath
    prog = [(36, 39, 'G1', ['D3', 'G3', 'B3', 'A4'], .55), (39, 41.4, 'F#1', ['D3', 'A3', 'D4', 'F#4'], .62), (41.4, 43.7, 'E1', ['E3', 'G3', 'D4', 'F#4'], .78), (43.7, 45.4, 'A1', ['E3', 'A3', 'D4', 'E4'], .95), (45.4, 47, 'A1', ['E3', 'A3', 'C#4', 'E4'], 1.25)]
    for i, (b0, b1, bs, nn, f) in enumerate(prog):
        t, d = B(b0), B(b1) - B(b0); pad([bs] + nn, t, d, 1.0 * f, a=.35 if i < 3 else .1, r=.8 if i < 4 else .15, cut=(700, 1100) if i < 3 else (1200, 2600 + 2600 * (i == 4))); play('cb', M(bs) + 12 * (bs == 'E1'), t, d, .5 * f, a=.25, r=.5 if i < 4 else .1); ch('vc', [M(bs) + 12, nn[0]], t, d, .62 * f, a=.25, r=.6 if i < 4 else .1, sw=(.8, 1.05)); ch('vla', nn[1:3], t, d, .55 * f, a=.25, r=.6 if i < 4 else .1); ch('vln', nn[2:], t, d, .44 * f, a=.25, r=.6 if i < 4 else .1, sw=(.8, 1.1))
        for j in range(int((b1 - b0) * 2)): play('hp', M(nn[[0, 2, 1, 3][j % 4]]) + (12 if j % 3 == 2 else 0), B(b0 + j / 2), 1.6, .24 + .05 * i, a=.001, r=.7, pan=-.2, send=.6)
        if i >= 3: ch('hn2', nn[:3], t, d, .45 * f, a=.15, r=.2, sw=(.6, 1.2)); ch('vtr', [M(x) + 12 for x in nn[1:]], t, d, .30 * f, a=.2, r=.1, sw=(.5, 1.3))
    for b, d, n, g in ((37, 1.4, 'D5', .34), (38.4, .6, 'E5', .34), (39, 1.8, 'F#5', .38), (40.8, .7, 'A5', .38), (41.5, 2.1, 'G5', .42), (43.7, 1.0, 'E5', .46), (44.7, .7, 'F#5', .50), (45.4, 1.6, 'A5', .60)): play('vln', n, B(b), B(b + d) - B(b), g, a=.12, r=.3 if b < 45 else .08, send=.6)
    one('Timpani1_Roll', B(44.2), .55, d=B(47) - B(44.2), a=1.5, r=.05, bus=MU); one('susCymb1-cresc-Median', 0, 0.)
    # --- sunrise: bVI, bVII, I
    for i, (b0, b1, bs, nn, up) in enumerate(((47, 49, 'Bb1', ['F3', 'Bb3', 'D4', 'F4'], ['D5', 'F5', 'Bb5']), (49, 51, 'C2', ['G3', 'C4', 'E4', 'G4'], ['E5', 'G5', 'C6']), (51, 53, 'A1', ['E3', 'A3', 'D4', 'G4'], ['E5', 'A5', 'D6']), (53, 58.0, 'D2', ['A3', 'D4', 'F#4', 'A4'], ['D5', 'F#5', 'A5']))):
        t = B(b0); d = B(b1) - t; L = i == 3; f = (1.15, 1.2, 1.15, 1.25)[i]; r = 1.4 if L else .35; sw = (1, .72, .55, .42, .30) if L else (1, .85, 1.)
        pad([bs] + nn + up[:1], t, d, 2.0 * f, a=.015, r=r, cut=(5200, 2200, 1200, 700) if L else (4200, 2600)); play('cb', M(bs) - (12 if bs in ('C2', 'D2') else 0), t, d, .95 * f, a=.02, r=r, sw=sw); ch('vc', [M(bs), M(bs) + 12, nn[0]], t, d, .95 * f, a=.02, r=r, sw=sw); ch('vla', nn[1:3], t, d, .7 * f, a=.03, r=r, sw=sw); ch('vln', up, t, d, .85 * f, a=.03, r=r, sw=sw); ch('hn', nn[:3], t, d, 1.0 * f, a=.02, r=r, sw=sw); ch('tb', [M(bs), nn[0], nn[1]], t, d, .85 * f, a=.02, r=r, sw=sw); play('tu', M(bs), t, d, .7 * f, a=.02, r=r, sw=sw)
        one(('Timpani1_Hit_v3', 'Timpani2_Hit_v4', 'Timpani1_Hit_v3', 'Timpani2_Hit_v4')[i], t, .8 * f, bus=MU, send=.4)
        for j in range(int((b1 - b0) * 4) if not L else 14): play('hp', M((nn + up)[j % 7]) + 0, B(b0 + j / 4), 1.3, .30 * (1 if not L else .7), a=.001, r=.5, pan=.3 * np.sin(j * 1.3), send=.5)
    for b, d, n in ((47, .75, 'D4'), (47.75, .25, 'F4'), (48, 1., 'Bb4'), (49, .75, 'G4'), (49.75, .25, 'C5'), (50, 1., 'E5'), (51, 1., 'D5'), (52, 1., 'E5'), (53, 3.4, 'F#5')): play('hn', M(n) - 0, B(b), B(b + d) - B(b), .85, a=.02, r=.2 if b < 53 else 1.4, send=.5, sw=(1, .9) if b < 53 else (1, .7, .4)); play('vln', M(n) + 12, B(b), B(b + d) - B(b), .55, a=.03, r=.2 if b < 53 else 1.4, send=.5, sw=(1, .9) if b < 53 else (1, .7, .4))
    # last breath after the name
    pad(['D2', 'A2', 'F#3', 'E4'], 43.15, 1.0, .9, a=.05, r=.9, cut=(900, 400)); play('vln', 'A5', 42.8, 1.2, .16, a=.4, r=.7, send=.9)
    for j, n in enumerate(('A5', 'D6', 'F#6')): MU.put(bell(hz(M(n)), 2.6, .5), 43.18 + j * .09, .045, (-1) ** j * .4, 1.)
def fx():
    # projector: fan hum, shutter flutter
    n = int(5.4 * SR); u = np.arange(n) / SR; hum = sum(np.sin(2 * np.pi * 60 * k * u + k) / k ** 1.3 for k in (1, 2, 3, 5)) * .05; fl = flt(noise(n), 600, 5000) * (np.maximum(np.sin(2 * np.pi * 24 * u), 0) ** 6)[:, None] * .5 + flt(noise(n), 200, 900) * .10; FX.put((fl + hum[:, None]) * np.interp(u, [0, .5, 2.3, 2.7, 4.8, 5.4], [0, .5, .8, 1, .7, 0])[:, None], .05, .10, send=.15)
    FX.put(flt(noise(int(.03 * SR), False), 1500, 8000) * np.exp(-np.arange(int(.03 * SR)) / 180), 2.40, .30, .3, .4)                                   # switch
    whoosh(1.5, 1.15, 200, 3200, 6000, .55, pk=.93); one('susCymb1-cresc-Short', 1.35, .14, d=1.25, a=.4, r=.02); boom(2.58, .95); one('gongHit_f.', 2.58, .55, d=4, r=2.5, lp=2500); one('BellTree_Stroke1', 2.62, .10, send=.8)
    n = int(2.4 * SR); u = np.arange(n) / SR; FX.put(sweep(2.4, 2600, 900, .5) * np.exp(-u[:len(u)] * 1.3)[:, None], 2.6, .5, send=.5)                    # the beam opening
    whoosh(5.05, .75, 300, 2400, 220, 1.0, pk=.5); one('gongscrape_pp', 5.0, .06, d=1.5, a=.2)
    # xenon arc: mains buzz with crackle, whining down
    n = int(2.45 * SR); u = np.arange(n) / SR; f = np.interp(u, [0, 1.35, 1.9, 2.4], [120, 118, 92, 34]); ph = np.cumsum(f) / SR; bz = np.tanh(3 * np.sin(2 * np.pi * ph) + 1.2 * np.sin(2 * np.pi * ph * 3)) * (1 + .6 * flt(rs.randn(n), None, 30) * 12); cr = (rs.rand(n) < 90 / SR * np.interp(u, [0, 1.3, 2.2], [1, .8, 1.6])) * rs.randn(n) * 6; cr = flt(cr, 1800, 11000); hs = flt(rs.randn(n), 3500, 12000) * .25 * (1 + np.sin(2 * np.pi * ph * 2)); e = np.interp(u, [0, .12, 1.5, 2.0, 2.4, 2.45], [0, 1, .85, .45, .10, 0]); X = flt(bz * .22, 90, 3400) * 1. + cr * .5 + hs * .5
    FX.put(np.stack([X, np.roll(X, 190)], 1) * e[:, None], 5.45, .20, send=.35); w = np.sin(2 * np.pi * np.cumsum(np.interp(u, [0, 1.35, 2.4], [3150, 3000, 380])) / SR) * e; FX.put(w, 5.45, .012, .1, .7); shards(5.6, 7.3, 26, .010, 2500, 7000, (.05, .2)); FX.put(flt(noise(int(.05 * SR), False), 400, 5000) * np.exp(-np.arange(int(.05 * SR)) / 300), 7.86, .16, 0, .9)
    # detonation
    t = 8.46; one('susCymb1-cresc-Short', 8.0, .10, d=.45, a=.35, r=.01); boom(t, 1.5, 1.35); boom(t + .06, .8); one('BDrumNewhit_v7', t, 1.1, send=.4); one('gongHit_fff', t, .85, d=4.5, r=3); one('cymbal-crash1_ff', t, .42, d=3, r=2); n = int(3.2 * SR); u = np.arange(n) / SR
    bl = noise(n); X = flt(bl, 60, 2600) * np.exp(-u * 1.7)[:, None] + flt(bl, 2500, 11000) * (np.exp(-u * 3.2) * .6)[:, None]; FX.put(np.tanh(X * 1.4), t, .55, send=.3); shards(8.55, 11.3, 150, .020, 1800, 7000, (.05, .4), ([0, .5, 1], [0, .22, 1])); whoosh(8.7, 2.7, 500, 1600, 5200, .35, pk=.8, pan=(-.4, .4))
    n = int(3 * SR); cr = (rs.rand(n, 2) < (260 * np.exp(-np.arange(n) / SR * .9) / SR)[:, None]) * rs.randn(n, 2) * 5; FX.put(flt(cr, 1500, 12000), 8.6, .20, send=.3)
    # strands of light: airy zips
    whoosh(10.9, .75, 900, 5200, 7000, .45, pk=.85); one('BellTree_Stroke2', 11.45, .09, send=.8)
    for i in range(16): a = 11.5 + 2.5 * (i + rs.rand() * .5) / 16; n = int(.35 * SR); u = np.arange(n) / n; f = rs.uniform(1200, 3600); FX.put(np.sin(2 * np.pi * np.cumsum(f * 2 ** (u * rs.choice([-.6, .8]))) / SR) * np.sin(np.pi * u) ** 2 * (1 + .5 * np.sin(u * 300)), a, .010, rs.uniform(-.9, .9), .9)
    whoosh(12.75, .5, 500, 3000, 800, .4, pk=.6, pan=(-.7, .7)); whoosh(13.95, .75, 400, 3800, 700, .55, pk=.45); one('windchimes_asc', 14.25, .07, send=.9)
    # light world: glints for the butterfly, wing flutters
    shards(14.4, 19.4, 46, .008, 2400, 6500, (.4, 1.4), send=.95); one('BellTree_Stroke3', 16.4, .06, send=.9)
    for k in range(12): a = 17.2 + k * .16; FX.put(flt(noise(int(.09 * SR)), 300, 2600) * (np.sin(np.linspace(0, np.pi, int(.09 * SR))) ** 2)[:, None], a, .030 * (1 + k / 8), send=.5)
    # wave of light
    n = int(2.9 * SR); u = np.arange(n) / SR; wv = noise(n); wv = flt(wv, 250, 1600) * .8 + flt(wv, 1600, 9500) * np.interp(u, [0, 1.2, 1.9, 2.9], [.2, .8, .9, .1])[:, None]; pn = np.interp(u, [0, 2.9], [.6, -.6]); th = (pn + 1) * np.pi / 4; FX.put(wv * np.interp(u, [0, .4, 1.25, 1.7, 2.9], [0, .45, 1, .75, 0])[:, None] * np.stack([np.cos(th), np.sin(th)], 1) * 1.4, 19.5, .30, send=.5); shards(19.8, 21.9, 110, .011, 2600, 8500, (.08, .5), send=.7); one('windchimes_desc', 20.9, .08, send=.9); sub(20.3, 1.6, 60, 38, .35, 2)
    # garden, ignition
    shards(21.6, 23.2, 16, .009, 2000, 5200, (.5, 1.4), send=.95); whoosh(22.85, 1.2, 250, 4200, 9000, .95, pk=.95); one('susCymb1-cresc-Median', 22.2, .24, d=1.8, a=.7, r=.02); boom(24.0, 1.05); one('cymbal-crash1_ff', 24.0, .30, d=2.4, r=.2); one('BDrumNewhit_v7', 24.0, .7); shards(24.0, 26.4, 60, .014, 2200, 8000, (.1, .8), ([0, .4, 1], [0, .15, 1]))
    # cut to black: crack, ringing crystal, slow whooshes of blades
    for f, g in ((1210, .10), (1873, .07), (2790, .05)): FX.put(bell(f, 3.2, 1., True), 26.46, g, rs.uniform(-.4, .4), .9)
    boom(26.46, .6); FX.put(flt(noise(int(.06 * SR)), 2500, 14000) * np.exp(-np.arange(int(.06 * SR)) / 500)[:, None], 26.46, .5, send=.7); whoosh(26.9, 1.2, 180, 700, 160, .50, pk=.5, pan=(.6, -.5)); whoosh(27.7, 1.0, 160, 1100, 300, .55, pk=.7, pan=(-.6, .4)); shards(26.6, 28.2, 22, .012, 1400, 5200, (.3, 1.5), send=.95)
    # storm of glass
    shards(28.2, 30.0, 330, .017, 1700, 8200, (.05, .45), ([0, .3, .8, 1], [0, .34, .9, 1])); whoosh(28.0, 1.0, 300, 2800, 900, .6, pk=.6); whoosh(28.9, 1.15, 500, 5200, 1200, .7, pk=.85); one('susCymb1-cresc-Median', 28.5, .20, d=1.5, a=.6, r=.03); one('BellTree_Stroke4', 29.6, .12, send=.9)
    # leaf: room tone, drops
    n = int(3.6 * SR); u = np.arange(n) / SR; FX.put(flt(noise(n), 400, 3500) * np.interp(u, [0, .6, 3, 3.6], [0, 1, 1, 0])[:, None], 29.8, .010, send=.3)
    def drop(t, f, g, p): n = int(.16 * SR); u = np.arange(n) / SR; FX.put(np.sin(2 * np.pi * np.cumsum(f * (1 + 7. * u)) / SR) * np.exp(-u * 32) * env(n, .003, .03), t, g, p, .95)
    for t, f, g, p in ((30.25, 820, .11, -.2), (30.9, 1120, .05, .5), (31.7, 700, .07, -.6), (32.35, 1320, .05, .3)): drop(t, f, g, p)
    whoosh(32.2, 1.05, 250, 3600, 500, 1.0, pk=.78); sub(32.98, 1.0, 95, 40, .55, 5); drop(32.99, 540, .22, 0); n = int(1.7 * SR); u = np.arange(n) / SR; FX.put(flt(noise(n), 80, 700) * np.interp(u, [0, .1, 1.7], [0, 1, 0])[:, None], 33.0, .10, send=.4); shards(33.2, 34.8, 14, .012, 1100, 3000, (.8, 2.), send=.95)
    # blow-out and sunrise
    whoosh(34.3, 2.35, 180, 2400, 8000, .85, pk=.97); one('susCymb1-cresc-Long', 33.9, .30, d=2.72, a=1.4, r=.03); boom(36.62, 1.15, 1.2); one('BDrumNewhit_v7', 36.62, .9); one('cymbal-crash1_ff', 36.62, .45, d=3.6, r=2.4); one('gongHit_fff', 36.62, .45, d=3.6, r=2.5)
    # beams and letters
    for t, p in ((38.2, -.5), (38.45, .5), (38.62, -.1)): whoosh(t, .55, 700, 4200, 1500, .28, pk=.4, pan=(p, -p))
    for t, p in ((38.72, .9), (38.95, .8), (39.2, .9), (39.42, .7), (39.55, .9)): whoosh(t, .5, 500, 3400, 700, .42, pk=.45, pan=(p, p - 1.3)); FX.put(bell(rs.uniform(900, 1500), .9, 1., True), t + .3, .030, p - .8, .8)
    whoosh(39.2, .85, 200, 3800, 9000, .6, pk=.95); boom(40.0, 1.25, 1.3); one('BDrumNewhit_v7', 40.0, .9); one('gongHit_f.', 40.0, .8, d=4.4, r=3.); one('cymbal-crash1_ff', 40.0, .30, d=3.4, r=2.5); shards(40.0, 42.4, 26, .014, 1800, 6000, (.4, 1.6), ([0, .5, 1], [0, .15, 1]), send=.95); sub(43.16, 1.5, 70, 33, .5, 4)
def reverb(d=3.0, lo=180, hi=6500, seed=3, pre=.022):
    r = np.random.RandomState(seed); n = int(d * SR); u = np.arange(n) / SR; x = r.randn(n, 2); a = flt(x, lo, 1400) * np.exp(-u * 6.9 / d)[:, None] + flt(x, 1400, hi) * np.exp(-u * 6.9 / (d * .55))[:, None] * .8; a *= env(n, .012, .3)[:, None]; a /= np.sqrt((a ** 2).sum(0)); return np.concatenate([np.zeros((int(pre * SR), 2)), a])
def wet(x, ir): return np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
def voice():
    import voice as V; o = np.zeros((N, 2)); act = np.zeros(N)
    for i, (txt, a, b, _) in enumerate(V.LINES):
        x, sr = sf.read(f'{R}/work/au/vo_{i:02d}.wav'); x = resample_poly(x, SR, sr); x = flt(x, 75, 15000); L = np.sqrt(np.mean(x ** 2)); x = x / L * .1; j = int(a * SR); n = min(len(x), N - j); o[j:j + n] += x[:n, None]; act[j:j + n] = 1
    m = o[:, 0]; m = m + .30 * flt(m, 90, 260) + .28 * flt(m, 3000, 9500); e = np.sqrt(sosfiltfilt(butter(2, 14, 'lp', fs=SR, output='sos'), m ** 2).clip(1e-9)); g = np.minimum(1, (.085 / e) ** .55).clip(.35, 1); m = np.tanh(m * g * 2.2) / 2.2; o = np.stack([m, m], 1); return o + wet(o, reverb(1.5, 260, 5200, 8, .018)) * .16, act
def tp(x): return np.abs(resample_poly(x, 4, 1, axis=0)).max()
def limit(x, c):                                                              # look-ahead limiter on the 4x oversampled peak
    k = 4; X = np.abs(resample_poly(x, k, 1, axis=0)).max(1); X = X[:len(x) * k].reshape(-1, k).max(1); g = np.minimum(1, c / (X + 1e-9)); w = int(.004 * SR); from_ = np.lib.stride_tricks.sliding_window_view(np.pad(g, (w, w), constant_values=1), 2 * w + 1).min(1); rel = np.empty_like(from_); s = 1.; a = np.exp(-1 / (.12 * SR))
    for i, v in enumerate(from_): s = v if v < s else 1 - (1 - s) * a if (1 - (1 - s) * a) < v else v; rel[i] = s
    h = np.hanning(w); h /= h.sum(); return x * np.convolve(rel, h, 'same')[:, None]
def master(x, lufs=-14., c=10 ** (-1.35 / 20)):
    import pyloudnorm as pl; x = flt(x, 24); m = pl.Meter(SR); n = int(LEN * SR); x = x[:n].copy(); f = int(.55 * SR); x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None] ** 1.5
    for _ in range(4): g = 10 ** ((lufs - m.integrated_loudness(x)) / 20); x = limit(x * g, c)
    return x, m.integrated_loudness(x), 20 * np.log10(tp(x))
def stems(which):
    t0 = time.time(); np.random.seed(0); hall = reverb(3.4); b = MU if which == 'music' else FX; (score if which == 'music' else fx)(); y = b.d + wet(b.w, hall) * (.95 if which == 'music' else .9)
    sf.write(f'{R}/work/au/{which}.wav', y.astype('f4'), SR, subtype='FLOAT'); print(which, round(time.time() - t0, 1), 's')
def mix(GM=1.0, GF=.78, GV=2.85):
    MUS, FXS = (sf.read(f'{R}/work/au/{k}.wav')[0] for k in ('music', 'fx')); V, act = voice(); k = np.hanning(int(.30 * SR)); duck = fftconvolve(act, k / k.sum(), 'same').clip(0, 1)[:, None]; u = np.arange(len(MUS)) / SR
    ride = lambda *p: 10 ** (np.interp(u, *zip(*p)) / 20)[:, None]                          # fader moves in dB: a breath before the title, softer tail
    MUS = MUS * GM * ride((0, 0), (23.9, 0), (24.4, -1.5), (26.4, -1.5), (27, 0), (36.5, 0), (37.4, -1.5), (38.7, -2.5), (39.25, -8), (39.86, -9), (39.98, 0), (43.1, 0), (43.9, -4)); FXS = FXS * GF * ride((0, 0), (38.9, 0), (39.3, -4), (39.9, -3), (39.98, 0), (43.2, 0), (43.9, -4))
    tl = ride((0, 0), (37.1, 0), (37.4, -2), (38.9, -2), (39.2, 0), (40.02, 0), (40.20, -7.5), (41.75, -7.5), (42.0, -4), (43.0, -4), (43.4, 0)); V = V * ride((0, 0), (37.2, 0), (37.4, 1), (39.2, 1), (40.0, 2), (43.2, 2), (43.4, 0))   # room for the closing lines after the title has hit
    def under(x, lo, mid): m = flt(x, 260, 4800); return m * (1 - mid * duck) * tl + (x - m) * (1 - lo * duck) * tl ** .35       # the bed steps back where speech lives
    beds = under(MUS, .30, .73), under(FXS, .25, .58); on = act > 0; rms = lambda x: 20 * np.log10(np.sqrt(np.mean(flt(x, 260, 4800)[on] ** 2))); print('speech band under the voice, dB:  music %.1f  fx %.1f  voice %.1f' % (rms(beds[0]), rms(beds[1]), rms(V * GV)))
    for name, x in (('mix', beds[0] + beds[1] + V * GV), ('mix_novoice', MUS + FXS)): y, L, T = master(x); sf.write(f'{R}/work/au/{name}.wav', y.astype('f4'), SR, subtype='FLOAT'); print(name, f'{L:.2f} LUFS  {T:.2f} dBTP')
if __name__ == '__main__':                                                     # score.py music & score.py fx (can run side by side), then score.py mix
    for w in sys.argv[1:] or ['music', 'fx', 'mix']: mix() if w == 'mix' else stems(w)
