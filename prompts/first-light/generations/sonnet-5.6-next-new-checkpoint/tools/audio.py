"""FIRST LIGHT soundtrack: everything synthesized, effects placed from the film's cues.

python tools/audio.py [--cues out/cues.json] [--out out/soundtrack.wav]
48 kHz stereo, 40 s, mastered to -14 LUFS with a true-peak ceiling of -1.5 dBTP
(headroom for AAC). 120 BPM, so every film beat (5, 13, 23, 30, 35 s) is on a beat.
"""
import argparse, json, pathlib
import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import minimum_filter1d, uniform_filter1d

ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 48000
DUR = 40.0
N = int(SR * DUR)
FINALE = 35.4  # cut to the wide shot
RNG = np.random.default_rng(1234)

# ------------------------------------------------------------------ helpers
def n_(d):
    return max(1, int(round(d * SR)))

def tt(d):
    return np.arange(n_(d)) / SR

def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)

NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}

def hz(name):
    return midi(12 * (int(name[-1]) + 1) + NOTE[name[:-1]])

def noise(d):
    return RNG.standard_normal(n_(d))

def sos(kind, f, order=2):
    f = np.clip(f, 10, SR * 0.47) if np.isscalar(f) else [np.clip(v, 10, SR * 0.47) for v in f]
    return signal.butter(order, f, kind, fs=SR, output='sos')

def lp(x, f, order=2):
    return signal.sosfilt(sos('lowpass', f, order), x, axis=0)

def hp(x, f, order=2):
    return signal.sosfilt(sos('highpass', f, order), x, axis=0)

def bp(x, lo, hi, order=2):
    return signal.sosfilt(sos('bandpass', [lo, hi], order), x, axis=0)

def sweep_filter(x, cutoff, kind='lowpass', q_width=1.6, block=256):
    """Time-varying filter; cutoff is an array the length of x."""
    out = np.empty_like(x)
    zi = None
    for i in range(0, len(x), block):
        f = float(np.clip(cutoff[min(i + block // 2, len(x) - 1)], 25, SR * 0.45))
        if kind == 'bandpass':
            s = sos('bandpass', [f / q_width, min(f * q_width, SR * 0.46)], 1)
        else:
            s = sos(kind, f, 2)
        if zi is None:
            zi = np.zeros((s.shape[0], 2))
        out[i:i + block], zi = signal.sosfilt(s, x[i:i + block], zi=zi)
    return out

def env_adsr(d, a, r, curve=1.6):
    n = n_(d)
    e = np.ones(n)
    na, nr = min(n, n_(a)), min(n, n_(r))
    e[:na] *= np.linspace(0, 1, na) ** curve
    e[n - nr:] *= np.linspace(1, 0, nr) ** curve
    return e

def exp_env(d, tau, a=0.002):
    t = tt(d)
    return np.exp(-t / tau) * np.minimum(1, t / max(a, 1e-4))

def phase(freq, start=0.0):
    return start + np.cumsum(freq) / SR

def saw(freq, start=None):
    """PolyBLEP sawtooth; freq may be an array."""
    start = RNG.random() if start is None else start
    dt = np.broadcast_to(freq, freq.shape) / SR
    p = (start + np.cumsum(dt)) % 1.0
    y = 2 * p - 1
    m = p < dt
    x = p[m] / dt[m]
    y[m] -= x + x - x * x - 1
    m = p > 1 - dt
    x = (p[m] - 1) / dt[m]
    y[m] -= x * x + x + x + 1
    return y

def sine(freq, start=0.0):
    return np.sin(2 * np.pi * phase(freq, start))

def const(f, d):
    return np.full(n_(d), f, dtype=float)

class Bus:
    def __init__(self):
        self.x = np.zeros((N, 2))

    def add(self, sig, t, gain=1.0, pan=0.0):
        """Place mono or stereo sig at time t. pan -1..1 (scalar or per-sample), equal power."""
        i = int(round(t * SR))
        if sig.ndim == 1:
            p = np.clip(pan, -1, 1)
            a = (p + 1) * np.pi / 4
            sig = np.stack([sig * np.cos(a) * 1.4142, sig * np.sin(a) * 1.4142], axis=1)
        if i < 0:
            sig = sig[-i:]
            i = 0
        n = min(len(sig), N - i)
        if n > 0:
            self.x[i:i + n] += sig[:n] * gain

def reverb_ir(t60_low, t60_mid, t60_high, length, predelay=0.02):
    n = n_(length)
    t = tt(length)
    out = np.zeros((n, 2))
    for ch in range(2):
        w = RNG.standard_normal(n)
        lo = lp(w, 400)
        mid = bp(w, 400, 3500)
        hi = hp(w, 3500)
        y = (lo * np.exp(-6.9 * t / t60_low) + mid * np.exp(-6.9 * t / t60_mid) + hi * np.exp(-6.9 * t / t60_high))
        y *= np.minimum(1, t / 0.012)
        out[:, ch] = y
    pd = n_(predelay)
    out = np.vstack([np.zeros((pd, 2)), out])
    out /= np.sqrt((out ** 2).sum(axis=0, keepdims=True))
    return out

def reverb(x, ir):
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:N] for c in range(2)], axis=1)
    return y

# ------------------------------------------------------------------ instruments
def pad(freqs, d, attack=0.8, release=1.2, cut=(500, 1800), detune=0.006, voices=3, vib=0.0):
    t = tt(d)
    out = np.zeros((len(t), 2))
    for f in freqs:
        for v in range(voices):
            k = (v - (voices - 1) / 2) / max(1, voices - 1)
            fv = f * (1 + detune * k * 2 + 0.0007 * RNG.standard_normal())
            freq = fv * (1 + vib * np.sin(2 * np.pi * (4.6 + RNG.random()) * t + RNG.random() * 6))
            y = saw(freq)
            pan = np.clip(k * 1.4 + 0.2 * RNG.standard_normal(), -0.9, 0.9)
            a = (pan + 1) * np.pi / 4
            out[:, 0] += y * np.cos(a)
            out[:, 1] += y * np.sin(a)
    out /= np.sqrt(len(freqs) * voices)
    cutoff = np.geomspace(cut[0], cut[1], len(t))
    for c in range(2):
        out[:, c] = sweep_filter(out[:, c], cutoff)
    return out * env_adsr(d, attack, release)[:, None]

def brass(f, d, attack=0.14, release=0.5, bright=2600):
    t = tt(d)
    out = np.zeros(len(t))
    for det in (-0.004, 0.0, 0.0043):
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.1 * t + det * 900) * np.clip((t - 0.35) / 0.5, 0, 1)
        out += saw(f * (1 + det) * vib)
    out /= 3
    swell = np.minimum(1, t / (attack * 2.2))
    cutoff = 180 + (bright - 180) * swell ** 1.5 * (0.72 + 0.28 * np.exp(-t / 1.1))
    out = sweep_filter(out, cutoff)
    out += 0.35 * sine(const(f / 2, d))
    return np.tanh(out * 1.3) * env_adsr(d, attack, release, 1.2)

