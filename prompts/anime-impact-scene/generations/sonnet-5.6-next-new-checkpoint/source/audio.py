"""Every sound in the film, synthesised from scratch with numpy / scipy.

    python audio.py out/audio.wav
"""
import sys

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000
DUR = 660 / 24.0
N = int(round(DUR * SR))
FPS = 24.0


def fr(frame):
    return frame / FPS


# ------------------------------------------------------------------ buses
class Mix:
    def __init__(self):
        self.dry = np.zeros((N, 2))
        self.hall = np.zeros((N, 2))      # long tail send
        self.room = np.zeros((N, 2))      # short tail send

    def add(self, t0, x, gain=1.0, pan=0.0, hall=0.0, room=0.0):
        i = int(round(t0 * SR))
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.4142
        if i < 0:
            x, i = x[-i:], 0
        n = min(len(x), N - i)
        if n <= 0:
            return
        seg = x[:n] * gain
        self.dry[i:i + n] += seg
        if hall:
            self.hall[i:i + n] += seg * hall
        if room:
            self.room[i:i + n] += seg * room


# ------------------------------------------------------------------ primitives
rng = np.random.default_rng(1234)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def noise(dur):
    return rng.standard_normal(int(dur * SR))


def pink(dur):
    n = int(dur * SR)
    f = np.fft.rfft(rng.standard_normal(n))
    k = np.arange(len(f), dtype=float)
    k[0] = 1.0
    x = np.fft.irfft(f / np.sqrt(k), n)
    return x / (np.std(x) + 1e-9)


def brown(dur):
    x = np.cumsum(noise(dur))
    x = filt(x, 'highpass', 18)
    return x / (np.std(x) + 1e-9)


def filt(x, kind, f, order=2):
    f = np.clip(np.asarray(f, float), 10, SR * 0.45)
    sos = signal.butter(order, f, btype=kind, fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def sweep_filter(x, kind, f_curve, q=0.8, block=256):
    """time-varying biquad; f_curve is sampled once per block."""
    out = np.empty_like(x)
    zi = np.zeros((1, 2))
    for i in range(0, len(x), block):
        f = float(np.clip(f_curve[min(i, len(f_curve) - 1)], 20, SR * 0.42))
        w = 2 * np.pi * f / SR
        al = np.sin(w) / (2 * q)
        c = np.cos(w)
        if kind == 'lp':
            b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2])
        elif kind == 'hp':
            b = np.array([(1 + c) / 2, -(1 + c), (1 + c) / 2])
        else:
            b = np.array([al, 0.0, -al])
        a = np.array([1 + al, -2 * c, 1 - al])
        sos = np.concatenate([b / a[0], a / a[0]])[None, :]
        out[i:i + block], zi = signal.sosfilt(sos, x[i:i + block], zi=zi)
    return out


def env(dur, a=0.01, d=None, r=0.05, hold=None, curve=1.0):
    """attack / (optional exponential decay) / release."""
    t = tt(dur)
    e = np.clip(t / max(a, 1e-4), 0, 1) ** curve
    if d is not None:
        e = e * np.exp(-np.maximum(t - a, 0) / d)
    e = e * np.clip((dur - t) / max(r, 1e-4), 0, 1)
    return e


def osc(freq, dur=None, shape='sine', phase=0.0):
    if np.isscalar(freq):
        freq = np.full(int(dur * SR), float(freq))
    p = np.cumsum(freq) / SR + phase
    if shape == 'sine':
        return np.sin(2 * np.pi * p)
    frac = p % 1.0
    if shape == 'saw':
        x = 2 * frac - 1
        dp = freq / SR                      # polyBLEP
        lo = frac < dp
        hi = frac > 1 - dp
        u = frac[lo] / dp[lo]
        x[lo] -= u + u - u * u - 1
        u = (frac[hi] - 1) / dp[hi]
        x[hi] -= u * u + u + u + 1
        return x
    return np.sign(np.sin(2 * np.pi * p))


def drive(x, g):
    return np.tanh(x * g) / np.tanh(g)


def lfo(dur, rate, depth, phase=0.0):
    return 1.0 + depth * np.sin(2 * np.pi * (rate * tt(dur) + phase))


