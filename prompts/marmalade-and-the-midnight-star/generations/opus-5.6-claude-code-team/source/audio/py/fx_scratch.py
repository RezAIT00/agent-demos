"""Rough effects for the scratch track, at the contract frames. Replaced in phase C by effects built from build/cues.json."""
import numpy as np
from scipy import signal

from tempo import N, SR, f2t, t as T

R = np.random.default_rng(5)


def noise(n):
    return R.standard_normal((2, n)).astype(np.float32)


def band(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, min(hi, 22000)], "band", fs=SR, output="sos"), x, axis=-1).astype(np.float32)


def sweep(x, freq, q=2.0):
    """Noise through a moving band-pass (state variable filter, block-wise frequency)."""
    out = np.zeros_like(x); B = 256; w = np.hanning(2 * B)
    n = x.shape[1]
    for a in range(0, n - 2 * B, B):
        f = freq[a + B]
        X = np.fft.rfft(x[:, a:a + 2 * B] * w, axis=1); fr = np.fft.rfftfreq(2 * B, 1 / SR)
        g = 1 / np.sqrt(1 + (q * (np.maximum(fr, 20) / f - f / np.maximum(fr, 20))) ** 2)
        out[:, a:a + 2 * B] += np.fft.irfft(X * g, axis=1)
    return out.astype(np.float32)


def shape(n, pts):
    x = np.arange(n) / SR
    return np.interp(x, [p[0] for p in pts], [p[1] for p in pts]).astype(np.float32)


def boom(sec, f0=42, drop=60, dec=1.2):
    n = int(sec * SR); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * np.cumsum(f0 + drop * np.exp(-t / .05)) / SR) * np.exp(-6.9 * t / dec)
    y[:80] *= np.linspace(0, 1, 80)
    return np.stack([y, y]).astype(np.float32)


def flump(sec=.5, bright=1800):
    n = int(sec * SR); t = np.arange(n) / SR
    y = band(noise(n), 90, bright) * np.exp(-6.9 * t / .28) * 2.2
    y[:, :100] *= np.linspace(0, 1, 100)
    return y + boom(sec, 55, 40, .25) * .7


def pan(x, p):
    m = x.mean(0)
    return np.stack([m * np.cos((p + 1) * np.pi / 4), m * np.sin((p + 1) * np.pi / 4)]) * 1.2