def choir(freqs, d, attack=1.0, release=1.2):
    t = tt(d)
    raw = np.zeros((len(t), 2))
    for f in freqs:
        for k in range(4):
            vib = 1 + 0.006 * np.sin(2 * np.pi * (4.7 + 0.5 * RNG.random()) * t + RNG.random() * 6.28)
            y = saw(f * (1 + 0.004 * RNG.standard_normal()) * vib)
            raw[:, k % 2] += y
    raw /= np.sqrt(len(freqs) * 4)
    out = np.zeros_like(raw)
    for fc, bw, g in ((720, 130, 1.0), (1150, 150, 0.55), (2750, 300, 0.18)):
        out += bp(raw, fc - bw, fc + bw, 1) * g
    return out * 2.2 * env_adsr(d, attack, release)[:, None]

def bell(f, d=3.0, tau=0.9, bright=1.0):
    t = tt(d)
    y = np.zeros(len(t))
    for ratio, g, tk in ((1.0, 1.0, 1.0), (2.0, 0.28, 0.7), (2.76, 0.32 * bright, 0.45), (5.4, 0.14 * bright, 0.22), (8.93, 0.06 * bright, 0.12)):
        if f * ratio < SR * 0.45:
            y += g * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (tau * tk))
    return y * np.minimum(1, t / 0.004)

def pluck(f, d=0.45, tau=0.12, cut=2400):
    t = tt(d)
    y = saw(const(f, d)) * 0.6 + saw(const(f * 1.006, d)) * 0.4
    cutoff = 200 + cut * np.exp(-t / (tau * 0.8))
    y = sweep_filter(y, cutoff, block=128)
    return y * exp_env(d, tau, 0.004) * np.clip((d - t) / 0.02, 0, 1)

def kick(f0=110, f1=42, d=0.55, tau=0.2):
    t = tt(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.035)
    return np.tanh(1.6 * np.sin(2 * np.pi * phase(f))) * exp_env(d, tau, 0.001)

