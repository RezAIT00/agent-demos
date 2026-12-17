"""Instruments and effects for the film's sound. Everything is arithmetic: no samples, no libraries beyond numpy/scipy."""
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, lfilter
from scipy.ndimage import map_coordinates
SR = 48000; TAU = 2 * np.pi
rng = np.random.default_rng(52)
def N(d): return int(round(d * SR))
def tt(d): return np.arange(N(d)) / SR
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def nt(s):  # 'F#4' -> midi
    k = NOTE[s[0]]; i = 1
    while i < len(s) and s[i] in '#b': k += 1 if s[i] == '#' else -1; i += 1
    return k + 12 * (int(s[i:]) + 1)
def f_(s): return hz(nt(s)) if isinstance(s, str) else float(s)
def noise(n, r=None): return (r or rng).standard_normal(n)
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [max(lo, 8) / (SR / 2), min(hi, SR * .49) / (SR / 2)], 'band', output='sos'), x, axis=0)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR * .49) / (SR / 2), 'low', output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f / (SR / 2), 'high', output='sos'), x, axis=0)
def ad(n, a, tau):  # fast attack, exponential decay
    t = np.arange(n) / SR; return np.minimum(t / max(a, 1e-5), 1) * np.exp(-np.maximum(t - a, 0) / tau)
def asr(n, a, r):
    e = np.ones(n); na = min(N(a), n); nr = min(N(r), n)
    if na > 0: e[:na] *= .5 - .5 * np.cos(np.pi * np.arange(na) / na)
    if nr > 0: e[n - nr:] *= .5 + .5 * np.cos(np.pi * np.arange(nr) / nr)
    return e
def pan(x, p):  # -1..1, equal power; p may be an array
    a = (np.clip(p, -1, 1) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.15
def curve(t, pts):  # smooth interpolation through (t, v)
    T = np.array([p[0] for p in pts], float); V = np.array([p[1] for p in pts], float); i = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(T) - 2); x = np.clip((t - T[i]) / (T[i + 1] - T[i]), 0, 1); x = x * x * (3 - 2 * x); return V[i] + (V[i + 1] - V[i]) * x
def sweep(f): return TAU * np.cumsum(f) / SR
def sat(x, k=1.0): return np.tanh(x * k) / np.tanh(k)
def svf_sweep(x, fc, q=1.2, kind='bp'):  # time-varying filter by blocks of 128
    out = np.zeros_like(x); ic1 = ic2 = 0.0; g = np.tan(np.pi * np.clip(fc, 20, SR * .45) / SR); k = 1 / q
    for b in range(0, len(x), 64):
        gg = g[b]; a1 = 1 / (1 + gg * (gg + k)); a2 = gg * a1; a3 = gg * a2; s = x[b:b + 64]; o = np.empty(len(s))
        for i, v0 in enumerate(s):
            v3 = v0 - ic2; v1 = a1 * ic1 + a2 * v3; v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; o[i] = v1 if kind == 'bp' else v2 if kind == 'lp' else v0 - k * v1 - v2
        out[b:b + 64] = o
    return out
def noise_sweep(d, pts, q=1.5, r=None, kind='bp'):  # cheap swept noise: crossfaded fixed bands
    n = N(d); t = np.arange(n) / SR; f = curve(t, pts) if not callable(pts) else pts(t); x = noise(n, r); cs = np.geomspace(60, 14000, 22); lf = np.log(np.maximum(f, 30)); out = np.zeros(n)
    for c in cs:
        w = np.exp(-((lf - np.log(c)) * q * 1.6) ** 2)
        if w.max() < .01: continue
        out += bp(x, c * .80, c * 1.25, 1) * w
    return out * 1.6
# ---------------------------------------------------------------- wavetable ensemble
TS = 2048; _tab = {}
def form(f, peaks): return sum(g * np.exp(-((np.log2(np.maximum(f, 1) / c)) / w) ** 2) for c, w, g in peaks)
def spec(inst, f, b):  # amplitude of a partial at f Hz, brightness b 0..1
    if inst == 'str': return (.35 + form(f, [(300, .6, .5), (520, .5, .4), (1200, .8, .35), (2600, .6, .18)])) / (1 + (f / (900 + 3600 * b)) ** 2.6)
    if inst == 'horn': return (.25 + form(f, [(420, .9, 1.0), (900, .6, .35)])) / (1 + (f / (520 + 1700 * b)) ** 3.2)
    if inst == 'tpt': return (.2 + form(f, [(1150, .9, 1.0), (2300, .6, .30)])) / (1 + (f / (900 + 3300 * b)) ** 3.4)
    if inst == 'tuba': return (.4 + form(f, [(180, .9, 1.0), (420, .5, .3)])) / (1 + (f / (300 + 700 * b)) ** 3)
    if inst == 'ah': return .02 + form(f, [(680, .20, 1.0), (1120, .18, .62), (2650, .16, .22), (3400, .16, .10), (260, .6, .35)])
    if inst == 'oo': return .01 + form(f, [(330, .32, 1.0), (780, .2, .28), (2500, .2, .04)])
    if inst == 'reed': return (.3 + form(f, [(480, .5, 1.0), (1150, .4, .5)])) / (1 + (f / (900 + 1800 * b)) ** 3)
    if inst == 'plain': return 1 / (1 + (f / 700) ** 2)
    return 1.0
