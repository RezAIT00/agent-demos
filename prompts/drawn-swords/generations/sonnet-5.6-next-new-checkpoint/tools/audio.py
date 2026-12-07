"""Original score and sound effects for Drawn Swords, synthesised from nothing with numpy.

    python tools/audio.py            -> soundtrack.wav, checks/events.json, checks/music_stem.wav

D minor, 120 BPM (one beat = 12 frames). One 8-bar theme, re-orchestrated per drawing style;
the arrangement changes on the same frame as the picture. The coda turns to D major.
"""
import json
import os
import sys
import wave

import numpy as np
from scipy import signal

SR = 48000
FPS = 24
NF = 1440
N = NF * SR // FPS
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(7)


def at(frame):
    return int(round(frame * SR / FPS))


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def sec(d):
    return max(1, int(round(d * SR)))


def tl(d):
    return np.arange(sec(d)) / SR


def env(n, a=0.005, r=0.05, curve=1.0):
    e = np.ones(n)
    na, nr = min(n, sec(a)), min(n, sec(r))
    e[:na] = np.sin(0.5 * np.pi * np.linspace(0, 1, na)) ** 2 if na > 1 else 1
    e[n - nr:] *= (0.5 + 0.5 * np.cos(np.pi * np.linspace(0, 1, nr))) ** curve
    return e


_sos = {}


def filt(x, kind, f, order=2):
    key = (kind, tuple(np.atleast_1d(f)), order)
    if key not in _sos:
        _sos[key] = signal.butter(order, f, kind, fs=SR, output='sos')
    return signal.sosfilt(_sos[key], x)


def lp(x, f, order=2):
    return filt(x, 'lowpass', f, order)


def hp(x, f, order=2):
    return filt(x, 'highpass', f, order)


def bp(x, lo, hi, order=2):
    return filt(x, 'bandpass', [lo, hi], order)


def noise(d):
    return rng.standard_normal(sec(d))


class Bus:
    def __init__(self):
        self.dry = np.zeros((N + SR * 4, 2))
        self.send = np.zeros((N + SR * 4, 2))

    def put(self, x, frame=None, pos=None, pan=0.0, gain=1.0, rev=0.15):
        i = at(frame) if pos is None else pos
        if i < 0:
            x = x[-i:]
            i = 0
        n = min(len(x), len(self.dry) - i)
        if n <= 0:
            return
        th = (pan + 1) * np.pi / 4
        lr = np.array([np.cos(th), np.sin(th)]) * gain
        st = x[:n, None] * lr[None, :]
        self.dry[i:i + n] += st
        self.send[i:i + n] += st * rev


# ------------------------------------------------------------------ instruments
def harmonics(f, d, amps, vib=0.0, vib_rate=5.2, vib_delay=0.18, detune=0.0, phase=None, scoop=0.0):
    t = tl(d)
    depth = vib * np.clip((t - vib_delay) / 0.25, 0, 1)
    fm = 1 + depth * np.sin(2 * np.pi * vib_rate * t + (phase or 0))
    if scoop:
        fm *= 1 - scoop * np.exp(-t / 0.045)
    ph = 2 * np.pi * np.cumsum(f * (1 + detune) * fm) / SR
    out = np.zeros(len(t))
    for k, a in enumerate(amps, 1):
        if k * f > 9000 or a == 0:
            continue
        out += a * np.sin(k * ph + (k * 1.7))
    return out


def piano(m, d, v=1.0):
    f = hz(m)
    dur = min(2.6, d + 1.1)
    t = tl(dur)
    x = np.zeros(len(t))
    for k, a in enumerate([1, 0.55, 0.26, 0.16, 0.09, 0.05, 0.03], 1):
        fk = k * f * np.sqrt(1 + 0.0004 * k * k)
        if fk > 6000:
            break
        x += a * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (1.6 + 0.85 * k))
        x += 0.35 * a * np.sin(2 * np.pi * fk * 1.0017 * t) * np.exp(-t * (0.8 + 0.5 * k))
    x += lp(noise(dur), 1800) * np.exp(-t * 90) * 0.12
    rel = np.where(t > d, np.exp(-(t - d) * 6), 1.0)
    return lp(x * rel * env(len(t), 0.004, 0.08), 4200) * 0.34 * v


def strings(m, d, v=1.0, attack=0.22, bright=1700):
    f = hz(m)
    dur = d + 0.35
    amps = [1 / k ** 1.25 for k in range(1, 18)]
    x = sum(harmonics(f, dur, amps, vib=0.0042, vib_rate=r, detune=dt, phase=p)
            for r, dt, p in ((5.1, -0.0019, 0.0), (5.6, 0.0006, 2.1), (4.8, 0.0022, 4.0)))
    x = lp(hp(x, max(70, f * 0.7)), min(bright, 5000), 3)
    return x * env(len(x), min(attack, d * 0.6), 0.34) * 0.11 * v


def flute(m, d, v=1.0, breath=0.05, scoop=0.0, vib=0.007):
    f = hz(m)
    dur = d + 0.12
    soft = min(1.0, 620 / f)
    x = harmonics(f, dur, [1, 0.2 * soft ** 2, 0.07 * soft ** 2, 0.025 * soft ** 2], vib=vib, scoop=scoop)
    air = bp(noise(dur), f * 0.9, min(f * 2.4, 7000)) * breath * 3.0
    chiff = bp(noise(dur), f * 1.5, min(f * 3, 4000)) * np.exp(-tl(dur) / 0.03) * breath * 4
    e = env(len(x), 0.055, 0.14)
    return lp((x + air) * e + chiff * e, 5200) * 0.26 * v


def shakuhachi(m, d, v=1.0):
    x = flute(m, d, v, breath=0.16, scoop=0.045, vib=0.012)
    t = tl(len(x) / SR)
    return x * (1 + 0.14 * np.sin(2 * np.pi * 4.4 * t) * np.clip(t / 0.4, 0, 1))[:len(x)]


def pluck(m, d, decay=0.996, bright=3600, pos=0.18, v=1.0, seed=None):
    """Karplus-Strong, retuned by resampling so it is exactly in key."""
    f = hz(m)
    period = SR / f
    nd = max(2, int(round(period - 0.5)))
    ratio = (nd + 0.5) / period
    n = int(sec(d) / ratio) + nd + 8
    exc = np.zeros(n)
    burst = rng.uniform(-1, 1, nd)
    burst = lp(burst, min(bright, 8000), 1)
    pk = max(1, int(nd * pos))
    burst = burst - np.roll(burst, pk)
    burst -= burst.mean()
    exc[:nd] = burst
    a = np.zeros(nd + 2)
    a[0] = 1
    a[nd] = -0.5 * decay
    a[nd + 1] = -0.5 * decay
    y = signal.lfilter([1.0], a, exc)
    idx = np.arange(sec(d)) / ratio
    y = np.interp(idx, np.arange(len(y)), y)
    y = y / (np.abs(y).max() + 1e-9)
    out = lp(y, bright)
    if d > 0.4:
        # a string loses its top first: let it go soon after the pluck
        k = np.exp(-np.arange(len(y)) / (0.13 * SR))
        out = out * k + lp(y, min(1500, bright), 3) * (1 - k)
    return out * env(len(y), 0.002, min(0.08, d * 0.3)) * 0.34 * v


