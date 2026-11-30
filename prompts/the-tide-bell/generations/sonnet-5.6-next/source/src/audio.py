"""audio.py - the whole sound world of "The Tide Bell" synthesised in code (no samples): sea, buoy, shell,
spray, rope, bells (inharmonic additive), harp, strings, brass, choir-ish pad, timpani, fish-school rush, brush on
paper.  Everything is placed on an absolute 60-second timeline that matches the picture's cue times.

key of D.  The harp motif:  A4  D5  E5  F#5 .. E5  D5   -- "one note, then another"."""
import math
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
DUR = 60.0
N = int(SR * DUR)
RNG = np.random.RandomState(20261129)


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def tarr(n):
    return np.arange(n, dtype=np.float64) / SR


def lp(x, fc, order=2):
    fc = min(fc, SR * 0.45)
    return sosfilt(butter(order, fc, 'low', fs=SR, output='sos'), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x)


def bp(x, f0, bw, order=2):
    lo, hi = max(20.0, f0 - bw / 2), min(SR * 0.45, f0 + bw / 2)
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def noise(n, seed=None):
    r = RNG if seed is None else np.random.RandomState(seed)
    return r.randn(n)


def pan_gains(p):
    a = (p + 1) * math.pi / 4
    return math.cos(a), math.sin(a)


class Bus:
    def __init__(self):
        self.L = np.zeros(N, np.float64)
        self.R = np.zeros(N, np.float64)

    def add(self, sig, t0, pan=0.0, gain=1.0):
        i0 = int(round(t0 * SR))
        if i0 >= N or i0 + len(sig) <= 0:
            return
        s0 = max(0, -i0)
        i0 = max(0, i0)
        n = min(len(sig) - s0, N - i0)
        gl, gr = pan_gains(pan)
        self.L[i0:i0 + n] += sig[s0:s0 + n] * gl * gain
        self.R[i0:i0 + n] += sig[s0:s0 + n] * gr * gain

    def addst(self, sl, sr_, t0, gain=1.0):
        i0 = int(round(t0 * SR))
        n = min(len(sl), N - i0)
        if n <= 0:
            return
        self.L[i0:i0 + n] += sl[:n] * gain
        self.R[i0:i0 + n] += sr_[:n] * gain

    def arr(self):
        return np.stack([self.L, self.R], 1)


_IR = {}


def ir(rt, seed, pre=0.012, damp=4500):
    key = (rt, seed)
    if key not in _IR:
        n = int(SR * rt * 1.2)
        r = np.random.RandomState(seed)
        t = tarr(n)
        env = np.exp(-t * 6.9 / rt)
        w = r.randn(n) * env
        w = lp(w, damp)
        w[:int(pre * SR)] = 0
        # a few early reflections
        for d_, a_ in ((0.021, 0.5), (0.037, 0.4), (0.052, 0.3), (0.071, 0.25)):
            w[int(d_ * SR)] += a_ * (1 if r.rand() < 0.5 else -1) * 8
        _IR[key] = w / (np.sqrt(np.sum(w ** 2)) + 1e-9) * 6.0
    return _IR[key]


def reverb(bus, rt=3.0, wet=0.3, damp=4500, dry=1.0):
    iL, iR = ir(rt, 1, damp=damp), ir(rt, 2, damp=damp)
    wl = fftconvolve(bus.L, iL)[:N]
    wr = fftconvolve(bus.R, iR)[:N]
    out = Bus()
    out.L = bus.L * dry + wl * wet
    out.R = bus.R * dry + wr * wet
    return out


# --------------------------------------------------------------------------- voices
BELL_RATIOS = [0.5, 1.0, 1.183, 1.506, 2.0, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796]
BELL_AMPS = [0.55, 1.0, 0.75, 0.5, 0.55, 0.28, 0.24, 0.18, 0.11, 0.07, 0.04]
BELL_DEC = [1.0, 0.85, 0.7, 0.55, 0.45, 0.30, 0.28, 0.22, 0.14, 0.10, 0.07]


def bell(f0, dur=6.0, amp=1.0, decay=1.0, bright=1.0, seed=0):
    n = int(SR * dur)
    t = tarr(n)
    r = np.random.RandomState(seed + int(f0))
    out = np.zeros(n)
    for ra, am, dc in zip(BELL_RATIOS, BELL_AMPS, BELL_DEC):
        f = f0 * ra
        if f > SR * 0.45:
            continue
        tau = max(0.05, dc * decay * 2.4)
        beat = 1 + 0.0016 * (1 + r.rand())
        ph = r.rand() * 6.28
        a = am * (bright ** (math.log2(ra * 2 + 1)) if bright != 1.0 else 1.0)
        out += a * np.exp(-t / tau) * (np.sin(2 * math.pi * f * t + ph) + 0.6 * np.sin(2 * math.pi * f * beat * t + ph * 1.3)) * 0.6
    # strike transient
    k = int(0.006 * SR)
    out[:k] += noise(k, seed + 5) * np.linspace(1, 0, k) * 0.35 * bright
    out *= np.minimum(1.0, t / 0.002)
    return out * amp / 4.0


def harp(f, dur=3.5, amp=1.0, bright=1.0):
    n = int(SR * dur)
    t = tarr(n)
    out = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * (1 + 0.0004 * k * k)
        if fk > SR * 0.45:
            break
        tau = 2.2 / (0.55 + 0.5 * k) * (0.7 + 0.3 * (f < 400))
        out += (1.0 / (k ** (1.1 / bright))) * np.exp(-t / tau) * np.sin(2 * math.pi * fk * t)
    # the nail pluck
    kk = int(0.004 * SR)
    out[:kk] += noise(kk, int(f)) * np.linspace(1, 0, kk) * 0.12
    out *= np.minimum(1.0, t / 0.0015)
    out *= np.minimum(1.0, (n - np.arange(n)) / (0.05 * SR))
    return out * amp * 0.7