def wander(dur, rate):
    """smooth random curve about 0, roughly -1..1."""
    n = int(dur * SR)
    k = max(int(dur * rate) + 3, 4)
    pts = rng.uniform(-1, 1, k)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)


def stereo(fn, width=1.0):
    a, b = fn(), fn()
    m = (a + b) * 0.5
    return np.stack([m + (a - m) * width, m + (b - m) * width], 1)


# ------------------------------------------------------------------ instruments
def wind(dur, centre=420, q=0.7, gust=0.5, a=0.4, r=0.4):
    def one():
        c = centre * (1 + 0.45 * wander(dur, 1.3))
        x = sweep_filter(pink(dur), 'bp', c, q=q)
        return x * (1 + gust * wander(dur, 2.2)) * env(dur, a=a, r=r)
    return stereo(one) * 0.5


def rumble(dur, cut=110, a=0.1, r=0.3, d=None):
    x = filt(brown(dur), 'lowpass', cut, 3)
    x *= 1 + 0.35 * wander(dur, 7)
    return x * env(dur, a=a, r=r, d=d) * 0.35


def sub(f0, f1, dur, d=0.7, g=2.2, a=0.002, glide=0.25):
    t = tt(dur)
    f = f1 + (f0 - f1) * np.exp(-t / glide)
    x = drive(osc(f) * env(dur, a=a, d=d, r=0.08), g)
    return x


def crack(dur=0.35, hp=900, d=0.035):
    x = filt(noise(dur), 'highpass', hp) * env(dur, a=0.0005, d=d, r=0.02)
    x[:90] += np.linspace(1, 0, 90) * 4.0
    return drive(x * 0.7, 2.5)


def blast(dur, f_hi=5200, f_lo=140, d=0.9, g=2.6, a=0.004):
    t = tt(dur)
    cur = f_lo + (f_hi - f_lo) * np.exp(-t / (d * 0.35))

    def one():
        x = sweep_filter(pink(dur), 'lp', cur, q=0.7) + 0.5 * filt(brown(dur), 'lowpass', 220)
        return drive(x * 0.45, g) * env(dur, a=a, d=d, r=0.15)
    return stereo(one, 0.8)


def growl(dur, f0=52, bright=1.0, a=0.12, r=0.25):
    t = tt(dur)
    f = f0 * (1 + 0.1 * wander(dur, 9) + 0.04 * np.sin(2 * np.pi * 6 * t)) * (1.0 + 0.35 * np.sin(np.pi * np.clip(t / dur, 0, 1)))
    src = osc(f, shape='saw') + 0.8 * osc(f * 0.501, shape='saw') + 0.6 * osc(f * 1.013, shape='saw') + 0.5 * filt(noise(dur), 'lowpass', 1800)
    src *= 1 + 0.6 * np.maximum(wander(dur, 38), -0.6)
    open_ = np.sin(np.pi * np.clip(t / dur * 0.85 + 0.08, 0, 1))
    out = sweep_filter(src, 'bp', 230 + 330 * open_, q=2.4) * 1.9
    out += sweep_filter(src, 'bp', 620 + 560 * open_, q=3.5) * 1.1 * bright
    out += sweep_filter(src, 'bp', 2300 + 500 * open_, q=5.0) * 0.5 * bright
    out += filt(src, 'lowpass', 130) * 0.7
    return drive(out * 0.42, 3.2) * env(dur, a=a, r=r)


def whoosh(dur, f0, f1, q=1.4, peak=0.6):
    t = tt(dur) / dur
    cur = f0 * (f1 / f0) ** t
    e = np.where(t < peak, (t / peak) ** 2.2, np.clip((1 - t) / (1 - peak), 0, 1) ** 1.6)

    def one():
        return sweep_filter(pink(dur), 'bp', cur * rng.uniform(0.92, 1.08), q=q) * e
    return stereo(one) * 0.9


def riser(dur, f0=70, f1=900, power=2.4):
    t = tt(dur) / dur
    f = f0 * (f1 / f0) ** (t ** 1.3)
    x = 0.4 * osc(f, shape='saw') + 0.4 * osc(f * 1.505, shape='saw') + 0.3 * osc(f * 2.01)
    x = sweep_filter(x, 'lp', 200 + 7000 * t ** 2, q=1.2)
    x += sweep_filter(noise(dur), 'hp', 300 + 5000 * t ** 2) * 0.35 * t
    return x * t ** power * env(dur, a=0.01, r=0.012)


