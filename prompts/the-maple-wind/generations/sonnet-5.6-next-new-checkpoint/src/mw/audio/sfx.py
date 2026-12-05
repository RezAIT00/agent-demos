"""The sounds of the place and of one small animal.  All stereo (n, 2)."""
import math

import numpy as np
from scipy.signal import butter, sosfilt

from .synth import SR, band, env, noise, osc, pan, pink, points, resonator, rng, secs, table, wander


def wind(dur, level, seed="wind", bright=1.0, whistle=0.5):
    """Wind moving through needles and over rock.  level: (seconds, gain) points."""
    n = int(dur * SR)
    out = np.zeros((n, 2))
    gain = points(n, level)
    gust = 0.45 + 1.1 * wander(n, 0.33, seed, "gust") ** 1.5
    for ch in range(2):
        base = pink(n, seed, ch)
        low = band(base, 55, 320) * (0.5 + 0.9 * wander(n, 0.5, seed, ch, "lo"))
        mid = band(base, 320, 1300) * (0.25 + 1.0 * wander(n, 0.9, seed, ch, "mid") ** 1.4)
        needles = band(noise(n, seed, ch, "hi"), 3000, 8000) * wander(n, 2.2, seed, ch, "hi") ** 2.4
        x = low * 0.55 + mid * 0.36 * bright + needles * 0.16 * bright
        if whistle:
            f = 520 + 260 * ch
            x += resonator(noise(n, seed, ch, "wh"), f, 14) * wander(n, 0.4, seed, ch, "wha") ** 3 * 1.6 * whistle
        out[:, ch] = x
    return out * (gain * gust)[:, None] * 0.11


def rushing(dur, level, tone, seed="rush"):
    """Air tearing past the ears.  tone: (seconds, centre Hz) points."""
    n = int(dur * SR)
    gain = points(n, level)
    centre = points(n, tone)
    out = np.zeros((n, 2))
    block = 480
    for ch in range(2):
        x = pink(n, seed, ch) * 0.7 + noise(n, seed, ch, "w") * 0.18
        wob = (wander(n, 3.5, seed, ch, "f") - 0.5) * 0.7
        y = np.zeros(n)
        zi = None
        for s in range(0, n, block):
            f = float(np.clip(centre[s] * (1.0 + wob[s]), 120, 6000))
            sos = butter(2, [f * 0.55, min(f * 1.8, 20000)], btype="bandpass", fs=SR, output="sos")
            if zi is None:
                zi = np.zeros((sos.shape[0], 2))
            y[s:s + block], zi = sosfilt(sos, x[s:s + block], zi=zi)
        flutter = 1.0 + 0.45 * (wander(n, 13, seed, ch, "fl") - 0.5) + 0.25 * (wander(n, 31, seed, ch, "fl2") - 0.5)
        roar = band(pink(n, seed, ch, "low"), 40, 190)
        out[:, ch] = (y * 0.9 + roar * 0.45) * flutter
    return out * gain[:, None] * 0.17


def whoosh(dur, f_from, f_to, vel=1.0, seed="whoosh", where=(0.0, 0.0), peak=0.5):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    f = f_from * (f_to / f_from) ** t
    x = pink(n, seed) * 0.6 + noise(n, seed, "w") * 0.3
    y = np.zeros(n)
    zi = None
    block = 240
    for s in range(0, n, block):
        sos = butter(2, [f[s] * 0.6, min(f[s] * 1.7, 20000)], btype="bandpass", fs=SR, output="sos")
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        y[s:s + block], zi = sosfilt(sos, x[s:s + block], zi=zi)
    e = np.where(t < peak, (t / peak) ** 2.0, ((1 - t) / (1 - peak)) ** 1.5)
    return pan(y * e * vel * 0.30, np.linspace(where[0], where[1], n))