def build():
    bus = np.zeros((2, N), np.float32)

    def put(at, y, db=0.):
        a = int(at * SR); y = y[:, :N - a]
        bus[:, a:a + y.shape[1]] += y * 10 ** (db / 20)

    # ---- wind over the whole film, two heights
    n = N
    lfo = np.interp(np.arange(n) / SR, np.arange(0, 142, 1.7), R.uniform(.35, 1, len(np.arange(0, 142, 1.7)))).astype(np.float32)
    bed = band(noise(n), 160, 700, 1) * lfo * .10
    whistle = band(noise(n), 700, 1500, 2) * (lfo ** 3) * .10
    pts = [(0, -30), (2, -24), (3.9, -14), (4.05, -26), (18, -34), (26, -40), (47.9, -38), (49.9, -24), (50.0, -27), (50.6, -24), (52, -10), (54, -13), (58, -18), (60, -14), (70, -11), (73.6, -13), (73.95, -24), (74.3, -28), (75.9, -26), (76, -60), (104, -34),
           (111.9, -30), (112.1, -31), (124, -30), (126.5, -14), (127.9, -8), (128.05, -60), (140, -60)]
    g = 10 ** (np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts]) / 20).astype(np.float32)
    bus[:] += (bed * 6 + whistle * 3) * g
    # ---- falling through cloud, bursting out on f97
    m = int(2.35 * SR); e = shape(m, [(0, 0), (1.85, .8), (2.07, 1), (2.13, .12), (2.35, 0)])
    put(T(3) - 2.2, sweep(noise(m), np.geomspace(300, 2600, m)) * e, -11)
    # ---- the train: four chuffs a beat, f193-288, and a whistle
    for k in range(18):
        x = band(noise(int(.13 * SR)), 250, 3000) * shape(int(.13 * SR), [(0, 0), (.012, 1), (.13, 0)])
        near = np.exp(-((k - 7) / 5) ** 2)
        put(f2t(193) + k * .1667 + .0, pan(x, np.clip((k - 7) / 6, -1, 1)), -20 + 9 * near + (2 if k % 4 == 0 else 0))
    wn = int(.9 * SR); tt = np.arange(wn) / SR
    w = sum(np.sin(2 * np.pi * f * tt * (1 - .004 * tt)) for f in (587.3, 740, 880)) * shape(wn, [(0, 0), (.05, 1), (.7, 1), (.9, 0)])
    put(f2t(205), pan(np.stack([w, w]), -.4), -30)
    put(f2t(236), sweep(noise(int(.9 * SR)), np.geomspace(3000, 500, int(.9 * SR)), 1) * shape(int(.9 * SR), [(0, 0), (.2, 1), (.9, 0)]), -16)     # steam on the lens
    for f, p in ((262, -.7), (276, .8), (300, .3), (318, -.6), (341, .7), (366, -.5)):                                                             # things passing close
        q = int(.5 * SR); put(f2t(f) - .25, pan(sweep(noise(q), np.concatenate([np.geomspace(500, 1900, q // 2), np.geomspace(1900, 400, q - q // 2)])) * np.hanning(q), p), -22)
    # ---- wind-up and sneeze (f561), snow off the hat (f577), shake
    for f, d, l in ((520, .16, -27), (533, .20, -24), (546, .36, -19)):
        q = int(d * SR); put(f2t(f), sweep(noise(q), np.geomspace(900, 2600, q), 3) * shape(q, [(0, 0), (d * .8, 1), (d, 0)]), l)
    q = int(.42 * SR); tt = np.arange(q) / SR
    voice = signal.sawtooth(2 * np.pi * np.cumsum(620 * np.exp(-tt / .25) + 180) / SR)
    s = sweep(noise(q), 1100 + 5200 * np.exp(-tt / .07), 1.2) * shape(q, [(0, 0), (.004, 1.5), (.07, 1), (.42, 0)]) * 1.3 + band(np.stack([voice, voice]), 700, 3200) * shape(q, [(0, 0), (.004, .8), (.12, .35), (.3, 0), (.42, 0)])
    put(f2t(561), s, -7)
    put(f2t(577), flump(), -13)
    for k in range(7):
        q = int(.07 * SR); put(f2t(593) + k * .06, band(noise(q), 600, 5000) * np.hanning(q), -26)
    # ---- pole taps and the gas catching, 641 689 737 785
    for f in (641, 689, 737, 785):
        q = int(.05 * SR); put(f2t(f) - .02, band(noise(q), 1500, 7000) * np.exp(-np.arange(q) / 350), -20)
        q = int(.5 * SR); put(f2t(f), sweep(noise(q), np.geomspace(250, 900, q), 1) * shape(q, [(0, 0), (.06, 1), (.5, 0)]), -21)
    # ---- skates
    for k, f in enumerate(range(825, 1000, 24)):
        q = int(.55 * SR); put(f2t(f), pan(band(noise(q), 2500, 9000) * np.hanning(q) ** 1.5, np.sin(k * 1.9) * .8), -31)
    # ---- star: flicker f1137, sputter f1153-1200, death f1201, darkness runs out to f1264
    def buzz(sec, f=120):
        q = int(sec * SR); tt = np.arange(q) / SR
        y = signal.square(2 * np.pi * f * tt) * (R.random(q // 480 + 1).repeat(480)[:q] > .45)
        return band(np.stack([y, y]), 300, 6000)
    put(f2t(1137), buzz(.33) * shape(int(.33 * SR), [(0, 1), (.33, 0)]), -23)
    for f in (1153, 1163, 1171, 1180, 1186, 1191, 1196):
        put(f2t(f), buzz(.17), -23 + (f - 1153) / 9)
    q = int(2.6 * SR); tt = np.arange(q) / SR
    down = np.sin(2 * np.pi * np.cumsum(300 * np.exp(-tt / .55) + 28) / SR) * shape(q, [(0, 0), (.004, 1), (.5, .5), (2.6, 0)])
    put(f2t(1201), np.stack([down, down]).astype(np.float32), -36)
    q = int(.12 * SR); put(f2t(1201), band(noise(q), 2000, 9000) * np.exp(-np.arange(q) / 700), -31)
    for k in range(16):
        q = int(.09 * SR); put(f2t(1201 + 63 * ((k + 1) / 16) ** .8), pan(band(noise(q), 300, 2200) * np.exp(-np.arange(q) / 500), R.uniform(-.9, .9)), -35 - k * .5)
    q = int(.8 * SR); put(f2t(1236), sweep(noise(q), np.geomspace(700, 1400, q), 2) * shape(q, [(0, 0), (.25, 1), (.8, 0)]), -31)    # the crowd gasps
    # ---- slip and catch
    q = int(.3 * SR); put(f2t(1585), sweep(noise(q), np.geomspace(4000, 900, q), 1) * shape(q, [(0, 0), (.01, 1), (.3, 0)]), -17)
    q = int(.12 * SR); put(f2t(1601), band(noise(q), 300, 2600) * np.exp(-np.arange(q) / 500), -6)
    # ---- the flame goes in
    q = int(.45 * SR); put(f2t(1777), sweep(noise(q), np.geomspace(1800, 350, q), 1.5) * shape(q, [(0, 0), (.008, 1), (.45, 0)]), -21)
    # ---- ignition f1825: blast, sub, and a wave that runs left and right out of the middle
    put(f2t(1825), boom(3.0, 34, 90, 2.4), -4)
    q = int(3.5 * SR); w = sweep(noise(q), np.concatenate([np.geomspace(6000, 700, q // 3), np.geomspace(700, 3500, q - q // 3)]), .7); w[1] *= -1
    put(f2t(1825), w * shape(q, [(0, 0), (.004, 1), (.5, .5), (3.5, 0)]), -12)
    # ---- the slide, the flight, the landing f2161
    q = int(4.6 * SR); tt = np.arange(q) / SR
    put(f2t(2017), sweep(noise(q), 700 + 900 * tt / 4.6 + 500 * np.sin(2 * np.pi * .9 * tt), 1.4) * shape(q, [(0, 0), (.4, .7), (4.4, 1), (4.6, 0)]), -22)
    put(f2t(2161), flump(.45, 2600), -3)
    # ---- fireworks: whistle up, burst on the frame, crackle
    for f, p in ((2545, -.5), (2593, .55), (2641, 0)):
        q = int(.5 * SR); tt = np.arange(q) / SR; w = np.sin(2 * np.pi * np.cumsum(900 + 1500 * tt / .5) / SR) * np.hanning(q); put(f2t(f) - .5, pan(np.stack([w, w]), p), -33)
        put(f2t(f), pan(boom(1.4, 50, 80, .9) + flump(1.4, 5000), p), -5)
        for k in range(45):
            q = int(.012 * SR); put(f2t(f) + .18 + R.random() ** .7 * 1.2, pan(band(noise(q), 2500, 12000), np.clip(p + R.normal(0, .3), -1, 1)), -27 - R.random() * 8)
    # ---- the globe: swirl on f3073, then a room and a clock
    q = int(1.4 * SR); put(f2t(3073) - .7, sweep(noise(q), np.geomspace(600, 3500, q), 1) * np.hanning(q), -24)
    a = f2t(3073); q = N - int(a * SR); put(a, band(noise(q), 60, 350, 1) * shape(q, [(0, 0), (.5, 1), (5.5, 1), (8.5, 0), (99, 0)]), -46)
    for k in range(9):
        q = int(.03 * SR); put(a + .333 + k * 2 / 3, band(noise(q), 2200 if k % 2 else 1700, 5200) * np.exp(-np.arange(q) / 130), -31)
    # ---- stardust writes the title
    for k in range(130):
        f = 3217 + 48 * (k / 130); q = int(.35 * SR); tt = np.arange(q) / SR; h = R.choice([2349, 2794, 2960, 3520, 4699, 5588, 5920]) * R.choice([1, 2])
        w = np.sin(2 * np.pi * h * tt) * np.exp(-tt / .07); put(f2t(f), pan(np.stack([w, w]), -.8 + 1.6 * k / 130), -41 + R.random() * 6)
    return bus