def clank(base=900, dur=0.5, d=0.07, bright=1.0):
    x = np.zeros(int(dur * SR))
    for k, ratio in enumerate((1.0, 1.47, 2.09, 2.93, 4.18, 5.43)):
        x += osc(base * ratio * rng.uniform(0.99, 1.01), dur) * env(dur, a=0.0005, d=d / (1 + 0.35 * k), r=0.02) / (1 + 0.45 * k)
    x += filt(noise(dur), 'highpass', 2500) * env(dur, a=0.0003, d=0.008, r=0.01) * 1.6 * bright
    x += osc(base * 0.18, dur) * env(dur, a=0.001, d=0.03, r=0.02) * 1.2
    return drive(x * 0.4, 1.8)


def shimmer(dur, base=1760, d=0.8, a=0.005):
    out = np.zeros((int(dur * SR), 2))
    for k, ratio in enumerate((1.0, 1.5, 2.0, 2.52, 3.01, 4.03, 5.4)):
        for ch in range(2):
            f = base * ratio * (1 + rng.uniform(-0.004, 0.004))
            out[:, ch] += osc(f, dur, phase=rng.random()) * env(dur, a=a, d=d / (1 + 0.2 * k), r=0.1) * lfo(dur, 5 + k, 0.3, rng.random()) / (1.4 + 0.5 * k)
    return out * 0.35


def thump(f=62, dur=0.35, d=0.09):
    t = tt(dur)
    x = osc(f * 0.7 + f * 0.9 * np.exp(-t / 0.025)) * env(dur, a=0.002, d=d, r=0.05)
    x += filt(noise(dur), 'lowpass', 300) * env(dur, a=0.001, d=0.02, r=0.02) * 0.5
    return drive(x, 1.7)


def heartbeat(gain=1.0):
    x = np.zeros(int(0.7 * SR))
    for off, g in ((0.0, 1.0), (0.17, 0.65)):
        y = thump(54, 0.35, 0.07) * g
        i = int(off * SR)
        x[i:i + len(y)] += y
    return filt(x, 'lowpass', 420) * gain


def taiko(f=78, d=0.22):
    t = tt(0.7)
    x = osc(f + 60 * np.exp(-t / 0.018)) * env(0.7, a=0.001, d=d, r=0.1)
    x += osc(f * 1.62, 0.7) * env(0.7, a=0.001, d=d * 0.4, r=0.1) * 0.4
    x += filt(noise(0.7), 'bandpass', (180, 2400)) * env(0.7, a=0.0005, d=0.028, r=0.05) * 0.9
    return drive(x * 0.8, 2.2)


def electric(dur, rate=90, a=0.05, r=0.1):
    def one():
        n = int(dur * SR)
        x = np.zeros(n)
        idx = rng.integers(0, n, int(dur * rate))
        x[idx] = rng.uniform(-1, 1, len(idx)) * 9
        x = signal.fftconvolve(x, np.exp(-np.arange(220) / 30.0) * rng.standard_normal(220), mode='full')[:n]
        x = filt(x, 'highpass', 1400)
        buzz = filt(osc(110, dur, 'square'), 'bandpass', (900, 3800)) * np.maximum(wander(dur, 24), 0) * 0.35
        return (x * 0.5 + buzz) * env(dur, a=a, r=r)
    return stereo(one)


def debris(dur, count, lo=180, hi=3200, d=1.2, big=0.03):
    """a rain of rock knocks."""
    n = int(dur * SR)
    out = np.zeros((n, 2))
    for _ in range(count):
        t0 = rng.exponential(d * 0.6)
        if t0 > dur - 0.2:
            continue
        f = lo * (hi / lo) ** rng.random()
        ln = 0.05 + 0.12 * (1 - np.log(f / lo) / np.log(hi / lo))
        y = filt(noise(ln), 'bandpass', (f * 0.7, f * 1.5)) * env(ln, a=0.0005, d=ln * 0.22, r=0.01)
        y += osc(f * 0.45, ln) * env(ln, a=0.0005, d=big, r=0.01) * 0.5
        i = int(t0 * SR)
        p = rng.uniform(-0.9, 0.9)
        g = rng.uniform(0.15, 1.0) ** 2 * np.exp(-t0 / (d * 1.4))
        m = min(len(y), n - i)
        out[i:i + m, 0] += y[:m] * g * (1 - p) * 0.7
        out[i:i + m, 1] += y[:m] * g * (1 + p) * 0.7
    return out