def creek(dur, level, seed="creek"):
    """Water far below, small and bright."""
    n = int(dur * SR)
    out = np.zeros((n, 2))
    g = rng(seed)
    bed = band(noise(n, seed, "bed"), 500, 2400) * (0.4 + wander(n, 7, seed, "am"))
    out += pan(bed * 0.16, -0.4)
    for i in range(int(dur * 42)):
        s = int(g.uniform(0, n - 3000))
        L = int(g.uniform(0.012, 0.045) * SR)
        f = g.uniform(420, 1700)
        t = np.arange(L) / SR
        ph = 2 * math.pi * f * (t + t * t * g.uniform(3, 14))
        blip = np.sin(ph) * np.sin(np.linspace(0, math.pi, L)) ** 2
        out[s:s + L] += pan(blip * g.uniform(0.04, 0.28), g.uniform(-0.7, -0.1))
    out = band(out, 300, 2600)
    return out * points(n, level)[:, None] * 0.12


def waterfall(dur, level, seed="fall", where=-0.45):
    n = int(dur * SR)
    x = band(pink(n, seed), 90, 1500) * 0.8 + band(noise(n, seed, "m"), 400, 1000) * 0.4
    x *= 0.85 + 0.3 * wander(n, 3, seed, "am")
    return pan(x * points(n, level) * 0.10, where)


def grains(dur, rate, lo, hi, vel, seed, where=(-0.5, 0.5), length=(0.004, 0.03), shape=None):
    """A scatter of tiny noise grains: leaves, moss, paper."""
    n = int(dur * SR)
    out = np.zeros((n + 4000, 2))
    g = rng("grains", seed)
    count = int(dur * rate)
    for i in range(count):
        u = g.random()
        s = int(u * n)
        L = int(g.uniform(*length) * SR)
        f = g.uniform(lo, hi)
        x = resonator(g.standard_normal(L), f, g.uniform(1.2, 4.0))
        x *= np.sin(np.linspace(0, math.pi, L)) ** 0.7 * np.exp(-np.linspace(0, 2.5, L))
        a = g.uniform(0.15, 1.0) ** 1.8
        if shape is not None:
            a *= float(np.interp(u * dur, [p[0] for p in shape], [p[1] for p in shape]))
        out[s:s + L] += pan(x * a, g.uniform(*where))
    return out * vel * 0.20


def rustle(dur, vel=1.0, seed="rustle", where=(-0.4, 0.4)):
    t = [(0.0, 0.2), (dur * 0.25, 1.0), (dur * 0.6, 0.6), (dur, 0.0)]
    return grains(dur, 190, 1800, 7500, vel, seed, where=where, shape=t)


def tearing(dur, vel=1.0, seed="tear"):
    """Leaves ripped from their stalks and snapping past."""
    x = grains(dur, 330, 900, 6000, vel, seed, where=(-0.9, 0.9), length=(0.002, 0.016))
    n = int(dur * SR)
    rip = band(noise(n, seed, "rip"), 1800, 7000) * (wander(n, 45, seed, "r") > 0.68) * wander(n, 6, seed, "r2")
    x[:n] += pan(rip * vel * 0.045, 0.2)
    return x


def click(vel, seed, f=3400.0, wood=760.0):
    """One claw on bark."""
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    tick = resonator(noise(n, "claw", seed), f, 2.2) * np.exp(-t / 0.0035)
    body = resonator(noise(n, "wood", seed), wood, 9.0) * np.exp(-t / 0.016)
    return (tick * 0.9 + body * 1.3) * vel * 0.17


def claws(times, vel=1.0, seed="claws", where=0.0):
    """times: seconds of each footfall (two or three claws apiece)."""
    n = int((max(times) + 0.2) * SR)
    out = np.zeros((n, 2))
    g = rng(seed)
    for i, t in enumerate(times):
        for k in range(int(g.integers(2, 4))):
            s = int((t + k * g.uniform(0.012, 0.024)) * SR)
            c = click(vel * g.uniform(0.6, 1.0), (seed, i, k), f=g.uniform(2600, 5200), wood=g.uniform(520, 1100))
            e = min(n, s + len(c))
            out[s:e] += pan(c[:e - s], where + g.uniform(-0.08, 0.08))
    return out