def guitar(m, d, v=1.0, drive=3.2):
    x = pluck(m, d + 0.08, decay=0.9985, bright=3000, pos=0.22) / 0.34
    x += 0.5 * pluck(m + 0.04, d + 0.08, decay=0.998, bright=2600, pos=0.3) / 0.34
    x = np.tanh(x * drive) / np.tanh(drive)
    x = lp(hp(x, 110), 1850, 4)
    return x * env(len(x), 0.006, 0.08) * 0.2 * v


def bass(m, d, v=1.0):
    f = hz(m)
    x = harmonics(f, d + 0.05, [1, 0.42, 0.18, 0.07])
    x = np.tanh(x * 1.3)
    t = tl(d + 0.05)
    return hp(lp(x, 700), 45) * np.exp(-t * 1.8) * env(len(x), 0.008, 0.05) * 0.3 * v


def brass(m, d, v=1.0, attack=0.05):
    f = hz(m)
    dur = d + 0.12
    t = tl(dur)
    x = np.zeros(len(t))
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.004 * np.clip((t - 0.2) / 0.3, 0, 1) * np.sin(2 * np.pi * 5 * t))) / SR
    for k in range(1, 12):
        if k * f > 6000:
            break
        rise = 1 - np.exp(-t / (attack * (0.4 + 0.22 * k)))
        x += (1 / k ** 1.05) * np.sin(k * ph) * rise
    return lp(x, 1900, 4) * env(len(x), 0.02, 0.12) * 0.165 * v


def tuba(m, d, v=1.0):
    f = hz(m)
    x = harmonics(f, d + 0.06, [1, 0.6, 0.3, 0.14, 0.06])
    return hp(lp(x, 620), 45) * env(len(x), 0.035, 0.08) * 0.27 * v


def xylo(m, d=0.4, v=1.0):
    f = hz(m)
    t = tl(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 11)
    for r, a, k in ((3.93, 0.22, 26), (9.2, 0.05, 60)):
        if f * r < 7000:
            x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k)
    return x * env(len(t), 0.002, 0.05) * 0.3 * v


def toy(m, d=0.9, v=1.0):
    f = hz(m)
    t = tl(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.6)
    if f * 2.76 < 6000:
        x += 0.16 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 11)
    x += 0.07 * np.sin(2 * np.pi * f * 2.002 * t) * np.exp(-t * 7)
    x += bp(noise(d), 300, 1800) * np.exp(-t * 140) * 0.18
    return lp(x, 4500) * env(len(t), 0.002, 0.1) * 0.3 * v


def choir(m, d, v=1.0, attack=0.28):
    f = hz(m)
    dur = d + 0.4
    out = np.zeros(sec(dur))
    forms = ((650, 120, 1.0), (1050, 160, 0.52), (2500, 420, 0.025))
    for j, dt in enumerate((-0.004, 0.0, 0.0045)):
        amps = []
        for k in range(1, 30):
            fk = k * f
            g = sum(a / (1 + ((fk - fc) / bw) ** 2) for fc, bw, a in forms)
            amps.append((g + 0.18 / k) / k ** 0.35 if fk < 4200 else 0)
        out += harmonics(f, dur, amps, vib=0.007, vib_rate=4.7 + j * 0.45, detune=dt, phase=j * 2.0)
    return lp(out, 2000, 3) * env(len(out), min(attack, d * 0.7), 0.4) * 0.052 * v


def koto(m, d=1.6, v=1.0):
    x = pluck(m, d, decay=0.9975, bright=4200, pos=0.12)
    t = tl(len(x) / SR)[:len(x)]
    return x * np.exp(-t * 0.8) * v * 1.05


def shamisen(m, d=0.7, v=1.0):
    x = pluck(m, d, decay=0.993, bright=3800, pos=0.09) / 0.34
    x = np.tanh(x * 2.2) * 0.8
    thump = bp(noise(len(x) / SR), 200, 1400)[:len(x)] * np.exp(-tl(len(x) / SR)[:len(x)] * 70) * 0.35
    return lp(x + thump, 3600, 3) * env(len(x), 0.002, 0.1) * 0.24 * v


def kick(v=1.0):
    t = tl(0.28)
    f = 48 + 90 * np.exp(-t * 32)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    x += lp(noise(0.28), 1500) * np.exp(-t * 160) * 0.2
    return x * env(len(t), 0.002, 0.04) * 0.55 * v


def snare(v=1.0):
    t = tl(0.2)
    x = bp(noise(0.2), 350, 3800) * np.exp(-t * 26) * 0.7 + np.sin(2 * np.pi * 185 * t) * np.exp(-t * 30) * 0.5
    return x * env(len(t), 0.002, 0.04) * 0.3 * v


def hat(v=1.0):
    t = tl(0.06)
    return bp(noise(0.06), 5000, 9000) * np.exp(-t * 80) * env(len(t), 0.002, 0.02) * 0.045 * v


def taiko(v=1.0, f=78, d=0.9):
    t = tl(d)
    fr = f * (1 + 0.45 * np.exp(-t * 26))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    x = np.sin(ph) * np.exp(-t * 5.5) + 0.34 * np.sin(1.59 * ph + 1) * np.exp(-t * 9) + 0.16 * np.sin(2.3 * ph) * np.exp(-t * 13)
    x += lp(noise(d), 900) * np.exp(-t * 55) * 0.55
    return hp(x, 42) * env(len(t), 0.002, 0.12) * 0.5 * v


def timpani(m, v=1.0, d=1.4):
    f = hz(m)
    t = tl(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 3) + 0.4 * np.sin(2 * np.pi * f * 1.504 * t) * np.exp(-t * 5) + 0.2 * np.sin(2 * np.pi * f * 1.99 * t) * np.exp(-t * 7)
    x += lp(noise(d), 600) * np.exp(-t * 40) * 0.5
    return x * env(len(t), 0.003, 0.2) * 0.34 * v


def clack(v=1.0, f=980):
    """kabuki clappers: two blocks of hard wood"""
    t = tl(0.14)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 75) + 0.6 * np.sin(2 * np.pi * f * 1.47 * t + 1) * np.exp(-t * 95) + 0.3 * np.sin(2 * np.pi * f * 0.52 * t) * np.exp(-t * 60)
    x += bp(noise(0.14), 600, 2200) * np.exp(-t * 220) * 0.9
    return x * env(len(t), 0.001, 0.03) * 0.28 * v