def taiko(f=70, d=1.1):
    t = tt(d)
    body = np.sin(2 * np.pi * phase(f * (1 + 0.8 * np.exp(-t / 0.03)))) * np.exp(-t / 0.28)
    body += 0.45 * np.sin(2 * np.pi * phase(f * 1.59 * (1 + 0.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.15)
    skin = bp(noise(d), 90, 1500) * np.exp(-t / 0.05) * 0.8
    return np.tanh((body + skin) * 1.4) * np.minimum(1, t / 0.001)

def tick(d=0.07, f=7000, tau=0.014):
    return hp(noise(d), f) * exp_env(d, tau, 0.001)

def riser(d, f0=250, f1=7000, power=2.2):
    t = tt(d)
    k = t / d
    out = np.zeros((len(t), 2))
    for c in range(2):
        out[:, c] = sweep_filter(noise(d), f0 * (f1 / f0) ** k, 'bandpass', 1.45)
    tone = sine(110 * 2 ** (k * 2.6)) * 0.25 + sine(165 * 2 ** (k * 2.6)) * 0.15
    out += tone[:, None]
    return out * (k ** power)[:, None] * np.clip((d - t) / 0.015, 0, 1)[:, None]

def impact(strength=1.0, d=3.2):
    t = tt(d)
    sub = np.sin(2 * np.pi * phase(27 + 75 * np.exp(-t / 0.11))) * np.exp(-t / (0.75 * strength + 0.2))
    body = np.zeros((len(t), 2))
    cut = 90 + 5000 * np.exp(-t / 0.18)
    for c in range(2):
        body[:, c] = sweep_filter(noise(d), cut) * np.exp(-t / 0.5)
    crack = hp(noise(d), 1800) * np.exp(-t / 0.03) * 0.5
    y = np.tanh(sub * 1.7)[:, None] * 0.9 + body * 0.75 + crack[:, None]
    return y * np.minimum(1, t / 0.0015)[:, None] * np.clip((d - t) / 0.3, 0, 1)[:, None]

# ------------------------------------------------------------------ sound effects
def sfx_weld(d, strength=1.0):
    """Arc crackle: random micro-bursts, flickering hiss and a 100 Hz buzz."""
    n = n_(d)
    t = tt(d)
    flick = lp(RNG.random(n) - 0.5, 28)
    flick = np.clip(0.65 + flick / (np.std(flick) + 1e-9) * 0.3, 0.05, 1.4)
    imp = np.zeros(n)
    idx = RNG.integers(0, n, int(d * 420))
    imp[idx] = RNG.standard_normal(len(idx)) * (RNG.random(len(idx)) ** 3) * 22
    crack = bp(imp, 1400, 9500)
    hiss = bp(noise(d), 3200, 12000) * 0.32 * flick
    buzz = np.tanh(3.5 * np.sin(2 * np.pi * 100 * t)) * 0.07 + np.sin(2 * np.pi * 200 * t) * 0.05
    buzz = lp(buzz, 1800) * flick
    y = lp(np.tanh((crack * 0.55 + hiss + buzz) * 2.2) / 1.5, 12500, 3) * strength
    y *= env_adsr(d, 0.025, 0.12, 1.0)
    # arc strike
    k = min(n, n_(0.09))
    y[:k] += hp(noise(0.09), 1200)[:k] * np.exp(-tt(0.09)[:k] / 0.018) * 0.9 * strength
    return y

def sfx_clank(strength=0.7, f0=None, d=1.6):
    t = tt(d)
    f0 = f0 or (310 - 180 * strength) * (0.9 + 0.2 * RNG.random())
    y = np.zeros(len(t))
    for ratio, g, tau in ((1.0, 1.0, 0.28), (1.47, 0.55, 0.2), (2.09, 0.5, 0.17), (2.76, 0.45, 0.13), (4.12, 0.28, 0.09), (5.4, 0.2, 0.065), (7.31, 0.12, 0.045)):
        f = f0 * ratio * (1 + 0.015 * RNG.standard_normal())
        y += g * np.sin(2 * np.pi * f * t + RNG.random() * 6.28) * np.exp(-t / (tau * (0.5 + strength)))
    click = bp(noise(d), 1500, 8000) * np.exp(-t / 0.006) * 2.2
    thud = np.sin(2 * np.pi * phase(52 + 60 * np.exp(-t / 0.025))) * np.exp(-t / 0.16) * 2.4 * strength
    # second, softer latch hit
    y2 = y * 0.35
    k = n_(0.075)
    y[k:] += y2[:-k]
    return np.tanh((y * 0.42 + click * 0.5 + thud * 0.6)) * np.minimum(1, t / 0.0008)

def sfx_hiss(d=0.9, tau=0.28):
    return lp(hp(noise(d), 2400), 9000, 3) * exp_env(d, tau, 0.012)

def sfx_servo(d=0.7, f0=260, f1=520):
    t = tt(d)
    f = np.linspace(f0, f1, len(t))
    y = lp(saw(f), 2200) * 0.5 + sine(f * 2.01) * 0.2
    y *= 1 + 0.4 * np.sin(2 * np.pi * 34 * t)
    return y * env_adsr(d, 0.05, 0.15)

def sfx_whoosh(d=1.4, peak=0.55, lo=220, hi=2600):
    t = tt(d)
    p = peak * d
    shape = np.where(t < p, np.clip(t / p, 0, 1) ** 2.4, np.clip(1 - (t - p) / (d - p), 0, 1) ** 1.8)
    cutoff = lo * (hi / lo) ** shape
    out = np.stack([sweep_filter(noise(d), cutoff, 'bandpass', 1.8) for _ in range(2)], axis=1)
    air = lp(noise(d), 160) * 2.0
    pan = np.linspace(-0.8, 0.8, len(t))
    out[:, 0] *= np.cos((pan + 1) * np.pi / 4) * 1.4
    out[:, 1] *= np.sin((pan + 1) * np.pi / 4) * 1.4
    return (out + air[:, None] * 0.35) * shape[:, None]

def sfx_power_on(d=2.4):
    t = tt(d)
    thunk = sfx_clank(1.0, 62, d) * 0.9
    hum = sum(np.sin(2 * np.pi * 55 * k * t) / k ** 1.2 for k in (1, 2, 3, 4, 6))
    hum *= env_adsr(d, 0.9, 0.7)
    return thunk + hum * 0.2

def sfx_ripple(d=0.9, base=0):
    """Banks of lights coming on: quick ascending electric blips."""
    scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27]
    out = Bus.__new__(Bus)
    out.x = np.zeros((n_(d + 0.8), 2))
    steps = 9
    for i in range(steps):
        f = midi(74 + scale[(i + base) % len(scale)])
        y = bell(f, 0.55, 0.12, 0.6) * 0.5
        z = bp(noise(0.05), 900, 6000) * exp_env(0.05, 0.01) * 0.8
        y[:len(z)] += z
        i0 = n_(i * d / steps) if i else 0
        pan = -0.7 + 1.4 * i / (steps - 1)
        a = (pan + 1) * np.pi / 4
        m = min(len(y), len(out.x) - i0)
        out.x[i0:i0 + m, 0] += y[:m] * np.cos(a)
        out.x[i0:i0 + m, 1] += y[:m] * np.sin(a)
    return out.x

def sfx_spool(d):
    t = tt(d)
    k = t / d
    f = 34 * (190 / 34) ** (k ** 1.35)
    body = lp(saw(f) + saw(f * 1.007) + saw(f * 0.503), 900) * 0.33
    whine_f = 520 * (3100 / 520) ** (k ** 1.2)
    whine = sine(whine_f) * 0.10 + sine(whine_f * 1.503) * 0.05
    air = sweep_filter(noise(d), 200 * (4500 / 200) ** k) * 0.45
    am = 1 + 0.18 * np.sin(2 * np.pi * phase(6 + 30 * k))
    y = (body + whine + air) * am * (0.12 + 0.88 * k ** 1.7)
    return y * env_adsr(d, 0.4, 0.06, 1.0)

def sfx_roar(d, attack=0.08, release=2.0):
    t = tt(d)
    out = np.zeros((len(t), 2))
    for c in range(2):
        brown = signal.lfilter([1], [1, -0.998], noise(d))
        brown = hp(brown, 24)
        brown /= np.std(brown) + 1e-9
        low = lp(brown, 260) * 0.42
        grit = bp(noise(d), 380, 2100) * 0.34
        flut = lp(noise(d), 22)
        flut = 1 + 0.55 * flut / (np.std(flut) + 1e-9) * 0.6
        out[:, c] = np.tanh((low + grit * np.clip(flut, 0.1, 2.2)) * 1.25)
    sub = np.sin(2 * np.pi * phase(36 + 5 * np.sin(2 * np.pi * 3.1 * t))) * 0.55
    out += sub[:, None]
    return out * env_adsr(d, attack, release, 1.0)[:, None]

def sfx_rumble(d, strength=1.0):
    t = tt(d)
    out = np.stack([lp(noise(d), 95) * 5.0 for _ in range(2)], axis=1)
    rattle = np.zeros(len(t))
    for _ in range(int(d * 14)):
        i = RNG.integers(0, max(1, len(t) - n_(0.25)))
        c = sfx_clank(0.2, 400 + 900 * RNG.random(), 0.25) * (0.06 + 0.12 * RNG.random())
        rattle[i:i + len(c)] += c
    return (out * 0.6 + rattle[:, None]) * env_adsr(d, 0.12, d * 0.55, 1.0)[:, None] * strength

def sfx_chirp(f=2400, d=0.16):
    t = tt(d)
    return np.sin(2 * np.pi * phase(f * (1 + 0.3 * t / d))) * env_adsr(d, 0.01, 0.07) * (np.sin(2 * np.pi * 42 * t) > 0)

# ------------------------------------------------------------------ score
def score():
    pads, lead, drums, low = Bus(), Bus(), Bus(), Bus()

    # A 0-5: intimate. Deep drone, sparse high bells, swell into the reveal.
    d = 6.0
    t = tt(d)
    drone = (np.sin(2 * np.pi * hz('D1') * t) + 0.6 * np.sin(2 * np.pi * hz('A1') * t + 1) + 0.25 * np.sin(2 * np.pi * hz('D2') * 1.003 * t))
    low.add(drone * env_adsr(d, 1.4, 1.0) * (1 + 0.12 * np.sin(2 * np.pi * 0.5 * t)), 0.0, 0.16)
    pads.add(pad([hz('D3'), hz('A3')], 5.6, 2.2, 1.2, (180, 700)), 0.0, 0.10)
    for when, note, g, pan in ((0.75, 'A4', 0.9, -0.3), (1.75, 'D5', 0.8, 0.25), (2.75, 'E5', 0.8, -0.15), (3.5, 'F5', 0.6, 0.35), (4.0, 'A5', 0.8, 0.0)):
        lead.add(bell(hz(note), 2.6, 1.0, 0.35), when, 0.075 * g, pan)
    pads.add(riser(2.8, 220, 6500, 2.6), 7.0 - 2.8, 0.15)

    # B 5-13: the reveal. i - VI - III - VII with horn motif and choir.
    chords = [('D2', ['D3', 'A3', 'F4', 'E4']), ('Bb1', ['Bb2', 'F3', 'A3', 'D4']),
              ('F2', ['F3', 'C4', 'A4', 'G4']), ('C2', ['C3', 'G3', 'E4', 'D4'])]
    for i, (root, notes) in enumerate(chords):
        s = 5.0 + 2 * i
        pads.add(pad([hz(n) for n in notes], 2.7, (1.2, 0.08, 0.35, 0.35)[i], 0.8, (700, 2900)), s, (0.14, 0.22, 0.20, 0.20)[i])
        pads.add(choir([hz(notes[1]) * 2, hz(notes[2])], 2.8, 0.7, 0.9), s, 0.075)
        low.add(sine(const(hz(root), 2.2)) * env_adsr(2.2, 0.05, 0.5), s, 0.30)
        low.add(brass(hz(root) * 2, 2.1, 0.25, 0.5, 700), s, 0.16)
        drums.add(taiko(62 if i % 2 == 0 else 74), s, (0.22, 0.75, 0.45, 0.45)[i], 0.0)
        drums.add(taiko(95), s + 1.5, 0.18, 0.3)
    for when, note, length in ((5.5, 'D4', 1.45), (7.0, 'F4', 0.95), (8.0, 'A4', 1.45), (9.5, 'G4', 0.5), (10.0, 'F4', 0.95), (11.0, 'C5', 0.95), (12.0, 'E4', 1.1)):
        lead.add(brass(hz(note), length + 0.25, 0.12, 0.35, 2300), when, 0.17, -0.1)
        lead.add(brass(hz(note) / 2, length + 0.25, 0.16, 0.35, 1100), when, 0.10, 0.2)
    drums.add(impact(0.5, 2.0), 5.0, 0.16)
    drums.add(impact(0.95), 7.0, 0.55)
    # the sun clears the limb (~8.5 s): a soft swell and a high chime
    pads.add(riser(1.1, 1800, 9000, 3.0), 7.4, 0.06)
    for i, n in enumerate(('A5', 'D6', 'F6', 'A6')):
        lead.add(bell(hz(n), 2.8, 1.0, 0.3), 8.45 + i * 0.07, 0.05, -0.2 + 0.2 * i)

    # C 13-23: assembly. Eighth-note ostinato, pulse, i - VI - iv - V.
    prog = [('D2', ['D3', 'A3', 'D4', 'F4']), ('Bb1', ['Bb2', 'F3', 'Bb3', 'D4']),
            ('G1', ['G2', 'D3', 'G3', 'Bb3']), ('A1', ['A2', 'E3', 'A3', 'C#4'])]
    pattern = [0, 1, 2, 3, 1, 2, 3, 2, 0, 1]
    for i, (root, notes) in enumerate(prog):
        s = 13.0 + 2.5 * i
        pads.add(pad([hz(n) for n in notes[:3]], 3.0, 0.4, 0.7, (350, 1500)), s, 0.13)
        low.add(brass(hz(root) * 2, 2.55, 0.1, 0.3, 480), s, 0.17)
        low.add(sine(const(hz(root), 2.5)) * env_adsr(2.5, 0.02, 0.2), s, 0.22)
        for k in range(10):
            f = hz(notes[pattern[k]]) * 2
            g = 0.15 if k % 2 == 0 else 0.095
            g *= 0.75 + 0.25 * min(1, (i * 10 + k) / 30)
            lead.add(pluck(f, 0.45, 0.11, 1600 + 90 * i * 10), s + k * 0.25, g, -0.35 if k % 2 else 0.35)
        drums.add(taiko(68), s, 0.42)
    for k in range(20):
        s = 13.0 + k * 0.5
        drums.add(kick(96, 44, 0.4, 0.12), s, 0.30)
        drums.add(tick(0.06, 8000, 0.012), s + 0.25, 0.055, 0.4)
        if k >= 8:
            drums.add(tick(0.04, 9000, 0.007), s + 0.125, 0.04, -0.5)
            drums.add(tick(0.04, 9000, 0.007), s + 0.375, 0.04, -0.5)
    # high counter line
    for when, note, length in ((15.5, 'D5', 2.0), (17.5, 'C5', 0.5), (18.0, 'Bb4', 2.0), (20.5, 'C#5', 2.2)):
        lead.add(pad([hz(note)], length + 0.3, 0.45, 0.5, (900, 2200), vib=0.004), when, 0.07)

    # D 23-30: power up. Pedal, rising harmony, 16ths opening up, accelerating pulse.
    rise = [(23.0, 1.6, ['D3', 'A3', 'F4']), (24.5, 1.6, ['Eb3', 'Bb3', 'G4']), (26.0, 1.6, ['F3', 'C4', 'A4']),
            (27.5, 1.1, ['G3', 'D4', 'Bb4']), (28.5, 1.3, ['A3', 'E4', 'C#5'])]
    for i, (s, length, notes) in enumerate(rise):
        pads.add(pad([hz(n) for n in notes], length + 0.15, 0.3, 0.2, (400 + 180 * i, 1300 + 650 * i)), s, 0.12 + 0.016 * i)
    low.add(brass(hz('D2'), 6.6, 1.5, 0.15, 520), 23.0, 0.17)
    t = tt(6.7)
    low.add(np.sin(2 * np.pi * hz('D1') * t) * (0.4 + 0.6 * t / 6.7) * env_adsr(6.7, 0.4, 0.08), 23.0, 0.26)
    seq = ['D4', 'A4', 'D5', 'A4', 'F4', 'A4', 'D5', 'E5']
    for k in range(int((29.6 - 23.0) / 0.125)):
        s = 23.0 + k * 0.125
        prog_k = k / 53
        up = 0 if s < 26 else (3 if s < 28 else 7)
        lead.add(pluck(hz(seq[k % 8]) * 2 ** (up / 12), 0.2, 0.045 + 0.02 * prog_k, 700 + 3600 * prog_k ** 2), s,
                 0.03 + 0.09 * prog_k ** 1.3, np.sin(k * 0.9) * 0.6)
    pulses = [23.0, 24.0, 25.0, 26.0, 26.5, 27.0, 27.5, 28.0, 28.25, 28.5, 28.75, 29.0, 29.125, 29.25, 29.375, 29.5, 29.625]
    for i, s in enumerate(pulses):
        drums.add(kick(100, 40, 0.5, 0.17), s, 0.34 + 0.02 * i)
    pads.add(riser(3.8, 200, 9000, 2.4), 25.9, 0.26)

    # E 30-35: launch. Heroic VI - VII - V into the major.
    heroic = [(30.0, 2.0, 'Bb1', ['Bb3', 'D4', 'F4', 'Bb4']), (32.0, 2.0, 'C2', ['C4', 'E4', 'G4', 'C5']),
              (34.0, FINALE - 34.0, 'A1', ['A3', 'C#4', 'E4', 'A4'])]
    for s, length, root, notes in heroic:
        for j, n in enumerate(notes):
            lead.add(brass(hz(n), length + 0.2, 0.07, 0.3, 3200), s, 0.105, -0.45 + 0.3 * j)
        low.add(brass(hz(root) * 2, length + 0.2, 0.05, 0.3, 900), s, 0.24)
        low.add(sine(const(hz(root), length)) * env_adsr(length, 0.02, 0.15), s, 0.30)
        pads.add(choir([hz(notes[1]), hz(notes[2])], length + 0.4, 0.2, 0.5), s, 0.11)
    for s, g in ((30.0, 1.0), (30.75, 0.55), (31.0, 0.8), (31.5, 0.6), (32.0, 1.0), (32.75, 0.55), (33.0, 0.8), (33.5, 0.6),
                 (33.75, 0.5), (34.2, 0.9), (34.5, 0.5), (34.8, 0.6), (35.0, 0.7), (35.1, 0.55), (35.2, 0.7), (35.3, 0.85)):
        drums.add(taiko(58 + 24 * (g < 0.7)), s, 0.62 * g, 0.25 if g < 0.7 else -0.05)
    pads.add(riser(1.2, 500, 8000, 2.0), FINALE - 1.2, 0.14)

    # F finale: wide. D major, soaring line, long tail.
    F, L = FINALE, DUR - FINALE
    pads.add(pad([hz(n) for n in ('D3', 'A3', 'F#4', 'A4', 'E5')], L, 0.12, 1.9, (900, 4200), voices=5), F, 0.24)
    pads.add(choir([hz('F#4'), hz('A4'), hz('D5')], L, 0.6, 1.9), F, 0.12)
    low.add(sine(const(hz('D2'), L)) * env_adsr(L, 0.03, 2.0), F, 0.28)
    low.add(brass(hz('D3'), L - 0.3, 0.1, 1.9, 900), F, 0.18)
    drums.add(taiko(55, 1.6), F, 0.85)
    drums.add(impact(0.8), F, 0.34)
    for off, note, length, g in ((0.0, 'A4', 0.85, 1.0), (0.9, 'D5', 1.35, 1.1), (2.3, 'E5', 0.5, 0.9), (2.8, 'F#5', 1.65, 1.0)):
        rel = 1.4 if off >= 2.8 else 0.35
        lead.add(brass(hz(note), length + 0.25, 0.1, rel, 3000), F + off, 0.17 * g, -0.12)
        lead.add(brass(hz(note) / 2, length + 0.25, 0.14, rel, 1500), F + off, 0.11 * g, 0.2)
    for i, n in enumerate(('D5', 'F#5', 'A5', 'D6', 'E6', 'F#6', 'A6')):
        lead.add(bell(hz(n), 2.5, 0.8, 0.3), F + i * 0.2, 0.035, -0.6 + 0.2 * i)

    return pads, lead, drums, low

# ------------------------------------------------------------------ cue effects
def effects(cues):
    fx, amb, deep = Bus(), Bus(), Bus()
    duck_events = []
    weld_open = None
    pull = next((c for c in cues if c['type'] == 'pullback'), None)

    def weld_distance(t0, d):
        """The arc gets quieter as the camera pulls away from it."""
        if not pull:
            return np.ones(n_(d))
        t = t0 + tt(d)
        k = np.clip((t - pull['t']) / max(0.5, float(pull.get('dur', 3.0))), 0, 1)
        return 0.045 ** (k ** 0.8)

    def weld_add(t0, d, s0, pan):
        fx.add(sfx_weld(d, s0) * weld_distance(t0, d), t0, 0.34, pan)

    lock_i = 0
    ripple_i = 0
    for c in cues:
        t = float(c['t'])
        kind = c['type']
        s = float(c.get('strength', 1.0))
        dur = c.get('dur')
        pan = c.get('pan')
        if kind == 'weld_start':
            weld_open = (t, s)
        elif kind == 'weld_stop':
            if weld_open:
                t0, s0 = weld_open
                weld_add(t0, max(0.1, t - t0), s0, pan or 0.0)
                weld_open = None
        elif kind == 'weld':
            weld_add(t, dur or 1.0, s, pan or 0.0)
        elif kind == 'pullback':
            d = dur or 2.5
            fx.add(sfx_whoosh(d, 0.82, 120, 1500), t, 0.20 * (0.4 + 0.6 * s))
        elif kind == 'cut':
            fx.add(sfx_whoosh(0.55, 0.45, 150, 1100), t - 0.25, 0.11 * s)
            deep.add(kick(80, 34, 0.5, 0.14), t, 0.16 * s)
        elif kind == 'whoosh':
            d = dur or 1.2
            fx.add(sfx_whoosh(d, 0.55, 200, 2800), t - d * 0.55, 0.30 * s)
        elif kind == 'lock' and s <= 0.15:
            # a spit of the welding arc, not a structural lock
            spit = sfx_weld(0.16, 1.3) * weld_distance(t, 0.16)
            fx.add(spit, t, 0.4, RNG.random() * 0.5 - 0.25)
            fx.add(bell(2600 + 1800 * RNG.random(), 0.4, 0.07, 1.0) * weld_distance(t, 0.4), t + 0.01, 0.035)
        elif kind == 'lock':
            lock_i += 1
            p = pan if pan is not None else float(np.clip(RNG.standard_normal() * 0.45, -0.8, 0.8))
            fx.add(sfx_servo(0.28, 300 + 200 * RNG.random(), 620), t - 0.27, 0.025 * s, p)
            fx.add(sfx_clank(0.25 + 0.75 * s), t, 0.10 + 0.24 * s, p)
            if s > 0.65:
                deep.add(kick(75, 33, 0.6, 0.18), t, 0.22 * s)
                fx.add(sfx_hiss(0.5, 0.14), t + 0.03, 0.045 * s, p)
        elif kind == 'power_on':
            fx.add(sfx_power_on(dur or 2.4), t, 0.34 * s)
            deep.add(impact(0.5, 2.0), t, 0.20 * s)
            duck_events.append((t, 0.25 * s, 0.5))
        elif kind == 'light_ripple':
            d = dur or 0.8
            banks = max(1, int(round(d / 0.4)))
            for b in range(banks):
                tb = t + b * d / banks
                fx.add(sfx_ripple(min(0.4, d), (ripple_i * 2) % 7), tb, 0.085 * s, -0.6 + 1.2 * b / max(1, banks - 1))
                fx.add(sfx_clank(0.75, 96 + 13 * ripple_i, 0.8), tb, 0.12 * s, -0.4 + 0.8 * b / max(1, banks - 1))
                ripple_i += 1
        elif kind in ('engine_spool', 'spool'):
            d = dur or max(1.0, 30.0 - t)
            if t < 30.0 < t + d:
                d = 30.0 - t - 0.12
            amb.add(sfx_spool(d), t, 0.34 * s)
        elif kind in ('clamp_open', 'clamp'):
            p = pan if pan is not None else float(np.clip(RNG.standard_normal() * 0.5, -0.8, 0.8))
            fx.add(sfx_clank(1.0, 74 + 16 * RNG.random(), 2.2), t, 0.34 * s, p)
            fx.add(sfx_hiss(1.1, 0.3), t + 0.04, 0.12 * s, p)
            fx.add(sfx_servo(0.9, 130, 210), t + 0.1, 0.05 * s, p)
        elif kind == 'ignition':
            deep.add(impact(1.3, 4.0), t, 0.95 * s)
            fx.add(sfx_whoosh(1.6, 0.12, 200, 5000), t - 0.05, 0.34 * s)
            fx.add(sfx_clank(1.0, 48, 2.0), t, 0.2 * s)
            amb.add(sfx_roar(min((dur or 4.0), DUR - t), 0.12, 2.0), t, 0.24 * s)
            duck_events.append((t + 0.05, 0.35 * s, 0.35))
        elif kind == 'launch':
            d = min(dur or 6.0, DUR - t)
            amb.add(sfx_roar(min(d + 1.6, DUR - t), 0.9, 2.4), t, 0.28 * s)
            deep.add(sfx_rumble(min(d, 4.0), 1.0), t, 0.30 * s)
        elif kind == 'shake':
            deep.add(sfx_rumble(dur or 2.0, 1.0), t, 0.42 * s)
        elif kind in ('pass_by', 'flyby'):
            d = max(2.4, dur or 3.0)
            fx.add(sfx_whoosh(d, 0.45, 120, 2200), t - d * 0.45, 0.48 * s)
            r = sfx_roar(d, d * 0.42, d * 0.5)
            fx.add(r, t - d * 0.45, 0.22 * s)
            deep.add(impact(0.7, 2.4), t, 0.24 * s)
            duck_events.append((t, 0.18 * s, 0.4))
        elif kind == 'title':
            deep.add(impact(1.0, 3.0), t, 0.36 * s)
            for i, n in enumerate(('D5', 'A5', 'D6', 'F#6')):
                fx.add(bell(hz(n), 3.0, 1.1, 0.25), t + i * 0.06, 0.055 * s, -0.5 + i * 0.33)
            fx.add(sfx_whoosh(1.2, 0.75, 800, 7000), t - 0.9, 0.07 * s)
        elif kind in ('reveal', 'sunrise'):
            deep.add(impact(0.9, 3.0), t, 0.30 * s)
            fx.add(sfx_whoosh(2.0, 0.5, 300, 5000), t - 1.0, 0.12 * s)
        elif kind == 'power_up':
            amb.add(sfx_spool(dur or 5.0), t, 0.18 * s)
        elif kind in ('drone', 'comms'):
            fx.add(sfx_chirp(1800 + 900 * RNG.random()), t, 0.05 * s, pan or 0.0)
        elif kind == 'servo':
            fx.add(sfx_servo(dur or 0.7), t, 0.07 * s, pan or 0.0)
        else:
            print('note: unknown cue type', kind)
            fx.add(tick(0.1, 3000, 0.02), t, 0.12 * s)
    if weld_open:
        t0, s0 = weld_open
        fx.add(sfx_weld(2.0, s0), t0, 0.34)
    return fx, amb, deep, duck_events

def ambience(cues):
    """Quiet yard bed: air, distant work, radio blips. Vacuum is silent; cinema is not."""
    b = Bus()
    d = 31.0
    t = tt(d)
    for c in range(2):
        air = lp(noise(d), 320) * 0.9 + bp(noise(d), 900, 2200) * 0.07
        b.x[:len(t), c] += air * env_adsr(d, 1.0, 1.0) * 0.045
    hum = np.sin(2 * np.pi * 47 * t) * 0.5 + np.sin(2 * np.pi * 94.3 * t) * 0.22
    b.add(hum * env_adsr(d, 2.0, 1.5), 0.0, 0.045)
    for _ in range(46):
        when = 5.0 + RNG.random() * 23.0
        b.add(sfx_clank(0.15, 350 + 1000 * RNG.random(), 0.5), when, 0.012 + 0.02 * RNG.random(), RNG.random() * 1.8 - 0.9)
    for when in (1.1, 6.4, 9.7, 14.1, 19.3, 24.9, 29.0):
        pan = RNG.random() * 1.2 - 0.6
        b.add(sfx_chirp(1500, 0.09), when, 0.022, pan)
        b.add(sfx_chirp(2100, 0.12), when + 0.13, 0.018, pan)
    return b

# ------------------------------------------------------------------ master
def k_weight(x):
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x, axis=0)
    return signal.lfilter([1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621], y, axis=0)