def creak(dur, vel=1.0, seed="creak", f=300.0):
    """Wood taking weight: a slow train of stick-slip ticks."""
    n = int(dur * SR)
    out = np.zeros(n)
    g = rng(seed)
    t = 0.0
    while t < dur - 0.02:
        s = int(t * SR)
        L = min(n - s, int(0.02 * SR))
        out[s:s + L] += resonator(g.standard_normal(L), f * g.uniform(0.9, 1.25), 14) * np.exp(-np.arange(L) / (0.004 * SR))
        t += g.uniform(0.016, 0.032) * (1.0 + 1.4 * abs(t / dur - 0.5))
    return pan(out * np.sin(np.linspace(0, math.pi, n)) * vel * 0.20, 0.0)


def voice(dur, contour, vel=1.0, seed="squeak", where=0.0, harmonics=(1.0, 0.35, 0.16, 0.06), breath=0.15, vib=0.0,
          attack=0.02, release=0.08):
    """A very small throat.  contour: (fraction, Hz) points."""
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    f = np.interp(t, [p[0] for p in contour], [p[1] for p in contour])
    f = f * (1.0 + vib * np.sin(2 * math.pi * 17 * np.arange(n) / SR)) * (1.0 + (wander(n, 40, seed) - 0.5) * 0.025)
    x = osc(table(list(harmonics)), f)
    x = x * 0.7 + resonator(x, 3200, 3.0) * 0.8
    air = band(noise(n, seed, "air"), 2000, 7000)
    e = env(n, attack, release) * (0.7 + 0.3 * np.sin(t * math.pi))
    return pan((x + air * breath) * e * vel * 0.13, where)


def yawn(vel=1.0):
    """Breathed in, then a rising and falling squeak."""
    n = int(0.80 * SR)
    out = np.zeros((n, 2))
    k = int(0.34 * SR)
    inhale = band(noise(k, "yawn-in"), 600, 3200) * np.sin(np.linspace(0, math.pi * 0.8, k)) ** 1.5
    out[:k] += pan(inhale * 0.05 * vel, 0.0)
    sq = voice(0.46, ((0, 1250), (0.35, 2450), (0.55, 2300), (1.0, 1150)), vel=vel, seed="yawn", vib=0.012, breath=0.28,
               attack=0.06, release=0.16)
    s = int(0.28 * SR)
    out[s:s + len(sq)] += sq[:n - s]
    return out


def breath(dur, vel=1.0, seed="breath", lo=700, hi=2600, where=0.0, shape=0.35):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    e = np.where(t < shape, np.sin(t / shape * math.pi / 2), np.cos((t - shape) / (1 - shape) * math.pi / 2)) ** 1.6
    x = band(noise(n, seed), lo, hi) + resonator(noise(n, seed, "r"), (lo + hi) / 2, 3) * 0.5
    return pan(x * e * vel * 0.06, where)


def thud(vel=1.0, seed="thud", f0=120.0, f1=52.0, where=0.0):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.035)
    x = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11)
    x += band(noise(n, seed), 90, 800) * np.exp(-t / 0.035) * 0.9
    return pan(x * env(n, 0.002, 0.1) * vel * 0.34, where)


def snap(vel=1.0):
    """The membrane filling with air all at once."""
    n = int(1.0 * SR)
    t = np.arange(n) / SR
    crack = band(noise(n, "snap-c"), 900, 9000) * np.exp(-t / 0.006) * 1.6
    cloth = band(noise(n, "snap-b"), 150, 2400) * np.exp(-t / 0.050) * 1.5
    f = 55 + 100 * np.exp(-t / 0.06)
    fwump = np.sin(2 * math.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13) * 1.2
    flap = band(noise(n, "snap-f"), 200, 1500) * (0.5 + 0.5 * np.sin(2 * math.pi * np.cumsum(26 - 14 * t) / SR)) ** 3
    flap *= np.exp(-t / 0.22) * np.clip(t / 0.03, 0, 1)
    x = np.tanh(crack + cloth + fwump + flap * 1.1)
    return pan(x * env(n, 0.001, 0.2) * vel * 0.42, 0.0)


