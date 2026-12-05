"""The little orchestra: bamboo flute, strings, brass, voices, drums, harp,
bells and cymbal.  Every function returns a stereo array (n, 2) at SR."""
import math
import zlib

import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 48000


def rng(*parts):
    return np.random.default_rng(zlib.crc32(repr(parts).encode()))


def hz(midi):
    return 440.0 * 2.0 ** ((np.asarray(midi, np.float64) - 69.0) / 12.0)


NOTE = {"C": 0, "C#": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}


def m(name):
    """'F#5' -> MIDI number."""
    return NOTE[name[:-1]] + 12 * (int(name[-1]) + 1)


def secs(n):
    return np.arange(int(round(n * SR))) / SR


def band(x, lo=None, hi=None, order=2):
    if lo and hi:
        sos = butter(order, [lo, min(hi, SR * 0.45)], btype="bandpass", fs=SR, output="sos")
    elif lo:
        sos = butter(order, lo, btype="highpass", fs=SR, output="sos")
    else:
        sos = butter(order, min(hi, SR * 0.45), btype="lowpass", fs=SR, output="sos")
    return sosfilt(sos, x, axis=0)


def resonator(x, f, q):
    """A two-pole resonance, unity gain at its centre."""
    w = 2 * math.pi * f / SR
    alpha = math.sin(w) / (2 * q)
    b = [alpha, 0.0, -alpha]
    a = [1 + alpha, -2 * math.cos(w), 1 - alpha]
    return lfilter(b, a, x, axis=0)


def noise(n, *seed):
    return rng(*seed).standard_normal(n)


def pink(n, *seed):
    """1/f noise by shaping the spectrum, normalised to unit deviation."""
    X = np.fft.rfft(noise(n, *seed))
    f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 20.0)
    x = np.fft.irfft(X / np.sqrt(f), n)
    return x / (x.std() + 1e-12)


def wander(n, rate, *seed):
    """A smooth random curve in 0..1 changing about `rate` times a second."""
    g = rng("wander", *seed)
    k = int(n / SR * rate) + 4
    pts = g.random(k)
    x = np.linspace(0, k - 3, n)
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return pts[i] * (1 - f) + pts[i + 1] * f


def env(n, attack, release, curve=1.0):
    e = np.ones(n)
    a = min(n, max(1, int(attack * SR)))
    r = min(n, max(1, int(release * SR)))
    e[:a] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))) ** curve
    e[-r:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, r))) ** curve
    return e


def points(n, table):
    """Piecewise-linear curve over n samples from (seconds, value) pairs."""
    t = np.arange(n) / SR
    return np.interp(t, [p[0] for p in table], [p[1] for p in table])


def pan(mono, p=0.0):
    """Equal-power pan, p in -1..1 (scalar or curve)."""
    a = (np.clip(p, -1, 1) + 1) * math.pi / 4
    return np.stack([mono * np.cos(a), mono * np.sin(a)], 1)


def table(harmonics, size=4096):
    x = np.arange(size) / size
    t = np.zeros(size)
    for k, a in enumerate(harmonics, 1):
        if a:
            t += a * np.sin(2 * math.pi * k * x)
    return t / (np.abs(t).max() + 1e-12)


def osc(tab, freq, phase0=0.0):
    """Wavetable oscillator; freq may be a curve."""
    ph = (np.cumsum(freq) / SR + phase0) % 1.0
    x = ph * len(tab)
    i = x.astype(int)
    f = x - i
    n = len(tab)
    return tab[i % n] * (1 - f) + tab[(i + 1) % n] * f