def glass(dur, count):
    n = int(dur * SR)
    out = np.zeros((n, 2))
    for _ in range(count):
        t0 = rng.uniform(0, dur * 0.85)
        y = clank(rng.uniform(2600, 6200), 0.18, 0.025, 1.4)
        i = int(t0 * SR)
        p = rng.uniform(-1, 1)
        m = min(len(y), n - i)
        g = 0.15 + 0.85 * (t0 / dur) ** 2
        out[i:i + m, 0] += y[:m] * g * (1 - p) * 0.5
        out[i:i + m, 1] += y[:m] * g * (1 + p) * 0.5
    return out


def pad(dur, notes, a=1.0, r=1.0, cut=2400, detune=0.0045):
    out = np.zeros((int(dur * SR), 2))
    for k, f in enumerate(notes):
        for j, dt in enumerate((-detune, 0.0, detune)):
            vib = 1 + dt + 0.0016 * np.sin(2 * np.pi * (4.6 + 0.2 * j) * tt(dur) + k)
            x = osc(f * vib, shape='saw', phase=rng.random())
            x = filt(x, 'lowpass', min(cut, f * 6), 2)
            p = (j - 1) * 0.7 + 0.1 * (k % 2)
            out[:, 0] += x * (1 - p) * 0.5
            out[:, 1] += x * (1 + p) * 0.5
    return out * env(dur, a=a, r=r, curve=1.4)[:, None] / (len(notes) * 2.0)


def bell(f, dur=3.0, d=1.1):
    t = tt(dur)
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 2.2 * np.exp(-t / 0.25)
    x = np.sin(2 * np.pi * f * t + mod) * 0.7 + np.sin(2 * np.pi * f * 2.0 * t) * 0.2 * np.exp(-t / 0.5)
    return x * env(dur, a=0.004, d=d, r=0.2)


