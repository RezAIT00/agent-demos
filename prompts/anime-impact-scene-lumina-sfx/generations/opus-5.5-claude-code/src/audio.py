"""Procedural score + sound design, synced to the shot timeline.  -> ../out/audio.wav (48k stereo)"""
import math
import numpy as np
import scipy.signal as sg
import soundfile as sf
import pyloudnorm as pyln
import scene

SR = 48000
DUR = scene.TOTAL / 24.0
N = int(DUR * SR) + SR // 2
rng = np.random.default_rng(1234)


def T(name, sec=0.0):
    return scene.STARTS[name][0] / 24.0 + sec


def F(frame):
    return frame / 24.0


# ------------------------------------------------------------------ primitives
def tt(n):
    return np.arange(n) / SR


def noise(n, seed=None):
    r = rng if seed is None else np.random.default_rng(seed)
    return r.standard_normal(n)


def pink(n, seed=None):
    w = noise(n, seed)
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
    return sg.lfilter(b, a, w) * 3.5


def brown(n, seed=None):
    w = noise(n, seed)
    y = sg.lfilter([1], [1, -0.995], w)
    return y / (np.std(y) + 1e-9)


def lp(x, fc, order=2):
    fc = min(fc, SR * 0.45)
    return sg.sosfilt(sg.butter(order, fc, 'low', fs=SR, output='sos'), x)


