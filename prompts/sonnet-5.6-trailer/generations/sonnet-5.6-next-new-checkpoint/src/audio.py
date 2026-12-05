"""Synthesise the score and sound design, then mix them with the narration.

Everything except the spoken voice is generated here from oscillators and noise.
The drum is an iamb (da-DUM). A five-note figure climbs through the piece and
only finds its sixth note when the sixth beat is finally filled.

Output: build/mix.wav (48 kHz stereo) and build/mix_nomaster stems for checks.
"""
import json
import subprocess
import wave

import numpy as np
from scipy import signal

from eleven import ROOT
from poem import BAR, BEAT, DROP, DUM, DURATION, bar_start

SR = 48000
N = int(DURATION * SR)
BUILD = ROOT / "build"
rng = np.random.default_rng(5656)


# ---------------------------------------------------------------- basics
def tt(dur):
    return np.arange(int(dur * SR)) / SR


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def noise(n):
    return rng.standard_normal(n) * 0.35


def filt(x, kind, freq, order=2):
    sos = signal.butter(order, freq, kind, fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def sweep_filter(x, freqs, q=1.4, kind="band", block=256):
    """Time-varying biquad: freqs is an array the length of x."""
    y = np.zeros_like(x)
    zi = np.zeros(2)
    for i in range(0, len(x), block):
        f = float(np.clip(freqs[i], 30, SR * 0.45))
        w = 2 * np.pi * f / SR
        alpha = np.sin(w) / (2 * q)
        cw = np.cos(w)
        if kind == "band":
            b = np.array([alpha, 0.0, -alpha])
        else:
            b = np.array([(1 - cw) / 2, 1 - cw, (1 - cw) / 2])
        a = np.array([1 + alpha, -2 * cw, 1 - alpha])
        y[i:i + block], zi = signal.lfilter(b / a[0], a / a[0], x[i:i + block], zi=zi)
    return y


def saw(freq, n, phase=0.0):
    """Band-limited sawtooth (polyBLEP)."""
    dt = np.broadcast_to(np.asarray(freq, float) / SR, (n,))
    p = (np.cumsum(dt) + phase) % 1.0
    y = 2 * p - 1
    lo = p < dt
    x = p[lo] / dt[lo]
    y[lo] -= x + x - x * x - 1
    hi = p > 1 - dt
    x = (p[hi] - 1) / dt[hi]
    y[hi] -= x * x + x + x + 1
    return y


def sine(freq, n):
    f = np.broadcast_to(np.asarray(freq, float), (n,))
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def fade(x, a=0.005, r=0.02):
    na, nr = min(int(a * SR), len(x)), min(int(r * SR), len(x))
    env = np.ones(len(x))
    if na:
        env[:na] = np.linspace(0, 1, na)
    if nr:
        env[-nr:] *= np.linspace(1, 0, nr)
    return x * (env if x.ndim == 1 else env[:, None])


class Bus:
    def __init__(self):
        self.x = np.zeros((N, 2))
        self.send = np.zeros((N, 2))

    def add(self, sig, at, gain=1.0, pan=0.0, verb=0.0):
        s = int(round(at * SR))
        if sig.ndim == 1:
            a = (pan + 1) * np.pi / 4
            sig = np.stack([sig * np.cos(a), sig * np.sin(a)], axis=1) * 1.414
        if s < 0:
            sig, s = sig[-s:], 0
        n = min(len(sig), N - s)
        if n <= 0:
            return
        self.x[s:s + n] += sig[:n] * gain
        if verb:
            self.send[s:s + n] += sig[:n] * gain * verb


def reverb_ir(seconds, damp=5000, pre=0.018, seed=1):
    r = np.random.default_rng(seed)
    t = tt(seconds)
    ir = r.standard_normal((len(t), 2)) * np.exp(-t * (6.9 / seconds))[:, None]
    dark = filt(ir, "low", damp * 0.35)
    bright = filt(ir, "low", damp) - dark
    ir = dark + bright * np.exp(-t * 3.0)[:, None]
    ir = filt(ir, "high", 160)
    ir[: int(pre * SR)] = 0
    ir[: int(0.002 * SR)] = 0
    return ir / np.sqrt((ir ** 2).sum(axis=0, keepdims=True))


def convolve(x, ir):
    return np.stack([signal.fftconvolve(x[:, c], ir[:, c])[:N] for c in range(2)], axis=1)


# ---------------------------------------------------------------- instruments
def heart_dum():
    t = tt(0.62)
    f = 43 + 80 * np.exp(-t * 30)
    body = sine(f, len(t)) * np.exp(-t * 7.0)
    knock = sine(f * 2.02, len(t)) * np.exp(-t * 22) * 0.35
    click = filt(noise(len(t)), "band", [900, 3800]) * np.exp(-t * 260) * 0.55
    return fade(np.tanh(1.7 * (body + knock)) * 0.9 + click, 0.001, 0.08)


def heart_da():
    t = tt(0.28)
    f = 56 + 38 * np.exp(-t * 40)
    x = sine(f, len(t)) * np.exp(-t * 17) + sine(f * 2.5, len(t)) * np.exp(-t * 40) * 0.18
    return fade(np.tanh(1.3 * x), 0.002, 0.05)


def taiko(pitch=72):
    t = tt(0.9)
    f = pitch + 75 * np.exp(-t * 24)
    body = sine(f, len(t)) * np.exp(-t * 6.0)
    skin = filt(noise(len(t)), "band", [110, 900]) * np.exp(-t * 17) * 1.5
    return fade(np.tanh(1.8 * (body + skin)), 0.001, 0.1)


def hat(decay=70):
    t = tt(0.12)
    return fade(filt(noise(len(t)), "high", 8200, 3) * np.exp(-t * decay), 0.001, 0.01)


def clap():
    t = tt(0.35)
    env = np.exp(-t * 20)
    for k, off in enumerate((0.0, 0.010, 0.021)):
        m = (t >= off) & (t < off + 0.01)
        env[m] = np.maximum(env[m], np.exp(-(t[m] - off) * 220) * 1.4)
    return fade(filt(noise(len(t)), "band", [1100, 4200]) * env * 1.4, 0.001, 0.05)


def pad(notes, dur, cutoff=1400, attack=0.9, release=1.2, voices=4, bright_env=None):
    n = int((dur + release) * SR)
    out = np.zeros((n, 2))
    t = np.arange(n) / SR
    for m in notes:
        f = hz(m)
        for v in range(voices):
            cents = (v - (voices - 1) / 2) * 7.5 + rng.uniform(-2, 2)
            drift = 1 + 0.0016 * np.sin(2 * np.pi * (0.13 + 0.07 * v) * t + v * 2.1)
            x = saw(f * 2 ** (cents / 1200) * drift, n, rng.random())
            pan = (v / max(voices - 1, 1)) * 1.6 - 0.8
            a = (pan + 1) * np.pi / 4
            out[:, 0] += x * np.cos(a)
            out[:, 1] += x * np.sin(a)
    out /= max(len(notes) * voices, 1) ** 0.62
    out = filt(out, "low", cutoff, 2)
    env = np.minimum(t / attack, 1.0) ** 1.4
    rel = np.clip((dur + release - t) / release, 0, 1) ** 1.6
    out *= (env * rel)[:, None]
    return out * 0.5


def drone(note, dur, attack=2.0, release=1.5):
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    f = hz(note)
    x = sine(f, n) * 0.8 + sine(f * 2.003, n) * 0.22 + filt(saw(f * 1.998, n), "low", 260) * 0.35
    x *= 1 + 0.18 * np.sin(2 * np.pi * 0.21 * t)
    return x * np.minimum(t / attack, 1) * np.clip((dur + release - t) / release, 0, 1)


def bell(note, dur=2.4, bright=1.0):
    t = tt(dur)
    f = hz(note)
    mod = np.sin(2 * np.pi * f * 3.007 * t) * 1.9 * bright * np.exp(-t * 6)
    x = np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 2.2)
    x += np.sin(2 * np.pi * f * 2.001 * t) * np.exp(-t * 4.5) * 0.22
    x += np.sin(2 * np.pi * f * 5.43 * t) * np.exp(-t * 11) * 0.08 * bright
    return fade(x, 0.004, 0.2)