# ------------------------------------------------------------------ the score
def build():
    m = Mix()

    # 1. the colossus (0 - 3.25)
    m.add(0.0, wind(3.6, 330, a=0.8, r=0.5), 0.30)
    m.add(0.0, rumble(3.4, 95, a=0.8, r=0.5), 0.42)
    m.add(0.0, pad(3.5, (36.71, 55.0, 73.42, 87.31), a=1.2, r=0.4, cut=600), 0.55, hall=0.25)
    for t0, g in ((0.12, 0.75), (1.30, 0.9)):          # footfalls far away
        m.add(t0, sub(70, 31, 1.4, d=0.35), 0.5 * g, hall=0.5)
        m.add(t0, filt(debris(1.2, 90, 90, 900, d=0.4), 'lowpass', 1500), 0.4 * g, hall=0.4)
    m.add(0.5, sub(46, 92, 1.1, d=0.5, glide=0.3), 0.36, hall=0.4)         # eyes catch light
    m.add(0.5, shimmer(1.4, 330, d=0.5), 0.35, hall=0.6)
    m.add(1.45, riser(1.65, 48, 260, 1.8), 0.2, hall=0.3)                  # orb gathers
    m.add(2.2, growl(1.12, 48, 0.9), 0.86, hall=0.45)
    m.add(2.2, sub(60, 34, 1.1, d=0.6), 0.45)

    # 2. above the clouds (3.25 - 4.75)
    m.add(fr(78) - 0.18, whoosh(0.7, 200, 2600, peak=0.3), 0.55, hall=0.3)
    m.add(fr(78), wind(1.75, 900, q=0.9, a=0.1, r=0.35), 0.42)
    m.add(fr(78), pad(1.6, (146.83, 220.0, 329.63, 349.23), a=0.35, r=0.3), 0.34, hall=0.55)
    m.add(fr(78) + 0.05, bell(1174.66, 1.6, 0.7), 0.09, hall=0.8)

    # 3. the eye (4.75 - 6.25)
    m.add(4.84, heartbeat(), 0.7, room=0.2)
    m.add(5.02, filt(noise(0.05), 'bandpass', (1500, 5000)) * env(0.05, d=0.012), 0.2, room=0.3)
    m.add(5.30, heartbeat(), 0.8, room=0.2)
    m.add(5.05, riser(0.45, 400, 2400, 2.5), 0.1, hall=0.4)
    m.add(5.50, shimmer(1.2, 2093, d=0.45), 0.7, hall=0.7)
    m.add(5.52, crack(0.2, 3000, 0.02), 0.3, hall=0.5)
    m.add(5.55, sub(90, 38, 0.9, d=0.3), 0.55)

    # 4. the gauntlet (6.25 - 7.75)
    m.add(6.25, pad(1.5, (73.42, 110.0), a=0.5, r=0.1, cut=900), 0.35)
    m.add(6.3, riser(1.03, 110, 700, 1.5), 0.17, hall=0.2)
    for k, t0 in enumerate((6.74, 6.89, 7.03, 7.17)):
        m.add(t0, clank(760 + 90 * k, 0.4, 0.06), 0.46, pan=-0.35 + 0.22 * k, room=0.45)
    m.add(7.33, clank(420, 0.8, 0.16), 0.85, room=0.5, hall=0.25)
    m.add(7.33, sub(110, 40, 0.8, d=0.22), 0.65)
    m.add(7.33, electric(0.5, 230, a=0.005, r=0.2), 0.34, hall=0.2)

    # 5. the dive (7.75 - 9.0), comet (9.0 - 9.75)
    m.add(7.6, whoosh(0.55, 150, 3000, peak=0.35), 0.8, hall=0.2)
    cur = np.linspace(500, 1500, int(1.5 * SR))
    m.add(7.75, sweep_filter(pink(1.45), 'bp', cur, q=0.8) * env(1.45, a=0.2, r=0.15) * lfo(1.45, 11, 0.2), 0.36)
    m.add(7.75, rumble(2.1, 150, a=0.6, r=0.15), 0.48)
    m.add(7.75, riser(1.98, 55, 620, 1.7), 0.24, hall=0.25)
    for k, t0 in enumerate((7.75, 8.21, 8.62, 9.0, 9.19, 9.38, 9.56)):
        m.add(t0, taiko(74 + 2 * k), 0.44 + 0.04 * k, pan=(-1) ** k * 0.15, room=0.5, hall=0.15)
    t = tt(0.85)
    f = 3100 * np.exp(-t * 0.85)
    whistle = (osc(f) + 0.5 * osc(f * 1.012) + 0.25 * osc(f * 2.0)) * env(0.85, a=0.35, r=0.1)
    m.add(9.0, whistle, 0.13, pan=0.35, hall=0.6)
    m.add(9.0, whoosh(0.85, 3800, 500, peak=0.75), 0.6, pan=0.2, hall=0.3)

    # 6. the titan braces (9.75 - 10.83)
    m.add(9.76, growl(1.08, 60, 1.35, a=0.07, r=0.04), 0.7, hall=0.3)
    m.add(9.76, sub(66, 36, 1.05, d=0.9), 0.32)
    m.add(9.76, rumble(1.07, 170, a=0.05, r=0.02), 0.36)
    for k, t0 in enumerate((9.79, 10.0, 10.2, 10.38, 10.54, 10.68)):
        m.add(t0, taiko(70), 0.28 + 0.045 * k, room=0.4)
    m.add(10.05, riser(0.78, 200, 1500, 2.0), 0.22)

    # 7. the held breath (10.83 - 12.08): handled after the cut below
    gap0, hit = fr(260), fr(290)

    # 8. IMPACT: three ink plates, then the world detonates
    pa, pb, pc, det = fr(290), fr(295), fr(300), fr(304)
    m.add(pa, crack(0.5, 700, 0.05), 1.3, room=0.5, hall=0.35)
    m.add(pa, sub(190, 42, 0.5, d=0.16, g=3.5, glide=0.05), 1.3)
    m.add(pa, clank(250, 0.5, 0.1), 0.55, room=0.4)
    m.add(pb, crack(0.35, 1800, 0.035), 0.75, pan=-0.3, hall=0.4)
    m.add(pb, sub(150, 38, 0.35, d=0.1, g=3.2, glide=0.04), 1.0)
    m.add(pb, electric(0.2, 420, a=0.002, r=0.03), 0.5)
    m.add(pc, crack(0.3, 500, 0.05), 0.65, pan=0.3, hall=0.4)
    m.add(pc, sub(120, 30, 0.24, d=0.14, g=4.0, glide=0.05), 1.1)
    m.add(pc + 0.02, riser(det - pc - 0.025, 300, 2600, 2.0), 0.28)

    m.add(det, sub(150, 27, 4.2, d=1.35, g=3.4, a=0.001, glide=0.35), 1.25, hall=0.12)
    m.add(det, sub(75, 22, 3.2, d=1.0, g=1.6, glide=0.6), 0.7)
    m.add(det, blast(3.4, 9000, 150, d=0.8, g=3.2, a=0.001), 1.05, hall=0.4)
    m.add(det, crack(0.6, 350, 0.09), 0.95, hall=0.6)
    m.add(det, clank(130, 1.6, 0.5, 0.4), 0.5, hall=0.5)

    # 9. the suspended instant (13.0 - 15.5)
    m.add(13.0, rumble(2.5, 80, a=0.15, r=0.05), 0.7)
    m.add(13.0, pad(2.5, (36.71, 38.89, 73.42), a=0.5, r=0.06, cut=500), 0.4, hall=0.35)
    m.add(13.05, electric(2.4, 55, a=0.3, r=0.1), 0.24, hall=0.35)
    slow = signal.resample_poly(debris(0.7, 120, 700, 3800, d=0.35).sum(1), 4, 1)
    m.add(13.1, filt(slow, 'lowpass', 1800) * env(len(slow) / SR, a=0.2, r=0.5), 0.34, hall=0.7)
    m.add(13.0, shimmer(2.4, 523.25, d=1.5, a=0.4), 0.14, hall=0.9)
    for t0, g in ((13.55, 0.8), (13.78, 0.65), (14.55, 1.0)):      # the camera's heartbeats
        m.add(t0, sub(120, 34, 0.9, d=0.2, g=2.8, glide=0.06), 0.82 * g, hall=0.25)
        m.add(t0, crack(0.2, 2500, 0.015), 0.22 * g, hall=0.7)
        m.add(t0, electric(0.18, 300, a=0.002, r=0.05), 0.3 * g)
    # inches from the knuckles: stone crushing under steel
    m.add(fr(331), filt(debris(0.74, 330, 110, 1900, d=0.55, big=0.05), 'lowpass', 3200), 0.62, room=0.5)
    m.add(fr(331), clank(165, 0.75, 0.24, 0.5), 0.34, room=0.6, hall=0.2)
    m.add(fr(331), drive(filt(brown(0.74), 'bandpass', (60, 700)) * 0.5, 3.0) * env(0.74, a=0.005, d=0.5, r=0.04), 0.5)
    m.add(fr(331), electric(0.72, 160, a=0.005, r=0.05), 0.2)
    m.add(14.35, riser(1.13, 60, 1900, 2.6), 0.48, hall=0.2)
    m.add(14.7, whoosh(0.8, 120, 6000, peak=0.97), 0.7)

    # 10. punch-through (15.5), the earth (16.48)
    t0 = fr(372)
    m.add(t0, sub(170, 32, 1.4, d=0.45, g=3.2, glide=0.12), 1.05)
    m.add(t0, blast(1.7, 9000, 300, d=0.45, g=2.8, a=0.001), 0.82, hall=0.3)
    m.add(t0, crack(0.5, 600, 0.07), 0.9, hall=0.5)
    m.add(t0 + 0.02, debris(2.2, 520, 150, 4200, d=0.8), 0.62, hall=0.25)
    m.add(t0 + 0.05, whoosh(0.95, 2600, 160, peak=0.2), 0.7, hall=0.2)
    t0 = fr(372) + 0.98
    m.add(t0, sub(120, 23, 3.4, d=1.2, g=3.6, glide=0.3), 1.2)
    m.add(t0, blast(2.9, 6500, 110, d=0.85, g=3.0), 0.95, hall=0.4)
    m.add(t0, crack(0.5, 250, 0.1), 0.7, hall=0.5)
    m.add(t0 + 0.05, debris(2.4, 380, 90, 2000, d=0.9, big=0.05), 0.55, hall=0.35)

    # 11. the dome: the sound arrives late
    m.add(17.5, shimmer(1.0, 3136, d=0.5, a=0.1), 0.09, hall=0.5)
    m.add(17.5, rumble(2.6, 60, a=0.1, r=0.4), 0.42)
    m.add(18.12, sub(80, 24, 2.4, d=0.9, g=3.0, glide=0.4), 1.0, hall=0.3)
    m.add(18.12, blast(2.2, 2600, 90, d=0.75, g=2.6, a=0.02), 0.82, hall=0.55)
    m.add(18.12, crack(0.4, 200, 0.08), 0.45, hall=0.8)
    m.add(18.3, wind(1.9, 260, q=0.5, gust=0.7, a=0.25, r=0.2), 0.6)

    # 12. the front comes down the street (20.0 - 21.5)
    d_ = 1.5
    cur = 180 + 4200 * (tt(d_) / d_) ** 2.4
    wall = stereo(lambda: drive(sweep_filter(pink(d_), 'lp', cur, q=0.8) * 0.5, 2.5) * (0.1 + 0.9 * (tt(d_) / d_) ** 2.0))
    wall *= env(d_, a=0.05, r=0.09)[:, None]
    m.add(20.0, wall, 1.1, hall=0.15)
    m.add(20.0, rumble(1.46, 130, a=0.5, r=0.08), 0.75)
    t = tt(0.8)
    alarm = filt(osc(np.where((t * 5).astype(int) % 2 == 0, 960.0, 720.0), shape='square'), 'bandpass', (600, 2500)) * env(0.8, a=0.02, r=0.1)
    m.add(20.15, alarm, 0.07, pan=-0.6, room=0.6, hall=0.3)
    m.add(20.55, glass(0.8, 70), 0.3, room=0.3)
    m.add(20.7, debris(0.76, 220, 200, 3500, d=0.8), 0.6)
    m.add(20.95, sub(40, 90, 0.5, d=1.0, g=3.0, a=0.35, glide=0.2), 0.6)

    # 13. dawn (21.5 - 27.5)
    t0 = fr(516)
    m.add(t0, wind(5.95, 520, q=0.6, gust=0.35, a=1.4, r=1.2), 0.3)
    m.add(t0 + 0.2, filt(electric(5.4, 14, a=1.0, r=1.0), 'lowpass', 3000), 0.07, hall=0.2)     # far fires
    m.add(t0 + 0.35, pad(2.9, (146.83, 220.0, 293.66, 369.99), a=1.5, r=0.8, cut=1800), 0.62, hall=0.6)
    m.add(t0 + 2.4, pad(3.4, (98.0, 196.0, 246.94, 293.66, 440.0), a=0.7, r=1.5, cut=2200), 0.52, hall=0.6)
    for at, f, g in ((22.35, 739.99, 0.5), (23.05, 659.26, 0.45), (23.65, 587.33, 0.5)):
        m.add(at, bell(f, 2.2, 0.8), 0.26 * g * 2, pan=0.15, hall=0.7)
    ttl = t0 + 2.75
    m.add(ttl, taiko(58, 0.45), 0.55, hall=0.7)
    m.add(ttl, sub(55, 36.7, 2.2, d=0.8, g=1.4), 0.4)
    for f, g, p in ((587.33, 1.0, -0.2), (880.0, 0.7, 0.25), (1174.66, 0.45, 0.0)):
        m.add(ttl, bell(f, 3.0, 1.3), 0.2 * g, pan=p, hall=0.8)
    return m, gap0, hit