# ------------------------------------------------------------- bamboo flute
def flute(notes, vel=1.0, seed="flute", breathy=1.0, vib=1.0):
    """A single line.  notes: [(start, dur, midi, level, scoop), ...] relative to
    the first note's start; returns (stereo, offset_of_first_sample)."""
    t0 = notes[0][0]
    total = max(n[0] + n[1] for n in notes) - t0 + 0.6
    n = int(total * SR)
    freq = np.zeros(n)
    amp = np.zeros(n)
    vdepth = np.zeros(n)
    prev_end, prev_f = -9.0, None
    chiff = np.zeros(n)
    breath_layer = np.zeros(n)
    for i, note in enumerate(notes):
        start, dur, midi = note[0] - t0, note[1], note[2]
        level = note[3] if len(note) > 3 else 1.0
        scoop = note[4] if len(note) > 4 else None
        a, b = int(start * SR), min(n, int((start + dur) * SR))
        L = b - a
        f = float(hz(midi))
        legato = start - prev_end < 0.06 and prev_f is not None
        tt = np.arange(n - a) / SR
        curve = np.full(n - a, f)
        if legato:
            curve += (prev_f - f) * np.exp(-tt / 0.018)
        else:
            depth = 0.55 if scoop is None else scoop        # blown up into the note
            curve *= 2.0 ** (-depth * np.exp(-tt / 0.055) / 12.0)
        freq[a:] = curve
        att = 0.020 if legato else 0.085
        e = env(L, att, min(0.16, dur * 0.45))
        swell = 0.82 + 0.18 * np.sin(np.linspace(0, math.pi, L))
        amp[a:b] = np.maximum(amp[a:b], e * swell * level) if legato else e * swell * level
        vdepth[a:b] = np.clip((np.arange(L) / SR - 0.22) / 0.5, 0, 1)
        k = min(n - a, int(0.09 * SR))
        chiff[a:a + k] += np.exp(-np.arange(k) / (0.020 * SR)) * level * (0.35 if legato else 1.0)
        # air singing in the tube, tuned to this note
        pad = min(n - a, L + int(0.1 * SR))
        air = noise(pad, seed, "air", i)
        tone = resonator(air, f, 28.0) * 2.6 + resonator(air, min(f * 2.0, 9000), 18.0) * 1.0
        e2 = np.zeros(pad)
        e2[:L] = env(L, att, min(0.2, dur * 0.5))
        breath_layer[a:a + pad] += tone * e2 * level
        prev_end, prev_f = start + dur, f
    freq[freq == 0] = hz(notes[0][2])
    t = np.arange(n) / SR
    rate = 5.1 + wander(n, 1.3, seed, "rate") * 0.9
    vph = 2 * math.pi * np.cumsum(rate) / SR
    wob = vdepth * vib * np.sin(vph)
    freq = freq * 2.0 ** (wob * 0.16 / 12.0 + (wander(n, 9, seed, "jit") - 0.5) * 0.05 / 12.0)
    amp = amp * (1.0 + wob * 0.10) * (0.94 + 0.12 * wander(n, 7, seed, "am"))
    tone = (osc(table([1.0]), freq) + 0.22 * osc(table([0, 1.0]), freq, 0.21) * (0.6 + 0.7 * amp) +
            0.11 * osc(table([0, 0, 1.0]), freq, 0.4) * amp + 0.035 * osc(table([0, 0, 0, 1.0]), freq) +
            0.018 * osc(table([0, 0, 0, 0, 1.0]), freq))
    hiss = band(noise(n, seed, "hiss"), 2600, 9000)
    out = tone * amp * 0.82 + (breath_layer * 0.16 + hiss * amp * 0.040 + band(noise(n, seed, "c"), 900, 5000) * chiff * 0.22) * breathy
    return pan(out * vel * 0.5, -0.04), t0


# ------------------------------------------------------------------ strings
def _saw(f0, bright=1.0):
    top = int(min(40, max(3, 9500.0 * bright / f0)))
    return table([(1.0 / k) * (1.0 if k < top * 0.6 else max(0.0, (top - k) / (top * 0.4))) for k in range(1, top + 1)])