def hp(x, fc, order=2):
    return sg.sosfilt(sg.butter(order, fc, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sg.sosfilt(sg.butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'), x)


def sweep_filter(x, fcs, kind='band', q=1.5, block=256):
    """time-varying filter: fcs array per sample (decimated per block)."""
    y = np.zeros_like(x)
    zi = None
    for i in range(0, len(x), block):
        fc = float(np.clip(fcs[min(i, len(fcs) - 1)], 30, SR * 0.42))
        if kind == 'band':
            lo, hi = fc / (1 + 0.5 / q), fc * (1 + 0.5 / q)
            sos = sg.butter(2, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos')
        elif kind == 'low':
            sos = sg.butter(2, fc, 'low', fs=SR, output='sos')
        else:
            sos = sg.butter(2, fc, 'high', fs=SR, output='sos')
        if zi is None or zi.shape != sg.sosfilt_zi(sos).shape:
            zi = sg.sosfilt_zi(sos) * 0
        seg, zi = sg.sosfilt(sos, x[i:i + block], zi=zi)
        y[i:i + block] = seg
    return y


def env_ad(n, a, d, curve=4.0):
    t = tt(n)
    e = np.where(t < a, t / max(a, 1e-4), np.exp(-(t - a) / max(d, 1e-4) * 1.0))
    return e


def env_lin(n, pts):
    """pts: [(time, value), ...]"""
    t = tt(n)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return np.interp(t, xs, ys)


def saw(freq, n, phase=0.0, harmonics=40):
    t = tt(n)
    if np.isscalar(freq):
        ph = 2 * np.pi * freq * t + phase
        f0 = freq
    else:
        ph = 2 * np.pi * np.cumsum(freq) / SR + phase
        f0 = float(np.max(freq))
    y = np.zeros(n)
    kmax = max(1, min(harmonics, int(SR * 0.45 / max(f0, 1))))
    for k in range(1, kmax + 1):
        y += np.sin(ph * k) / k
    return y * 0.6


def sine(freq, n, phase=0.0):
    t = tt(n)
    if np.isscalar(freq):
        return np.sin(2 * np.pi * freq * t + phase)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR + phase)


def pan(x, p):
    """p in [-1, 1] (scalar or array) -> stereo (n,2) equal power"""
    a = (np.asarray(p) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], -1)


def ir(sec, decay, seed, bright=6000.0, predelay=0.012):
    n = int(sec * SR)
    t = tt(n)
    out = []
    for ch in range(2):
        r = noise(n, seed + ch) * np.exp(-t / decay)
        r = lp(r, bright)
        r[: int(predelay * SR)] = 0
        out.append(r)
    o = np.stack(out, -1)
    return o / np.sqrt(np.sum(o ** 2) / 2)


IR_HALL = ir(4.0, 0.9, 11, 5000)
IR_ROOM = ir(1.2, 0.25, 21, 8000)


def reverb(x, irr, wet=0.3):
    if x.ndim == 1:
        x = np.stack([x, x], -1)
    y = np.stack([sg.fftconvolve(x[:, ch], irr[:, ch])[: len(x)] for ch in range(2)], -1)
    return x * (1 - wet) + y * wet


class Bus:
    def __init__(self):
        self.buf = np.zeros((N, 2))

    def add(self, start, sig, gain=1.0, p=0.0):
        i0 = int(round(start * SR))
        if sig.ndim == 1:
            sig = pan(sig, p)
        if i0 < 0:
            sig = sig[-i0:]
            i0 = 0
        n = min(len(sig), N - i0)
        if n > 0:
            self.buf[i0:i0 + n] += sig[:n] * gain


sfx = Bus()
mus = Bus()
amb = Bus()
quiet = Bus()


# ------------------------------------------------------------------ sound designs
def boom(size=1.0, dur=4.0, seed=0, sub_from=95, sub_to=30):
    n = int(dur * SR)
    t = tt(n)
    f = sub_to + (sub_from - sub_to) * np.exp(-t / 0.18)
    sub = sine(f, n) * np.exp(-t / (1.3 * size)) * 1.0
    thud = sine(160 * np.exp(-t / 0.08) + 55, n) * np.exp(-t / 0.22) * 0.8
    body = lp(noise(n, seed), 500) * np.exp(-t / (0.5 * size)) * 1.6
    body = np.tanh(body * 1.8) * 0.7
    crack = hp(noise(n, seed + 1), 2500) * np.exp(-t / 0.03) * 0.9
    rum = lp(brown(n, seed + 2), 120) * np.exp(-t / (1.8 * size)) * 0.7 * env_ad(n, 0.15, 10)
    x = sub + thud + body + crack + rum
    return np.tanh(x * 1.2) * 0.9


def reverse_swell(dur=0.8, seed=0, fc=3000):
    n = int(dur * SR)
    t = tt(n)
    x = bp(noise(n, seed), 200, fc) * (t / dur) ** 3
    return x * 0.7


def whoosh(dur=0.6, f0=300, f1=2500, seed=0, peak=0.5):
    n = int(dur * SR)
    t = tt(n)
    fcs = f0 * (f1 / f0) ** (t / dur)
    x = sweep_filter(noise(n, seed), fcs, 'band', q=1.2)
    e = np.exp(-((t / dur - peak) / 0.22) ** 2)
    return x * e * 1.4


def crackle(dur, density=60, seed=0, hi=3000, decay=0.004):
    n = int(dur * SR)
    x = np.zeros(n)
    r = np.random.default_rng(seed)
    k = int(dur * density)
    for _ in range(k):
        i = r.integers(0, n - 2000)
        L = int(SR * decay * r.uniform(0.5, 3))
        x[i:i + L] += r.standard_normal(L) * np.exp(-np.arange(L) / (L / 4)) * r.uniform(0.3, 1.0)
    return hp(x, hi)


def zap(dur=0.35, seed=0, f0=900):
    n = int(dur * SR)
    t = tt(n)
    r = np.random.default_rng(seed)
    buzz = np.sign(sine(f0 * (1 + 0.3 * np.sin(2 * np.pi * 37 * t)) + r.normal(0, 40, n), n)) * 0.3
    x = bp(buzz + noise(n, seed) * 0.5, 600, 9000) * np.exp(-t / (dur * 0.35))
    x += crackle(dur, 400, seed + 1, 2500) * 0.8
    return x


def fire_roar(dur, seed=0, level=1.0):
    n = int(dur * SR)
    t = tt(n)
    base = lp(brown(n, seed), 700) * 0.8 + bp(pink(n, seed + 1), 300, 2500) * 0.35
    flick = 1 + 0.35 * np.sin(2 * np.pi * 7.3 * t) * np.sin(2 * np.pi * 2.1 * t)
    x = base * flick + crackle(dur, 80, seed + 2, 1500, 0.006) * 0.5
    return x * level


def shatter(dur=1.2, seed=0):
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros(n)
    r = np.random.default_rng(seed)
    for k in range(60):
        st = int(abs(r.normal(0, 0.08)) * SR)
        f = r.uniform(2500, 9000)
        L = int(r.uniform(0.05, 0.6) * SR)
        L = min(L, n - st)
        tk = np.arange(L) / SR
        x[st:st + L] += np.sin(2 * np.pi * f * tk) * np.exp(-tk / r.uniform(0.03, 0.2)) * r.uniform(0.2, 0.6)
    x += hp(noise(n, seed), 3000) * np.exp(-t / 0.06) * 0.8
    return x


def bell(f, dur=2.0, amp=0.3):
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros(n)
    for ratio, a, d in ((1, 1, 1.2), (2.76, 0.5, 0.6), (5.4, 0.3, 0.3), (8.9, 0.15, 0.15)):
        x += np.sin(2 * np.pi * f * ratio * t) * a * np.exp(-t / d)
    return x * amp * np.minimum(1, t / 0.002)


def taiko(f=62, amp=1.0, seed=0, dur=1.2):
    n = int(dur * SR)
    t = tt(n)
    x = sine(f * (1 + 0.8 * np.exp(-t / 0.03)), n) * np.exp(-t / 0.35)
    x += lp(noise(n, seed), 900) * np.exp(-t / 0.05) * 0.6
    x += sine(f * 2.3, n) * np.exp(-t / 0.12) * 0.25
    return np.tanh(x * 1.3) * amp


def heartbeat(amp=0.8):
    n = int(0.6 * SR)
    t = tt(n)
    one = sine(48 + 20 * np.exp(-t / 0.02), n) * np.exp(-t / 0.09)
    x = np.zeros(int(0.9 * SR))
    x[:n] += one
    x[int(0.22 * SR):int(0.22 * SR) + n] += one * 0.7
    return lp(x, 200) * amp


NOTES = {'C': -9, 'C#': -8, 'Db': -8, 'D': -7, 'D#': -6, 'Eb': -6, 'E': -5, 'F': -4, 'F#': -3, 'Gb': -3, 'G': -2, 'G#': -1, 'Ab': -1,
         'A': 0, 'A#': 1, 'Bb': 1, 'B': 2}


def hz(name):
    n, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((NOTES[n] + (o - 4) * 12) / 12)


def pad(notes, dur, att=1.0, rel=1.5, cutoff=1800, detune=0.12, voices=5, seed=0, amp=0.18):
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros((n, 2))
    r = np.random.default_rng(seed)
    for nm in notes:
        f = hz(nm)
        for v in range(voices):
            d = (v - (voices - 1) / 2) * detune / voices
            fv = f * 2 ** (d / 12)
            s = saw(fv * (1 + 0.002 * np.sin(2 * np.pi * r.uniform(4, 6) * t)), n, r.uniform(0, 6.28), harmonics=24)
            x += pan(s, (v / (voices - 1)) * 1.6 - 0.8 if voices > 1 else 0)
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, (dur - t) / rel))
    x = np.stack([lp(x[:, 0], cutoff), lp(x[:, 1], cutoff)], -1)
    return x * e[:, None] * amp / max(1, len(notes))