def reverb_ir(dur, decay, hp=90, lp=5200, pre=0.012):
    def one():
        x = noise(dur) * np.exp(-tt(dur) / decay)
        x = filt(filt(x, 'highpass', hp), 'lowpass', lp)
        x = np.concatenate([np.zeros(int(pre * SR)), x])
        return x / np.sqrt(np.sum(x ** 2))
    return np.stack([one(), one()], 1)


def apply_reverb(send, ir):
    return np.stack([signal.fftconvolve(send[:, c], ir[:, c])[:N] for c in range(2)], 1)


def limiter(x, ceiling, look=0.004, release=0.09):
    """look-ahead peak limiter working on a 4x oversampled peak estimate."""
    up = signal.resample_poly(x, 4, 1, axis=0)
    pk = np.abs(up).max(1)
    pk = pk[:len(x) * 4].reshape(len(x), 4).max(1)
    need = np.minimum(1.0, ceiling / np.maximum(pk, 1e-9))
    L = int(look * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, 2 * L + 1)
    # exponential release
    rel = np.exp(-1.0 / (release * SR))
    out = np.empty_like(g)
    cur = 1.0
    for i, v in enumerate(g.tolist()):
        cur = v if v < cur else v + (cur - v) * rel
        out[i] = cur
    out = uniform_filter1d(out, L)
    return x * out[:, None]