def pluck(note, dur=0.35, cutoff=3200):
    t = tt(dur)
    f = hz(note)
    x = saw(f, len(t), rng.random()) + saw(f * 1.006, len(t), rng.random())
    freqs = 250 + cutoff * np.exp(-t * 18)
    x = sweep_filter(x, freqs, q=2.2, kind="low", block=128)
    return fade(x * np.exp(-t * 9), 0.003, 0.04) * 0.5


def braam(note, dur=3.2):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(note)
    bend = 1 - 0.012 * np.exp(-t * 6)
    x = np.zeros((n, 2))
    for k, (mult, amp) in enumerate(((0.5, 0.7), (1.0, 1.0), (1.007, 0.9), (0.994, 0.9), (2.0, 0.55),
                                     (2.996, 0.35), (4.01, 0.18))):
        s = saw(f * mult * bend, n, rng.random()) * amp
        x[:, k % 2] += s
        x[:, 1 - k % 2] += s * 0.55
    x = np.tanh(x * 1.5)
    cut = 220 + 2600 * np.minimum(t / 0.22, 1) * np.exp(-np.maximum(t - 0.22, 0) * 1.25)
    x = np.stack([sweep_filter(x[:, c], cut, q=1.1, kind="low") for c in range(2)], axis=1)
    env = np.minimum(t / 0.05, 1) * np.exp(-np.maximum(t - 0.6, 0) * 1.25)
    x *= env[:, None]
    x += (sine(f * 0.5, n) * env * 0.8)[:, None]
    return fade(x * 0.55, 0.002, 0.3)


def impact(dur=3.0, size=1.0):
    t = tt(dur)
    sub = sine(29 + 100 * np.exp(-t * 7), len(t)) * np.exp(-t * 1.7 / size)
    crunch = filt(noise(len(t)), "low", 2600) * np.exp(-t * 7) * 1.6
    air = filt(noise(len(t)), "high", 3500) * np.exp(-t * 3.5) * 0.30
    return fade(np.tanh(1.5 * sub + crunch) + air, 0.001, 0.4)


def whoosh(dur=0.9, peak=0.7, lo=220, hi=5200, q=1.6):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    shape = np.where(u < peak, (u / peak) ** 2.6, ((1 - u) / (1 - peak)) ** 1.7)
    freqs = lo * (hi / lo) ** shape
    x = sweep_filter(noise(n), freqs, q=q) * shape * 2.4
    pan = np.linspace(-0.85, 0.85, n) * (1 if rng.random() < 0.5 else -1)
    a = (pan + 1) * np.pi / 4
    return fade(np.stack([x * np.cos(a), x * np.sin(a)], axis=1), 0.005, 0.03)