def choir(notes, dur, att=0.6, rel=1.2, amp=0.25, vowel='ah', seed=0):
    form = {'ah': [(800, 1.0, 80), (1150, 0.5, 90), (2900, 0.25, 120)], 'oh': [(450, 1.0, 70), (800, 0.4, 80), (2830, 0.15, 100)]}[vowel]
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros((n, 2))
    r = np.random.default_rng(seed)
    for nm in notes:
        f = hz(nm)
        for v in range(4):
            vib = 1 + 0.006 * np.sin(2 * np.pi * (5 + r.uniform(-0.6, 0.6)) * t + r.uniform(0, 6))
            src = saw(f * vib * 2 ** (r.normal(0, 0.06) / 12), n, r.uniform(0, 6), harmonics=60)
            y = np.zeros(n)
            for fc, g, bw in form:
                y += bp(src, fc - bw, fc + bw) * g
            x += pan(y, r.uniform(-0.7, 0.7))
    e = np.minimum(1, t / att) * np.minimum(1, np.maximum(0, (dur - t) / rel))
    return x * e[:, None] * amp / max(1, len(notes))


def brass(notes, dur, amp=0.3, seed=0):
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros((n, 2))
    for nm in notes:
        f = hz(nm)
        for v in range(3):
            s = saw(f * 2 ** ((v - 1) * 0.08 / 12), n, v * 1.3, harmonics=50)
            x += pan(s, (v - 1) * 0.5)
    cut = 400 + 4000 * np.exp(-t / 0.25)
    y = np.stack([sweep_filter(x[:, 0], cut, 'low'), sweep_filter(x[:, 1], cut, 'low')], -1)
    e = np.minimum(1, t / 0.02) * np.exp(-t / (dur * 0.6))
    return np.tanh(y * 2.0) * e[:, None] * amp / max(1, len(notes))


def strings_trem(notes, dur, amp=0.12, rate=13.0, seed=0, cutoff=4000):
    n = int(dur * SR)
    t = tt(n)
    x = np.zeros((n, 2))
    r = np.random.default_rng(seed)
    for nm in notes:
        f = hz(nm)
        for v in range(3):
            s = saw(f * 2 ** (r.normal(0, 0.05) / 12), n, r.uniform(0, 6), harmonics=40)
            trem = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * rate * t + r.uniform(0, 6)))
            trem = lp(trem, 60)
            x += pan(s * trem, r.uniform(-0.8, 0.8))
    x = np.stack([lp(x[:, 0], cutoff), lp(x[:, 1], cutoff)], -1)
    return x * amp / max(1, len(notes))


def riser(dur, seed=0, amp=0.4):
    n = int(dur * SR)
    t = tt(n)
    u = t / dur
    x = sweep_filter(noise(n, seed), 300 * (12000 / 300) ** u, 'band', q=0.8) * u ** 2
    for k in range(3):
        f = 110 * 2 ** k * 2 ** (u * 2)
        x += sine(f, n) * 0.25 * u ** 1.5 * np.sin(np.pi * np.clip(u * 1.02, 0, 1)) ** 0.5
    return x * amp