def main(path, gain_db=0.0):
    m, gap0, hit = build()
    hall = apply_reverb(m.hall, reverb_ir(3.2, 0.85))
    room = apply_reverb(m.room, reverb_ir(0.8, 0.18, 150, 7000, 0.006))
    mix = m.dry + hall * 0.55 + room * 0.45

    # the held breath: everything is sucked out of the room just before the blow
    t = np.arange(N) / SR
    duck = np.ones(N)
    duck *= 1.0 - 0.985 * (np.clip((t - gap0) / 0.07, 0, 1) * (t < hit))
    mix *= duck[:, None]
    q = Mix()
    d_ = hit - gap0
    ring = (osc(3520, d_) + 0.6 * osc(3527, d_)) * env(d_, a=0.4, r=0.1)
    q.add(gap0, ring, 0.012, hall=1.0)
    q.add(gap0, rumble(d_, 55, a=0.5, r=0.05), 0.07)
    q.add(gap0 + 0.2, heartbeat(), 0.55, room=0.4)
    q.add(gap0 + 0.78, heartbeat(), 0.42, room=0.4)
    q.add(gap0 + 0.25, filt(electric(0.9, 30, a=0.4, r=0.05), 'highpass', 3000), 0.05)
    suck_d = 0.5
    suck = riser(suck_d, 90, 3400, 3.2)
    air = whoosh(suck_d, 300, 7000, peak=0.985)
    q.add(hit - 0.035 - suck_d, suck, 0.22)
    q.add(hit - 0.035 - suck_d, air, 0.55)
    quiet = q.dry + apply_reverb(q.hall, reverb_ir(2.0, 0.5)) * 0.5 + apply_reverb(q.room, reverb_ir(0.6, 0.14)) * 0.4
    quiet *= (1.0 - np.clip((t - (hit - 0.03)) / 0.008, 0, 1))[:, None]
    mix += quiet

    # engulfed: the street cuts away to the stillness of dawn
    cut = fr(515) - 0.02
    dawn = np.clip((t - cut) / 0.05, 0, 1) * np.clip((fr(516) + 0.5 - t) / 0.5, 0, 1)
    tail_only = (hall * 0.55 + room * 0.45)
    mix -= tail_only * dawn[:, None] * 0.8

    mix = filt(mix, 'highpass', 24)
    mix *= np.clip(t / 0.25, 0, 1)[:, None] * np.clip((DUR - 0.03 - t) / 0.7, 0, 1)[:, None]
    mix /= np.percentile(np.abs(mix), 99.9)
    mix *= 0.62 * 10 ** (gain_db / 20)
    mix = np.tanh(mix * 0.9) / 0.9
    mix = limiter(mix, 10 ** (-1.6 / 20))
    sf.write(path, mix.astype(np.float32), SR, subtype='PCM_24')
    print('wrote', path, len(mix) / SR, 's  peak', float(np.abs(mix).max()))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'out/audio.wav', float(sys.argv[2]) if len(sys.argv) > 2 else 0.0)