def strings(midis, dur, vel=1.0, attack=0.35, release=0.6, tremolo=0.0, bright=1.0, players=6, spread=0.7,
            seed="str", glide=None, shape=None, vib=1.0):
    """A section holding one chord.  tremolo 0..1; glide: (semitones at end);
    shape: (seconds, level) points for a crescendo."""
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    e = env(n, attack, release)
    if shape is not None:
        e = e * points(n, shape)
    for j, midi in enumerate(midis):
        f0 = float(hz(midi))
        tab = _saw(f0, bright)
        for p in range(players):
            g = rng(seed, j, p, midi)
            detune = g.normal(0, 6.5)
            rate = g.uniform(4.6, 6.2)
            depth = g.uniform(7, 15) * vib
            cents = detune + depth * np.sin(2 * math.pi * rate * t + g.uniform(0, 6.28)) * np.clip(t / 0.4, 0, 1)
            f = f0 * 2.0 ** (cents / 1200.0)
            if glide is not None:
                f = f * 2.0 ** (glide * np.clip(t / max(dur, 1e-3), 0, 1) ** 1.6 / 12.0)
            lag = g.uniform(0, 0.03)
            v = osc(tab, f, g.random())
            amp = np.roll(e, int(lag * SR))
            amp[:int(lag * SR)] = 0
            if tremolo > 0:
                tr = 12.4 + g.uniform(-1.3, 1.3)
                ph = 2 * math.pi * np.cumsum(tr * (0.85 + 0.3 * wander(n, 5, seed, j, p))) / SR + g.uniform(0, 6.28)
                amp = amp * (1.0 - tremolo * (0.5 + 0.5 * np.sin(ph)) ** 1.5)
            where = spread * (2 * (p + g.uniform(0.2, 0.8)) / players - 1)
            out += pan(v * amp, where)
    out = band(out, hi=min(9000, 3600 * bright + 900))
    body = resonator(out, 320.0, 1.4) * 0.5 + resonator(out, 2300.0, 1.6) * 0.35 * bright
    out = out + body
    bow = band(noise(n, seed, "bow"), 1800, 6000) * e
    out += pan(bow, 0.0) * 0.05 * len(midis)
    return out * vel * 0.16 / math.sqrt(players * max(1, len(midis)) / 4.0)


