"""Plain synthetic orchestra for the scratch score. Not meant to be beautiful: right pitch, right weight, right time.

voice(note, level) -> (2, n) float32 at 48 kHz, ff reference level about -20 dBFS RMS for one player group."""
from functools import lru_cache

import numba as nb
import numpy as np
from scipy import signal

SR = 48000
TAB = 4096
RNG = np.random.default_rng(11)


@nb.njit(cache=True, fastmath=True)
def _osc(table, freq, phase, sr):
    n, m = len(freq), len(table) - 1
    out = np.empty(n, np.float32)
    p = phase
    for i in range(n):
        x = p * m
        j = int(x)
        a = x - j
        out[i] = table[j] * (1 - a) + table[j + 1] * a
        p += freq[i] / sr
        p -= int(p)
    return out


def hz(p):
    return 440.0 * 2 ** ((p - 69) / 12)


@lru_cache(4000)
def table(kind, pitch, bright):
    """One cycle. bright 0-10."""
    f0 = hz(pitch)
    k = np.arange(1, max(2, int(min(16000, SR * .45) / f0)) + 1)
    f = k * f0
    b = bright / 10
    if kind == "str":
        cut = 900 + 5200 * b
        a = 1 / k ** 1.05 / (1 + (f / cut) ** 2.2)
        a *= 1 + .9 * np.exp(-((np.log2(f / 480)) / .35) ** 2) + .7 * np.exp(-((np.log2(f / 2700)) / .5) ** 2)
        a *= .75 + .5 * np.random.default_rng(int(pitch)).random(len(k))
        a /= 1 + (200 / f) ** 2
    elif kind == "brs":
        cut = 350 + 700 * b + 3200 * b ** 2 + f0
        a = 1 / k ** .35 / (1 + (f / cut) ** 2.6)
    elif kind == "flt":
        a = np.where(k == 1, 1, np.where(k == 2, .35 + .3 * b, .22 / k ** 1.4 * (1 + 2 * b)))
    elif kind == "cla":
        a = np.where(k % 2 == 1, 1 / k ** 1.05, .10 + .25 * (k > 5)) / (1 + (f / (1200 + 2600 * b)) ** 2)
    elif kind == "dbl":          # oboe, bassoon: formant
        c = 1100 if pitch > 60 else 480
        a = (1 / k ** .5) * (.35 + np.exp(-((np.log2(f / c)) / .6) ** 2) * 1.6 + .4 * np.exp(-((np.log2(f / (c * 2.6))) / .4) ** 2)) / (1 + (f / (2200 + 2000 * b)) ** 2)
    else:
        a = 1.0 * (k == 1)
    x = np.arange(TAB) / TAB
    ph = np.random.default_rng(int(pitch) + 5).random(len(k)) * 2 * np.pi
    n = min(len(k), TAB // 2 - 1)
    spec = np.zeros(TAB // 2 + 1, complex)
    spec[1:n + 1] = a[:n] * np.exp(1j * ph[:n])
    w = np.fft.irfft(spec, TAB)
    w /= np.sqrt((w ** 2).mean()) + 1e-9
    return np.append(w, w[0]).astype(np.float32)


def env(n, a, r, hold):
    """attack a, release r after hold seconds (raised cosine, no clicks)."""
    e = np.ones(n, np.float32)
    na, nr, nh = int(a * SR), int(r * SR), int(hold * SR)
    na = max(8, min(na, n)); e[:na] = .5 - .5 * np.cos(np.linspace(0, np.pi, na))
    if nh < n:
        m = n - nh
        e[nh:] *= np.exp(-np.arange(m) / (r * SR / 4.5))
        k = min(m, 400); e[-k:] *= np.linspace(1, 0, k)
    return e


def sustained(kind, p, dur, d, voices=1, cents=0., vib=0., rate=5.3, a=.05, r=.12, noise=0., bend=None, width=.6):
    n = int((dur + r * 1.6 + .02) * SR)
    t = np.arange(n) / SR
    tb = table(kind, p, int(round(d * 10)))
    out = np.zeros((2, n), np.float32)
    for v in range(voices):
        det = (v - (voices - 1) / 2) * cents * 2 / max(1, voices - 1) + RNG.normal(0, 1.2)
        vb = vib * np.clip((t - .12) / .25, 0, 1) * np.sin(2 * np.pi * (rate + RNG.normal(0, .25)) * t + RNG.uniform(0, 6))
        drift = np.interp(t, [0, dur / 2 + .01, dur + 1], RNG.normal(0, 2.0, 3))
        f = hz(p) * 2 ** ((det + vb + drift + (bend(t) if bend else 0)) / 1200)
        y = _osc(tb, f.astype(np.float32), RNG.random(), SR)
        lag = int(abs(RNG.normal(0, .006)) * SR) if voices > 1 else 0
        if lag:
            y = np.concatenate([np.zeros(lag, np.float32), y[:-lag]])
        pan = 0 if voices == 1 else (v / (voices - 1) * 2 - 1) * width
        out[0] += y * np.cos((pan + 1) * np.pi / 4); out[1] += y * np.sin((pan + 1) * np.pi / 4)
    out /= np.sqrt(voices)
    if noise:
        b = signal.sosfilt(signal.butter(1, [hz(p) * .8, min(hz(p) * 3, 15000)], "band", fs=SR, output="sos"), RNG.standard_normal(n)).astype(np.float32)
        out += b * noise
    return out * env(n, a, r, dur)


@lru_cache(3000)
def _modal(p, spec, dur, seed):
    n = int(dur * SR); t = np.arange(n) / SR; f0 = hz(p); y = np.zeros(n)
    rng = np.random.default_rng(seed)
    for ratio, amp, dec in spec:
        f = f0 * ratio
        if f < 18500:
            y += amp * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-6.9 * t / dec)
    y[:24] *= np.linspace(0, 1, 24)
    k = min(n, 2400); y[-k:] *= np.linspace(1, 0, k)
    return y.astype(np.float32)


CEL = ((1, 1, 2.2), (2.0, .18, 1.3), (4.0, .22, .7), (2.76, .10, .5), (5.4, .06, .25), (9.2, .03, .1))
GLO = ((1, 1, 2.6), (2.76, .35, .9), (5.40, .18, .35), (8.93, .08, .15))
MBX = ((1, 1, 1.6), (6.27, .13, .35), (2.0, .08, 1.0), (17.5, .03, .05))
TUB = ((1, .55, 5.5), (2, 1, 5), (2.98, .9, 4), (4.17, .65, 2.6), (5.44, .4, 1.6), (6.79, .25, 1.0), (.5, .25, 6))
XYL = ((1, 1, .45), (3.0, .35, .15), (6.2, .15, .06))
TRI = ((1, .5, 3.4), (1.37, .8, 3.0), (2.08, .7, 2.2), (2.71, .8, 1.7), (3.3, .5, 1.2), (4.1, .3, .8))
TIM = ((1, 1, 1.5), (1.504, .55, 1.0), (1.742, .25, .5), (2.0, .3, .7), (2.245, .15, .4), (2.494, .18, .5))
HRP = ((1, 1, 1.9), (2, .5, 1.2), (3, .22, .8), (4, .12, .55), (5, .06, .35), (6, .04, .25))
PIZ = ((1, 1, .55), (2, .45, .32), (3, .25, .2), (4, .12, .12), (5, .07, .08))


def st(y, w=0.):
    if not w:
        return np.stack([y, y])
    k = int(.0007 * SR * w)
    return np.stack([y, np.concatenate([np.zeros(k, np.float32), y[:-k]]) if k else y])


def noise_hit(n, lo, hi, dec, seed=None):
    rng = np.random.default_rng(seed) if seed is not None else RNG
    x = rng.standard_normal((2, n))
    y = signal.sosfilt(signal.butter(2, [lo, min(hi, 20000)], "band", fs=SR, output="sos"), x)
    return (y * np.exp(-6.9 * np.arange(n) / SR / dec)).astype(np.float32)


STRINGS = {"vln1": (6, 9, .11), "vln2": (6, 10, .12), "vla": (5, 9, .13), "vc": (5, 8, .13), "db": (3, 6, .14)}
WINDS = {"fl": ("flt", .05, 10, .05), "picc": ("flt", .04, 8, .05), "ob": ("dbl", .04, 9, .01), "cl": ("cla", .05, 3, .01), "bn": ("dbl", .045, 5, .01)}
BRASS = {"hn": (3, 7, .06), "flg": (2, 7, .05), "tpt": (2, 6, .03), "tbn": (3, 6, .045), "tuba": (1, 0, .05)}


def voice(q, d):
    """q: Note, d: level 0-1 -> brightness only; the gain is applied by the mixer."""
    tr, p, dur, art = q.track, q.pitch, q.dur, q.art
    if tr in STRINGS and art != "pizz":
        v, c, a = STRINGS[tr]
        if art == "spic":
            return sustained("str", p, .07, d, v, c, 0, a=.012, r=.16)
        if art == "marc":
            return sustained("str", p, dur, min(1, d + .1), v, c, 0, a=.006, r=.14)
        if art == "sour":
            return sustained("str", p, dur, d, v, 26, 30, 6.5, a=.03, r=.15, bend=lambda t: 90 * np.exp(-t / .07) - 35 * t)
        y = sustained("str", p, dur, d, v, c, 14, a=(.02 if q.sync or d > .85 else a * (1.5 - d)), r=.22)
        if art == "trem":
            t = np.arange(y.shape[1]) / SR
            y = y * (.62 + .38 * np.abs(np.sin(np.pi * (10.5 * t + .13 * np.sin(5 * t) + RNG.random()))))
        return y
    if tr == "svln":
        return sustained("str" if art != "thin" else "flt", p, dur, d * (.6 if art == "thin" else 1), 1, 0, 20, 5.8, a=.09 if not q.slur else .03, r=.2)
    if tr == "svc":
        return sustained("str", p, dur, d * .8, 1, 0, 18, 5.2, a=.09 if not q.sync else .05, r=.25)
    if tr in WINDS:
        k, a, vib, nz = WINDS[tr]
        return sustained(k, p, dur, d, 1, 0, vib, a=.012 if art == "stac" else a * (.5 if q.slur else 1), r=.07, noise=nz)
    if tr in BRASS:
        v, c, a = BRASS[tr]
        return sustained("brs", p, dur, d, v, c, 3, a=.012 if q.sync or art in ("stac", "marc") else a, r=.12)
    if tr in ("pzl", "pzh", "pzv") or art == "pizz":
        return st(_modal(p, PIZ, .7 if p > 50 else 1.1, p), 1) * 2.2
    if tr == "harp":
        y = _modal(p, HRP, 2.6 if p > 60 else 3.4, p) * (1.8 if art == "pluck" else 1.4)
        if art == "harm":
            y = _modal(p + 12, CEL[:2], 2.4, p) * 1.6
        return st(y, 2)
    if tr == "glass":
        return st(_modal(p, CEL, 2.6, p) * 1.7, 3)
    if tr == "glock":
        return st(_modal(p, GLO, 2.6, p) * 1.2, 2)
    if tr == "mbox":
        return st(_modal(p, MBX, 2.0, p) * 1.8, 1)
    if tr == "lampbell":
        return st(_modal(p, GLO, 3, p) * 1.2 + _modal(p, CEL, 3, p + 1) * .8, 3)
    if tr == "tubb":
        return st(_modal(p, TUB, 6, p) * 1.0, 4)
    if tr == "xylo":
        return st(_modal(p, XYL, .5, p) * 2.0, 2)
    if tr == "tri":
        return st(_modal(p, TRI, 3.4, 5) * .7, 3)
    if tr == "belltree":
        out = np.zeros((2, int(3.2 * SR)), np.float32)
        ps = np.linspace(100, 122, 26) if art == "up" else np.linspace(122, 100, 26)
        for i, x in enumerate(ps):
            y = _modal(round(x * 2) / 2, GLO[:3], 1.3, i) * .3
            k = int(i * dur / 26 * .8 * SR); out[i % 2, k:k + len(y)] += y[:out.shape[1] - k]; out[1 - i % 2, k:k + len(y)] += .5 * y[:out.shape[1] - k]
        return out
    if tr == "timp":
        if art == "roll":
            n = int((dur + 1.2) * SR); y = np.zeros(n, np.float32); one = _modal(p, TIM, 1.2, p)
            for i in range(int(dur * 15)):
                k = int((i / 15 + RNG.normal(0, .003)) * SR); k = max(0, k); m = min(len(one), n - k); y[k:k + m] += one[:m] * RNG.uniform(.5, .75)
            return st(y, 1) * 1.6
        return st(_modal(p, TIM, 1.8, p), 1) * 3.2 + np.pad(noise_hit(2400, 200, 2500, .04), ((0, 0), (0, int(1.8 * SR) - 2400))) * .8
    if tr in ("bd", "heart"):
        n = int(1.6 * SR); t = np.arange(n) / SR
        f = 46 + 50 * np.exp(-t / .03)
        y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-6.9 * t / (1.5 if tr == "bd" else .45)); y[:60] *= np.linspace(0, 1, 60)
        z = noise_hit(n, 60, 700, .09) * .6
        return (st(y) * 3.6 + z).astype(np.float32)
    if tr in ("crash", "tam"):
        n = int(6 * SR); y = noise_hit(n, 300 if tr == "tam" else 2500, 17000, 5.5 if tr == "tam" else 3.6)
        t = np.arange(n) / SR
        if tr == "tam":
            return y * np.clip(t / .25, .25, 1) * .8 + st(_modal(43, TUB, 6, 3)) * .5
        return y * (.55 + .45 * np.exp(-t / .08)) * 1.3
    if tr == "susp":
        n = int((dur + 1.6) * SR); t = np.arange(n) / SR
        y = noise_hit(n, 3000, 16000, 1e6)
        e = np.where(t < dur, (np.clip(t / dur, 0, 1)) ** 2.6, np.exp(-(t - dur) / .35))
        return (y * e).astype(np.float32) * .9
    if tr == "snare":
        if art == "roll":
            n = int((dur + .1) * SR); t = np.arange(n) / SR
            y = noise_hit(n, 300, 9000, 1e6) * (.6 + .4 * np.abs(np.sin(np.pi * 17 * t)))
            return (y * env(n, .02, .05, dur)).astype(np.float32) * .6
        return noise_hit(int(.3 * SR), 250, 9000, .14) * 1.4
    if tr == "sleigh":
        n = int(.45 * SR); y = noise_hit(n, 5200, 14000, .22)
        t = np.arange(n) / SR
        r = sum(np.sin(2 * np.pi * f * t + i) for i, f in enumerate((5310, 6120, 7340, 8810, 9900)))
        return (y * .9 + r * .12 * np.exp(-6.9 * t / .25)).astype(np.float32) * (.4 + .6 * np.abs(np.sin(2 * np.pi * 14 * t))).astype(np.float32)
    if tr == "wood":
        return st(_modal(84, ((1, 1, .06), (1.5, .4, .04)), .15, 1), 1) * 2.4
    if tr == "slide":
        n = int((dur + .1) * SR); t = np.arange(n) / SR
        if art == "up":
            c = 1900 * np.clip(t / dur, 0, 1) ** 1.3
        else:
            c = 700 * np.sin(np.pi * np.clip(t / dur, 0, .25) * 2) - 3100 * np.clip((t / dur - .12) / .88, 0, 1) ** 1.6
        f = hz(p) * 2 ** ((c + 25 * np.sin(2 * np.pi * 6.5 * t)) / 1200)
        y = _osc(table("flt", 74, 2), f.astype(np.float32), 0., SR)
        return st(y * env(n, .02, .05, dur), 1)
    raise KeyError(f"{tr} {art}")