def lufs(x):
    y = k_weight(x) ** 2
    blk, hop = int(0.4 * SR), int(0.1 * SR)
    p = np.array([y[i:i + blk].mean(axis=0).sum() for i in range(0, len(y) - blk + 1, hop)])
    p = p[-0.691 + 10 * np.log10(p + 1e-12) > -70]
    rel = -0.691 + 10 * np.log10(p.mean()) - 10
    p = p[-0.691 + 10 * np.log10(p) > rel]
    return -0.691 + 10 * np.log10(p.mean())

def true_peak(x):
    return float(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max())

def limiter(x, ceiling):
    os4 = np.abs(signal.resample_poly(x, 4, 1, axis=0))[:len(x) * 4]
    pk = np.maximum(os4.reshape(len(x), 4, 2).max(axis=(1, 2)), np.abs(x).max(axis=1))
    g = np.minimum(1.0, ceiling / (pk + 1e-12))
    look = int(0.004 * SR)
    g = minimum_filter1d(g, 2 * look + 1)
    rel = np.exp(-1 / (0.09 * SR))
    out = np.empty_like(g)
    s = 1.0
    for i, v in enumerate(g.tolist()):
        s = v if v < s else v + (s - v) * rel
        out[i] = s
    out = uniform_filter1d(out, look)
    return x * out[:, None], out