def saw_bank(f, n, voices=3, spread=0.006, hmax=24, seed=1):
    t = tarr(n)
    r = np.random.RandomState(seed)
    out = np.zeros(n)
    for v in range(voices):
        det = 1 + spread * (v - (voices - 1) / 2) * 2 + r.randn() * 0.0005
        ph = r.rand() * 6.28
        for k in range(1, hmax + 1):
            fk = f * det * k
            if fk > 9000:
                break
            out += np.sin(2 * math.pi * fk * t + ph * k) / k
    return out / voices * 0.6


def pad(freqs, dur, amp=1.0, att=1.5, rel=1.5, cut=2200, voices=3, tremolo=0.0, seed=1, vibr=0.0):
    n = int(SR * dur)
    out = np.zeros(n)
    t = tarr(n)
    for i, f in enumerate(freqs):
        ff = f * (1 + vibr * 0.002 * np.sin(2 * math.pi * 5.2 * t + i)) if vibr else f
        out += saw_bank(f, n, voices, seed=seed + i)
    out = lp(out, cut)
    env = np.minimum(1.0, t / att) ** 1.6 * np.minimum(1.0, (dur - t) / rel) ** 1.4
    if tremolo:
        env = env * (1 + tremolo * np.sin(2 * math.pi * 5.1 * t))
    return out * env * amp / max(1, len(freqs)) ** 0.5


def brass(freqs, dur, amp=1.0, att=1.4, rel=1.6, seed=3, cut_lo=500, cut_hi=3600):
    n = int(SR * dur)
    t = tarr(n)
    out = np.zeros(n)
    for i, f in enumerate(freqs):
        out += saw_bank(f, n, 2, spread=0.003, hmax=18, seed=seed + i)
    env = np.minimum(1.0, t / att) ** 1.4 * np.minimum(1.0, (dur - t) / rel) ** 1.3
    a = lp(out, cut_lo)
    b = lp(out, cut_hi)
    mixk = np.clip(env * 1.2, 0, 1)
    sig = a * (1 - mixk) + b * mixk
    sig = np.tanh(sig * 1.4)
    return sig * env * amp / max(1, len(freqs)) ** 0.5 * 0.8


def choir(freqs, dur, amp=1.0, att=2.0, rel=2.0, seed=4):
    """vowel-ish pad: harmonic stacks pushed through two formant bands"""
    n = int(SR * dur)
    t = tarr(n)
    base = np.zeros(n)
    for i, f in enumerate(freqs):
        for v in range(3):
            det = 1 + 0.004 * (v - 1)
            base += saw_bank(f * det, n, 1, hmax=30, seed=seed + i * 3 + v)
    a = bp(base, 700, 300) + 0.8 * bp(base, 1150, 400) + 0.5 * bp(base, 2600, 800)
    env = np.minimum(1.0, t / att) ** 1.8 * np.minimum(1.0, (dur - t) / rel) ** 1.5
    return a * env * amp / max(1, len(freqs)) ** 0.5 * 0.5


def timpani(f=73.4, amp=1.0, dur=1.8):
    n = int(SR * dur)
    t = tarr(n)
    fr = f * (1 + 0.28 * np.exp(-t / 0.05))
    ph = 2 * math.pi * np.cumsum(fr) / SR
    out = np.sin(ph) * np.exp(-t / 0.55) + 0.5 * np.sin(2 * ph * 1.5) * np.exp(-t / 0.22)
    k = int(0.02 * SR)
    out[:k] += lp(noise(k, 77), 900) * np.linspace(1, 0, k) * 0.8
    return out * amp * 0.9


def timpani_roll(f, dur, amp, crescendo=True):
    n = int(SR * (dur + 1.6))
    out = np.zeros(n)
    t = 0.0
    k = 0
    while t < dur:
        a = amp * ((t / dur) ** 1.2 * 0.8 + 0.2 if crescendo else 1.0)
        h = timpani(f, a, 1.2)
        i0 = int(t * SR)
        out[i0:i0 + len(h)] += h[:n - i0]
        t += 0.075 + 0.015 * math.sin(k * 1.7)
        k += 1
    return out


def swell_noise(dur, lo, hi, amp, seed, shape=2.0, peak=0.8):
    n = int(SR * dur)
    x = noise(n, seed)
    x = hp(lp(x, hi), lo)
    t = tarr(n) / dur
    env = np.where(t < peak, (t / peak) ** shape, ((1 - t) / (1 - peak)) ** 1.5)
    return x * env * amp


# ---- effects -------------------------------------------------------------------------------
def wave_wash(dur, amp, seed, period=7.5, phase=0.0, bright=1.0):
    n = int(SR * dur)
    t = tarr(n)
    x = noise(n, seed)
    low = lp(x, 700 * bright)
    hi = hp(lp(x, 5000 * bright), 1500)
    env = 0.5 + 0.5 * np.sin(2 * math.pi * t / period + phase)
    env2 = (0.5 + 0.5 * np.sin(2 * math.pi * t / period + phase + 0.5)) ** 3
    return (low * (0.25 + 0.75 * env ** 1.5) * 0.9 + hi * env2 * 0.35) * amp