def spiccato(midi, dur, vel=1.0, seed="spic", players=5):
    """A short bounced bow."""
    n = int((dur + 0.16) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    e = np.minimum(1.0, t / 0.012) * np.exp(-np.maximum(0, t - 0.012) / (dur * 0.48))
    f0 = float(hz(midi))
    tab = _saw(f0)
    for p in range(players):
        g = rng(seed, midi, p)
        v = osc(tab, f0 * 2.0 ** (np.full(n, g.normal(0, 8)) / 1200.0), g.random())
        out += pan(v * e, g.uniform(-0.5, 0.5))
    out = band(out, 110, 5200)
    scrape = band(noise(n, seed, midi), 1500, 7000) * np.exp(-t / 0.02)
    out += pan(scrape, 0.0) * 0.5
    return out * vel * 0.085


# -------------------------------------------------------------------- brass
def brass(midis, dur, vel=1.0, attack=0.12, release=0.45, seed="brass", shape=None):
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    e = env(n, attack, release)
    if shape is not None:
        e = e * points(n, shape)
    bloom = np.clip(e * (0.55 + 0.45 * np.clip(t / (attack * 3 + 1e-3), 0, 1)), 0, 1)
    for j, midi in enumerate(midis):
        f0 = float(hz(midi))
        top = int(min(24, max(4, 6000 / f0)))
        dull = table([1.0 / k ** 2.1 for k in range(1, top + 1)])
        glare = table([1.0 / k ** 0.75 * math.exp(-(k / (top * 0.9)) ** 2) for k in range(1, top + 1)])
        for p in range(3):
            g = rng(seed, j, p, midi)
            cents = g.normal(0, 4.5) + 5.0 * np.sin(2 * math.pi * g.uniform(4.2, 5.4) * t + g.uniform(0, 6)) * np.clip(t / 0.7, 0, 1)
            cents = cents - 28.0 * np.exp(-t / 0.045)
            f = f0 * 2.0 ** (cents / 1200.0)
            ph0 = g.random()
            v = osc(dull, f, ph0) * (1 - bloom ** 2 * vel * 0.85) + osc(glare, f, ph0) * (bloom ** 2 * min(1.0, vel) * 0.85)
            out += pan(v * e, g.uniform(-0.45, 0.45) + (-0.25 if midi < 60 else 0.2))
    out = band(out, 70, 5200)
    out += resonator(out, 1100.0, 1.3) * 0.35
    return out * vel * 0.11 / math.sqrt(max(1, len(midis)) / 3.0)


# -------------------------------------------------------------------- choir
def choir(midis, dur, vel=1.0, attack=0.5, release=0.8, seed="choir", shape=None, vowel="a"):
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    e = env(n, attack, release)
    if shape is not None:
        e = e * points(n, shape)
    forms = dict(a=((760, 7.0, 1.0), (1180, 9.0, 0.55), (2750, 11.0, 0.22), (3500, 12.0, 0.1)),
                 o=((470, 7.0, 1.0), (800, 9.0, 0.42), (2650, 12.0, 0.10), (3300, 12.0, 0.05)))[vowel]
    for j, midi in enumerate(midis):
        f0 = float(hz(midi))
        top = int(min(36, max(4, 7000 / f0)))
        src = table([1.0 / k ** 1.25 for k in range(1, top + 1)])
        voices = np.zeros((n, 2))
        for p in range(7):
            g = rng(seed, j, p, midi)
            cents = (g.normal(0, 9) + g.uniform(16, 30) * np.sin(2 * math.pi * g.uniform(5.0, 6.1) * t + g.uniform(0, 6)) *
                     np.clip((t - 0.2) / 0.6, 0, 1) + (wander(n, 4, seed, j, p) - 0.5) * 12)
            v = osc(src, f0 * 2.0 ** (cents / 1200.0), g.random())
            lag = int(g.uniform(0, 0.08) * SR)
            amp = np.concatenate([np.zeros(lag), e[:n - lag]])
            voices += pan(v * amp, g.uniform(-0.8, 0.8))
        formed = sum(resonator(voices, f, q) * a for f, q, a in forms)
        out += formed + band(voices, hi=500) * 0.10
    air = band(noise(n, seed, "air"), 2500, 6500) * e
    out += pan(air, 0.0) * 0.06
    return out * vel * 0.20 / math.sqrt(max(1, len(midis)) / 3.0)


# -------------------------------------------------------------------- drums
def taiko(vel=1.0, f0=62.0, seed=0, where=0.0, decay=0.55):
    n = int(1.5 * SR)
    t = np.arange(n) / SR
    sweep = f0 * (1.0 + 0.85 * np.exp(-t / 0.028))
    ph = 2 * math.pi * np.cumsum(sweep) / SR
    body = np.sin(ph) * np.exp(-t / decay)
    body += 0.45 * np.sin(1.59 * ph + 1.0) * np.exp(-t / (decay * 0.42))
    body += 0.22 * np.sin(2.31 * ph + 2.0) * np.exp(-t / (decay * 0.24))
    skin = band(noise(n, "taiko", seed), 70, 900) * np.exp(-t / 0.045)
    stick = band(noise(n, "stick", seed), 1200, 5000) * np.exp(-t / 0.007)
    out = np.tanh((body * 1.1 + skin * 0.75 + stick * 0.30) * 1.25) * vel * 0.62
    out *= env(n, 0.001, 0.2)
    return pan(out, where)


def rim_click(vel=1.0, seed=0, where=0.25):
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    x = band(noise(n, "ka", seed), 1500, 6500) * np.exp(-t / 0.010)
    x += resonator(noise(n, "ka2", seed), 920, 18) * np.exp(-t / 0.028) * 3.0
    return pan(x * vel * 0.20, where)


def timpani(midi, vel=1.0, seed=0, decay=1.1):
    n = int((decay * 2.2) * SR)
    t = np.arange(n) / SR
    f = float(hz(midi))
    ph = 2 * math.pi * np.cumsum(f * (1.0 + 0.06 * np.exp(-t / 0.08))) / SR
    x = (np.sin(ph) + 0.6 * np.sin(1.5 * ph + 1) * np.exp(-t / (decay * 0.5)) +
         0.4 * np.sin(1.98 * ph + 2) * np.exp(-t / (decay * 0.35)) + 0.2 * np.sin(2.44 * ph) * np.exp(-t / (decay * 0.2)))
    x *= np.exp(-t / decay)
    x += band(noise(n, "timp", seed), 60, 700) * np.exp(-t / 0.03) * 0.8
    return pan(x * env(n, 0.002, 0.3) * vel * 0.34, -0.15)


def roll(midi, dur, vel_from, vel_to, rate=15.0, seed="roll"):
    """Soft strokes close together, swelling."""
    n = int((dur + 2.4) * SR)
    out = np.zeros((n, 2))
    k = int(dur * rate)
    g = rng(seed, midi)
    for i in range(k):
        u = i / max(1, k - 1)
        s = int((i / rate + g.normal(0, 0.004)) * SR)
        s = max(0, s)
        hit = timpani(midi, (vel_from + (vel_to - vel_from) * u ** 1.6) * g.uniform(0.85, 1.1), seed=i, decay=0.42)
        e = min(n, s + len(hit))
        out[s:e] += hit[:e - s]
    return out * 0.55


def cymbal(vel=1.0, decay=1.7, seed=0, swell=None):
    """A struck cymbal, or (swell=seconds) one rolled up to a peak and let go."""
    n = int(((swell or 0) + decay * 2.4) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch in range(2):
        g = rng("cym", seed, ch)
        x = band(g.standard_normal(n), 3200, 15000)
        shimmer = np.zeros(n)
        for k in range(24):
            f = g.uniform(350, 7800)
            shimmer += np.sin(2 * math.pi * f * t + g.uniform(0, 6.28)) * g.uniform(0.2, 1.0) * np.exp(-t / (decay * g.uniform(0.4, 1.4)))
        x = x * 0.8 + band(shimmer, 600, 12000) * 0.12 + resonator(g.standard_normal(n), 5200, 3) * 0.5
        if swell:
            e = np.where(t < swell, (t / swell) ** 2.6, np.exp(-(t - swell) / (decay * 0.5)))
        else:
            e = np.minimum(1.0, t / 0.004) * np.exp(-t / decay) * (1 + 1.4 * np.exp(-t / 0.05))
        out[:, ch] = x * e
    return out * vel * 0.10 * env(n, 0.001, 0.4)[:, None]


# --------------------------------------------------------------- harp, bells
def harp(midi, vel=1.0, seed=0, where=None, decay=1.6):
    f = float(hz(midi))
    N = int(SR / f - 0.5)
    n = int(decay * 2.0 * SR)
    g = rng("harp", midi, seed)
    exc = np.zeros(n)
    burst = g.uniform(-1, 1, N)
    burst = np.convolve(burst, np.ones(4) / 4.0, mode="same")        # a soft finger
    exc[:N] = burst - burst.mean()
    loss = 10.0 ** (-3.0 / (decay * f))
    a = np.zeros(N + 2)
    a[0] = 1.0
    a[N] = -0.5 * loss
    a[N + 1] = -0.5 * loss
    x = lfilter([1.0], a, exc)
    x += resonator(x, 600, 1.2) * 0.3
    x = x / (np.abs(x).max() + 1e-9) * env(n, 0.002, 0.25)
    if where is None:
        where = float(np.clip((midi - 70) / 30.0, -0.6, 0.6))
    return pan(x * vel * 0.20, where)


def bell(midi, vel=1.0, decay=1.4, where=0.2, seed=0):
    n = int(decay * 2.5 * SR)
    t = np.arange(n) / SR
    f = float(hz(midi))
    g = rng("bell", midi, seed)
    x = np.zeros(n)
    for ratio, a, d in ((1.0, 1.0, 1.0), (2.756, 0.32, 0.45), (5.404, 0.12, 0.2), (8.93, 0.05, 0.1)):
        if f * ratio < 20000:
            x += a * np.sin(2 * math.pi * f * ratio * t + g.uniform(0, 6.28)) * np.exp(-t / (decay * d))
    x *= env(n, 0.002, 0.3)
    return pan(x * vel * 0.10, where)


# ------------------------------------------------------------------ the hall
def impulse(rt60=2.2, pre=0.022, seed=1, bright=1.0):
    """A synthetic room: early reflections, then a darkening exponential tail."""
    n = int((rt60 * 1.15 + pre) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for ch in range(2):
        g = rng("ir", seed, ch)
        x = g.standard_normal(n)
        low = band(x, hi=1400) * np.exp(-6.9 * t / rt60)
        mid = band(x, 1400, 5000) * np.exp(-6.9 * t / (rt60 * 0.62))
        high = band(x, 5000) * np.exp(-6.9 * t / (rt60 * 0.30))
        tail = low + mid * 0.8 * bright + high * 0.5 * bright
        tail[t < pre] = 0
        tail *= np.clip((t - pre) / 0.035, 0, 1)
        for k in range(11):
            d = int((pre * 0.4 + g.uniform(0.004, 0.065)) * SR)
            tail[d] += g.uniform(-1, 1) * 9.0 * math.exp(-k * 0.12)
        out[:, ch] = tail / math.sqrt(np.sum(tail ** 2) + 1e-12)
    return out


def reverb(x, ir):
    return np.stack([fftconvolve(x[:, ch], ir[:, ch])[:len(x)] for ch in range(2)], 1)