def compressor(x, thresh_db=-17.0, ratio=2.0, attack=0.012, release=0.18):
    hop = 48
    rms = np.sqrt(uniform_filter1d((x ** 2).mean(axis=1), int(0.01 * SR)) + 1e-12)[::hop]
    lvl = 20 * np.log10(rms)
    target = -np.maximum(0, lvl - thresh_db) * (1 - 1 / ratio)
    a, r = np.exp(-hop / (attack * SR)), np.exp(-hop / (release * SR))
    s = 0.0
    gr = np.empty_like(target)
    for i, v in enumerate(target.tolist()):
        k = a if v < s else r
        s = v + (s - v) * k
        gr[i] = s
    g = 10 ** (np.interp(np.arange(len(x)), np.arange(len(gr)) * hop, gr) / 20)
    return x * g[:, None]

def duck_curve(events):
    g = np.ones(N)
    t = np.arange(N) / SR
    for when, depth, hold in events:
        k = np.where(t < when, 0, np.where(t < when + hold, 1, np.exp(-(t - when - hold) / 0.5)))
        k *= np.clip((t - (when - 0.04)) / 0.04, 0, 1)
        g *= 1 - np.clip(depth, 0, 0.8) * k
    return g[:, None]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cues', default='out/cues.json')
    ap.add_argument('--out', default='out/soundtrack.wav')
    ap.add_argument('--target', type=float, default=-14.0)
    ap.add_argument('--ceiling', type=float, default=-1.6)
    ap.add_argument('--stems', action='store_true')
    a = ap.parse_args()
    cues = sorted(json.loads((ROOT / a.cues).read_text()), key=lambda c: c['t'])
    print(f'{len(cues)} cues')

    pads, lead, drums, low = score()
    fx, amb, deep, duck_events = effects(cues)
    bed = ambience(cues)

    hall = reverb_ir(2.8, 2.6, 1.4, 3.2, 0.028)
    space = reverb_ir(1.6, 1.3, 0.8, 1.8, 0.012)

    music = pads.x * 1.0 + lead.x + drums.x * 0.95 + low.x * 0.9
    music_send = pads.x * 0.55 + lead.x * 0.75 + drums.x * 0.22
    music = music + reverb(hp(music_send, 180), hall) * 0.85
    sfx = fx.x + amb.x + deep.x
    sfx = sfx + reverb(hp(fx.x + amb.x * 0.15, 220), space) * 0.55 + reverb(hp(fx.x, 300), hall) * 0.18

    # the breath before ignition: everything drops away 29.68-30.0
    t = np.arange(N) / SR
    gap = 1 - 0.94 * np.clip((t - 29.62) / 0.09, 0, 1) * np.clip((29.985 - t) / 0.012, 0, 1)
    music = music * duck_curve(duck_events) * gap[:, None]
    # the last clamp (29.85 s) lands inside the breath, so it stays audible
    sfx = sfx - (amb.x * 0.9 + deep.x * 0.5) * (1 - gap[:, None])

    mix = music * 0.92 + sfx * 0.95 + bed.x
    mix = hp(mix, 26, 3)
    # gentle tilt: tame sub, add a little air
    mix = mix - 0.18 * lp(mix, 70) + 0.03 * hp(mix, 6000)
    # fade in/out
    fade = np.clip(t / 0.12, 0, 1) * np.clip((DUR - t) / 0.9, 0, 1) ** 1.4
    mix *= fade[:, None]

    mix *= 10 ** ((-20 - lufs(mix)) / 20)  # nominal level into the bus compressor
    mix = compressor(mix, -18.0, 2.0)

    ceiling = 10 ** (a.ceiling / 20)
    gain_db = a.target - lufs(mix)
    knee = ceiling * 0.8
    for _ in range(6):
        y = mix * 10 ** (gain_db / 20)
        # soft clip the short transients first so the limiter does not have to pump
        over = np.abs(y) > knee
        y[over] = np.sign(y[over]) * (knee + (ceiling * 1.5 - knee) * np.tanh((np.abs(y[over]) - knee) / (ceiling * 1.5 - knee)))
        out, g = limiter(y, ceiling)
        cur = lufs(out)
        if abs(cur - a.target) < 0.05:
            break
        gain_db += (a.target - cur) * 1.15
    tp = true_peak(out)
    print(f'integrated {lufs(out):.2f} LUFS, true peak {20 * np.log10(tp):.2f} dBTP, max limiting {-20 * np.log10(g.min()):.1f} dB')
    gr = -20 * np.log10(g)
    print('limiter GR dB per second:', ' '.join(f'{gr[i * SR:(i + 1) * SR].max():.0f}' for i in range(int(DUR))))
    path = ROOT / a.out
    path.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(path, SR, out.astype(np.float32))
    if a.stems:
        for name, x in (('music', music), ('sfx', sfx)):
            wavfile.write(path.with_name(f'stem_{name}.wav'), SR, (x / (np.abs(x).max() + 1e-9) * 0.9).astype(np.float32))
    for sec_a, sec_b in ((0, 5), (5, 13), (13, 23), (23, 30), (30, 35), (35, 40)):
        seg = out[sec_a * SR:sec_b * SR]
        print(f'  {sec_a:2d}-{sec_b:2d}s  rms {10 * np.log10((seg ** 2).mean() + 1e-12):6.1f} dB   peak {20 * np.log10(np.abs(seg).max() + 1e-9):5.1f} dB')
    print('->', path)

if __name__ == '__main__':
    main()