def creak(dur, f0, f1, amp, seed, q=14):
    n = int(SR * dur)
    t = tarr(n)
    x = noise(n, seed)
    fc = f0 + (f1 - f0) * (t / dur) + 30 * np.sin(2 * math.pi * 13 * t)
    # time-varying resonator by blocks
    out = np.zeros(n)
    blk = 480
    for i in range(0, n, blk):
        f = float(fc[min(i, n - 1)])
        seg = x[i:i + blk]
        out[i:i + blk] = bp(np.concatenate([x[max(0, i - 960):i], seg])[-len(seg) - 960:], f, f / q, 2)[-len(seg):] if i > 960 else seg * 0
    env = np.sin(math.pi * t / dur) ** 0.7 * (0.6 + 0.4 * np.sin(2 * math.pi * 17 * t + 1.3) ** 2)
    return out * env * amp * 4


def creak_fast(dur, f0, f1, amp, seed, q=18):
    """cheaper wooden creak: sawtooth-ish pulse train (stick-slip) through a resonant band"""
    n = int(SR * dur)
    t = tarr(n)
    f = f0 + (f1 - f0) * (t / dur)
    ph = np.cumsum(f) / SR
    pulse = (ph % 1.0)
    saw = (pulse - 0.5) * (0.6 + 0.4 * np.sin(2 * math.pi * 9 * t))
    out = bp(saw + noise(n, seed) * 0.15, 900, 500) * 3
    env = np.sin(math.pi * t / dur) ** 0.8
    return out * env * amp


def drip(amp=1.0, f=1800):
    n = int(0.18 * SR)
    t = tarr(n)
    fr = f * (1 + 1.6 * t / 0.18 * 0 + 0.6 * np.exp(-t / 0.03) * -1 + 1.2 * (t / 0.18))
    ph = 2 * math.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-t / 0.035) * amp * 0.5


def tap(amp=1.0, f=600):
    n = int(0.12 * SR)
    t = tarr(n)
    x = noise(n, int(amp * 1000)) * np.exp(-t / 0.004) * 0.7
    x += np.sin(2 * math.pi * f * t) * np.exp(-t / 0.02) * 0.6
    x += np.sin(2 * math.pi * f * 2.3 * t) * np.exp(-t / 0.012) * 0.3
    return hp(x, 300) * amp


def crack(amp=1.0):
    n = int(0.25 * SR)
    t = tarr(n)
    x = noise(n, 91) * np.exp(-t / 0.006) + 0.8 * hp(noise(n, 92), 2500) * np.exp(-t / 0.02) * (np.random.RandomState(3).rand(n) > 0.5)
    x += np.sin(2 * math.pi * 330 * t) * np.exp(-t / 0.03) * 0.5
    return hp(x, 400) * amp


def splash(dur, amp, seed, bright=1.0):
    n = int(SR * dur)
    t = tarr(n)
    x = noise(n, seed)
    x = hp(lp(x, 6500 * bright), 350)
    env = (1 - np.exp(-t / 0.01)) * np.exp(-t / (dur * 0.28))
    # gurgle bubbles
    r = np.random.RandomState(seed + 1)
    for k in range(int(dur * 14)):
        t0 = r.uniform(0, dur * 0.7)
        i0 = int(t0 * SR)
        m = int(0.05 * SR)
        f = r.uniform(500, 1500)
        tt_ = tarr(m)
        x[i0:i0 + m] += (np.sin(2 * math.pi * f * (1 + 2 * tt_ / 0.05) * tt_) * np.exp(-tt_ / 0.015) * 0.12)[:max(0, min(m, n - i0))] if i0 < n else 0
    return x * env * amp


def bubble_pop(amp=1.0, f=900):
    n = int(0.09 * SR)
    t = tarr(n)
    fr = f * (1 + 2.2 * t / 0.09)
    ph = 2 * math.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-t / 0.022) * amp * 0.5


def scratch(dur, amp, seed):
    n = int(SR * dur)
    x = hp(noise(n, seed), 1500)
    t = tarr(n)
    r = np.random.RandomState(seed)
    env = np.zeros(n)
    k = 0.0
    while k < dur:
        m = int(r.uniform(0.012, 0.03) * SR)
        i0 = int(k * SR)
        env[i0:i0 + m] += np.hanning(m)[:max(0, min(m, n - i0))] * r.uniform(0.4, 1)
        k += r.uniform(0.07, 0.14)
    return x * env * amp


def rush(dur, amp, seed, lo=800, hi=7500):
    n = int(SR * dur)
    x = noise(n, seed)
    x = hp(lp(x, hi), lo)
    t = tarr(n) / dur
    env = np.sin(math.pi * t) ** 1.6
    # a glittering component: many tiny ticks
    r = np.random.RandomState(seed + 2)
    ticks = np.zeros(n)
    idx = r.randint(0, n, int(dur * 900))
    ticks[idx] = r.rand(len(idx))
    ticks = hp(lp(ticks, 9000), 3500) * 6
    return (x * 0.7 + ticks * 0.3) * env * amp


def brush_sound(dur, amp, seed):
    n = int(SR * dur)
    x = bp(noise(n, seed), 2400, 3000) * 0.8 + lp(noise(n, seed + 1), 400) * 0.4
    t = tarr(n) / dur
    env = np.sin(math.pi * np.clip(t, 0, 1)) ** 0.6
    return x * env * amp


def thump(amp=1.0):
    n = int(0.35 * SR)
    t = tarr(n)
    x = np.sin(2 * math.pi * 88 * (1 - 0.35 * t) * t) * np.exp(-t / 0.07) + lp(noise(n, 12), 600) * np.exp(-t / 0.02) * 0.6
    return x * amp