def table(inst, f, b):
    key = (inst, round(np.log2(f) * 24), round(b, 1))
    if key in _tab: return _tab[key]
    K = int(min(15000 / f, 400)); k = np.arange(1, K + 1); a = spec(inst, k * f, b) / k ** (.9 if inst in ('ah', 'oo') else 1.0)
    if inst == 'reed': a[1::2] *= .35
    if inst == 'plain': a[1::2] = 0; a = a / k
    r = np.random.default_rng(int(round(np.log2(f) * 24)) + len(inst)); ph = r.uniform(0, TAU, K) if inst in ('ah', 'oo', 'str') else np.zeros(K); X = np.zeros(TS // 2 + 1, complex); X[1:K + 1] = a * np.exp(1j * ph); w = np.fft.irfft(X * TS / 2, TS); w /= np.sqrt(np.mean(w ** 2)) + 1e-9; _tab[key] = np.append(w, w[0]); return _tab[key]
def osc(tab, ph): x = (ph % 1.0) * TS; i = x.astype(np.int32); k = x - i; return tab[i] * (1 - k) + tab[i + 1] * k
VOICES = {'str': dict(n=7, det=9, vib=(5.3, 11), att=.10, rel=.45, b0=.25, b1=.75, air=.018, w=.75), 'horn': dict(n=4, det=5, vib=(4.6, 4), att=.06, rel=.30, b0=.15, b1=.80, air=.006, w=.35), 'tpt': dict(n=3, det=4, vib=(5.0, 5), att=.035, rel=.20, b0=.25, b1=.95, air=.006, w=.4), 'tuba': dict(n=2, det=3, vib=(0, 0), att=.03, rel=.12, b0=.3, b1=.8, air=.01, w=.15), 'ah': dict(n=9, det=13, vib=(5.1, 16), att=.22, rel=.7, b0=.5, b1=.5, air=.03, w=.95), 'oo': dict(n=8, det=11, vib=(4.9, 13), att=.30, rel=.8, b0=.5, b1=.5, air=.02, w=.9), 'reed': dict(n=1, det=0, vib=(5.2, 7), att=.025, rel=.07, b0=.4, b1=.7, air=.012, w=0), 'plain': dict(n=1, det=0, vib=(0, 0), att=.004, rel=.05, b0=.5, b1=.5, air=0, w=0)}
def ens(inst, note, dur, amp=.1, p=0.0, dyn=None, bend=None, **kw):  # a section holding one note. dyn(t) shapes loudness and brightness, bend(t) in semitones
    v = {**VOICES[inst], **kw}; f = f_(note); d = dur + v['rel']; n = N(d); t = np.arange(n) / SR; e = np.ones(n); na = max(N(v['att']), 1); na = min(na, n); e[:na] = (.5 - .5 * np.cos(np.pi * np.arange(na) / na)); nr = N(v['rel']); e[n - nr:] *= np.exp(-np.arange(nr) / SR / (v['rel'] / 4.5)) * np.linspace(1, 0, nr) ** .5
    D = dyn(t) if dyn is not None else np.ones(n); br = np.clip(v['b0'] + (v['b1'] - v['b0']) * e * np.clip(D, 0, 1.3), 0, 1); lo, hi = table(inst, f, round(v['b0'], 1)), table(inst, f, round(v['b1'], 1)); mixb = (br - v['b0']) / max(v['b1'] - v['b0'], 1e-6); out = np.zeros((n, 2)); bd = bend(t) if bend is not None else 0.0
    for i in range(v['n']):
        c = (rng.uniform(-1, 1)) * v['det']; vr, vd = v['vib']; vph = rng.uniform(0, TAU); on = np.clip((t - .18) / .35, 0, 1); cents = c + vd * on * np.sin(TAU * vr * (1 + .06 * rng.uniform(-1, 1)) * t + vph) + 3 * np.interp(t, np.arange(0, d + .5, .25), rng.normal(0, 1, len(np.arange(0, d + .5, .25)))) * (v['n'] > 1); ph = np.cumsum(f * 2 ** (cents / 1200 + bd / 12)) / SR + rng.uniform(); w = osc(lo, ph) * (1 - mixb) + osc(hi, ph) * mixb
        out += pan(w, p + v['w'] * (2 * i / max(v['n'] - 1, 1) - 1 if v['n'] > 1 else 0))
    out *= (e * D)[:, None] / np.sqrt(v['n'])
    if v['air'] > 0: out += pan(bp(noise(n), 1800, 7000, 1) * e * D * v['air'] * 3, p)
    return out * amp
# ---------------------------------------------------------------- plucked, struck
def pluck(note, dur=1.6, amp=.2, bright=.5, damp=.996, pos=.22):
    f = f_(note); L = SR / f; n = N(dur); ni = int(L); x = np.zeros(n); b = noise(ni); b = lp(b, 1200 + 7500 * bright, 1); b = b - np.roll(b, int(ni * pos)) * .8; x[:ni] = b; fr = L - .5 - ni; fr = fr % 1; D = int(L - .5); a = np.zeros(D + 3); a[0] = 1; g = damp ** (1 if f > 200 else .6); a[D] -= g * .5 * (1 - fr); a[D + 1] -= g * .5; a[D + 2] -= g * .5 * fr
    y = lfilter([1.0], a, x); y *= np.exp(-np.arange(n) / SR / (dur * .45)); y /= np.max(np.abs(y)) + 1e-9; return y * amp * asr(n, 0, .05)
def modal(f, parts, dur, amp=.2, r=None):  # parts: (ratio, gain, decay s)
    t = tt(dur); y = sum(g * np.sin(TAU * f * k * t + (i * 1.3)) * np.exp(-t / d) for i, (k, g, d) in enumerate(parts)); return y * amp * asr(len(t), .0006, .03)
def celesta(note, amp=.14, dur=1.8): return modal(f_(note), [(1, 1, .70), (2.0, .25, .45), (3.98, .34, .16), (7.1, .10, .06), (10.9, .05, .03)], dur, amp)
def timp(note, amp=.6, dur=1.8):
    f = f_(note); t = tt(dur); g = 1 + .05 * np.exp(-t * 18); y = sum(a * np.sin(sweep(f * k * g)) * np.exp(-t / d) for k, a, d in [(1, 1, .65), (1.5, .55, .40), (1.99, .35, .30), (2.44, .22, .2)]) + lp(noise(len(t)), 900) * np.exp(-t * 60) * .5; return y * amp * asr(len(t), .001, .1)
def taiko(amp=.8, f=58, dur=1.2):
    t = tt(dur); y = np.sin(sweep(f * (1 + 1.3 * np.exp(-t * 34)))) * np.exp(-t / .30) + .6 * lp(noise(len(t)), 420) * np.exp(-t * 16) + .35 * bp(noise(len(t)), 900, 3200) * np.exp(-t * 90); return sat(y, 1.4) * amp * asr(len(t), .0008, .08)
def cymbal(dur=2.6, amp=.2, att=.002, tone=1.0):
    n = N(dur); x = noise(n); y = bp(x, 3200 * tone, 13000, 1) * .8 + bp(x, 1200, 5000, 1) * .3; t = np.arange(n) / SR; return y * np.minimum(t / att, 1) * np.exp(-t / (dur * .28)) * amp
def swell(dur=1.5, amp=.2): t = tt(dur); return bp(noise(len(t)), 2200, 11000, 1) * (t / dur) ** 3.2 * amp * asr(len(t), 0, .02)
def boom(amp=1.0, f0=90, f1=32, tau=.55, dur=2.2, drop=9):
    t = tt(dur); return np.sin(sweep(f1 + (f0 - f1) * np.exp(-t * drop))) * np.exp(-t / tau) * amp * asr(len(t), .002, .2)
# ---------------------------------------------------------------- rooms
def make_ir(dur, rts, pre=.02, seed=1, early=()):
    r = np.random.default_rng(seed); n = N(dur); t = np.arange(n) / SR; out = np.zeros((n, 2)); edges = [60, 180, 400, 900, 2000, 4500, 11000]
    for ch in range(2):
        x = r.standard_normal(n)
        for i, rt in enumerate(rts): out[:, ch] += bp(x, edges[i], edges[i + 1], 1) * 10 ** (-3 * t / rt)
    p = N(pre); out = np.concatenate([np.zeros((p, 2)), out * np.minimum(t / .012, 1)[:, None]]); out /= np.sqrt(np.sum(out ** 2) / 2)
    for d, g, pn in early: i = N(d); w = pan(np.array([g * .5]), pn); out[i] += w[0]
    return out
HALL = make_ir(3.6, [3.0, 3.0, 2.7, 2.2, 1.6, 1.0], .022, 1, [(.013, .5, -.6), (.019, .45, .7), (.031, .35, -.2), (.043, .3, .4)])
BAY = make_ir(6.0, [5.2, 4.6, 3.4, 2.2, 1.2, .7], .09, 2)
for _d, _g in [(.42, .9), (.79, .62), (1.23, .42), (1.75, .28)]:  # the mountains answer
    _n = N(.10); _e = lp(np.random.default_rng(int(_d * 100)).standard_normal((_n, 2)), 1500) * np.hanning(_n)[:, None]; BAY[N(_d):N(_d) + _n] += _e / np.sqrt(np.sum(_e ** 2) / 2) * _g * .6
ROOM = make_ir(.7, [.5, .5, .45, .4, .3, .25], .004, 3)
def conv(x, ir): return np.stack([fftconvolve(x[:, 0], ir[:, 0])[:len(x)], fftconvolve(x[:, 1], ir[:, 1])[:len(x)]], 1)
def warp(x, pos):  # read x (stereo) at fractional sample positions
    return np.stack([map_coordinates(x[:, c], [pos], order=3, mode='constant') for c in (0, 1)], 1)