# ------------------------------------------------------------------ build the soundtrack
def build_music_amb():
    """ambience + score + quiet bus only (no sfx); returns the local times used"""
    # ---- ambience: high-altitude wind, everywhere except the silent windup
    n = N
    t = tt(n)
    wind = bp(pink(n, 5), 120, 1800) * 0.25 + lp(brown(n, 6), 220) * 0.35
    gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * t) * np.sin(2 * np.pi * 0.07 * t + 1)
    wl = bp(pink(n, 7), 300, 3000) * 0.12
    wind_st = np.stack([wind * gust + wl, np.roll(wind, 2400) * gust + np.roll(wl, 1500)], -1)
    wenv = env_lin(n, [(0, 0), (1.2, 0.9), (T('s05_power'), 0.9), (T('s06_launch'), 1.1), (T('s08_windup'), 1.0),
                       (T('s08_windup', 0.35), 0.0), (T('s17_pillar', 1.0), 0.0), (T('s18_blown'), 0.35), (T('s19_stand'), 0.9),
                       (T('s20_crane', 2.0), 1.0), (DUR, 0.0)])
    amb.add(0, wind_st * wenv[:, None], 0.55)

    # ---- music ------------------------------------------------------------
    # opening: low D drone + dark pad (Dm add9) + distant choir
    mus.add(0.0, pad(['D2', 'A2', 'D3', 'F3', 'E4'], T('s08_windup') + 0.2, att=2.5, rel=0.4, cutoff=1200, seed=1, amp=0.42))
    mus.add(0.0, pan(sine(hz('D1'), int(T('s08_windup') * SR)) * env_lin(int(T('s08_windup') * SR), [(0, 0), (2, 0.5), (T('s08_windup') - 0.3, 0.6), (T('s08_windup'), 0)]), 0), 0.35)
    mus.add(1.8, choir(['A3', 'D4', 'F4'], T('s05_power') - 1.8, att=1.5, rel=1.0, amp=0.32, seed=2))
    # taiko pulse on the cuts
    for nm, g in (('s02_ots', 0.9), ('s03_vael', 0.7), ('s04_eye', 0.8)):
        mus.add(T(nm), taiko(58, g, seed=3))
    # power-up: strings tremolo crescendo + taiko roll into the burst
    d = T('s08_windup') - T('s04_eye')
    st = strings_trem(['D3', 'A3', 'D4', 'F4'], d, amp=0.22, seed=4)
    st *= env_lin(len(st), [(0, 0), (1.0, 0.4), (d - 0.4, 1.0), (d, 0)])[:, None]
    mus.add(T('s04_eye'), st)
    tb = T('s05_power')
    for k in range(14):
        tk = tb + 0.85 * (1 - (1 - k / 14) ** 1.6)
        mus.add(tk, taiko(62 + k, 0.35 + 0.5 * k / 14, seed=k))
    mus.add(F(218), brass(['D3', 'A3', 'D4'], 1.6, amp=0.55))
    mus.add(F(218), taiko(50, 1.2, seed=40))
    # dash: driving low ostinato (8th notes) under the launch/dash
    t0, t1 = T('s06_launch'), T('s08_windup')
    beat = 60 / 150 / 2
    k = 0
    while t0 + k * beat < t1:
        f = ['D2', 'D2', 'F2', 'D2', 'G2', 'D2', 'A2', 'C3'][k % 8]
        nn = int(beat * SR * 0.95)
        x = saw(hz(f), nn, harmonics=30) * np.exp(-tt(nn) / 0.12)
        mus.add(t0 + k * beat, lp(x, 900), 0.5)
        if k % 2 == 0:
            mus.add(t0 + k * beat, taiko(70, 0.55, seed=k + 100))
        k += 1
    # windup: silence + high ring, reversed swell into the contact
    tw = T('s08_windup')
    dwu = T('s09_contact') - tw
    ring = sine(5200, int(dwu * SR)) * env_lin(int(dwu * SR), [(0, 0), (0.3, 0.05), (dwu, 0.09)])
    quiet.add(tw, ring, 0.5)
    quiet.add(T('s09_contact') - 0.9, reverse_swell(0.9, 77, 6000), 0.8)
    quiet.add(tw, heartbeat(0.9))
    quiet.add(tw + 0.55, heartbeat(0.7))

    # IMPACT 1: huge chord + choir + brass, sustained under the shockwave
    ti = T('s10_frames')
    imp_d = T('s15_break') - ti
    mus.add(ti, brass(['D2', 'A2', 'D3', 'F3', 'A3'], 3.0, amp=0.9))
    mus.add(ti, choir(['D4', 'F4', 'A4', 'D5'], T('s12_fists') - ti + 0.5, att=0.05, rel=1.2, amp=0.45, seed=9))
    mus.add(ti, pad(['D2', 'A2', 'D3', 'Bb3', 'F4'], imp_d, att=0.05, rel=0.6, cutoff=2600, seed=10, amp=0.5))
    # lock-up: tension strings + heartbeat + taiko building + riser
    tl = T('s12_fists')
    dl = T('s15_break') - tl
    st2 = strings_trem(['D4', 'Eb4', 'A4', 'D5'], dl, amp=0.26, rate=16, seed=11)
    st2 *= env_lin(len(st2), [(0, 0.3), (dl, 1.0)])[:, None]
    mus.add(tl, st2)
    for k in range(int(dl / 0.62)):
        mus.add(tl + k * 0.62 * (1 - 0.25 * k / (dl / 0.62)), heartbeat(0.9))
    tr0 = T('s13_orbit')
    for k in range(40):
        u = k / 40
        tk = tr0 + (T('s15_break') - tr0) * (1 - (1 - u) ** 1.4)
        mus.add(tk, taiko(60 + 20 * u, 0.3 + 0.6 * u, seed=200 + k), p=(-0.5 if k % 2 else 0.5))
    mus.add(T('s14_faces') - 1.6, riser(1.6 + (T('s15_break') - T('s14_faces')) + 0.42, seed=12, amp=0.5))
    # IMPACT 2 + pillar: triumphant D major, choir 'oh'
    t2 = T('s16_frames2')
    dp = T('s19_stand') - t2
    mus.add(t2, brass(['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], 3.5, amp=1.0))
    mus.add(t2, choir(['D4', 'F#4', 'A4', 'D5'], dp + 0.5, att=0.05, rel=1.5, amp=0.5, vowel='oh', seed=13))
    mus.add(t2, pad(['D2', 'A2', 'D3', 'F#3', 'A3', 'E4'], dp + 0.5, att=0.05, rel=1.5, cutoff=3500, seed=14, amp=0.55))
    # aftermath: gentle pad (Bm -> G -> D) + bells
    ta = T('s18_blown')
    mus.add(ta, pad(['B2', 'F#3', 'B3', 'D4'], 2.4, att=0.6, rel=0.8, cutoff=1800, seed=15, amp=0.35))
    mus.add(ta + 2.0, pad(['G2', 'D3', 'G3', 'B3'], 2.6, att=0.8, rel=0.8, cutoff=1800, seed=16, amp=0.38))
    mus.add(ta + 4.4, pad(['D2', 'A2', 'D3', 'F#3', 'A3', 'E4'], DUR - ta - 4.4, att=1.2, rel=1.6, cutoff=2400, seed=17, amp=0.5))
    mus.add(T('s20_crane'), choir(['A4', 'D5', 'F#5'], DUR - T('s20_crane'), att=1.5, rel=1.5, amp=0.3, vowel='oh', seed=18))
    for k, nm in enumerate(['A5', 'F#5', 'D5', 'E5', 'A4', 'D6']):
        mus.add(ta + 0.3 + k * 0.55, pan(bell(hz(nm), 2.5, 0.18), (k % 3 - 1) * 0.6))
    mus.add(DUR - 0.62, boom(0.8, 2.0, seed=300, sub_from=70, sub_to=32), 0.7)

    return dict(ti=ti, t2=t2, ta=ta, tl=tl, tr0=tr0)


def build():
    # ---- ambience: high-altitude wind, everywhere except the silent windup
    n = N
    t = tt(n)
    wind = bp(pink(n, 5), 120, 1800) * 0.25 + lp(brown(n, 6), 220) * 0.35
    gust = 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * t) * np.sin(2 * np.pi * 0.07 * t + 1)
    wl = bp(pink(n, 7), 300, 3000) * 0.12
    wind_st = np.stack([wind * gust + wl, np.roll(wind, 2400) * gust + np.roll(wl, 1500)], -1)
    wenv = env_lin(n, [(0, 0), (1.2, 0.9), (T('s05_power'), 0.9), (T('s06_launch'), 1.1), (T('s08_windup'), 1.0),
                       (T('s08_windup', 0.35), 0.0), (T('s17_pillar', 1.0), 0.0), (T('s18_blown'), 0.35), (T('s19_stand'), 0.9),
                       (T('s20_crane', 2.0), 1.0), (DUR, 0.0)])
    amb.add(0, wind_st * wenv[:, None], 0.55)

    # ---- music ------------------------------------------------------------
    # opening: low D drone + dark pad (Dm add9) + distant choir
    mus.add(0.0, pad(['D2', 'A2', 'D3', 'F3', 'E4'], T('s08_windup') + 0.2, att=2.5, rel=0.4, cutoff=1200, seed=1, amp=0.42))
    mus.add(0.0, pan(sine(hz('D1'), int(T('s08_windup') * SR)) * env_lin(int(T('s08_windup') * SR), [(0, 0), (2, 0.5), (T('s08_windup') - 0.3, 0.6), (T('s08_windup'), 0)]), 0), 0.35)
    mus.add(1.8, choir(['A3', 'D4', 'F4'], T('s05_power') - 1.8, att=1.5, rel=1.0, amp=0.32, seed=2))
    # taiko pulse on the cuts
    for nm, g in (('s02_ots', 0.9), ('s03_vael', 0.7), ('s04_eye', 0.8)):
        mus.add(T(nm), taiko(58, g, seed=3))
    # power-up: strings tremolo crescendo + taiko roll into the burst
    d = T('s08_windup') - T('s04_eye')
    st = strings_trem(['D3', 'A3', 'D4', 'F4'], d, amp=0.22, seed=4)
    st *= env_lin(len(st), [(0, 0), (1.0, 0.4), (d - 0.4, 1.0), (d, 0)])[:, None]
    mus.add(T('s04_eye'), st)
    tb = T('s05_power')
    for k in range(14):
        tk = tb + 0.85 * (1 - (1 - k / 14) ** 1.6)
        mus.add(tk, taiko(62 + k, 0.35 + 0.5 * k / 14, seed=k))
    mus.add(F(218), brass(['D3', 'A3', 'D4'], 1.6, amp=0.55))
    mus.add(F(218), taiko(50, 1.2, seed=40))
    # dash: driving low ostinato (8th notes) under the launch/dash
    t0, t1 = T('s06_launch'), T('s08_windup')
    beat = 60 / 150 / 2
    k = 0
    while t0 + k * beat < t1:
        f = ['D2', 'D2', 'F2', 'D2', 'G2', 'D2', 'A2', 'C3'][k % 8]
        nn = int(beat * SR * 0.95)
        x = saw(hz(f), nn, harmonics=30) * np.exp(-tt(nn) / 0.12)
        mus.add(t0 + k * beat, lp(x, 900), 0.5)
        if k % 2 == 0:
            mus.add(t0 + k * beat, taiko(70, 0.55, seed=k + 100))
        k += 1
    # windup: silence + high ring, reversed swell into the contact
    tw = T('s08_windup')
    dwu = T('s09_contact') - tw
    ring = sine(5200, int(dwu * SR)) * env_lin(int(dwu * SR), [(0, 0), (0.3, 0.05), (dwu, 0.09)])
    quiet.add(tw, ring, 0.5)
    quiet.add(T('s09_contact') - 0.9, reverse_swell(0.9, 77, 6000), 0.8)
    quiet.add(tw, heartbeat(0.9))
    quiet.add(tw + 0.55, heartbeat(0.7))

    # IMPACT 1: huge chord + choir + brass, sustained under the shockwave
    ti = T('s10_frames')
    imp_d = T('s15_break') - ti
    mus.add(ti, brass(['D2', 'A2', 'D3', 'F3', 'A3'], 3.0, amp=0.9))
    mus.add(ti, choir(['D4', 'F4', 'A4', 'D5'], T('s12_fists') - ti + 0.5, att=0.05, rel=1.2, amp=0.45, seed=9))
    mus.add(ti, pad(['D2', 'A2', 'D3', 'Bb3', 'F4'], imp_d, att=0.05, rel=0.6, cutoff=2600, seed=10, amp=0.5))
    # lock-up: tension strings + heartbeat + taiko building + riser
    tl = T('s12_fists')
    dl = T('s15_break') - tl
    st2 = strings_trem(['D4', 'Eb4', 'A4', 'D5'], dl, amp=0.26, rate=16, seed=11)
    st2 *= env_lin(len(st2), [(0, 0.3), (dl, 1.0)])[:, None]
    mus.add(tl, st2)
    for k in range(int(dl / 0.62)):
        mus.add(tl + k * 0.62 * (1 - 0.25 * k / (dl / 0.62)), heartbeat(0.9))
    tr0 = T('s13_orbit')
    for k in range(40):
        u = k / 40
        tk = tr0 + (T('s15_break') - tr0) * (1 - (1 - u) ** 1.4)
        mus.add(tk, taiko(60 + 20 * u, 0.3 + 0.6 * u, seed=200 + k), p=(-0.5 if k % 2 else 0.5))
    mus.add(T('s14_faces') - 1.6, riser(1.6 + (T('s15_break') - T('s14_faces')) + 0.42, seed=12, amp=0.5))
    # IMPACT 2 + pillar: triumphant D major, choir 'oh'
    t2 = T('s16_frames2')
    dp = T('s19_stand') - t2
    mus.add(t2, brass(['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], 3.5, amp=1.0))
    mus.add(t2, choir(['D4', 'F#4', 'A4', 'D5'], dp + 0.5, att=0.05, rel=1.5, amp=0.5, vowel='oh', seed=13))
    mus.add(t2, pad(['D2', 'A2', 'D3', 'F#3', 'A3', 'E4'], dp + 0.5, att=0.05, rel=1.5, cutoff=3500, seed=14, amp=0.55))
    # aftermath: gentle pad (Bm -> G -> D) + bells
    ta = T('s18_blown')
    mus.add(ta, pad(['B2', 'F#3', 'B3', 'D4'], 2.4, att=0.6, rel=0.8, cutoff=1800, seed=15, amp=0.35))
    mus.add(ta + 2.0, pad(['G2', 'D3', 'G3', 'B3'], 2.6, att=0.8, rel=0.8, cutoff=1800, seed=16, amp=0.38))
    mus.add(ta + 4.4, pad(['D2', 'A2', 'D3', 'F#3', 'A3', 'E4'], DUR - ta - 4.4, att=1.2, rel=1.6, cutoff=2400, seed=17, amp=0.5))
    mus.add(T('s20_crane'), choir(['A4', 'D5', 'F#5'], DUR - T('s20_crane'), att=1.5, rel=1.5, amp=0.3, vowel='oh', seed=18))
    for k, nm in enumerate(['A5', 'F#5', 'D5', 'E5', 'A4', 'D6']):
        mus.add(ta + 0.3 + k * 0.55, pan(bell(hz(nm), 2.5, 0.18), (k % 3 - 1) * 0.6))
    mus.add(DUR - 0.62, boom(0.8, 2.0, seed=300, sub_from=70, sub_to=32), 0.7)

    # ---- sfx ---------------------------------------------------------------
    # s02: scarf flapping
    d = T('s03_vael') - T('s02_ots')
    nn = int(d * SR)
    flap = bp(noise(nn, 20), 200, 2500) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 9 * tt(nn)) + 0.3 * np.sin(2 * np.pi * 23 * tt(nn))))
    sfx.add(T('s02_ots'), lp(flap, 3000) * 0.18, p=-0.4)
    # s03: eye opens: glint + zap crackles
    sfx.add(F(132 + 14), bell(3200, 1.2, 0.25), p=0.3)
    sfx.add(F(132 + 14), zap(0.6, 21, 1100), 0.45, p=-0.5)
    sfx.add(T('s03_vael'), crackle(1.5, 30, 22, 2500) * 0.35, p=-0.6)
    # s04: ignition
    sfx.add(F(178) - 0.25, whoosh(0.5, 200, 3000, 23, 0.8), 0.5)
    sfx.add(F(178), fire_roar(1.0, 24) * env_lin(int(1.0 * SR), [(0, 0), (0.05, 1), (1.0, 0)]), 0.5)
    # s05: rumble build + aura burst + fire roar + floating stones
    tp = T('s05_power')
    d5 = T('s06_launch') - tp
    nn = int(d5 * SR)
    rum = lp(brown(nn, 25), 90) * env_lin(nn, [(0, 0.2), (0.85, 1.0), (d5, 0.8)])
    sfx.add(tp, rum, 0.8)
    sfx.add(F(218), boom(0.7, 2.0, seed=26), 0.8)
    sfx.add(F(218), 0.75 * fire_roar(d5 - 0.85 + 0.8, 27) * env_lin(int((d5 + 0) * SR), [(0, 0), (0.05, 1), (d5 - 0.85, 1), (d5, 0)])[:int((d5 - 0.85 + 0.8) * SR)], 0.55)
    sfx.add(tp + 0.6, crackle(1.4, 40, 28, 1200, 0.01) * 0.6, p=0.2)
    # s06: launch cracks + whooshes
    tl6 = F(249)
    sfx.add(tl6, boom(0.4, 1.5, seed=30, sub_from=120, sub_to=50), 0.7, p=-0.6)
    sfx.add(tl6 + 0.03, boom(0.4, 1.5, seed=31, sub_from=120, sub_to=50), 0.7, p=0.6)
    sfx.add(tl6, crackle(0.8, 200, 32, 800, 0.01) * 0.8, p=-0.3)
    sfx.add(tl6, crackle(0.8, 200, 33, 800, 0.01) * 0.8, p=0.3)
    sfx.add(tl6 + 0.05, whoosh(0.7, 200, 4000, 34, 0.3), 0.7)
    # s07: dash whoosh + fire / lightning
    sfx.add(T('s07a_dash') - 0.1, whoosh(1.2, 150, 1500, 35, 0.4), 0.6)
    sfx.add(T('s07a_dash'), fire_roar(1.0, 36), 0.4, p=-0.2)
    sfx.add(T('s07b_vael') - 0.05, whoosh(0.9, 300, 3500, 37, 0.5), 0.6, p=0.2)
    for k in range(5):
        sfx.add(T('s07b_vael') + k * 0.16, zap(0.3, 40 + k, 800 + 100 * k), 0.45, p=0.4 - 0.2 * k)
    # s09: contact tick
    quiet.add(F(338), hp(noise(int(0.03 * SR), 41), 4000) * np.exp(-tt(int(0.03 * SR)) / 0.004), 1.0)
    quiet.add(F(338), bell(2600, 0.6, 0.3))
    # IMPACT 1
    sfx.add(ti, boom(1.6, 6.0, seed=50), 1.5)
    sfx.add(ti, reverb(boom(1.2, 5.0, seed=51), IR_HALL, 0.6), 1.1)
    sfx.add(ti, crackle(0.7, 600, 52, 1500, 0.01) * 1.0)
    for k in range(8):  # stutter on the impact frames
        sfx.add(ti + k * 2 / 24, lp(noise(int(0.06 * SR), 60 + k), 1500) * np.exp(-tt(int(0.06 * SR)) / 0.02) * (0.9 - k * 0.08), 0.8,
                p=(-0.5 if k % 2 else 0.5))
    tw11 = T('s11_wave')
    d11 = T('s12_fists') - tw11
    nn = int((d11 + 1.5) * SR)
    roar = lp(brown(nn, 53), 300) * 1.0 + bp(pink(nn, 54), 150, 1500) * 0.5
    roar *= env_lin(nn, [(0, 1.0), (d11, 0.6), (d11 + 1.5, 0)])
    sfx.add(tw11 - 0.2, pan(roar, 0), 0.4)
    sfx.add(tw11, whoosh(2.5, 80, 900, 55, 0.25) * 2, 0.6, p=-0.3)
    sfx.add(tw11 + 0.3, crackle(2.5, 120, 56, 600, 0.015) * 0.7, p=0.3)
    # fists grinding: electric buzz, metal creak, sparks
    d12 = T('s13_orbit') - tl
    nn = int(d12 * SR)
    buzz = bp(np.sign(sine(110 + 6 * np.sin(2 * np.pi * 3 * tt(nn)), nn)) + noise(nn, 57) * 0.3, 200, 5000) * 0.25
    sfx.add(tl, buzz, 0.7)
    sfx.add(tl, crackle(d12, 200, 58, 2000, 0.004) * 0.6, p=-0.3)
    sfx.add(tl, crackle(d12, 200, 59, 2000, 0.004) * 0.6, p=0.3)
    creak = bp(saw(60 + 25 * np.sin(2 * np.pi * 0.7 * tt(nn)), nn, harmonics=40), 300, 3000) * env_lin(nn, [(0, 0), (0.5, 0.25), (d12, 0.5)])
    sfx.add(tl, creak, 0.5, p=0.4)
    # orbit lock: energy roar + wind blast + crackles
    d13 = T('s15_break') - tr0
    nn = int(d13 * SR)
    eroar = (lp(brown(nn, 61), 200) * 0.9 + bp(pink(nn, 62), 200, 3000) * 0.3) * env_lin(nn, [(0, 0.6), (d13, 1.0)])
    sfx.add(tr0, pan(eroar, np.sin(2 * np.pi * 0.33 * tt(nn)) * 0.6), 0.5)
    sfx.add(tr0, crackle(d13, 160, 63, 1800, 0.005) * 0.6)
    for k in range(10):
        sfx.add(tr0 + k * 0.4 + 0.1, zap(0.25, 70 + k, 700 + 80 * k), 0.3, p=(k % 3 - 1) * 0.6)
    # break: stomp, gauntlet shatter, hit
    tb15 = T('s15_break')
    sfx.add(tb15 + 0.2, boom(0.5, 1.8, seed=80, sub_from=110, sub_to=40), 0.9)
    sfx.add(tb15 + 0.2, crackle(0.6, 400, 81, 700, 0.012) * 0.9)
    sfx.add(tb15 + 0.42, shatter(1.5, 82), 0.9, p=0.3)
    sfx.add(tb15 + 0.42, boom(1.0, 3.0, seed=83), 0.9)
    # IMPACT 2
    sfx.add(t2 - 0.5, reverse_swell(0.5, 84, 8000), 0.9)
    sfx.add(t2, boom(2.0, 7.0, seed=85, sub_from=110, sub_to=28), 1.7)
    sfx.add(t2, reverb(boom(1.5, 6.0, seed=86), IR_HALL, 0.7), 1.2)
    for k in range(5):
        sfx.add(t2 + k * 2 / 24, lp(noise(int(0.06 * SR), 90 + k), 2000) * np.exp(-tt(int(0.06 * SR)) / 0.02) * 0.9, 0.8, p=(-0.5 if k % 2 else 0.5))
    tpil = T('s17_pillar')
    dpil = T('s18_blown') - tpil
    nn = int((dpil + 1.0) * SR)
    beam = (lp(brown(nn, 87), 250) * 0.9 + sine(hz('D2'), nn) * 0.3 + sine(hz('A2'), nn) * 0.2 + bp(pink(nn, 88), 1000, 6000) * 0.15)
    beam *= env_lin(nn, [(0, 1.0), (dpil, 0.7), (dpil + 1.0, 0)])
    sfx.add(tpil, beam, 0.45)
    sfx.add(tpil, whoosh(3.0, 60, 600, 89, 0.3) * 2, 0.6)
    # slow-motion blown: muffled heartbeat + shard tinkles
    tb18 = T('s18_blown')
    sfx.add(tb18, heartbeat(1.0))
    sfx.add(tb18 + 0.9, heartbeat(0.8))
    r = np.random.default_rng(5)
    for k in range(16):
        sfx.add(tb18 + r.uniform(0, 1.6), bell(r.uniform(2500, 6000), 0.8, 0.08), p=r.uniform(-0.8, 0.8))
    # aftermath: embers crackle + distant rumble
    t19 = T('s19_stand')
    sfx.add(t19, crackle(DUR - t19, 25, 95, 2500, 0.004) * 0.35, p=0.2)
    nn = int((DUR - t19) * SR)
    sfx.add(t19, lp(brown(nn, 96), 80) * env_lin(nn, [(0, 0.5), (DUR - t19, 0)]), 0.5)
    # rocks settle
    for k in range(6):
        sfx.add(t19 + 0.3 + k * 0.35, lp(noise(int(0.08 * SR), 97 + k), 1500) * np.exp(-tt(int(0.08 * SR)) / 0.02) * 0.4, 0.5, p=(k % 3 - 1) * 0.5)

    # ---- mix ---------------------------------------------------------------
    music = reverb(mus.buf, IR_HALL, 0.32)
    fxs = reverb(sfx.buf, IR_ROOM, 0.15)
    mix = music * 0.55 + fxs * 0.9 + amb.buf * 0.6
    # the breath before the hit: world drops to near-silence for the slow-motion windup
    gate = env_lin(N, [(0, 1), (T('s08_windup'), 1), (T('s08_windup', 0.22), 0.03), (T('s10_frames') - 0.01, 0.03), (T('s10_frames'), 1), (DUR + 1, 1)])
    mix = mix * gate[:, None]
    mix += reverb(quiet.buf, IR_HALL, 0.25) * 0.9
    return mix


def master(mix, target=-13.9, tp_ceiling=-2.6):
    meter = pyln.Meter(SR)
    x = mix.copy()
    x = x - x.mean(0)
    x = np.stack([lp(hp(x[:, 0], 25), 19000, 4), lp(hp(x[:, 1], 25), 19000, 4)], -1)
    for it in range(4):
        L = meter.integrated_loudness(x)
        x = x * 10 ** ((target - L) / 20)
        x = limiter(x, tp_ceiling)
    L = meter.integrated_loudness(x)
    return x, L


def limiter(x, ceiling_db=-1.2, look=0.005, rel=0.08):
    """true-peak-ish limiter: 4x oversampled peak detection, smoothed gain."""
    ceil = 10 ** (ceiling_db / 20)
    os_ = sg.resample_poly(x, 4, 1, axis=0)
    pk = np.abs(os_).max(axis=1).reshape(-1, 4).max(axis=1)[:len(x)]
    if len(pk) < len(x):
        pk = np.pad(pk, (0, len(x) - len(pk)))
    need = np.minimum(1.0, ceil / np.maximum(pk, 1e-9))
    la = int(look * SR)
    # lookahead: min over window
    from scipy.ndimage import minimum_filter1d
    g = minimum_filter1d(need, size=2 * la + 1, mode='nearest')
    # release smoothing (attack instant via min filter)
    a = math.exp(-1 / (rel * SR))
    sm = sg.lfilter([1 - a], [1, -a], g)
    gain = np.minimum(g, sm)
    gain = minimum_filter1d(gain, size=la, mode='nearest')
    gain = sg.lfilter([1 - math.exp(-1 / (0.002 * SR))], [1, -math.exp(-1 / (0.002 * SR))], gain)
    gain = np.minimum(gain, need)
    return x * gain[:, None]


if __name__ == '__main__':
    import os
    mix = build()
    mix = mix[: int(DUR * SR)]
    m, L = master(mix)
    print('LUFS', L, 'peak', 20 * np.log10(np.abs(m).max()))
    os.makedirs('../out', exist_ok=True)
    sf.write('../out/audio.wav', m.astype(np.float32), SR, subtype='FLOAT')
    print('wrote', len(m) / SR, 's')