def flutter(dur, vel=1.0, rate=19.0, seed="flutter", where=0.0, level=None):
    """The trailing edge of the membrane trembling."""
    n = int(dur * SR)
    r = rate * (0.9 + 0.2 * wander(n, 2, seed, "r"))
    am = (0.5 + 0.5 * np.sin(2 * math.pi * np.cumsum(r) / SR)) ** 4
    x = band(noise(n, seed), 260, 1800) * am
    e = points(n, level) if level is not None else env(n, 0.1, 0.2)
    return pan(x * e * vel * 0.09, where)


def wings(dur, vel=1.0, rate=36.0, seed="wing", path=(-0.8, 0.8), f=(300, 1900)):
    """A red dragonfly going by."""
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    r = rate * (1.0 + 0.12 * (wander(n, 5, seed, "r") - 0.5) + 0.06 * (0.5 - t))
    am = (0.5 + 0.5 * np.sin(2 * math.pi * np.cumsum(r) / SR)) ** 5
    x = band(noise(n, seed), f[0], f[1]) * am * 1.4 + osc(table([1, 0.6, 0.4, 0.2]), r * 2.0) * am * 0.22
    e = np.sin(t * math.pi) ** 1.6
    return pan(x * e * vel * 0.09, np.linspace(path[0], path[1], n))


def chirp(vel=1.0, seed="chirp", f=3000.0, where=0.0, up=True):
    a = ((0, f * 0.8), (0.55, f * 1.22), (1.0, f * 1.05)) if up else ((0, f * 1.2), (1.0, f * 0.78))
    return voice(0.11, a, vel=vel, seed=seed, where=where, harmonics=(1.0, 0.22, 0.08), breath=0.07, attack=0.008,
                 release=0.04)


def bird(dur, vel=1.0, seed="bird", where=0.5):
    """A small far bird: a few quick phrases."""
    n = int(dur * SR)
    out = np.zeros((n, 2))
    g = rng(seed)
    t = 0.05
    while t < dur - 0.25:
        f = g.uniform(2600, 4600)
        for k in range(int(g.integers(2, 6))):
            L = g.uniform(0.04, 0.10)
            c = voice(L, ((0, f), (0.5, f * g.uniform(1.05, 1.35)), (1, f * g.uniform(0.8, 1.1))),
                      vel=g.uniform(0.3, 0.7), seed=(seed, k), where=where, harmonics=(1.0, 0.08), breath=0.02,
                      attack=0.006, release=0.025)
            s = int(t * SR)
            e = min(n, s + len(c))
            out[s:e] += c[:e - s]
            t += L + g.uniform(0.015, 0.05)
        t += g.uniform(0.35, 0.9)
    return out * vel * 0.5


def brush_stroke(dur, speed, vel=1.0, seed="brush", where=(0.0, 0.0)):
    """Hairs dragged over paper.  speed: (seconds, 0..1) points."""
    n = int(dur * SR)
    s = points(n, speed)
    x = band(noise(n, seed), 1800, 7600) * (0.7 + 0.6 * wander(n, 24, seed, "am"))
    x += band(noise(n, seed, "lo"), 400, 1400) * 0.35
    return pan(x * s * env(n, 0.02, 0.05) * vel * 0.05, np.linspace(where[0], where[1], n))


def stamp(vel=1.0):
    """A stone seal set firmly on paper over felt."""
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    knock = resonator(noise(n, "stamp-k"), 430, 7) * np.exp(-t / 0.028) * 2.6
    low = np.sin(2 * math.pi * np.cumsum(70 + 90 * np.exp(-t / 0.02)) / SR) * np.exp(-t / 0.07)
    slap = band(noise(n, "stamp-p"), 1500, 6000) * np.exp(-t / 0.009)
    x = knock + low * 1.1 + slap * 0.7
    return pan(x * env(n, 0.001, 0.1) * vel * 0.22, 0.28)