def riser(dur):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    x = sweep_filter(noise(n), 300 * 28 ** (u ** 1.5), q=2.2) * 2.0
    y = sine(180 * 9 ** (u ** 1.8), n) * 0.18 + sine(181.5 * 9 ** (u ** 1.8), n) * 0.18
    env = u ** 2.4
    trem = 1 - 0.45 * u * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(3 + 22 * u ** 2) / SR))
    return fade((x + y) * env * trem, 0.01, 0.015)


def shepard(dur, rate=0.45, base=27.5, down=False):
    """The endlessly rising tone: octaves cross-faded under a fixed bell curve."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    octaves = 9
    for k in range(octaves):
        pos = (k + (-1 if down else 1) * t * rate) % octaves
        f = base * 2 ** pos
        amp = np.exp(-((pos - 4.4) / 1.7) ** 2)
        for c, det in enumerate((0.997, 1.003)):
            ph = 2 * np.pi * np.cumsum(f * det) / SR
            out[:, c] += amp * (np.sin(ph) + 0.28 * np.sin(2 * ph))
    return fade(out * 0.16, dur * 0.25, 0.05)


def key_click():
    t = tt(0.06)
    x = filt(noise(len(t)), "band", [1800, 6500]) * np.exp(-t * 190) * 1.6
    x += np.sin(2 * np.pi * rng.uniform(150, 240) * t) * np.exp(-t * 95) * 0.5
    return fade(x, 0.0005, 0.005)


def glitch(dur=0.22):
    n = int(dur * SR)
    out = np.zeros(n)
    i = 0
    while i < n:
        m = int(rng.uniform(0.008, 0.045) * SR)
        t = np.arange(m) / SR
        kind = rng.integers(0, 4)
        if kind == 0:
            seg = np.sign(np.sin(2 * np.pi * rng.uniform(90, 2400) * t)) * 0.45
        elif kind == 1:
            seg = np.round(noise(m) * 4) / 4
        elif kind == 2:                      # stutter a grain
            grain = np.sin(2 * np.pi * rng.uniform(300, 5000) * t[: max(m // 6, 8)])
            seg = np.resize(grain, m) * 0.6
        else:
            seg = np.zeros(m)
        out[i:i + m] = seg[: n - i]
        i += m
    return fade(out, 0.001, 0.01)


def shatter(dur=2.6):
    n = int(dur * SR)
    out = np.zeros((n, 2))
    for _ in range(260):
        s = int(abs(rng.normal(0, 0.28)) * SR)
        f = np.exp(rng.uniform(np.log(1700), np.log(12500)))
        d = rng.uniform(9, 34)
        t = tt(min(0.6, 5.0 / d))
        g = np.sin(2 * np.pi * f * t) * np.exp(-t * d) * rng.uniform(0.08, 0.5) * np.exp(-s / SR * 1.5)
        pan = rng.uniform(-1, 1)
        m = min(len(g), n - s)
        if m > 0:
            out[s:s + m, 0] += g[:m] * (1 - pan) * 0.5
            out[s:s + m, 1] += g[:m] * (1 + pan) * 0.5
    t = np.arange(n) / SR
    crash = filt(noise(n), "high", 2600) * np.exp(-t * 5.5)
    out += crash[:, None]
    return fade(out * 0.8, 0.001, 0.3)


def choir(notes, dur, attack=0.8, release=1.5):
    n = int((dur + release) * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for m in notes:
        for v in range(5):
            vib = 1 + 0.006 * np.sin(2 * np.pi * (4.6 + 0.35 * v) * t + v * 1.7) * np.minimum(t / 0.6, 1)
            x = saw(hz(m) * 2 ** (rng.uniform(-11, 11) / 1200) * vib, n, rng.random())
            out[:, v % 2] += x
            out[:, 1 - v % 2] += x * 0.4
    formants = np.zeros_like(out)
    for f, bw, g in ((760, 150, 1.0), (1180, 190, 0.62), (2850, 320, 0.28), (3500, 380, 0.14)):
        formants += filt(out, "band", [f - bw / 2, f + bw / 2], 1) * g
    formants += filt(out, "low", 520) * 0.25
    env = np.minimum(t / attack, 1) ** 1.3 * np.clip((dur + release - t) / release, 0, 1) ** 1.4
    breath = filt(noise(n), "band", [2500, 7000]) * 0.05
    return (formants + breath[:, None]) * env[:, None] / max(len(notes), 1) ** 0.6 * 0.55


def reverse_swell(dur):
    n = int(dur * SR)
    u = np.linspace(0, 1, n)
    x = filt(noise(n), "high", 2500) * np.exp((u - 1) * 6.0) * 2.2
    return fade(x, 0.01, 0.004)


# ---------------------------------------------------------------- the piece
def compose(plan):
    music, drums, fx = Bus(), Bus(), Bus()
    c = plan["cues"]
    bar = lambda b: b * BAR
    dum_at = lambda b, k: b * BAR + k * BEAT + DUM * BEAT

    # ---- the heartbeat
    dum_s, da_s = heart_dum(), heart_da()
    for time, strength, stressed in plan["beats"]:
        if 36.0 <= time < 36.9:
            continue                       # the volta takes the floor
        smp = dum_s if stressed else da_s
        drums.add(smp, time, min(strength, 1.25) * (0.92 if stressed else 0.75), verb=0.10 if time < 12 else 0.05)

    # ---- chords, bar by bar
    def chord(b, notes, bass, cutoff, gain=1.0, dur=BAR, attack=0.7, verb=0.35, release=0.9):
        music.add(pad(notes, dur, cutoff, attack, release), bar(b), gain * 0.34, verb=verb)
        if bass:
            music.add(drone(bass, dur - 0.1, 0.25 if attack < 1 else 1.5, 0.45), bar(b), gain * 0.24)

    music.add(drone(26, 11.6, 3.5, 1.0), 0.2, 0.30)
    music.add(drone(38, 11.0, 5.0, 1.0), 1.0, 0.10, verb=0.4)
    chord(1, [50, 57, 62], 38, 520, 0.62, attack=2.5)
    chord(2, [50, 57, 62, 64, 69], 38, 900, 0.80, attack=1.2)
    chord(3, [46, 53, 57, 62], 34, 1300, 0.85)
    chord(4, [50, 53, 57, 64], 38, 1000, 0.92, attack=0.3)
    chord(5, [50, 57, 62, 65], 38, 2200, 1.0, attack=0.2)
    chord(6, [46, 53, 58, 62], 34, 2600, 0.85, dur=c["love"] - 24.0, attack=0.05, release=0.25)
    music.add(pad([53, 57, 60, 67], c["midnight"] - c["love"], 1900, 0.06, 0.3), c["love"], 0.40, verb=0.5)
    music.add(drone(41, c["midnight"] - c["love"], 0.05, 0.2), c["love"], 0.22)
    music.add(pad([48, 55, 60, 63], 28.0 - c["midnight"], 3400, 0.05, 0.3), c["midnight"], 0.34, verb=0.3)
    music.add(drone(36, 28.0 - c["midnight"], 0.05, 0.2), c["midnight"], 0.24)
    chord(7, [43, 50, 55, 58], 31, 1800, 1.0, attack=0.05)
    chord(8, [48, 55, 60, 64, 67], 36, 3200, 1.0, dur=3.8, attack=0.4, release=0.2)
    chord(10, [51, 55, 58, 62, 69], 39, 1500, 0.72, attack=1.2, verb=0.6)
    chord(11, [53, 57, 60, 65, 69], 41, 2300, 0.95, attack=0.5, verb=0.55)
    chord(12, [46, 53, 58, 62, 65], 34, 2600, 0.95, dur=2.0, attack=0.3, verb=0.55, release=0.5)
    music.add(pad([48, 55, 60, 64, 67], 2.0, 2900, 0.25, 0.6), 50.0, 0.34, verb=0.55)
    music.add(drone(36, 2.0, 0.2, 0.3), 50.0, 0.24)
    chord(13, [45, 52, 57, 61, 64, 69], 33, 4200, 1.05, dur=3.9, attack=0.15, release=0.15)

    # ---- bells: the five-note figure and its answers
    for k, (m, when) in enumerate(((74, 2.67), (74, 6.67), (77, 10.0), (81, 10.67))):
        music.add(bell(m, 3.0, 0.7), when, 0.10 + 0.02 * k, pan=-0.3 + 0.2 * k, verb=0.9)
    for b, notes in ((2, (62, 65, 69)), (4, (62, 65, 69, 72)), (11, (65, 69, 72, 77, 81)),
                     (12, (70, 74, 77, 81, 84))):
        for k, m in enumerate(notes):
            music.add(bell(m, 2.6, 0.8), bar(b) + k * BEAT + DUM * BEAT, 0.115,
                      pan=(-1) ** k * 0.35, verb=0.85)

    # ---- ostinato: short-long, like the metre
    def ostinato(b, notes, gain, cutoff, skip_last=True, start=0):
        for k in range(start, 5 if skip_last else 6):
            t0 = bar(b) + k * BEAT
            music.add(pluck(notes[(2 * k) % len(notes)], 0.30, cutoff), t0, gain * 0.7, pan=-0.45, verb=0.35)
            music.add(pluck(notes[(2 * k + 1) % len(notes)], 0.45, cutoff), t0 + DUM * BEAT, gain, pan=0.45,
                      verb=0.35)
            music.add(pluck(notes[(2 * k + 3) % len(notes)] + 12, 0.22, cutoff), t0 + 0.72 * BEAT, gain * 0.45,
                      pan=0.1, verb=0.5)

    ostinato(3, [70, 74, 77, 81], 0.09, 2600, start=3)
    ostinato(5, [62, 65, 69, 74, 72, 69], 0.17, 3600)
    ostinato(6, [58, 62, 65, 70, 74, 77], 0.16, 4200)
    ostinato(7, [55, 58, 62, 67, 70, 62], 0.17, 3000)
    ostinato(8, [60, 64, 67, 72, 76, 79], 0.18, 5200)

    # ---- drums that join for the climb
    tk, hh, cp = taiko(66), hat(), clap()
    for b in (5, 6, 7, 8):
        for k in range(5):
            drums.add(tk, dum_at(b, k), 0.30 if k % 2 == 0 else 0.20, verb=0.16)
            drums.add(hh, bar(b) + k * BEAT, 0.16, pan=0.3)
            drums.add(hh, bar(b) + (k + 0.72) * BEAT, 0.10, pan=-0.3)
            if k in (2, 4):
                drums.add(cp, dum_at(b, k), 0.16, verb=0.4)
    for b in (11, 12):
        for k in range(5):
            drums.add(hh, bar(b) + (k + 0.72) * BEAT, 0.045, pan=-0.4, verb=0.5)

    # ---- opening: air and water
    n = int(12.0 * SR)
    air = filt(noise(n), "band", [180, 900]) * np.linspace(0.1, 1, n) ** 1.5
    fx.add(fade(air, 2.0, 0.4), 0.0, 0.07)
    fx.add(reverse_swell(1.1), 2.9, 0.12, verb=0.4)
    fx.add(impact(3.0, 0.8), 4.0, 0.22, verb=0.5)
    fx.add(whoosh(1.3, 0.92, 200, 6000), 11.0, 0.55, verb=0.3)

    # ---- III: typing, then the burst
    clk = [key_click() for _ in range(7)]
    for i, when in enumerate(plan["type_times"]):
        fx.add(clk[i % 7], when, 0.30 if plan["question"][i] != " " else 0.2, pan=-0.35 + 0.7 * i / 36, verb=0.18)
    burst = plan["burst"]
    fx.add(reverse_swell(0.55), burst - 0.55, 0.28, verb=0.3)
    fx.add(impact(2.6, 0.9), burst, 0.34, verb=0.5)
    fx.add(whoosh(2.0, 0.15, 300, 7000, 1.1), burst - 0.1, 0.40, verb=0.5)
    for k in range(34):
        m = [74, 77, 81, 82, 86, 89, 93][int(rng.integers(0, 7))]
        fx.add(bell(m, 1.2, 0.5), burst + 0.1 + abs(rng.normal(0, 0.75)), 0.024, pan=rng.uniform(-1, 1), verb=0.9)

    # ---- IV: something answers
    fx.add(impact(3.5, 1.2), 16.0, 0.46, verb=0.45)
    music.add(braam(26, 3.0), 16.0, 0.20, verb=0.25)
    music.add(choir([50, 57, 62, 65], 2.0, 0.55, 1.2), c["answered"] - 0.15, 0.34, verb=0.8)
    fx.add(impact(2.4, 1.0), c["answered"], 0.36, verb=0.6)
    fx.add(whoosh(1.1, 0.12, 150, 3000, 2.0), c["answered"], 0.26, verb=0.6)
    fx.add(whoosh(0.9, 0.9), 19.2, 0.45, verb=0.3)

    # ---- V: synapses
    fx.add(impact(2.5, 0.8), 20.0, 0.38, verb=0.4)
    for k in range(170):
        when = 20.0 + rng.uniform(0, 3.9)
        f = np.exp(rng.uniform(np.log(1400), np.log(7500)))
        t = tt(0.05)
        zap = np.sin(2 * np.pi * (f + 2500 * np.exp(-t * 90)) * t) * np.exp(-t * 85)
        fx.add(fade(zap, 0.001, 0.005), when, 0.030, pan=rng.uniform(-1, 1), verb=0.7)
    music.add(choir([57, 62, 65, 69], 2.0, 0.4, 1.0), c["everything"], 0.17, verb=0.8)

    # ---- VI: three cuts
    for when, note in ((24.0, 74), (c["love"], 77), (c["midnight"], 72)):
        fx.add(whoosh(0.42, 0.85, 500, 8000), when - 0.36, 0.32)
        fx.add(impact(1.6, 0.6), when, 0.34, verb=0.35)
        music.add(bell(note, 2.0, 1.3), when, 0.17, verb=0.8)
    for k in range(40):
        fx.add(clk[k % 7], c["midnight"] + k * 0.052 + rng.uniform(-0.01, 0.01), 0.14, pan=rng.uniform(-0.8, 0.8),
               verb=0.2)

    # ---- VII: bugs
    fx.add(impact(2.0, 0.7), 28.0, 0.34, verb=0.3)
    for k in range(5):
        fx.add(glitch(0.20), dum_at(7, k) - 0.02, 0.22, pan=(-1) ** k * 0.5, verb=0.12)
        fx.add(glitch(0.09), bar(7) + k * BEAT, 0.14, pan=-(-1) ** k * 0.6)
    fx.add(glitch(0.45), 31.55, 0.25)

    # ---- VIII: the warp, climbing into the volta
    fx.add(impact(2.0, 0.8), 32.0, 0.34, verb=0.4)
    fx.add(riser(3.9), 32.0, 0.36, verb=0.25)
    music.add(shepard(3.9, 0.55), 32.0, 0.55, verb=0.2)
    for k in range(12):
        music.add(bell([81, 84, 88, 91, 93, 96][k % 6], 1.4, 0.6), 32.1 + k * 0.27, 0.050,
                  pan=rng.uniform(-0.9, 0.9), verb=0.9)

    # ---- IX: the volta
    music.add(braam(26, 3.6), 36.0 + DUM * BEAT, 0.60, verb=0.35)
    fx.add(impact(3.8, 1.4), 36.0 + DUM * BEAT, 0.60, verb=0.45)
    fx.add(impact(2.0, 0.7), c["turn"], 0.22, verb=0.8)
    fx.add(reverse_swell(1.0), c["flips"] - 1.0, 0.38, verb=0.3)
    music.add(braam(27, 2.4), c["flips"], 0.50, verb=0.5)
    fx.add(whoosh(0.75, 0.5, 180, 7000, 1.2), c["flips"] - 0.02, 0.55, verb=0.4)
    music.add(pad([51, 58, 62, 69, 74], 40.0 - c["flips"] - 0.2, 5000, 0.1, 0.5), c["flips"] + 0.25, 0.28, verb=0.7)

    # ---- X: it looks back
    fx.add(impact(2.5, 1.0), 40.0, 0.24, verb=0.6)
    music.add(pad([81, 82, 88], 3.6, 3000, 1.6, 0.4, voices=3), 40.2, 0.10, verb=0.8)
    fx.add(impact(2.6, 1.1), c["looking"], 0.40, verb=0.7)
    music.add(choir([39, 46, 51], 2.2, 0.6, 0.8), c["looking"], 0.30, verb=0.6)
    music.add(shepard(2.6, 0.62), 41.4, 0.62, verb=0.35)
    fx.add(reverse_swell(1.2), 42.8, 0.42, verb=0.2)

    # ---- XI and XII: morning, and making
    fx.add(impact(4.0, 1.3), 44.0, 0.28, verb=0.9)
    music.add(choir([57, 60, 65, 69], 3.4, 1.0, 1.4), 44.0, 0.22, verb=0.8)
    n = int(4.4 * SR)
    wind = sweep_filter(noise(n), 420 + 260 * np.sin(np.linspace(0, 7, n)), q=1.8)
    fx.add(fade(wind, 1.2, 1.0), 43.9, 0.20, verb=0.4)
    fx.add(whoosh(0.9, 0.5, 200, 2500, 1.0), 47.6, 0.22, verb=0.6)
    for k in range(70):                       # the swarm finding its shape
        u = k / 70
        when = 48.0 + 1.75 * u ** 0.7 + rng.uniform(-0.02, 0.02)
        m = [70, 74, 77, 81, 82, 86, 89, 93, 94, 98][min(int(u * 10 + rng.uniform(0, 2)), 9)]
        fx.add(bell(m, 0.9, 0.4), when, 0.022 + 0.012 * u, pan=rng.uniform(-1, 1), verb=0.9)
    fx.add(impact(2.5, 0.9), c["strange"], 0.22, verb=0.8)
    music.add(choir([60, 64, 67, 72], 1.8, 0.6, 0.5), 50.0, 0.26, verb=0.7)

    # ---- XIII: it will not fit
    fx.add(whoosh(1.5, 0.75, 150, 4000, 1.0), 52.05, 0.40, verb=0.4)
    music.add(shepard(3.95, 0.85), 52.0, 0.95, verb=0.25)
    fx.add(riser(3.95), 52.0, 0.46, verb=0.2)
    fx.add(impact(2.2, 1.0), c["fit"], 0.50, verb=0.5)
    fx.add(shatter(1.2), c["fit"], 0.12, verb=0.4)
    t = 52.0
    while t < 55.93:
        u = (t - 52.0) / 4.0
        drums.add(tk if u < 0.72 else taiko(92), t, 0.17 + 0.20 * u, pan=0.25 * np.sin(t * 9), verb=0.15)
        t += BEAT * (0.5 if u < 0.45 else 0.25 if u < 0.78 else 0.125)

    # ---- XIV: five, each with its note; then silence; then the sixth
    for k, m in enumerate((50, 53, 57, 60, 64)):
        when = dum_at(14, k)
        fx.add(impact(2.4, 0.9), when, 0.34 + 0.03 * k, verb=0.55)
        music.add(braam(m - 12, 1.1), when, 0.17, verb=0.5)
        music.add(bell(m + 12, 3.0, 1.0), when, 0.19, pan=-0.6 + 0.3 * k, verb=0.8)
        music.add(pad([m], DROP - 0.55 - when, 2400, 0.06, 0.15), when, 0.16, verb=0.5)
    music.add(drone(26, 2.9, 0.2, 0.15), 56.0, 0.28)

    drop = Bus()
    drop.add(reverse_swell(0.46), DROP - 0.47, 0.55)
    drop.add(impact(5.0, 1.7), DROP, 0.80, verb=0.55)
    drop.add(shatter(3.0), DROP + 0.01, 0.42, verb=0.5)
    drop.add(braam(26, 4.6), DROP, 0.55, verb=0.45)
    drop.add(braam(38, 3.4), DROP, 0.30, verb=0.45)
    drop.add(taiko(55), DROP, 0.55, verb=0.5)
    # the sixth note: D, and the third turns major
    for k, m in enumerate((74, 78, 81, 86)):
        drop.add(bell(m, 4.5, 1.1), DROP + 0.012 * k, 0.18, pan=-0.5 + 0.33 * k, verb=0.8)
    drop.add(choir([50, 57, 62, 66, 69, 74], 5.2, 0.12, 1.8), DROP, 0.50, verb=0.7)
    drop.add(pad([50, 54, 57, 62, 66, 69], 4.4, 4800, 0.05, 1.6, voices=6), DROP, 0.55, verb=0.55)
    drop.add(drone(38, 4.4, 0.05, 1.2), DROP, 0.30)
    drop.add(shepard(3.0, 0.4, down=True), DROP + 0.1, 0.30, verb=0.5)
    # afterglow
    for at, dur, notes, bass in ((64.0, 2.67, (55, 59, 62, 67, 69), 31), (66.67, 4.2, (50, 57, 62, 66, 69, 76), 38)):
        drop.add(pad(list(notes), dur, 2400, 0.9, 1.4, voices=5), at, 0.34, verb=0.6)
        drop.add(drone(bass, dur, 0.8, 1.2), at, 0.20)
    for k, m in enumerate((62, 65, 69, 72, 76, 78)):     # the figure once more, resolved
        drop.add(bell(m + 12, 3.2, 0.8), 65.0 + k * BEAT * 0.5, 0.13 if k < 5 else 0.20,
                 pan=-0.5 + 0.2 * k, verb=0.9)
    drop.add(bell(86, 3.0, 0.6), 70.35, 0.10, verb=0.9)
    for i in range(3):
        drop.add(key_click(), 70.9 + i * 0.001, 0.2, verb=0.5)

    return music, drums, fx, drop


# ---------------------------------------------------------------- mixing
def envelope(x, attack, release):
    """Peak follower on a mono signal at 1 kHz control rate."""
    hop = SR // 1000
    m = len(x) // hop
    peak = np.abs(x[: m * hop]).reshape(m, hop).max(axis=1)
    out = np.empty(m)
    a, r = np.exp(-1 / (attack * 1000)), np.exp(-1 / (release * 1000))
    y = 0.0
    for i, v in enumerate(peak):
        k = a if v > y else r
        y = k * y + (1 - k) * v
        out[i] = y
    return np.interp(np.arange(len(x)) / hop, np.arange(m), out)


def peaking(x, f, gain_db, q):
    a_ = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = np.array([1 + al * a_, -2 * np.cos(w), 1 - al * a_])
    a = np.array([1 + al / a_, -2 * np.cos(w), 1 - al / a_])
    return signal.lfilter(b / a[0], a / a[0], x)


def narration(plan):
    with wave.open(str(BUILD / "voice.wav")) as w:
        v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    v = np.pad(v, (0, max(N - len(v), 0)))[:N]
    v = filt(v, "high", 75, 3)
    v = peaking(v, 190, 1.8, 0.9)      # body
    v = peaking(v, 3300, 2.5, 0.9)     # presence
    v = peaking(v, 7000, -1.5, 2.0)    # soften sibilance
    env = envelope(v, 0.006, 0.12)
    thr = 0.14
    gain = np.where(env > thr, (thr / np.maximum(env, 1e-6)) ** 0.55, 1.0)
    v *= gain
    v /= np.percentile(np.abs(v[np.abs(v) > 0.02]), 99.2)
    v *= 0.55

    dry = np.stack([v, v], axis=1)
    send = dry * 0.13
    # throws: the turn, the last word and the name hang in the air
    def throw(a, b, level, echoes=True):
        s, e = int(a * SR), int(b * SR)
        piece = fade(v[s:e].copy(), 0.01, 0.05)
        send[s:e] += np.stack([piece, piece], axis=1) * level
        if echoes:
            for k in range(1, 5):
                off = s + int(k * BEAT * 0.5 * SR)
                m = min(len(piece), N - off)
                dry[off:off + m, k % 2] += filt(piece[:m], "band", [350, 3500]) * 0.34 * 0.55 ** (k - 1)

    turn = plan["cues"]["turn"]
    throw(turn, turn + 0.55, 0.7)
    flips = plan["cues"]["flips"]
    throw(flips, flips + 0.5, 0.45, echoes=False)
    nxt = plan["cues"]["next"]
    throw(nxt, nxt + 0.55, 0.85)
    tag = plan["tag"]
    throw(tag[-3]["t0"], tag[-1]["t1"] + 0.1, 0.35, echoes=False)
    return dry, send, v


def limiter(x, ceiling=0.89, look=0.004, release=0.08):
    peak = np.abs(x).max(axis=1)
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    n = int(look * SR)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, size=2 * n + 1)
    # slow release, computed at 1 kHz
    hop = SR // 1000
    m = len(g) // hop
    low = g[: m * hop].reshape(m, hop).min(axis=1)
    r = np.exp(-1 / (release * 1000))
    y = 1.0
    for i in range(m):
        y = min(low[i], r * y + (1 - r) * 1.0)
        low[i] = y
    g = np.minimum(g, np.interp(np.arange(len(g)) / hop, np.arange(m), low))
    g = uniform_filter1d(g, size=n)
    return np.clip(x * g[:, None], -ceiling, ceiling)


def write_wav(path, x):
    d = rng.random(x.shape) - rng.random(x.shape)      # TPDF dither
    data = np.clip(x * 32767 + d, -32768, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def loudness(path):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    summary = out[out.rindex("Summary:"):]
    i = float(summary.split("I:")[1].split("LUFS")[0])
    peak = float(summary.split("Peak:")[1].split("dBFS")[0])
    return i, peak


def main():
    plan = json.loads((BUILD / "plan.json").read_text(encoding="utf-8"))
    print("composing ...", flush=True)
    music, drums, fx, drop = compose(plan)
    voice_dry, voice_send, vmono = narration(plan)

    hall = reverb_ir(3.4, 5500, 0.022, seed=11)
    plate = reverb_ir(1.9, 8000, 0.012, seed=23)

    t = np.arange(N) / SR
    music_x = music.x + convolve(music.send, hall) * 0.55
    drums_x = drums.x + convolve(drums.send, plate) * 0.55
    fx_x = fx.x + convolve(fx.send, hall) * 0.55
    drop_x = drop.x + convolve(drop.send, hall) * 0.55

    # silences that make the hits land
    def gate(x, a, b, floor=0.0, ra=0.01, rb=0.01):
        g = 1 - (1 - floor) * np.clip((t - a) / ra, 0, 1) * np.clip((b - t) / rb, 0, 1)
        x *= g[:, None]

    for bus in (music_x, drums_x, fx_x):
        gate(bus, 35.90, 36.0 + DUM * BEAT - 0.004, 0.03, 0.05, 0.004)
    # the held breath before the sixth beat: the room drops away
    gate(music_x, 59.12, DROP - 0.002, 0.05, 0.20, 0.003)
    gate(fx_x, 59.12, DROP - 0.002, 0.10, 0.20, 0.003)
    gate(drums_x, 59.20, DROP - 0.30, 0.15, 0.05, 0.02)
    # nothing from before the drop rings on over the title
    after = np.clip((DROP + 0.9 - t) / 0.9, 0, 1)
    after[t < DROP] = 1
    music_x *= after[:, None]
    fx_x *= after[:, None]

    # make room for the voice, and let the kick punch a hole in the pads
    duck = envelope(vmono, 0.03, 0.30)
    duck = np.clip(duck / 0.16, 0, 1)
    pump = np.zeros(N)
    for time, strength, stressed in plan["beats"]:
        if stressed:
            s = int(time * SR)
            m = min(int(0.4 * SR), N - s)
            pump[s:s + m] = np.maximum(pump[s:s + m], min(strength, 1) * np.exp(-np.arange(m) / SR * 11))
    music_x *= ((1 - 0.42 * duck) * (1 - 0.28 * pump))[:, None]
    fx_x *= (1 - 0.30 * duck)[:, None]
    drums_x *= (1 - 0.18 * duck)[:, None]
    drop_x *= (1 - 0.40 * duck)[:, None]
    # carve a little space in the mids while words are spoken
    mids = filt(music_x, "band", [900, 3800], 1)
    music_x -= mids * (0.45 * duck)[:, None]

    voice_x = voice_dry + convolve(voice_send, hall) * 0.50

    # The last word straddles the drop. Hold the hit's upper range back for a
    # moment and push the word forward so that "next" is still heard.
    hole = np.clip((t - (DROP - 0.30)) / 0.08, 0, 1) * np.clip((DROP + 0.52 - t) / 0.28, 0, 1)
    low_only = signal.sosfiltfilt(signal.butter(2, 450, "low", fs=SR, output="sos"), drop_x, axis=0)
    drop_x = low_only + (drop_x - low_only) * (1 - 0.82 * hole)[:, None]
    for bus in (music_x, drums_x, fx_x):
        bus *= (1 - 0.35 * hole)[:, None]
    nxt = plan["cues"]["next"]
    push = np.clip((t - nxt + 0.05) / 0.03, 0, 1) * np.clip((nxt + 0.55 - t) / 0.12, 0, 1)
    voice_x *= (1 + 0.7 * push)[:, None]
    # likewise "five", which the first pillar lands on
    five = plan["cues"]["five"]
    lift = np.clip((t - five + 0.10) / 0.05, 0, 1) * np.clip((five + 0.48 - t) / 0.16, 0, 1)
    voice_x *= (1 + 0.6 * lift)[:, None]
    for bus in (music_x, drums_x, fx_x):
        bus *= (1 - 0.45 * lift)[:, None]

    mix = music_x * 0.92 + drums_x * 0.74 + fx_x * 0.78 + drop_x * 0.85 + voice_x * 1.08
    mix = filt(mix, "high", 27, 3)
    low = filt(mix, "low", 110, 2)
    mix = mix - low * 0.12
    # the arc of the whole piece, in dB: hold something back for the sixth beat
    arc = [(0, -3.0), (16, -2.5), (24, -2.0), (35.9, -1.0), (36.6, -0.5), (40, -2.5), (52, -3.0), (56, -2.0),
           (59.0, -2.5), (DROP - 0.25, -1.5), (DROP, 2.0), (61.4, 1.0), (63.5, -0.5), (DURATION, -1.0)]
    mix *= 10 ** (np.interp(t, [a for a, _ in arc], [b for _, b in arc]) / 20)[:, None]
    tail = np.clip((DURATION - t) / 0.7, 0, 1) * np.clip(t / 0.05, 0, 1)
    mix *= tail[:, None]

    gain = 0.8 / np.percentile(np.abs(mix), 99.9)
    target = -14.0
    path = BUILD / "mix.wav"
    for attempt in range(4):
        y = np.tanh(mix * gain * 0.95) / 0.95
        y = limiter(y, ceiling=0.84)
        write_wav(path, y)
        i, peak = loudness(path)
        print(f"pass {attempt}: integrated {i:.1f} LUFS, true peak {peak:.1f} dBFS", flush=True)
        if abs(i - target) < 0.35:
            break
        gain *= 10 ** ((target - i) / 20 * 1.1)

    for name, x in (("stem_voice", voice_x), ("stem_music", music_x), ("stem_drums", drums_x),
                    ("stem_fx", fx_x + drop_x)):
        write_wav(BUILD / f"{name}.wav", np.clip(x * gain, -1, 1))
    print("wrote", path)


if __name__ == "__main__":
    main()