# ================================================================ the score & sound design
MOTIF = [(69, 0.00, 0.60), (74, 0.62, 0.60), (76, 1.24, 0.62), (78, 1.90, 1.10), (76, 3.25, 0.50), (74, 3.80, 1.80)]


def build():
    hb = Bus()      # harp
    bb = Bus()      # bells (long hall)
    ob = Bus()      # orchestra
    fb = Bus()      # fx dry
    wb = Bus()      # ambience / water
    ub = Bus()      # underwater bells (filtered)
    # ------------------------------------------------------------------ SHOT 1: night sea (0-7)
    wb.add(wave_wash(7.6, 0.075, 1, period=8.0), 0.0, pan=-0.1)
    wb.add(wave_wash(7.6, 0.05, 2, period=6.3, phase=1.0, bright=0.7), 0.0, pan=0.3)
    # the buoy: three groans and a little clank
    for (t0, f0, f1, d) in ((1.35, 520, 760, 0.9), (3.7, 640, 480, 1.1), (5.8, 540, 700, 0.8)):
        fb.add(creak_fast(d, f0, f1, 0.10, int(t0 * 100)), t0, pan=-0.35)
    fb.add(tap(0.12, 380), 4.9, pan=-0.35)
    # near-silence at the very start: fade the bed in under the black
    # ------------------------------------------------------------------ SHOT 2: the belfry (7-14)
    wb.add(wave_wash(8.0, 0.06, 5, period=5.0, phase=0.4, bright=0.6), 7.0, pan=0.0)
    for (t0, f) in ((7.25, 1500), (8.0, 1900), (8.7, 1650), (9.4, 1750)):
        fb.add(drip(0.22, f), t0, pan=np.random.RandomState(int(t0 * 10)).uniform(-0.5, 0.5))
    # taps (the otter cracking the shell on the stone) -- heard before it is seen
    for t0, a in ((7.55, 0.30), (8.05, 0.32), (8.6, 0.34)):
        fb.add(tap(a, 520), t0, pan=0.2)
    for (t0, a) in ((9.83, 0.55), (10.28, 0.58)):
        fb.add(tap(a, 560), t0, pan=0.1)
    fb.add(crack(0.9), 10.76, pan=0.1)
    fb.add(splash(0.9, 0.28, 21), 11.42, pan=0.0)             # the roll
    fb.add(splash(0.7, 0.20, 22, bright=0.8), 12.55, pan=0.3)  # hauling out
    for k in range(5):
        fb.add(drip(0.2, 1500 + 200 * k), 12.9 + 0.13 * k, pan=0.3)
    # the shake: alternating spray bursts every other frame with decaying amplitude
    for k in range(11):
        a = (1 - k / 11.0) ** 1.1
        fb.add(splash(0.22, 0.30 * a, 300 + k, bright=1.0), 13.02 + k * 0.083, pan=0.25 * (1 if k % 2 else -1) + 0.15)
    for k in range(7):
        fb.add(drip(0.16, 1400 + 120 * k), 13.9 + 0.17 * k + 0.05 * (k % 3), pan=0.2)
    # the lone harp motif appears with the otter
    for (m, st, du) in MOTIF:
        hb.add(harp(midi(m), 3.6, 0.55, 1.0), 9.35 + st, pan=-0.15)
    # ------------------------------------------------------------------ SHOT 3: the otter (14-18)
    wb.add(wave_wash(4.5, 0.03, 8, period=6.0, bright=0.5), 14.0)
    for (t0, f) in ((14.55, 1700), (15.4, 1600), (16.1, 1800), (17.0, 1550)):
        fb.add(drip(0.16, f), t0, pan=0.35)
    for t0 in (14.45, 15.0):
        fb.add(hp(noise(int(0.06 * SR), int(t0 * 7)), 3000) * np.hanning(int(0.06 * SR)) * 0.05, t0, pan=-0.2)
    # a second, slower statement: the final note rises -- a question
    for (m, st, du) in [(69, 0.0, 0.7), (74, 0.8, 0.7), (76, 1.6, 0.8), (78, 2.5, 1.2), (79, 4.0, 1.9)]:
        hb.add(harp(midi(m), 3.8, 0.5, 1.0), 14.15 + st, pan=0.1)
    # ------------------------------------------------------------------ SHOT 4: the rope (18-25)
    wb.add(wave_wash(7.0, 0.04, 9, period=5.5, bright=0.5), 18.0)
    fb.add(scratch(1.3, 0.12, 30), 18.0, pan=-0.2)                     # claws on the post
    fb.add(scratch(0.35, 0.10, 31), 19.45, pan=-0.2)
    fb.add(scratch(1.25, 0.08, 32), 19.65, pan=-0.15)                  # gnawing the knot
    fb.add(creak_fast(1.2, 320, 380, 0.14, 33), 19.9, pan=-0.1)
    fb.add(swell_noise(0.5, 500, 4000, 0.18, 34, 1.5, 0.3), 20.95, pan=0.0)       # the rope whips down
    fb.add(thump(0.35), 21.38, pan=0.1)
    fb.add(creak_fast(0.9, 260, 330, 0.2, 35), 21.45, pan=0.1)       # the weight comes onto the rope
    fb.add(creak_fast(0.8, 300, 240, 0.16, 36), 22.2, pan=0.1)
    fb.add(creak_fast(0.55, 230, 280, 0.18, 37), 22.65, pan=0.0)
    fb.add(swell_noise(0.7, 300, 2500, 0.10, 38, 1.8, 0.5), 22.65, pan=-0.2)
    fb.add(thump(0.55), 22.96, pan=-0.3)                                # the kick-off against the post
    fb.add(creak_fast(0.9, 150, 230, 0.22, 39), 23.0, pan=0.0)          # the wheel turns, the bell tilts
    fb.add(swell_noise(0.6, 60, 600, 0.12, 40, 2.2, 0.8), 22.95, pan=0.0)
    # the single deep note (D2) -- everything else drops away behind it
    for (rt, wet) in ((6.5, 0.0),):
        bb.add(bell(midi(38), 7.0, 1.1, decay=2.1, bright=1.0, seed=3), 23.58, pan=0.0)
        bb.add(bell(midi(50), 5.0, 0.35, decay=1.5, bright=0.8, seed=4), 23.58, pan=0.1)
    ob.add(pad([midi(26), midi(33)], 3.6, 0.10, att=0.2, rel=3.0, cut=300), 23.55)     # the room hums under it
    # ------------------------------------------------------------------ SHOT 5: the answer (25-32)
    wb.add(wave_wash(7.0, 0.018, 12, period=7.0, bright=0.4), 25.0)
    # faint answering bell, then another, deeper -- underwater (low-passed, distant)
    ub.add(bell(midi(57), 4.5, 0.55, decay=1.4, bright=0.7, seed=6), 26.45, pan=0.45)
    ub.add(bell(midi(38), 7.0, 0.9, decay=2.4, bright=0.8, seed=7), 26.90, pan=-0.3)
    ub.add(bell(midi(45), 6.0, 0.5, decay=2.0, bright=0.7, seed=8), 27.05, pan=0.2)
    # low brass beneath the sea, swelling
    ob.add(brass([midi(26), midi(33), midi(38)], 6.2, 0.30, att=3.8, rel=0.6, cut_lo=240, cut_hi=1200, seed=11), 25.9)
    # bubbles rising in lines (27.3-28.3)
    rb = np.random.RandomState(55)
    for k in range(90):
        t0 = 27.3 + rb.uniform(0, 1.0) ** 1.0
        wb.add(bubble_pop(rb.uniform(0.15, 0.35), rb.uniform(600, 2100)), t0, pan=rb.uniform(-0.8, 0.8))
    # the moon's reflection breaks: glassy crackle and tiny chimes
    for k in range(48):
        t0 = 28.45 + rb.uniform(0, 0.85) ** 1.3
        fb.add(tap(rb.uniform(0.04, 0.09), rb.uniform(2200, 5200)), t0, pan=rb.uniform(-0.9, 0.9))
    fb.add(swell_noise(0.9, 3000, 9000, 0.05, 56, 1.0, 0.2), 28.25, pan=0.0)
    # the otter, clinging: the bell's hum shivering, a high thin tremor
    bb.add(bell(midi(38), 3.0, 0.35, decay=3.0, bright=0.6, seed=9), 29.3, pan=0.0)
    ob.add(pad([midi(50), midi(57)], 2.4, 0.07, att=0.5, rel=0.8, cut=900, tremolo=0.4), 29.25)
    # swell gathers
    wb.add(swell_noise(0.85, 40, 400, 0.30, 57, 2.2, 0.97), 30.4, pan=0.0)
    ob.add(timpani_roll(midi(38), 0.8, 0.30), 30.4)
    # the held beat 31.25-32.0: the master envelope below ducks the world; only the 'held breath' layer stays,
    # then the first drowned bell lands hard on the cut at 32.0
    # ------------------------------------------------------------------ SHOT 6: the town rings (32-39)
    rb = np.random.RandomState(66)
    scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86]       # D major pentatonic-ish across registers
    k = 0
    t0 = 32.0
    while t0 < 36.2:
        dens = 0.5 + 6.5 * min(1.0, (t0 - 32.0) / 2.4)
        t0 += rb.exponential(1.0 / (dens * 1.9))
        m = scale[rb.randint(len(scale))] - (12 if rb.rand() < 0.25 else 0)
        pan = rb.uniform(-0.9, 0.9)
        a = rb.uniform(0.18, 0.5) * (0.5 + 0.5 * min(1.0, (t0 - 32.0) / 2.0))
        tgt = ub if t0 < 33.55 else bb
        tgt.add(bell(midi(m), 3.8, a, decay=0.9 + rb.rand() * 0.8, bright=1.0 + 0.4 * min(1.0, (t0 - 32) / 2.0), seed=int(t0 * 100)), t0, pan=pan)
        k += 1
    # the deepest bells underneath
    for (t0, m, a) in ((32.0, 38, 1.5), (32.9, 45, 0.5), (34.1, 50, 0.5), (35.2, 38, 0.6)):
        bb.add(bell(midi(m), 6.0, a, decay=2.0, seed=int(t0 * 10)), t0, pan=0.0)
    ob.add(brass([midi(38), midi(45), midi(50)], 6.0, 0.34, att=2.4, rel=0.6, cut_lo=300, cut_hi=2200, seed=13), 32.6)
    # the hit: the first drowned bell, a bright bell above it, and a timpani under it, all exactly on the cut
    bb.add(bell(midi(74), 5.0, 0.7, decay=1.5, bright=1.4, seed=31), 32.0, pan=-0.2)
    bb.add(bell(midi(50), 6.0, 0.8, decay=2.0, bright=1.2, seed=32), 32.0, pan=0.2)
    ob.add(timpani(midi(38), 1.8, 2.5), 32.0)
    wb.add(swell_noise(2.2, 60, 900, 0.26, 70, 1.8, 0.7), 33.55, pan=0.0)         # the swell lifts the sea
    wb.add(wave_wash(2.0, 0.10, 71, period=4.0), 33.5)
    ob.add(pad([midi(50), midi(54), midi(57), midi(62)], 5.0, 0.20, att=2.6, rel=0.8, cut=2600), 34.4)
    # down the stairwell: rushing rise and a column of light
    fb.add(swell_noise(1.9, 200, 7000, 0.18, 72, 3.0, 0.97), 35.2, pan=0.0)
    ob.add(pad([midi(38), midi(50), midi(57), midi(62), midi(66)], 2.9, 0.34, att=1.8, rel=0.3, cut=3800, vibr=1.0), 35.3)
    ob.add(choir([midi(62), midi(66), midi(69), midi(74)], 3.4, 0.30, att=2.0, rel=0.5), 35.5)
    ob.add(timpani_roll(midi(38), 1.6, 0.45), 35.4)
    # the burst
    ob.add(timpani(midi(38), 1.3, 2.4), 36.85)
    bb.add(bell(midi(38), 7.0, 1.0, decay=2.4, seed=21), 36.85, pan=0.0)
    bb.add(bell(midi(74), 5.0, 0.5, decay=1.6, bright=1.4, seed=22), 36.9, pan=-0.3)
    bb.add(bell(midi(81), 5.0, 0.4, decay=1.4, bright=1.4, seed=23), 36.95, pan=0.3)
    fb.add(swell_noise(2.4, 800, 12000, 0.28, 73, 0.6, 0.12), 36.8, pan=0.0)
    # ------------------------------------------------------------------ SHOT 7: sunrise (39-44) full orchestral swell
    D, A, B, Fs, E, G = 0, 7, 9, 6, 4, 10
    ob.add(pad([midi(38), midi(45), midi(50), midi(54), midi(57), midi(62)], 5.4, 0.50, att=1.6, rel=0.6, cut=4200, vibr=1.0, voices=4), 38.9)
    ob.add(brass([midi(38), midi(45), midi(50), midi(54)], 5.2, 0.55, att=1.8, rel=0.5, cut_lo=500, cut_hi=4200, seed=14), 39.0)
    ob.add(pad([midi(66), midi(69), midi(74), midi(78)], 5.0, 0.28, att=2.0, rel=0.6, cut=5200, vibr=1.0, voices=4, seed=15), 39.4)
    ob.add(choir([midi(57), midi(62), midi(66), midi(69)], 5.0, 0.38, att=2.2, rel=0.6), 39.0)
    ob.add(timpani_roll(midi(38), 3.4, 0.55), 39.2)
    for (m, t0) in ((50, 39.4), (57, 39.7), (62, 40.0), (66, 40.3), (69, 40.6), (74, 40.9), (78, 41.2), (81, 41.5), (86, 41.8)):
        hb.add(harp(midi(m), 3.2, 0.45, 1.2), t0, pan=-0.3 + 0.07 * (m - 50) / 6.0)
    fb.add(splash(1.6, 0.13, 81, bright=1.2), 39.5, pan=0.2)
    wb.add(wave_wash(5.5, 0.05, 82, period=5.0, bright=1.1), 39.0)
    fb.add(swell_noise(4.2, 1500, 9000, 0.10, 83, 2.4, 0.9), 39.7, pan=0.0)            # wind through the fur
    # ------------------------------------------------------------------ SHOT 8: the drowned town (44-52): the harp motif at full scale
    melody1 = [(81, 0.0, 0.8), (86, 0.9, 0.8), (88, 1.8, 0.8), (90, 2.7, 1.6), (88, 4.4, 0.7), (86, 5.2, 2.6)]      # A5 D6 E6 F#6 .. E6 D6
    melody2 = [(83, 0.0, 0.8), (86, 0.9, 0.8), (90, 1.8, 0.8), (93, 2.7, 1.6), (91, 4.4, 0.7), (90, 5.2, 0.7), (88, 6.0, 0.8), (86, 6.8, 1.6)]
    # harp arpeggios (D - Bm - G - A), flowing the whole way
    chords = [(44.0, [50, 57, 62, 66, 69, 74, 78, 81]), (47.6, [47, 54, 59, 62, 66, 71, 74, 78]),
              (49.6, [43, 50, 55, 59, 62, 67, 71, 74]), (51.0, [45, 52, 57, 61, 64, 69, 73, 76])]
    for (t0, notes) in chords:
        nxt = {44.0: 47.6, 47.6: 49.6, 49.6: 51.0, 51.0: 52.0}[t0]
        i = 0
        t = t0
        while t < nxt - 0.05:
            m = notes[i % len(notes)] if (i // len(notes)) % 2 == 0 else notes[len(notes) - 1 - (i % len(notes))]
            hb.add(harp(midi(m), 3.0, 0.5 + 0.1 * (i % 2), 1.1), t, pan=-0.5 + 1.0 * ((i % len(notes)) / (len(notes) - 1)))
            t += 0.19
            i += 1
    # the melody: strings in octaves + horns, then answered an octave up
    for (m, st, du) in melody1:
        ob.add(pad([midi(m - 12), midi(m)], du + 1.4, 0.55, att=0.15, rel=1.0, cut=5200, vibr=1.0, voices=3, seed=m), 44.0 + st)
        ob.add(brass([midi(m - 24), midi(m - 12)], du + 0.9, 0.30, att=0.25, rel=0.6, cut_lo=900, cut_hi=4200, seed=m + 3), 44.0 + st)
    for (m, st, du) in melody2:
        ob.add(pad([midi(m - 12), midi(m)], du + 1.4, 0.55, att=0.15, rel=1.0, cut=5600, vibr=1.0, voices=3, seed=m + 9), 47.9 + st if False else 47.7 + st)
        ob.add(brass([midi(m - 24), midi(m - 12)], du + 0.9, 0.30, att=0.25, rel=0.6, cut_lo=900, cut_hi=4400, seed=m + 5), 47.7 + st)
    # chord bed: strings, brass, choir
    beds = [(44.0, 3.7, [38, 45, 50, 54, 57, 62]), (47.6, 2.1, [35, 42, 47, 50, 54, 59]), (49.6, 1.5, [31, 38, 43, 47, 50, 55]), (51.0, 1.4, [33, 40, 45, 49, 52, 57])]
    for (t0, du, notes) in beds:
        ob.add(pad([midi(m) for m in notes], du + 1.2, 0.42, att=0.3, rel=1.0, cut=3800, voices=4, vibr=1.0, seed=int(t0)), t0)
        ob.add(choir([midi(m + 12) for m in notes[1:5]], du + 1.2, 0.30, att=0.8, rel=1.0, seed=int(t0) + 2), t0)
    ob.add(timpani(midi(38), 1.2, 2.5), 44.0)
    ob.add(timpani_roll(midi(38), 1.4, 0.4), 46.6)
    ob.add(timpani(midi(43), 0.9, 2.0), 49.6)
    ob.add(timpani(midi(45), 0.9, 2.0), 51.0)
    # the bell chorus keeps pealing under it (every drowned bell in the town)
    rb = np.random.RandomState(88)
    t0 = 44.0
    while t0 < 51.8:
        t0 += rb.exponential(0.18)
        m = scale[rb.randint(len(scale))] + (12 if rb.rand() < 0.35 else 0)
        bb.add(bell(midi(m), 3.2, rb.uniform(0.10, 0.28), decay=0.8 + rb.rand() * 0.6, bright=1.1, seed=int(t0 * 77)), t0, pan=rb.uniform(-0.9, 0.9))
    for t0 in (44.0, 47.6, 49.6, 51.0):
        bb.add(bell(midi(38 if t0 != 49.6 else 43), 6.0, 0.7, decay=2.0, seed=int(t0) + 1), t0)
    # the school of fish: rushes sweeping across the stereo field, rising in density
    for k, (t0, d, pan0, pan1) in enumerate(((44.4, 2.8, -0.8, 0.0), (45.6, 2.6, 0.7, -0.2), (46.8, 3.0, -0.6, 0.8), (48.2, 3.0, 0.6, -0.7), (49.6, 2.8, -0.4, 0.9), (50.6, 2.4, 0.8, -0.3))):
        sig = rush(d, 0.12 + 0.012 * k, 400 + k)
        n = len(sig)
        pans = np.linspace(pan0, pan1, n)
        a = (pans + 1) * math.pi / 4
        fb.addst(sig * np.cos(a), sig * np.sin(a), t0)
    wb.add(wave_wash(8.0, 0.05, 91, period=4.5, bright=1.0), 44.0)
    # final resolution on D major at 52, then the world falls quiet
    ob.add(pad([midi(m) for m in (38, 45, 50, 54, 57, 62)], 4.0, 0.34, att=0.05, rel=3.4, cut=3000, voices=4, vibr=1.0), 51.95)
    bb.add(bell(midi(38), 7.0, 0.9, decay=2.4, seed=99), 51.95)
    hb.add(harp(midi(74), 4.0, 0.6, 1.0), 52.0, pan=0.0)
    hb.add(harp(midi(81), 4.0, 0.4, 1.0), 52.3, pan=0.2)
    # ------------------------------------------------------------------ SHOT 9: the small bell (52-60)
    wb.add(wave_wash(8.0, 0.075, 95, period=4.2, phase=0.5, bright=0.9), 52.0)
    for (t0, d, a) in ((52.4, 1.6, 0.13), (53.1, 1.5, 0.22), (55.2, 1.2, 0.12), (56.3, 1.4, 0.08)):
        fb.add(splash(d, a, int(t0 * 13), bright=0.9), t0, pan=0.0)
    # the tiny brass bell washes in (small, bright, a hint of ring each time it rolls)
    for (t0, a, f) in ((53.35, 0.10, 3520), (53.55, 0.12, 3320), (53.85, 0.08, 3900), (54.2, 0.06, 3700)):
        bb.add(bell(f, 1.6, a, decay=0.5, bright=1.3, seed=int(t0 * 10)), t0, pan=0.3)
    fb.add(hp(noise(int(0.25 * SR), 9), 1000) * np.hanning(int(0.25 * SR)) * 0.05, 54.05, pan=0.3)     # picking it up
    # one small shake: a quick double jingle
    for (t0, a, f) in ((54.72, 0.20, 3520), (54.80, 0.16, 3320), (54.89, 0.18, 3960), (54.98, 0.12, 3520), (55.06, 0.09, 3320)):
        bb.add(bell(f, 1.8, a, decay=0.45, bright=1.3, seed=int(t0 * 10)), t0, pan=0.1)
    # the film's last sound: the single ring as the ink touches the paper (A6)
    bb.add(bell(midi(93), 6.0, 0.55, decay=1.7, bright=1.2, seed=777), 56.1, pan=0.0)
    hb.add(harp(midi(69), 6.0, 0.5, 1.0), 56.1, pan=-0.1)
    ob.add(pad([midi(57), midi(62)], 3.8, 0.06, att=1.2, rel=2.2, cut=1400), 56.3)
    # the brush on paper
    fb.add(brush_sound(1.55, 0.05, 301), 56.1, pan=0.0)
    fb.add(thump(0.30), 57.75, pan=0.1)                        # the seal
    fb.add(brush_sound(1.1, 0.035, 302), 57.95, pan=0.0)
    # ------------------------------------------------------------------ mix
    def gain_curve(pts):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        return np.interp(tarr(N), xs, ys)
    gw = gain_curve([(0, 8.5), (7, 8.5), (8, 4.6), (25, 4.2), (26, 1.9), (31, 1.9), (32, 1.0), (60, 1.0)])
    gf = gain_curve([(0, 2.4), (18, 2.4), (24, 1.6), (25, 1.0), (60, 1.0)])
    wb.L *= gw; wb.R *= gw
    fb.L *= gf; fb.R *= gf
    harp_r = reverb(hb, rt=2.4, wet=0.42, damp=6000)
    bell_r = reverb(bb, rt=4.2, wet=0.55, damp=5200)
    orch_r = reverb(ob, rt=3.2, wet=0.38, damp=4500)
    fx_r = reverb(fb, rt=0.6, wet=0.10, damp=4000)
    wat_r = reverb(wb, rt=1.2, wet=0.12, damp=3500)
    # underwater bells: heavy low-pass, dull, distant
    for ch in ('L', 'R'):
        setattr(ub, ch, lp(getattr(ub, ch), 900, 3))
    und_r = reverb(ub, rt=3.0, wet=0.7, damp=1500)
    # the strike's tail is cut so that 25.0 is true silence (after the room has rung and gone)
    tt_ = tarr(N)
    gate = np.interp(tt_, [24.35, 24.95, 26.2, 26.4], [1.0, 0.0, 0.0, 1.0])
    for b_ in (bell_r, orch_r):
        b_.L *= gate; b_.R *= gate
    mix = Bus()
    for b, g in ((harp_r, 0.85), (bell_r, 0.62), (orch_r, 1.0), (fx_r, 1.0), (wat_r, 1.0), (und_r, 0.9)):
        mix.L += b.L * g
        mix.R += b.R * g
    # master envelope: fade in from black, the beat of total stillness, the last fade
    t = tarr(N)
    env = np.ones(N)
    env *= np.clip(t / 0.9, 0, 1) ** 1.3
    # the held beat (31.25-32.0): everything is ducked, a held breath of sound stays, then the hit on the cut
    still = np.ones(N)
    m1 = (t >= 31.18) & (t < 31.27)
    still[m1] = np.linspace(1, 0.0, m1.sum()) ** 1.5
    still[(t >= 31.27) & (t < 31.995)] = 0.0
    m2 = (t >= 31.995) & (t < 32.003)
    still[m2] = np.linspace(0, 1, m2.sum())
    env *= still
    env *= np.clip((DUR - t) / 0.7, 0, 1)
    L = mix.L * env
    R = mix.R * env
    # the held breath: a low sustained drone (D1/A1/D2) that swells under the frozen picture, the bell's fading hum,
    # a thin high shimmer -- cut dead on the hit
    hb_ = np.zeros(N)
    i0, i1 = int(30.9 * SR), int(32.0 * SR)
    nn = i1 - i0
    tt_h = tarr(nn)
    fr = np.clip((tt_h - 0.0) / 0.45, 0, 1) ** 1.4
    grow = (0.45 + 0.9 * np.clip(tt_h / 1.1, 0, 1) ** 1.6)
    drone = (saw_bank(midi(26), nn, 3, spread=0.004, hmax=10, seed=71) * 0.9 + saw_bank(midi(33), nn, 2, spread=0.003, hmax=8, seed=72) * 0.55
             + np.sin(2 * math.pi * midi(26) * tt_h) * 0.8)
    drone = lp(drone, 260)
    hum = (np.sin(2 * math.pi * midi(38) * tt_h) + 0.5 * np.sin(2 * math.pi * midi(38) * 2.0 * tt_h * 1.0007)
           + 0.35 * np.sin(2 * math.pi * midi(38) * 2.4 * tt_h)) * np.exp(-tt_h / 1.6) * 0.45
    shimmer = np.sin(2 * math.pi * midi(86) * tt_h) * 0.06 * (0.3 + 0.7 * np.clip(tt_h / 1.1, 0, 1)) * (1 + 0.4 * np.sin(2 * math.pi * 5.2 * tt_h))
    hb_[i0:i1] = (drone * 0.32 + hum * 0.25 + shimmer) * fr * grow
    hb_[i1 - int(0.004 * SR):i1] *= np.linspace(1, 0, int(0.004 * SR))
    L = L + hb_
    R = R + hb_ * 0.95
    out = np.stack([L, R], 1)
    # master: gentle tape-ish saturation, then normalise to about -16 LUFS-ish peak behaviour
    peak = np.max(np.abs(out)) + 1e-9
    out = out / peak * 0.92
    out = np.tanh(out * 1.35) / np.tanh(1.35) * 0.97
    return out.astype(np.float32)


if __name__ == '__main__':
    import soundfile as sf, os, time
    t0 = time.time()
    a = build()
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    os.makedirs(os.path.join(root, 'work'), exist_ok=True)
    sf.write(os.path.join(root, 'work', 'score.wav'), a, SR, subtype='FLOAT')
    print('audio built', time.time() - t0, a.shape, float(np.max(np.abs(a))))