# ------------------------------------------------------------------ the score
# (beat, length in beats, midi) for each of the eight bars of the theme
THEME = [
    [(0, 1, 62), (1, 1, 65), (2, 2, 69)],
    [(0, 1.5, 70), (1.5, 0.5, 69), (2, 1, 67), (3, 1, 65)],
    [(0, 2, 69), (2, 1, 72), (3, 1, 69)],
    [(0, 2, 67), (2, 2, 64)],
    [(0, 1, 62), (1, 1, 65), (2, 1, 69), (3, 1, 74)],
    [(0, 1, 72), (1, 1, 70), (2, 2, 69)],
    [(0, 1, 67), (1, 1, 70), (2, 1, 69), (3, 1, 67)],
    [(0, 2, 65), (2, 2, 64)],
]
CHORDS = [(50, 53, 57), (46, 50, 53), (41, 45, 48), (48, 52, 55), (50, 53, 57), (46, 50, 53), (43, 46, 50), (45, 49, 52)]
BEAT = 12  # frames
BAR = 48


def bar_of(frame):
    return int(frame // BAR)


def chord_at(frame):
    return CHORDS[(bar_of(frame) - 1) % 8]


def melody_between(a, b):
    """theme notes sounding in [a, b): (frame, length in frames, midi); a note already sounding at a starts there"""
    out = []
    for bar in range(max(1, bar_of(a)), bar_of(b - 1) + 1):
        for beat, length, m in THEME[(bar - 1) % 8]:
            s = bar * BAR + beat * BEAT
            e = s + length * BEAT
            if e <= a or s >= b:
                continue
            if s < a:
                s = a
            if e - s >= 2:
                out.append((s, min(e, b) - s, m))
    if not out or out[0][0] > a + 0.5:
        # the picture just changed between two notes: strike the chord's top note
        out.insert(0, (a, max(3, (out[0][0] - a) if out else b - a), chord_at(a)[2] + 12))
    return out


def beats_between(a, b, step=1.0, offset=0.0):
    f = np.ceil((a - offset * BEAT) / (step * BEAT)) * step * BEAT + offset * BEAT
    while f < b:
        yield float(f)
        f += step * BEAT


def chords_between(a, b):
    f = a
    while f < b:
        e = min(b, (bar_of(f) + 1) * BAR)
        yield f, e - f, chord_at(f)
        f = e


def fs(frames):
    return frames / FPS


def arrange(bus, style, a, b, v=1.0, sting=None):
    """one stretch of film, in one hand. The first instant of it is always struck, so the change is heard on its frame."""
    sting = sting or bus
    mel = melody_between(a, b)
    ch = list(chords_between(a, b))
    beat_no = lambda f: int(round(f / BEAT)) % 4
    if style == 'paint':
        for f, d, c in ch:
            for k, m in enumerate(c):
                bus.put(strings(m + 12, fs(d), 0.62 * v, attack=0.12), f, pan=(-0.45, 0.05, 0.4)[k], rev=0.34)
            bus.put(strings(c[0], fs(d), 0.5 * v, bright=900), f, pan=0.1, rev=0.2)
        for f in beats_between(a, b, 0.5):
            c = chord_at(f)
            seq = (c[0] + 12, c[2] + 12, c[1] + 24, c[2] + 12)
            bus.put(piano(seq[int(f // 6) % 4], 0.3, 0.5 * v), f, pan=-0.22, rev=0.26)
        for f, d, m in mel:
            bus.put(flute(m + 12 if m <= 69 else m, fs(d) * 0.96, 0.72 * v), f, pan=0.2, rev=0.34)
        sting.put(piano(chord_at(a)[0], 1.0, 1.1 * v), a, pan=-0.1, rev=0.3)
        sting.put(piano(chord_at(a)[0] + 24, 0.8, 1.0 * v), a, pan=0.1, rev=0.3)
        sting.put(piano(chord_at(a)[2] + 12, 0.8, 0.9 * v), a, pan=0.0, rev=0.3)
    elif style == 'saku':
        for f in beats_between(a, b, 1):
            if beat_no(f) in (0, 2):
                bus.put(kick(0.9 * v), f, rev=0.06)
            else:
                bus.put(snare(0.85 * v), f, pan=0.08, rev=0.16)
        for f in beats_between(a, b, 0.5):
            bus.put(hat(0.8 * v), f, pan=0.34, rev=0.05)
            bus.put(bass(chord_at(f)[0] - 12 if chord_at(f)[0] > 45 else chord_at(f)[0], 0.22, 0.7 * v), f, rev=0.03)
        for f, d, c in ch:
            for k, m in enumerate((c[0], c[0] + 7, c[0] + 12)):
                bus.put(guitar(m, min(fs(d), 1.7), 0.5 * v, 1.9), f, pan=-0.45 + 0.08 * k, rev=0.14)
        for f, d, m in mel:
            bus.put(guitar(m, fs(d), 0.92 * v), f, pan=0.3, rev=0.24)
            bus.put(brass(m - 12, min(fs(d), 0.5), 0.34 * v), f, pan=-0.05, rev=0.2)
        for m in chord_at(a):
            sting.put(brass(m + 12, 0.34, 0.8 * v, 0.018), a, pan=0.1, rev=0.26)
        sting.put(kick(1.0 * v), a)
        sting.put(snare(0.65 * v), a, rev=0.16)
    elif style == 'ink':
        for f in beats_between(a, b, 4):
            bus.put(taiko(0.8 * v), f, rev=0.28)
        for f in beats_between(a, b, 4, 2.5):
            bus.put(taiko(0.42 * v, 104, 0.5), f, pan=0.25, rev=0.28)
        for f in beats_between(a, b, 1, 0.5):
            c = chord_at(f)
            bus.put(shamisen(c[int(f // 12) % 3] + 12, 0.5, 0.62 * v), f, pan=-0.35, rev=0.2)
        for f, d, m in mel:
            bus.put(shakuhachi(m, fs(d) * 0.98, 1.0 * v), f, pan=0.18, rev=0.42)
        sting.put(taiko(1.0 * v), a, rev=0.3)
        sting.put(shamisen(chord_at(a)[0] + 12, 0.7, 1.15 * v), a, pan=-0.2)
        sting.put(shamisen(chord_at(a)[2] + 12, 0.7, 1.0 * v), a + 0.5, pan=0.0)
    elif style == 'toon':
        for f in beats_between(a, b, 1):
            c = chord_at(f)
            if beat_no(f) in (0, 2):
                bus.put(tuba((c[0] if beat_no(f) == 0 else c[2] - 12) - (12 if c[0] > 50 else 0), 0.3, 0.92 * v), f, pan=-0.1, rev=0.1)
            else:
                for m in c:
                    bus.put(pluck(m + 12, 0.22, decay=0.985, bright=2400, v=0.5 * v), f, pan=0.35, rev=0.12)
        for f, d, m in mel:
            bus.put(xylo(m + 24, 0.34, 0.66 * v), f, pan=0.05, rev=0.16)
            if d >= 18:
                bus.put(xylo(m + 24, 0.3, 0.4 * v), f + 6, pan=0.12, rev=0.16)
        sting.put(tuba(chord_at(a)[0] - 12, 0.34, 1.0 * v), a)
        sting.put(clack(0.8 * v, 760), a, rev=0.15)
        for m in chord_at(a):
            sting.put(pluck(m + 12, 0.24, decay=0.985, bright=2400, v=0.75 * v), a, pan=0.3, rev=0.14)
        for k, m in enumerate(chord_at(a)):
            sting.put(xylo(m + 24, 0.4, 0.85 * v), a + k * 0.8, pan=-0.2 + 0.2 * k)
    elif style == 'dead':
        for f, d, m in mel:
            bus.put(toy(m + 12, 1.0, 0.82 * v), f, pan=0.05, rev=0.2)
        for f, d, c in ch:
            bus.put(toy(c[0] + 12, 1.1, 0.52 * v), f, pan=-0.2, rev=0.2)
        for f in beats_between(a, b, 2, 1):
            bus.put(toy(chord_at(f)[1] + 12, 0.8, 0.3 * v), f, pan=-0.15, rev=0.2)
        sting.put(toy(chord_at(a)[0] + 12, 0.7, 1.1 * v), a, pan=0.05, rev=0.2)
        sting.put(toy(chord_at(a)[2] + 12, 0.7, 0.8 * v), a, pan=-0.1, rev=0.25)
    elif style == 'grim':
        for f, d, c in ch:
            bus.put(strings(c[0] - 12 if c[0] > 47 else c[0], fs(d), 0.95 * v, attack=0.05, bright=800), f, pan=0.15, rev=0.3)
            for k, m in enumerate(c):
                bus.put(strings(m + 12, fs(d), 0.52 * v, attack=0.05, bright=1500), f, pan=(-0.5, 0.0, 0.5)[k], rev=0.36)
                bus.put(choir(m + 12, fs(d), 0.9 * v, attack=0.12), f, pan=(0.35, -0.3, 0.1)[k], rev=0.5)
        for f in beats_between(a, b, 2):
            bus.put(timpani(chord_at(f)[0] - 12 if chord_at(f)[0] > 47 else chord_at(f)[0], 0.7 * v), f, rev=0.35)
        for f, d, m in mel:
            bus.put(brass(m - 12, fs(d), 0.72 * v, 0.07), f, pan=-0.15, rev=0.34)
        sting.put(timpani(38, 1.0 * v), a, rev=0.4)
        for m in chord_at(a):
            sting.put(brass(m + 12, 0.5, 0.75 * v, 0.02), a, pan=0.1, rev=0.4)
    elif style == 'wood':
        for f, d, m in mel:
            bus.put(koto(m, min(1.8, fs(d) + 0.6), 0.9 * v), f, pan=0.18, rev=0.3)
            if d >= 18:
                bus.put(koto(m - 5 if (m - 5) % 12 in (2, 4, 5, 7, 9, 10, 0) else m - 3, 0.5, 0.36 * v), f - 0.0 + 6, pan=0.3, rev=0.3)
        for f in beats_between(a, b, 1, 0.5):
            c = chord_at(f)
            bus.put(koto((c[0], c[2], c[1] + 12, c[2])[int(f // 12) % 4] + 12, 0.7, 0.34 * v), f, pan=-0.32, rev=0.24)
        for f in beats_between(a, b, 4):
            bus.put(taiko(0.7 * v, 70), f, rev=0.32)
        for f in beats_between(a, b, 8, 3):
            bus.put(clack(0.62 * v), f, pan=-0.2, rev=0.3)
        sting.put(taiko(0.9 * v, 70), a, rev=0.3)
        sting.put(clack(1.0 * v), a, pan=0.0, rev=0.32)
        for k, m in enumerate(chord_at(a)):
            sting.put(koto(m + 12, 1.2, 0.75 * v), a + k * 0.4, pan=-0.2 + 0.2 * k)


# the picture's own timetable: where each hand takes over (the first frame that shows it)
SECTIONS = [
    (46, 266, 'paint'), (266, 338, 'saku'), (338, 452, 'dead'), (452, 556, 'grim'), (556, 680, 'saku'),
    (680, 770, 'ink'), (770, 918, 'toon'), (918, 954, 'saku'), (954, 1105, 'wood'), (1105, 1129, 'grim'),
    (1129, 1147, 'toon'), (1147, 1161, 'ink'), (1161, 1173, 'dead'), (1173, 1185, 'paint'), (1185, 1200, 'saku'),
]
SWITCH_FRAMES = [46, 266, 338, 452, 556, 680, 770, 918, 954, 1105, 1129, 1147, 1161, 1173, 1185, 1325]

CLASHES = [  # frame, weight, name
    (264, 0.8, 'C1'), (288, 0.32, 't1'), (300, 0.32, 't2'), (312, 0.34, 't3'), (336, 0.72, 'C2'), (552, 1.45, 'C3'),
    (768, 0.92, 'C4'), (948, 1.65, 'C5'), (1104, 0.95, 'C6'), (1128, 1.0, 'C7'), (1146, 1.05, 'C8'), (1160, 1.05, 'C9'),
    (1172, 1.1, 'C10'), (1184, 1.2, 'C11'), (1272, 2.1, 'C12'),
]


# ------------------------------------------------------------------ sound effects
def steel(weight, root=74):
    """blades meeting: a short tuned ring, gone inside half a second"""
    d = 0.46
    t = tl(d)
    x = np.zeros(len(t))
    for m, a, k in ((root, 1.0, 11), (root + 7, 0.7, 13), (root + 12, 0.42, 17), (root + 15, 0.2, 22), (root - 12, 0.5, 14)):
        f = hz(m)
        x += a * np.sin(2 * np.pi * f * t + m) * np.exp(-t * (k + 2))
        x += a * 0.3 * np.sin(2 * np.pi * f * 1.006 * t) * np.exp(-t * (k + 6))
    scrape = bp(noise(d), 900, 3600) * np.exp(-t * 38) * 0.9
    return lp(x * 0.5 + scrape, 5200) * env(len(t), 0.0015, 0.12) * 0.34 * min(1.25, 0.55 + weight * 0.45)


def thump(weight, sub=False):
    d = 0.35 + 0.3 * min(weight, 2.0)
    t = tl(d)
    lo = 38 if sub else 64
    f = lo + 110 * np.exp(-t * 28)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (8.5 - 2.4 * min(weight, 2)))
    x = np.tanh(x * 1.6) * 0.8
    if not sub:
        x = hp(x, 55)
    return x * env(len(t), 0.0015, 0.12)


def body(weight):
    d = 0.22
    t = tl(d)
    x = bp(noise(d), 140, 1700) * np.exp(-t * 24) + bp(noise(d), 1500, 4200) * np.exp(-t * 70) * 0.6
    return x * env(len(t), 0.001, 0.05)


def debris(weight, d):
    """stones and grit coming down"""
    out = np.zeros(sec(d))
    for _ in range(int(26 * weight)):
        s = int(rng.uniform(0.08, d - 0.1) ** 1.3 / max(1, d ** 0.3) * SR)
        f = rng.uniform(180, 900)
        t = tl(0.06)
        g = (bp(noise(0.06), f, f * 2.2) * 0.8 + np.sin(2 * np.pi * f * 0.7 * t) * 0.4) * np.exp(-t * 80) * rng.uniform(0.2, 1)
        if s + len(g) < len(out):
            out[s:s + len(g)] += g * np.exp(-s / SR * 1.2)
    return out * 0.2


def gust(d, lo=180, hi=900, peak=0.2):
    t = tl(d)
    x = bp(noise(d), lo, hi)
    e = np.minimum(1, t / (d * peak + 1e-6)) * np.clip((d - t) / (d * (1 - peak) + 1e-6), 0, 1) ** 1.6
    return x * e


def whoosh(d=0.34, up=True):
    n = sec(d)
    x = noise(d)
    t = tl(d)
    bands = [bp(x, 200, 500), bp(x, 450, 1100), bp(x, 900, 2200)]
    u = t / d
    centre = u * 2.0 if up else 2.0 - u * 2.0
    out = sum(b * np.clip(1 - np.abs(centre - i), 0, 1) for i, b in enumerate(bands))
    return out * np.sin(np.pi * np.clip(u, 0, 1)) ** 1.5 * env(n, 0.01, 0.04) * 0.5


def thud(v=1.0, f=90):
    t = tl(0.2)
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 0.5 * np.exp(-t * 40))) / SR) * np.exp(-t * 26) + lp(noise(0.2), 700) * np.exp(-t * 45) * 0.6
    return hp(x, 55) * env(len(t), 0.002, 0.04) * 0.35 * v


def glide(m0, m1, d, v=1.0, harm=(1, 0.18, 0.05)):
    t = tl(d)
    u = np.clip(t / d, 0, 1)
    f = hz(m0) * (hz(m1) / hz(m0)) ** (u * u * (3 - 2 * u))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(a * np.sin(k * ph) for k, a in enumerate(harm, 1))
    return x * env(len(t), 0.012, d * 0.35) * 0.25 * v


def boing(v=1.0):
    """the rubber blade: a jaw-harp wobble on D"""
    d = 0.9
    t = tl(d)
    f = hz(50) * (1 + 0.3 * np.exp(-t * 3.2) * np.sin(2 * np.pi * 10.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    return lp(x, 1500) * np.exp(-t * 3.2) * env(len(t), 0.006, 0.2) * 0.3 * v


def pop(v=1.0):
    t = tl(0.13)
    f = 260 + 900 * np.clip(t / 0.045, 0, 1)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 34) + bp(noise(0.13), 400, 2000) * np.exp(-t * 130) * 0.5
    return x * env(len(t), 0.001, 0.03) * 0.5 * v


def chime(m, d=1.2, v=1.0):
    t = tl(d)
    f = hz(m)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 4.2) + (0.07 if f < 900 else 0.0) * np.sin(2 * np.pi * f * 2.001 * t) * np.exp(-t * 11)
    return lp(x, 4500) * env(len(t), 0.006, 0.2) * 0.2 * v


def eye_open(bus, frame, notes, pan=0.0, v=1.0):
    """an eye opening: lashes parting, then a small clear tone"""
    for i in range(7):
        bus.put(bp(noise(0.016), 1400, 3600) * env(sec(0.016), 0.002, 0.01) * 0.045 * v, frame + i * 1.1 - 4, pan=pan + (i - 3) * 0.04, rev=0.3)
    for i, m in enumerate(notes):
        bus.put(chime(m, 1.4, 0.82 * v), frame + 2 + i * 2.2, pan=pan + (i - 1) * 0.12, rev=0.55)
    bus.put(lp(thud(0.5 * v, 70), 300), frame + 2, pan=pan, rev=0.4)


def clash(bus, frame, w, name):
    hero = w >= 1.4
    k = min(1.0, 0.35 + w * 0.45)
    bus.put(steel(w, 74 if name not in ('t2', 'C7', 'C9') else 77 if name != 'C9' else 69), frame, pan=0.05, gain=0.95 * k, rev=0.16 if not hero else 0.3)
    bus.put(body(w), frame, pan=-0.05, gain=0.42 * k, rev=0.2)
    bus.put(thump(w), frame, gain=0.62 * k, rev=0.08)
    if hero:
        bus.put(thump(w, sub=True), frame, gain=0.55, rev=0.05)
        bus.put(taiko(1.0, 58, 1.6), frame, gain=0.8, rev=0.45)
        bus.put(debris(1.6 if w < 2 else 3.0, 2.4), frame + 3, pan=0.15, gain=0.7, rev=0.3)
        bus.put(gust(2.6, 150, 750, 0.1), frame + 2, pan=-0.2, gain=0.2, rev=0.35)
        # the low chord of the key blooms under the impact
        for i, m in enumerate((38, 45, 50)):
            bus.put(strings(m, 1.5, 0.8, attack=0.02, bright=700), frame, pan=(i - 1) * 0.3, rev=0.5)
    elif w > 0.8:
        bus.put(debris(0.7, 1.2), frame + 3, pan=0.1, gain=0.55, rev=0.25)
        bus.put(gust(1.1, 180, 900, 0.12), frame + 1, pan=-0.15, gain=0.12, rev=0.25)
    elif w > 0.5:
        bus.put(gust(0.7, 200, 900, 0.15), frame + 1, pan=0.2, gain=0.09, rev=0.25)


def effects(bus):
    for f, w, name in CLASHES:
        clash(bus, f, w, name)
    # --- the opening
    bus.put(gust(2.4, 150, 520, 0.5), 0, gain=0.08, rev=0.4)
    eye_open(bus, 36, (74, 81, 86), 0.0)
    bus.put(whoosh(0.9, False), 72, pan=-0.3, gain=0.2, rev=0.35)
    bus.put(gust(3.0, 160, 640, 0.4), 80, pan=0.3, gain=0.06, rev=0.4)
    # the yawn
    for f, m, d in ((164, 69, 0.42), (174, 65, 0.3), (181, 62, 0.55)):
        bus.put(flute(m, d, 0.7, breath=0.1, scoop=0.02), f, pan=0.35, rev=0.35)
    # a thumb eases the blade free
    bus.put(clack(0.45, 620), 203, pan=-0.3, rev=0.2)
    bus.put(chime(81, 0.45, 0.55), 204, pan=-0.2, rev=0.25)
    # the crouch and the charge
    bus.put(gust(1.0, 140, 500, 0.75), 218, pan=-0.35, gain=0.14, rev=0.2)
    bus.put(whoosh(0.5, True), 242, pan=-0.45, gain=0.55)
    for i, f in enumerate(range(244, 262, 4)):
        bus.put(thud(0.55 + i * 0.07), f, pan=-0.45 + i * 0.1, rev=0.15)
    bus.put(whoosh(0.26, True), 259, gain=0.6)
    for f, p in ((283, -0.2), (295, 0.25), (307, -0.25), (321, 0.1), (326, -0.3), (331, -0.15)):
        bus.put(whoosh(0.22, f % 2 == 0), f, pan=p, gain=0.38)
    # the swing that misses, and what it hits instead
    bus.put(whoosh(0.36, True), 385, pan=0.1, gain=0.8)
    bus.put(clack(0.7, 520), 396, pan=0.55, rev=0.3)
    bus.put(gust(1.0, 500, 1900, 0.15), 396, pan=0.55, gain=0.13, rev=0.3)
    bus.put(thud(1.0, 66), 414, pan=0.6, rev=0.35)
    bus.put(debris(0.6, 0.9), 414, pan=0.6, gain=0.5)
    for f, m in ((394, 67), (401, 62)):
        bus.put(flute(m, 0.28, 0.55, breath=0.1), f, pan=0.4, rev=0.3)
    # the eyes that mean it
    bus.put(clack(0.55, 500), 444, pan=0.2, rev=0.35)
    eye_open(bus, 444, (62, 69), 0.25, 0.9)
    bus.put(timpani(38, 1.1, 2.0), 452, rev=0.5)
    # the raise
    bus.put(gust(2.2, 110, 520, 0.9), 494, gain=0.16, rev=0.4)
    for m in (50, 57, 62):
        s = strings(m, fs(48), 0.6, attack=1.7, bright=1200)
        bus.put(s, 496, pan=(m - 57) * 0.05, rev=0.4)
    # after the first great clash
    bus.put(whoosh(0.8, False), 573, pan=-0.2, gain=0.4, rev=0.4)
    bus.put(gust(3.2, 120, 480, 0.25), 576, gain=0.15, rev=0.45)
    for f in (566, 572, 579, 588):
        bus.put(thud(0.5, 78), f, pan=-0.45, rev=0.2)
    bus.put(thud(0.8, 70), 642, pan=-0.3, rev=0.25)
    bus.put(gust(1.6, 140, 460, 0.4), 640, pan=-0.2, gain=0.09, rev=0.35)
    # ink floods out of the eye
    eye_open(bus, 679, (74, 77, 81), -0.15)
    bus.put(gust(1.0, 120, 700, 0.35), 684, gain=0.3, rev=0.4)
    for f, p in ((720, -0.45), (732, 0.45), (741, -0.4), (750, 0.4)):
        bus.put(thud(0.9, 105), f, pan=p, rev=0.15)
        bus.put(bp(noise(0.12), 500, 2600) * np.exp(-tl(0.12) * 40) * 0.16, f, pan=p, rev=0.15)
    for f, p in ((732, 0.3), (741, -0.3), (750, 0.2), (757, -0.1)):
        bus.put(steel(0.2, 77), f + 1, pan=p, gain=0.3)
    # thrown, and hanging
    bus.put(whoosh(0.7, True), 779, pan=-0.3, gain=0.55, rev=0.3)
    for i, m in enumerate((62, 65, 69, 74, 77, 81)):
        bus.put(xylo(m, 0.32, 0.52), 784 + i * 2.6, pan=-0.35 + i * 0.08, rev=0.25)
    bus.put(xylo(86, 0.4, 0.5), 806, pan=-0.25)
    bus.put(glide(74, 50, 0.16, 0.7), 816, pan=-0.2)
    bus.put(thud(0.8, 100), 819, pan=-0.3)
    bus.put(whoosh(0.2, True), 820, pan=-0.2, gain=0.5)
    bus.put(boing(1.0), 825, pan=0.0, rev=0.2)
    bus.put(boing(0.5), 840, pan=-0.15, rev=0.2)
    bus.put(xylo(69, 0.3, 0.45), 846, pan=-0.25)
    bus.put(xylo(65, 0.3, 0.45), 854, pan=-0.25)
    # eyes on stalks
    bus.put(glide(62, 50, 0.1, 0.7), 865, pan=0.0)
    bus.put(pop(1.0), 871, pan=-0.12)
    bus.put(pop(0.85), 872, pan=0.14)
    for i, m in enumerate((74, 77, 81, 86)):
        bus.put(xylo(m, 0.34, 0.55), 872 + i * 1.2, pan=-0.2 + 0.12 * i)
    bus.put(glide(81, 57, 0.18, 0.55), 886, rev=0.2)
    bus.put(pop(0.6), 891, pan=0.0)
    eye_open(bus, 914, (74, 81, 86), -0.1)
    bus.put(whoosh(0.55, True), 934, pan=-0.45, gain=0.7, rev=0.2)
    for f in (937, 941):
        bus.put(thud(0.7), f, pan=-0.3)
    # the second great clash: stone leaves the gate, clappers for the poses
    bus.put(debris(1.0, 1.0), 968, pan=0.15, gain=0.8, rev=0.35)
    bus.put(thud(1.3, 56), 992, pan=0.15, rev=0.45)
    bus.put(debris(1.0, 1.4), 993, pan=0.2, gain=0.8, rev=0.35)
    for f in (979, 982, 984):
        bus.put(clack(0.8 if f < 984 else 1.15), f, pan=0.0, rev=0.35)
    for f, p in ((1051, -0.3), (1071, 0.3)):
        bus.put(clack(1.1), f, pan=p, rev=0.35)
        bus.put(taiko(0.8, 66), f, pan=p, rev=0.35)
    bus.put(gust(0.55, 140, 560, 0.85), 1090, gain=0.22, rev=0.2)
    for f, p in ((1099, -0.2), (1123, -0.35), (1141, 0.2), (1156, -0.1), (1168, 0.2), (1180, -0.2), (1194, 0.0)):
        bus.put(whoosh(0.2, True), f, pan=p, gain=0.45)
    # both open at once
    eye_open(bus, 1216, (74, 81), -0.6, 0.95)
    eye_open(bus, 1216, (77, 86), 0.6, 0.95)
    bus.put(gust(1.9, 90, 360, 0.92), 1226, gain=0.22, rev=0.3)
    bus.put(whoosh(0.8, True), 1252, pan=-0.5, gain=0.55, rev=0.2)
    bus.put(whoosh(0.8, True), 1253, pan=0.5, gain=0.55, rev=0.2)
    # the frame breaks: glass that sings in the key, never shrieks
    for i, m in enumerate((86, 81, 77, 74, 81, 86, 89, 74, 69, 81, 77, 62)):
        bus.put(chime(m, 1.3, 0.62), 1274 + i * 2.3, pan=((i * 5) % 11 - 5) / 7, rev=0.6)
    for i in range(14):
        bus.put(bp(noise(0.09), 700, 2600) * np.exp(-tl(0.09) * 50) * 0.12, 1273 + i * i * 0.2 + rng.uniform(0, 2), pan=rng.uniform(-0.7, 0.7), rev=0.4)
    bus.put(whoosh(1.1, False), 1300, gain=0.45, rev=0.45)
    for i, m in enumerate((81, 77, 74, 69, 74, 62)):
        bus.put(chime(m, 1.2, 0.34), 1302 + i * 3.4, pan=((i * 3) % 7 - 3) / 4, rev=0.6)
    # the quiet after
    bus.put(gust(3.8, 140, 460, 0.35), 1326, gain=0.1, rev=0.45)
    bus.put(bp(noise(0.55), 700, 2400) * env(sec(0.55), 0.18, 0.2) * 0.05, 1345, pan=-0.35, rev=0.3)
    bus.put(clack(0.8, 640), 1362, pan=-0.35, rev=0.4)
    bus.put(bp(noise(0.05), 900, 3600) * np.exp(-tl(0.05) * 90) * 0.3, 1370, pan=0.35, rev=0.35)
    bus.put(gust(0.7, 300, 1100, 0.2), 1372, pan=0.35, gain=0.07, rev=0.3)
    bus.put(toy(81, 0.8, 0.5), 1384, pan=0.35, rev=0.35)
    bus.put(thud(0.35, 130), 1400, pan=0.35)
    bus.put(thud(0.3, 140), 1404, pan=0.35)


# ------------------------------------------------------------------ the whole thing
def music(bus, stings):
    # before the eye opens there is only a breath
    bus.put(shakuhachi(57, 1.15, 0.34), 3, pan=-0.2, rev=0.6)
    for a, b, style in SECTIONS:
        sub, st = Bus(), Bus()
        arrange(sub, style, a, b - 2.5, sting=st)
        gate(bus, sub, a, b)
        gate(stings, st, a, b)
    # both eyes: two hands at once, held back
    for style, pan in (('saku', -1), ('grim', 1)):
        sub = Bus()
        c = chord_at(1200)
        if style == 'saku':
            bus_notes = [(guitar(c[0] + 12, 1.6, 0.55), 1200), (guitar(c[2] + 12, 1.6, 0.4), 1200), (brass(c[0], 0.5, 0.5), 1200)]
        else:
            bus_notes = [(choir(m + 12, 1.9, 0.8, 0.7), 1200) for m in c]
        for x, f in bus_notes:
            sub.put(x, f, pan=pan * 0.45, rev=0.45)
        gate(bus, sub, 1200, 1248, fade=0.4)
    # the last rush: painting and print together, climbing
    for style, v in (('paint', 0.8), ('wood', 0.9)):
        sub = Bus()
        arrange(sub, style, 1248, 1270, v)
        gate(bus, sub, 1248, 1270, fade=0.06)
    # everything at once, one great D minor
    big = Bus()
    for m, p in ((38, 0.0), (50, -0.2), (57, 0.2), (62, -0.45), (65, 0.45), (69, 0.0), (74, 0.25)):
        big.put(strings(m, 2.0, 0.9, attack=0.03, bright=1500), 1272, pan=p, rev=0.45)
    for m, p in ((62, -0.35), (65, 0.35), (69, -0.1), (57, 0.15)):
        big.put(choir(m, 2.1, 1.1, 0.08), 1272, pan=p, rev=0.55)
    for m in (50, 57, 62):
        big.put(brass(m, 1.5, 0.8, 0.04), 1272, pan=(m - 56) * 0.05, rev=0.4)
    big.put(timpani(38, 1.2, 2.4), 1272, rev=0.5)
    big.put(taiko(1.0, 62, 1.5), 1278, rev=0.5)
    big.put(taiko(0.7, 62, 1.5), 1296, rev=0.5)
    for m, p in ((62, -0.3), (69, 0.1), (57, 0.35)):
        big.put(koto(m, 2.0, 0.8), 1272 + (m - 62) * 0.15, pan=p, rev=0.4)
    big.put(guitar(62, 1.8, 0.55), 1272, pan=-0.4, rev=0.3)
    big.put(guitar(69, 1.8, 0.45), 1272, pan=0.4, rev=0.3)
    gate(bus, big, 1272, 1325, fade=0.45)
    # the coda, in the painted hand, coming home to D major
    sub = Bus()
    for m, p in ((43, 0.1), (55, -0.4), (58, 0.4), (62, 0.0)):
        sub.put(strings(m, 2.0, 0.6, attack=0.5), 1325, pan=p, rev=0.45)
    for f, m, d in ((1332, 69, 0.9), (1356, 70, 0.45), (1368, 69, 0.9)):
        sub.put(flute(m + 12 if m < 66 else m, d, 0.66), f, pan=0.2, rev=0.45)
    for i, f in enumerate(range(1325, 1366, 12)):
        sub.put(piano((43, 55, 58, 62)[i % 4], 0.8, 0.6), f, pan=-0.2, rev=0.35)
    for m, p in ((45, 0.1), (57, -0.4), (61, 0.4), (64, 0.0)):
        sub.put(strings(m, 0.55, 0.55, attack=0.12), 1368, pan=p, rev=0.4)
    for m, p in ((38, 0.0), (50, -0.3), (57, 0.3), (62, -0.45), (66, 0.45), (69, 0.1)):
        sub.put(strings(m, 2.6, 0.58, attack=0.3, bright=1300), 1380, pan=p, rev=0.5)
    for i, m in enumerate((50, 57, 62, 66, 69, 74)):
        sub.put(piano(m, 2.0, 0.72), 1380 + i * 3, pan=-0.3 + i * 0.12, rev=0.45)
    sub.put(flute(74, 1.9, 0.62), 1394, pan=0.2, rev=0.5)
    sub.put(chime(86, 1.6, 0.4), 1416, pan=0.1, rev=0.6)
    sub.put(piano(chord_at(46)[0], 1.0, 0.9), 1325, pan=-0.1, rev=0.35)
    gate(bus, sub, 1325, 1440, fade=0.3)


def gate(bus, sub, a, b, fade=0.045):
    """cut a stretch of music to its frames: it starts exactly on a, and is gone just after b"""
    i0, i1 = at(a), at(b)
    n = len(bus.dry)
    g = np.zeros(n)
    g[i0:i1] = 1
    nf = sec(fade)
    tail = 0.5 + 0.5 * np.cos(np.pi * np.linspace(0, 1, nf))
    g[i1:i1 + nf] = tail[:max(0, min(nf, n - i1))]
    bus.dry += sub.dry * g[:, None]
    bus.send += sub.send * g[:, None]


def reverb(send, rt=1.5, seed=3):
    r = np.random.default_rng(seed)
    n = sec(rt * 1.1)
    t = np.arange(n) / SR
    out = np.zeros((len(send), 2))
    for ch in range(2):
        ir = r.standard_normal(n) * np.exp(-t * 6.9 / rt)
        ir = lp(hp(ir, 220), 3400)
        ir[:sec(0.018)] = 0
        for k in range(7):
            j = sec(0.007 + 0.006 * k + r.uniform(0, 0.004))
            ir[j] += (0.9 ** k) * (1 if k % 2 else -1) * 2.0
        ir /= np.sqrt((ir ** 2).sum())
        out[:, ch] = signal.fftconvolve(send[:, ch], ir)[:len(send)]
    return out


def automate(points, n):
    """piecewise linear gain in dB over frames"""
    f = np.array([p[0] for p in points], float) * SR / FPS
    g = np.array([p[1] for p in points], float)
    return 10 ** (np.interp(np.arange(n), f, g) / 20)


def kweight(x):
    x = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], x, axis=0)
    return signal.lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], x, axis=0)


def lufs(x):
    k = kweight(x)
    blk, hop = sec(0.4), sec(0.1)
    p = np.array([(k[i:i + blk] ** 2).mean(0).sum() for i in range(0, len(k) - blk, hop)])
    l = -0.691 + 10 * np.log10(p + 1e-12)
    p = p[l > -70]
    rel = -0.691 + 10 * np.log10(p.mean()) - 10
    p = p[-0.691 + 10 * np.log10(p) > rel]
    return -0.691 + 10 * np.log10(p.mean())


def limiter(x, ceiling, look=0.004, release=0.09):
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    up = signal.resample_poly(x, 4, 1, axis=0)
    pk = np.abs(up).max(1).reshape(-1, 4).max(1)[:len(x)]
    need = np.minimum(1.0, ceiling / (pk + 1e-9))
    w = sec(look) * 2 + 1
    g = minimum_filter1d(need, w)
    # smooth release
    a = np.exp(-1 / (release * SR))
    out = np.empty_like(g)
    cur = 1.0
    gl = g.tolist()
    for i, v in enumerate(gl):
        cur = v if v < cur else v + (cur - v) * a
        out[i] = cur
    out = uniform_filter1d(out, sec(look))
    out = np.minimum(out, need)
    return x * out[:, None], out


def write_wav(path, x):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    d = rng.uniform(-0.5, 0.5, x.shape) + rng.uniform(-0.5, 0.5, x.shape)
    ints = np.clip(np.round(x * 8388607 + d), -8388608, 8388607).astype('<i4')
    raw = ints.reshape(-1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(3)
        w.setframerate(SR)
        w.writeframes(raw)


def main():
    mus, fx, sting = Bus(), Bus(), Bus()
    music(mus, sting)
    effects(fx)
    n = len(mus.dry)
    m = mus.dry + reverb(mus.send, 1.6, 3) * 0.9
    s = fx.dry + reverb(fx.send, 1.4, 11) * 0.9
    st = sting.dry + reverb(sting.send, 1.5, 5) * 0.7

    # even out the hands: every stretch of music sits at the same loudness
    gains = np.ones(n)
    for a, b, style in SECTIONS:
        i0, i1 = at(a), at(b)
        k = kweight(m[i0:i1])
        l = -0.691 + 10 * np.log10((k ** 2).mean(0).sum() + 1e-12)
        target = {'paint': -22.5, 'saku': -20.5, 'ink': -21.5, 'toon': -21.5, 'dead': -24.5, 'grim': -20.5, 'wood': -21.5}[style]
        gains[i0:i1] = 10 ** (np.clip(target - l, -9, 9) / 20)
    from scipy.ndimage import uniform_filter1d
    gains = uniform_filter1d(gains, sec(0.012))
    m = m * gains[:, None]
    st = st * gains[:, None]

    # the shape of the minute: quiet breaths before the eyes and the great blows
    shape = [
        (0, -3), (30, -9), (36, -14), (45, -14), (46, -3), (72, -1), (150, -1), (166, -6), (190, -4), (200, -10), (214, -9), (216, -3),
        (240, 0), (434, -1), (438, -13), (451, -13), (452, 0),
        (492, -5), (540, -1), (545, -26), (551.5, -30), (552, -2), (556, -3), (575, -2),
        (648, -4), (668, -16), (679, -16), (680, -3), (700, 0),
        (866, -2), (869, -15), (880, -9), (894, -6), (900, -10), (912, -15), (917, -14), (918, -1),
        (941, -1), (944, -24), (947.5, -26), (948, -3), (975, -2), (1088, -2), (1094, -8), (1104, -1),
        (1199, 0), (1200, -6), (1210, -16), (1247, -14), (1248, -6), (1262, -2), (1265, -24), (1271.5, -30), (1272, 0),
        (1300, -2), (1324, -5), (1328, -11), (1376, -11), (1384, -10), (1440, -11),
    ]
    auto = automate(shape, n)
    m = m * auto[:, None]
    st = st * auto[:, None]

    # the blows push the music out of the way
    duck = np.ones(n)
    for f, w, name in CLASHES:
        depth = 10 ** (-(5 + 8 * min(w, 1.3)) / 20)
        hold = sec(0.05 + 0.12 * min(w, 1.6))
        rel = sec(0.18 + 0.5 * min(w, 1.6))
        i = at(f)
        curve = np.concatenate([np.full(hold, depth), depth + (1 - depth) * np.linspace(0, 1, rel) ** 1.6])
        # the switch of hands right after a blow still has to be heard
        j = min(n, i + len(curve))
        duck[i:j] = np.minimum(duck[i:j], curve[:j - i])
    m = m * duck[:, None]
    # the new hand's first stroke is only nudged by the blow, so it is heard on its frame
    m = m + st * (duck ** 0.2)[:, None]

    mix = m * 1.0 + s * 0.92
    mix = mix[:N]
    music_only = m[:N]

    # tidy the bottom and top
    mix = signal.sosfilt(signal.butter(2, 30, 'highpass', fs=SR, output='sos'), mix, axis=0)
    air = signal.sosfilt(signal.butter(1, 3200, 'highpass', fs=SR, output='sos'), mix, axis=0)
    mix = mix + air * 0.7
    mix = signal.sosfilt(signal.butter(1, 14000, 'lowpass', fs=SR, output='sos'), mix, axis=0)
    # narrow the low end to mono
    mid, side = mix.sum(1) / 2, (mix[:, 0] - mix[:, 1]) / 2
    side = signal.sosfilt(signal.butter(2, 160, 'highpass', fs=SR, output='sos'), side) * 0.9
    mix = np.stack([mid + side, mid - side], 1)
    fade = np.ones(N)
    fade[-sec(0.35):] = np.linspace(1, 0, sec(0.35)) ** 1.5
    fade[:sec(0.01)] = np.linspace(0, 1, sec(0.01))
    mix *= fade[:, None]

    # to -14 LUFS with true peaks held under -1 dBTP
    ceiling = 10 ** (-1.7 / 20)
    gain = 10 ** ((-14.0 - lufs(mix)) / 20)
    for _ in range(5):
        out, red = limiter(mix * gain, ceiling)
        got = lufs(out)
        if abs(got + 14.0) < 0.15:
            break
        gain *= 10 ** ((-14.0 - got) / 20)
    out -= out.mean(0)
    print(f'integrated {lufs(out):.2f} LUFS, peak {20 * np.log10(np.abs(out).max()):.2f} dBFS, '
          f'limiter max reduction {-20 * np.log10(red.min()):.1f} dB, mean {-20 * np.log10(red).mean():.2f} dB')
    write_wav(os.path.join(ROOT, 'soundtrack.wav'), out)
    mo = music_only * (gain * 0.9)
    mo /= max(1.0, np.abs(mo).max() / 0.98)
    write_wav(os.path.join(ROOT, '.tmp', 'music_stem.wav'), mo)
    os.makedirs(os.path.join(ROOT, 'checks'), exist_ok=True)
    with open(os.path.join(ROOT, 'checks', 'events.json'), 'w') as fh:
        json.dump({'clashes': [[f, w, nm] for f, w, nm in CLASHES], 'switches': SWITCH_FRAMES}, fh)


if __name__ == '__main__':
    main()
