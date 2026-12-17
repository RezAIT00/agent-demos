"""Score and sound design for the film, synthesised from its own edit log (out/timing.json).
python tools/score.py -> soundtrack.wav + out/stems/*.npy"""
import json, os, time, wave
import numpy as np
from scipy.signal import resample_poly
from scipy.ndimage import minimum_filter1d
from synth import *
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
J = json.load(open('out/timing.json')); T = J['T']; END = float(T['END']); NS = N(END); CAM = np.array(J['cam']); CUR = np.array(J['cur']); t0w = time.time()
tl = np.arange(NS) / SR; tb = T['blue']


class Stem:
    def __init__(s): s.d = np.zeros((NS + SR * 8, 2)); s.h = np.zeros_like(s.d); s.b = np.zeros_like(s.d); s.r = np.zeros_like(s.d)


ST = {k: Stem() for k in ['music', 'glueM', 'keys', 'world', 'glue', 'cursor', 'goats', 'amb']}


def put(st, x, t, g=1.0, p=0.0, hall=0.0, bay=0.0, room=0.0):
    if x.ndim == 1: x = pan(x, p)
    i = N(t); s = ST[st]
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(s.d) - i); x = x[:n] * g; s.d[i:i + n] += x
    if hall: s.h[i:i + n] += x * hall
    if bay: s.b[i:i + n] += x * bay
    if room: s.r[i:i + n] += x * room


def scr(x, z, t):  # where a thing at (x, z) sits between the speakers, and how far away it is
    c = CAM[min(int(max(t, 0) * 60), len(CAM) - 1)]; f = np.array([c[3] - c[0], c[5] - c[2]]); f = f / (np.linalg.norm(f) + 1e-6); d = np.array([x - c[0], z - c[2]]); r = np.array([-f[1], f[0]]); L = np.linalg.norm(d) + 1e-6
    return float(np.clip(np.dot(d, r) / L * 1.1, -.85, .85)), L


B = .5  # one beat at 120


# ================================================================ instruments of the scene
def click_small(v=1.0):
    n = N(.22); t = np.arange(n) / SR; k = rng.uniform(.94, 1.06); y = np.zeros(n)
    a = N(.0022); y[:a] += noise(a) * np.hanning(a) * .9; y += (np.sin(TAU * 3150 * k * t) * .30 + np.sin(TAU * 4720 * k * t) * .16) * np.exp(-t / .0035)
    b = N(.0045); tb_ = t[:n - b]; y[b:] += np.sin(TAU * 182 * k * tb_) * .85 * np.exp(-tb_ / .026) + np.sin(TAU * 415 * k * tb_) * .55 * np.exp(-tb_ / .016) + np.sin(TAU * 930 * k * tb_) * .34 * np.exp(-tb_ / .009) + np.sin(TAU * 1710 * k * tb_) * .18 * np.exp(-tb_ / .006)
    nb = N(.008); y[b:b + nb] += lp(noise(nb), 2600) * np.hanning(nb) * .8
    u = N(.072); tu = t[:n - u]; y[u:] += .22 * (np.sin(TAU * 2350 * k * tu) * np.exp(-tu / .004) + np.sin(TAU * 620 * k * tu) * np.exp(-tu / .008))
    return hp(y, 60) * .42 * v


def key_giant(v=1.0, bright=1.0):  # the same switch, the size of a building
    n = N(1.6); t = np.arange(n) / SR; y = np.zeros(n); a = N(.004); y[:a] += noise(a) * np.hanning(a) * 1.5 * bright
    y += bright * (np.sin(TAU * 2450 * t) * .30 * np.exp(-t / .006) + np.sin(TAU * 1380 * t) * .42 * np.exp(-t / .012) + np.sin(TAU * 3900 * t) * .14 * np.exp(-t / .004))
    b = N(.007); q = t[:n - b]; y[b:] += np.sin(TAU * 118 * q) * np.exp(-q / .085) + np.sin(TAU * 236 * q) * .62 * np.exp(-q / .055) + np.sin(TAU * 407 * q) * .46 * np.exp(-q / .036) + np.sin(TAU * 705 * q) * .30 * np.exp(-q / .020)
    nb = N(.05); y[b:b + nb] += lp(noise(nb), 1700) * np.exp(-np.arange(nb) / SR / .012) * 1.1; y += boom(1.05, 96, 37, .42, 1.6, 13)[:n]
    u = N(.165); tu = t[:n - u]; y[u:] += .34 * bright * (np.sin(TAU * 1050 * tu) * np.exp(-tu / .010) + np.sin(TAU * 300 * tu) * np.exp(-tu / .030) + np.sin(TAU * 2100 * tu) * .5 * np.exp(-tu / .006))
    return sat(y * .62, 1.5) * .8 * v


def steps(t, d, dt, lo, hi): g = np.arange(0, d + 2 * dt, dt); return np.interp(t, g, rng.uniform(lo, hi, len(g)))


def thunder(v=1.0, d=3.4):
    n = N(d); t = np.arange(n) / SR; x = lp(noise(n), 210, 2) * 3.2; return x * (.55 + .45 * steps(t, d, .11, 0, 1.6)) * np.minimum(t / .05, 1) * np.exp(-t / (d * .30)) * .30 * v


def rattle(v=1.0, d=.9, k=70):  # a thousand windows
    n = N(d); y = np.zeros(n)
    for _ in range(k):
        i = int(rng.exponential(.18) * SR); m = N(.06)
        if i + m < n: f = rng.uniform(1900, 5200); tm = np.arange(m) / SR; y[i:i + m] += np.sin(TAU * f * tm) * np.exp(-tm / rng.uniform(.004, .016)) * rng.uniform(.2, 1)
    return y * .045 * v


def splash(v=1.0, d=1.3, lo=350, hi=6500):
    n = N(d); t = np.arange(n) / SR; x = noise(n); y = bp(x, lo, hi, 1) * (np.exp(-t / (d * .16)) * np.minimum(t / .006, 1) * .55 + .22 * np.exp(-((t - d * .30) / (d * .20)) ** 2))
    for _ in range(int(26 * d)):
        i = int((rng.beta(1.6, 2.5) * .9 * d) * SR); m = N(.05); f = rng.uniform(500, 2000)
        if i + m < n: tm = np.arange(m) / SR; y[i:i + m] += np.sin(sweep(f * (1 + 6 * tm))) * np.exp(-tm / .012) * rng.uniform(.03, .16)
    return y * .55 * v


def bloop(f=220, v=1.0, upk=2.2, d=.28): t = tt(d); return np.sin(sweep(f * (1 + (upk - 1) * (t / d) ** 1.4))) * np.exp(-t / (d * .32)) * np.minimum(t / .004, 1) * v * asr(len(t), 0, .03)


def squelch(v=1.0, f=150):
    t = tt(.34); y = np.sin(sweep(f * (1 + .9 * np.sin(np.pi * np.minimum(t / .16, 1))))) * np.exp(-t / .09) * .8; x = noise(len(t)); w = np.abs(np.sin(TAU * 23 * t + 3 * np.sin(TAU * 7 * t))); y += (bp(x, 500, 1300) * .8 + bp(x, 1500, 2600) * .35) * w * np.exp(-t / .08)
    return sat(y, 1.3) * .5 * v * asr(len(t), .002, .05)


def creak(d, rate, res=((310, .8, .018), (640, .6, .012), (1180, .42, .008), (2100, .22, .005)), v=1.0, jitter=.25):  # stick-slip: pulses through a body
    n = N(d); t = np.arange(n) / SR; f = curve(t, rate); ph = np.cumsum(f * (1 + jitter * steps(t, d, .03, -1, 1))) / SR; imp = np.diff(np.floor(ph), prepend=0) * (.6 + .4 * rng.uniform(size=n)); y = np.zeros(n)
    for fr, g, de in res: m = N(de * 7); tm = np.arange(m) / SR; y += fftconvolve(imp, np.sin(TAU * fr * tm) * np.exp(-tm / de))[:n] * g
    return y * v * .35 * asr(n, .04, .12)


def whoosh(d, pts, v=1.0, peak=.5, q=1.1):
    t = tt(d); e = np.where(t < d * peak, (t / (d * peak)) ** 2, np.clip((d - t) / (d * (1 - peak)), 0, 1) ** 1.6); return noise_sweep(d, pts, q) * e * v


def goat(f=310, d=.75, v=1.0, trem=10.5, mouth=1.0):
    t = tt(d); n = len(t); tr = .5 + .5 * np.sin(TAU * trem * t * (1 + .08 * np.sin(TAU * 1.3 * t)) - 1.2); on = np.clip((t - .07) / .06, 0, 1); pit = f * (1.10 - .20 * (t / d) + .05 * np.sin(np.pi * t / d)) * (1 + on * .055 * (tr - .5)); ph = np.cumsum(pit) / SR; src = (2 * (ph % 1) - 1) * .75 + np.tanh(6 * np.sin(TAU * ph)) * .25 + noise(n) * .10
    y = np.zeros(n)
    for fc, bw, g in [(760 * mouth, 160, 1.0), (1480 * mouth, 240, .62), (2450 * mouth, 330, .26), (3500, 500, .10)]: y += bp(src, fc - bw / 2, fc + bw / 2, 1) * g
    nas = bp(src, 180, 480, 1); k = np.clip((t - .045) / .05, 0, 1); y = y * k + nas * (1 - k) * .7
    return y * (1 - on * .62 * (1 - tr)) * asr(n, .025, .12) * .9 * v


def gull(v=1.0, f=1500):
    out = np.zeros(N(1.8)); i = 0
    for j in range(rng.integers(2, 5)):
        d = rng.uniform(.16, .30); t = tt(d); c = f * (1 + .55 * np.sin(np.pi * (t / d) ** .6)) * rng.uniform(.93, 1.07); s = sweep(c); y = (np.sin(s) + .45 * np.sin(2 * s) + .25 * np.sin(3 * s)) * np.sin(np.pi * t / d) ** .7 * (.8 + .2 * np.sin(TAU * 38 * t)); e = min(i + len(y), len(out)); out[i:e] += y[:e - i]; i += len(y) + N(rng.uniform(.03, .12))
        if i >= len(out): break
    return out * .10 * v


# ================================================================ music
M = 'music'
CH = {'D': ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], 'G': ['G2', 'D3', 'G3', 'B3', 'D4', 'G4'], 'Bm': ['B1', 'F#2', 'B2', 'D3', 'F#3', 'B3'], 'Em': ['E2', 'B2', 'E3', 'G3', 'B3', 'E4'], 'A': ['A1', 'E2', 'A2', 'C#3', 'E3', 'A3'], 'A/C#': ['C#2', 'A2', 'E3', 'A3', 'C#4', 'E4'], 'D/A': ['A1', 'D3', 'F#3', 'A3', 'D4', 'F#4'], 'Asus': ['A1', 'E3', 'A3', 'D4', 'E4', 'A4'], 'Dm': ['D2', 'A2', 'D3', 'F3', 'A3', 'D4'], 'Gm': ['G1', 'D2', 'Bb2', 'D3', 'G3', 'Bb3']}
def tr(s, k): return hz(nt(s) + k)


def chord(st, name, t, d, g=1.0, inst='str', hall=.5, dyn=None):
    ns = CH[name]
    for i, s in enumerate(ns): put(st, ens(inst, s, d, .052 * (1.5 if i == 0 else 1.0), (i / (len(ns) - 1) - .5) * .8, dyn), t, g, hall=hall)


def mel(st, seq, t, inst, g, hall=.45, octv=0, p=0.0, leg=1.04):  # seq: [(note, beats)]
    for s, b in seq:
        if s: put(st, ens(inst, tr(s, 12 * octv), b * B * leg, .11, p), t, g, hall=hall)
        t += b * B


up = lambda a, b: (lambda t: np.interp(t, [0, a], [b, 1]))
THEME = [('A4', 1), ('D5', 1), ('F#5', 2), ('E5', 3), ('D5', .5), ('E5', .5), ('F#5', 1), ('A5', 1), ('B5', 2), ('A5', 4)]


def tutti(st, t, gain=1.0, bars=4):  # the theme, whole
    th = THEME if bars == 4 else THEME[:6]; mel(st, th, t, 'str', 1.00 * gain, p=-.15); mel(st, th, t, 'str', .62 * gain, octv=1, p=-.3); mel(st, th, t, 'horn', 1.15 * gain, octv=-1, p=.25); mel(st, th, t, 'tpt', .50 * gain, p=.35)
    for i, c in enumerate(['D', 'A/C#', 'Bm', 'D/A'][:bars]):
        x = t + i * 2; second = {'Bm': 'G', 'D/A': 'A'}.get(c)
        for nm, tx, d in ([(c, x, 1.0), (second, x + 1, 1.0)] if second else [(c, x, 2.0)]):
            chord(st, nm, tx, d, gain); put(st, ens('tuba', CH[nm][0], d, .16), tx, gain, hall=.25); put(st, ens('str', CH[nm][0], d, .13, b1=.5), tx, gain, hall=.2)
            for s in CH[nm][2:5]: put(st, ens('ah', tr(s, 12), d, .048), tx, gain, hall=.6)
            for k in range(int(d / .125)): put(st, pluck(tr(CH[nm][(k % 5) + 1], 12 * (1 + k // 5)), 1.3, .075, .55), tx + k * .125, gain, .5 * np.sin(k), hall=.5)
            put(st, timp(CH[nm][0] if nt(CH[nm][0]) > 34 else tr(CH[nm][0], 12), .36), tx, gain, hall=.3)


def hit(st, t, r, g=1.0): put(st, taiko(.62, 55), t, g, hall=.35); put(st, timp(r, .42), t, g, .1, hall=.35); put(st, cymbal(2.2, .10, .004), t, g, .2, hall=.3)


# ---- creation: one chord for every line that runs
for c, t, d in [('D', .5, 2.0), ('G', 2.5, 1.5), ('Bm', 4.0, 1.5), ('Em', 5.5, 1.5), ('A', 7.0, 1.0), ('Asus', 8.0, 1.0)]: chord(M, c, t, d, .95, dyn=up(d * .8, .45)); put(M, ens('tuba', CH[c][0], d * .9, .12), t, hall=.2)
mel(M, [('D4', 2), ('A4', 2), ('G4', 1.5), ('B4', 1.5), ('B4', 1.5), ('D5', 1.5), ('E5', 3), ('C#5', 1), ('E5', 1), ('D5', 1), ('E5', 1)], .5, 'horn', 1.15, p=.2)
mel(M, [('D5', 2), ('A5', 2), ('G5', 1.5), ('B5', 1.5), ('B5', 1.5), ('D6', 1.5), ('E6', 3)], .5, 'str', .34, p=-.3)
for t, r in [(.5, 'D2'), (2.5, 'G2'), (4.0, 'B2'), (5.5, 'E2'), (7.0, 'A2')]: hit(M, t, r, .95)
for t, c in {2.5: 'G', 4.0: 'Bm', 5.5: 'Em', 7.0: 'A'}.items():
    for k in range(12 if t < 7 else 8): put(M, ens('str', tr(CH[c][[2, 4, 5, 4, 3, 5][k % 6]], 12), .10, .075, -.35, att=.012, rel=.14, b0=.5, b1=.95), t + k * .125, .55 + .02 * k, hall=.35)
for i in range(12):  # twelve boats, twelve notes
    put(M, celesta(hz(nt('A4') + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][i]), .11), 7.42 + i * .045, 1, -.6 + i * .11, hall=.55); put(M, pluck(hz(nt('A3') + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36, 40, 43][i]), 1.2, .10), 7.42 + i * .045, 1, -.6 + i * .11, hall=.5)
put(M, swell(1.35, .17), 7.65, hall=.2); put(M, cymbal(3.2, .16), 9.0, hall=.4); put(M, taiko(.8, 50), 9.0, hall=.4)
# ---- the theme arrives with the sky, and then the sky is glue: tape that sags
tutti('glueM', 9.0); chord('glueM', 'Gm', 17.0, 3.0); chord('glueM', 'Dm', 20.0, 4.0); mel('glueM', [('F5', 2), ('E5', 4), ('D5', 4)], 17.0, 'horn', 1.0, octv=-1)
rate = curve(tl, [(0, 1), (10.1, 1), (11.0, .94), (12.6, .84), (14.5, .70), (16.5, .56), (18.4, .46), (19.5, .34), (25, .40), (70, .40)]) * (1 + .012 * np.sin(TAU * .55 * tl) * np.clip((tl - 10.2) / 3, 0, 1))
pos = np.where(tl < 9, 0, 9 + np.cumsum(np.where(tl >= 9, rate, 0)) / SR)
g = curve(tl, [(0, 1), (18.2, 1), (19.3, .80), (19.46, .05), (19.9, .05), (21.5, .42), (24.6, .34), (24.95, .1), (25.02, 1.0), (27.86, .9), (28.0, .9), (28.85, .6), (28.95, 0), (32.1, 0), (32.2, .9), (32.95, .5), (33.0, 0), (70, 0)])
pos = np.where((tl >= 25) & (tl < 27), 9.0 + 3.6 * np.clip((27 - tl) / 2, 0, 1) ** 1.25, pos)  # undo: the same music, backwards
pos = np.where((tl >= 27) & (tl < 27.86), 9.0 + .3 * np.abs(np.sin((tl - 27) * 23)), pos)  # jammed on one moment, with the same wobble as the picture
pos = np.where((tl >= 27.86) & (tl < 28), 9.1 + 5.5 * np.clip((tl - 27.86) / .14, 0, 1) ** 2, pos); pos = np.where(tl >= 28, 14.2 + (tl - 28) * .36, pos)
gm = ST['glueM']; on = ((tl >= 8.99) * g)[:, None]; gd = warp(gm.d, pos * SR) * on; gh = warp(gm.h, pos * SR) * on; gm.d[:] = 0; gm.h[:] = 0; gm.d[:NS] = gd; gm.h[:NS] = gh


# ---- the rip: the canyon sings
def canyon(t, d, g=1.0, notes=('D2', 'A2', 'E3', 'A3', 'C#4', 'F#4'), inst='oo'):
    for i, s in enumerate(notes): put(M, ens(inst, s, d, .075, (i / 5 - .5), up(d * .5, .4)), t, g, hall=.9)


canyon(19.62, 2.8, 1.15); canyon(19.62, 2.4, .8, ('D3', 'A3', 'E4', 'A4', 'C#5', 'E5'), 'ah')
for inst, s, t, d, a in [('tuba', 'D2', 22.45, 1.6, .22), ('horn', 'D3', 22.5, 1.4, .18), ('horn', 'Bb3', 22.6, 1.3, .15), ('horn', 'F3', 22.6, 1.3, .15), ('tpt', 'D4', 23.0, .9, .10), ('str', 'A4', 23.9, .8, .08), ('str', 'Bb4', 23.9, .8, .07)]: put(M, ens(inst, s, d, a, dyn=up(d * .7, .3)), t, hall=.5)
put(M, timp('D2', .5), 22.5, hall=.4)
# ---- no sky: no air, no bass, everything rising
for i in range(26): put(M, celesta(hz([62, 64, 69, 71, 74, 76, 81, 83][i % 8] + 6 * (i // 8) + 12), .050 + .0008 * i, .7), 29.15 + i * .105, 1, .7 * np.sin(i * 1.9))
t = tt(2.75); y = np.zeros(len(t))
for k in range(7): x = (k / 7 + t * .16) % 1; y += np.sin(sweep(110 * 2 ** (x * 6))) * np.sin(np.pi * x) ** 2
put(M, y * .020 * asr(len(t), .5, .03), 29.08)
for s, p in [('A5', -.5), ('E6', .5), ('D5', 0)]: put(M, ens('str', s, 2.5, .030, p, b0=.6, b1=.6, air=.06, bend=lambda t: .5 * t), 29.1)
put(M, ens('tuba', 'D1', .8, .26), 32.1, hall=.3); chord(M, 'Dm', 32.12, .75, .8)
# ---- goats: the orchestra cannot take this seriously either
for k, (a, b) in enumerate([('D2', 'A3'), ('A1', 'A3'), ('D2', 'F#3'), ('A1', 'G3')]):
    t = 33.98 + k * .375; put(M, ens('tuba', a, .16, .30, b1=.6), t, .9, hall=.2, room=.3)
    for s in ([b, 'D4', 'F#4'] if k < 3 else ['G3', 'C#4', 'E4']): put(M, pluck(s, .5, .13, .4, .985), t + .1875, 1, .2, room=.4, hall=.15)
mel(M, [('A3', .375), ('D4', .375), ('F#4', .56), (None, .19), ('F#4', .19), ('G4', .19), ('E4', .75)], 33.98, 'reed', 1.35, hall=.18, p=-.2, leg=.72)
# ---- fountains: everything goes up
for r in range(3):
    for k in range(20): put(M, pluck(hz(50 + [0, 4, 7, 11, 14][k % 5] + 12 * (k // 5) + r * 3), 1.0, .085, .6), 35.56 + r * .33 + k * .030, 1, -.7 + k * .07, hall=.55)
mel(M, [('A5', .5), ('D6', .5), ('F#6', 1)], 35.75, 'str', .5, hall=.7); chord(M, 'G', 35.6, 1.1, .8, dyn=up(.9, .4))
for i, s in enumerate(['A5', 'D6', 'F#6', 'E6']): put(M, celesta(s, .12), 35.75 + i * .25, hall=.7)
# ---- through the rip
canyon(36.5, 1.7, 1.15, ('B1', 'F#2', 'D3', 'A3', 'C#4', 'E4')); canyon(36.7, 1.4, .9, ('D4', 'F#4', 'A4', 'E5', 'C#5', 'F#5'), 'ah'); put(M, swell(1.1, .10), 36.9, hall=.3); put(M, taiko(.5, 48), 36.62, hall=.5)
# ---- panic scherzo: the theme at a run, so that every injury to the film can be heard
PAT = ['A4', 'D5', 'F#5', 'E5', 'A4', 'D5', 'F#5', 'A5', 'B5', 'A5', 'F#5', 'D5', 'E5', 'C#5', 'E5', 'F#5']; BA = ['B2', 'F#2', 'B2', 'F#2', 'G2', 'D2', 'A2', 'E2']
for i in range(18):
    x = 38.0 + i * .25; put(M, ens('str', PAT[i % 16], .13, .13, -.3, att=.01, rel=.14, b0=.5, b1=1.0), x, 1.15 if i % 4 == 0 else .9, hall=.22); put(M, ens('reed', tr(PAT[i % 16], -12), .12, .06, .3), x, hall=.2)
    if i % 2 == 0: b = BA[(i // 2) % 8]; put(M, ens('str', b, .20, .20, .1, att=.01, rel=.12, b1=.6), x, hall=.15); put(M, pluck(b, .5, .20, .3), x, hall=.1); put(M, taiko(.30, 64, .5), x, hall=.2)
    else:
        for s in ['D4', 'F#4', 'B3']: put(M, ens('horn', s, .10, .07, .3, att=.012, rel=.1), x, hall=.25)
    put(M, bp(noise(N(.05)), 5000, 12000) * np.exp(-tt(.05) / .012) * .05, x, 1, .4)
chord(M, 'Bm', 38.0, 2.4, .5); chord(M, 'G', 40.5, 1.0, .5); chord(M, 'A', 41.5, 1.0, .5)
# ---- the bridge lets go
for k in range(9): put(M, ens('str', hz(nt('D5') - k), .13, .11, -.2, att=.01, rel=.1), 42.55 + k * .128, 1 - k * .03, hall=.35); put(M, ens('str', hz(nt('F4') - k), .13, .11, .2, att=.01, rel=.1), 42.55 + k * .128, 1 - k * .03, hall=.35)
put(M, timp('D2', .7), 43.7, hall=.5); chord(M, 'Dm', 43.72, 1.2, .75, dyn=lambda t: np.exp(-t * 1.2) * .9 + .1)
for i, s in enumerate(['A4', 'D5', 'F#5']): put(M, celesta(s, .13), 44.85 + i * .22, hall=.6)
# ---- the B key
put(M, taiko(1.0, 46, 1.6), 46.0, hall=.5); put(M, swell(1.2, .12), 46.35)
for s, p in [(0, -.6), (1, .6), (6, -.3), (7, .3), (12, 0)]: put(M, ens('str', hz(nt('D4') + s), 1.30, .050, p, dyn=up(1.2, .25), bend=lambda t: 12 * np.clip(t / 1.5, 0, 1) ** 1.3, att=.05, rel=.08), 46.2, hall=.45)
# the dive: D minor at full tilt; each system that dies takes its instruments with it
OST = ['D3', 'D3', 'F3', 'D3', 'A3', 'D3', 'F3', 'E3', 'Bb3', 'D3', 'A3', 'D3', 'G3', 'F3', 'E3', 'C#3']
for i in range(28):
    x = 47.75 + i * .125; s = OST[i % 16]; flo = 0 if x < T['grav'] else 1.6 * (x - T['grav']) ** 1.5; acc = 1.2 if i % 4 == 0 else .85; w = .25 if x < T['shad'] else 0
    if x < T['tex'] + .02: put(M, ens('str', s, .07, .20, -.2, att=.006, rel=.09, b0=.6, b1=1.0, air=.05), x, acc, hall=.2); put(M, ens('str', tr(s, 12), .07, .13, .3, att=.006, rel=.09, b0=.6, b1=1.0, air=.05), x, acc, hall=.2)
    elif x < T['col'] + .02: put(M, ens('horn', s, .08, .17, -.1, att=.006, rel=.07, air=0), x, acc, hall=.2); put(M, ens('horn', tr(s, 12), .08, .12, .2, att=.006, rel=.07, air=0), x, acc, hall=.2)
    else: put(M, ens('plain', tr(s, 12 + flo), .09, .13, 0), x, acc, hall=w)
    if x < T['shad'] and i % 2 == 0: put(M, ens('tuba', 'D2' if i % 16 < 8 else 'Bb1' if i % 16 < 12 else 'A1', .16, .20, b1=.7, rel=.06), x, 1, hall=.1)
    if x < T['grav'] and i % 4 in (0, 3): put(M, taiko(.50 if i % 4 == 0 else .26, 56, .6), x, 1, hall=w)
for o in (0, -12): put(M, ens('tpt', tr('A4', o), .95, .12 if o == 0 else .09, .15), 48.0, 1.1, hall=.35); put(M, ens('horn', tr('D5', o), .72, .14), 49.0, 1.1, hall=.3)
for c in ('D3', 'F3', 'A3'): put(M, ens('horn', c, .9, .10), 48.0, hall=.3)
chord(M, 'Dm', 48.0, .9, .7); put(M, ens('plain', 'F5', .72, .13, rel=.1), 49.75); put(M, ens('plain', 'E5', .72, .13, rel=.1, bend=lambda t: 1.6 * t ** 1.5), 50.5)


def blip(f, d=.05, a=.1): t = tt(d); return np.sign(np.sin(TAU * f * t)) * a * asr(len(t), .001, .01)


for i in range(10): put(M, lp(blip(f_(OST[(i + 12) % 16]) * 4, .045, .075), 5200), 51.25 + i * .125, 1, .5 * (-1) ** i)
for i, t in enumerate(np.cumsum(np.geomspace(.10, .28, 8)) + 52.45): put(M, lp(blip([1174, 880, 1397, 1318][i % 4], .010, .05 * (1 - i / 10)), 6000), t, 1, .6 * (-1) ** i)
# ---- sky = blue: everything, at once, whole
tutti(M, tb, 1.12, 2); put(M, cymbal(4.0, .20), tb, hall=.5); put(M, taiko(1.0, 48, 1.6), tb, hall=.5); put(M, cymbal(3, .12), tb + 1.0, hall=.5)
for x in (1.0, 2.0, 3.0, 3.5): put(M, taiko(.55, 52), tb + x, hall=.4)
M2 = [('F#5', 1), ('A5', 1), ('B5', 1), ('A5', 1)]; mel(M, M2, tb + 4, 'str', .9, p=-.15); mel(M, M2, tb + 4, 'horn', .95, octv=-1, p=.2); chord(M, 'G', tb + 4, 1.0, .9); chord(M, 'A', tb + 5, 1.0, .8)
for s in CH['G'][2:5]: put(M, ens('ah', tr(s, 12), 1.0, .045), tb + 4, hall=.6)
fade = lambda t: np.interp(t, [0, 1.2, 4.5], [.85, .55, .0]); chord(M, 'D', tb + 6, 4.2, .85, dyn=fade); put(M, ens('horn', 'D4', 2.2, .12, dyn=lambda t: np.exp(-t * .7)), tb + 6, hall=.6); put(M, ens('str', 'D5', 3.6, .09, dyn=fade), tb + 6, hall=.6)
for i, s in enumerate(['D3', 'A3', 'D4', 'F#4', 'A4', 'D5', 'F#5', 'A5']): put(M, pluck(s, 1.8, .10), tb + 6 + i * .125, 1, -.5 + i * .14, hall=.6)
# the punchline gets one held breath, two plucks of doubt, and a full stop
for s, t in [('A3', 63.75), ('Eb4', 64.45)]: put(M, pluck(s, .7, .20, .35, .99), t, hall=.25, room=.3); put(M, pluck(tr(s, 12), .7, .10, .35, .99), t, hall=.25)
for s, t in [('A4', 66.16), ('D5', 66.28), ('F#5', 66.40), ('E5', 66.52)]: put(M, celesta(s, .13), t, hall=.4); put(M, pluck(tr(s, -12), .6, .12, .5), t, 1, -.2, hall=.3)
for s in ['D2', 'D3', 'A3', 'F#4', 'D5']: put(M, pluck(s, 1.4, .20, .5), 66.76, hall=.4, room=.2)
put(M, celesta('D6', .10), 66.76, hall=.5); put(M, ens('tuba', 'D2', .14, .22, b1=.6), 66.76, room=.3)
print('music', round(time.time() - t0w, 1), 's', flush=True)

# ================================================================ the keyboard
KPAN = {'Ctrl': -.5, 'z': -.35, 'Backspace': .45, '/': .4, 'g': .05, 'f': -.1, '9': .25, '0': .3, 'b': .05}
for p in J['press']:
    t, nm = p['t'], p['name']
    if t < 20:
        if nm == 'Enter': put('keys', key_giant(.50, .9), t, 1, .08, bay=.35, room=.15); put('keys', thunder(.45, 2.4), t + .02, bay=.2); put('keys', click_small(1.0), t, 1.0, .1)
        else:
            v = (.62 if t < .5 else 1.35) * rng.uniform(.9, 1.08); q = ((ord(nm[0]) * 7) % 11 / 11 - .5) * .7; put('keys', click_small(v), t, 1, q, bay=.10, room=.25)
            if nm != ' ' and t > 0: put('keys', taiko(.15, 88 * rng.uniform(.9, 1.15), .25), t, 1, q, bay=.2)
    elif t > 60: put('keys', click_small(.95 * rng.uniform(.9, 1.1)), t, 1, .25 + rng.uniform(-.1, .1), room=.22, hall=.04)
    else:
        big = 1.55 if p.get('snap') else 1.35 if abs(t - tb) < .01 else .72 if nm == 'Ctrl' else .80 if T['roll'] - .1 < t < 43 else 1.0; q = KPAN.get(nm, 0)
        put('keys', key_giant(big), t, 1, q * .7, bay=.50, room=.12); put('keys', thunder(.80 * big, 3.6 if big > 1 else 2.6), t + .025, bay=.30)
        if t < 47: put('keys', rattle(1.0 * big), t + .05, 1, -.2, hall=.2); put('keys', splash(.42 * big, 1.5), t + .09, 1, q, hall=.25)
put('keys', click_small(1.25), T['home'], 1.0, 0); put('keys', modal(1, [(196, 1, .030), (430, .5, .018), (1240, .35, .008)], .14, .34), T['home'] + .004)  # the crisp one. No room left to answer it

# ================================================================ the world
W = 'world'
put(W, boom(.95, 120, 34, .7, 2.6, 6), .5, bay=.4)
x = np.stack([noise_sweep(3.2, [(0, 300), (.35, 2600), (1.4, 1500), (3.2, 600)], .8), noise_sweep(3.2, [(0, 350), (.4, 2300), (1.5, 1300), (3.2, 500)], .8)], 1); put(W, x * np.interp(tt(3.2), [0, .05, .5, 1.4, 3.2], [0, .9, 1, .35, 0])[:, None] * .34, .5, hall=.25)
for i in range(9): t = 2.5 + i * .075; p = [-.1, .25, -.4, .5, -.7, .7, -.8, .05, -.5][i]; put(W, boom(.34, 80 + 6 * i, 36, .35, 1.2, 8), t, 1, p, bay=.35); put(W, lp(noise(N(1.3)), 520) * ad(N(1.3), .03, .30) * .55, t, .42, p, bay=.3)
put(W, creak(1.2, [(0, 70), (.4, 28), (1.2, 9)], ((180, .9, .03), (330, .8, .022), (520, .6, .014), (900, .3, .008)), 1.1), 2.5, hall=.3)
for i in range(90):  # four hundred towers
    u = (i / 90) ** .8; f = 260 * 2 ** (u * 2.6) * [1, 1.125, 1.5, 1.6875, 2][i % 5]; put(W, modal(f, [(1, 1, .030), (2.76, .4, .014), (5.4, .2, .006)], .16, .085 * (1 - .4 * u)), 4.02 + u * 1.05, 1, rng.uniform(-.8, .8), hall=.2)
put(W, boom(.5, 80, 40, .5, 1.6, 8), 4.0, bay=.3); put(W, lp(noise(N(1.4)), 700) * ad(N(1.4), .08, .4) * .30, 4.0, hall=.2)
for i in range(16): put(W, pluck([146.8, 220, 293.7, 370, 440, 587][i % 6], 1.4, .10, .95, .999, .08), 5.62 + i * .062, 1, .1 + .6 * np.sin(i), hall=.35)
for i in range(7): put(W, modal(310 + 60 * (i % 3), [(1, 1, .10), (2.32, .7, .07), (4.25, .5, .05), (6.63, .3, .03)], .5, .12), 5.66 + i * .105, 1, .4 + .06 * i, hall=.35, bay=.2)
for h in J['hits']:
    p, d = scr(h['x'], h['z'], h['t'])
    if h['k'] == 'boat': put(W, splash(.36 if h['t'] < 20 else .46, 1.0), h['t'], 1, p, hall=.2); put(W, bloop(rng.uniform(90, 150), .16), h['t'], 1, p)
    if h['k'] == 'letter' and h['a'] > 0: put(W, splash(.085, .35, 700, 6000), h['t'] + .01, 1, p)
    if h['k'] == 'enter' and h['a'] > 0: put(W, splash(.45, 1.4), h['t'] + .02, 1, p, hall=.25)
put(W, whoosh(1.7, [(0, 400), (.5, 2400), (1.7, 900)], .30, .30), 8.95, hall=.4)
# the rip
d = 1.15; t = tt(d); rt = np.concatenate([np.linspace(80, 900, N(.42)), np.geomspace(900, 60, len(t) - N(.42))]); cr = (rng.uniform(size=len(t)) < rt / SR) * rng.uniform(.3, 1, len(t)) * rng.choice([-1, 1], len(t))
tear = (bp(cr, 350, 5200, 1) * 7 + noise_sweep(d, [(0, 500), (.4, 2400), (d, 900)], 1.0) * .5) * np.interp(t, [0, .01, .42, .6, d], [.6, 1, 1, .4, 0]); put(W, np.stack([tear, np.roll(tear, 300) * .9], 1) * .55, T['rip'], hall=.4, bay=.25)
put(W, boom(1.25, 130, 27, 1.0, 3.4, 5), T['rip'], bay=.5); put(W, creak(.9, [(0, 60), (.5, 190), (.9, 40)], ((140, 1, .03), (290, .8, .02), (560, .6, .012)), 1.5), T['rip'], hall=.3); put(W, thunder(1.0, 4.2), T['rip'] + .05, bay=.4); put(W, cymbal(3.0, .14), T['rip'] + .02, hall=.5)


def shimmer(t0, d, dens, v):  # a billion tiny keys, typing
    for _ in range(int(dens * d)): t = rng.uniform(0, d); u = np.sin(np.pi * t / d) ** .6; put('amb', modal(rng.choice([2093, 2349, 2637, 3136, 1760, 1568, 1319]) * rng.uniform(.99, 1.01), [(1, 1, .012), (2.4, .4, .006)], .06, .030), t0 + t, v * u * rng.uniform(.3, 1), rng.uniform(-.95, .95), hall=.5)


shimmer(19.7, 4.8, 42, .9); shimmer(28.1, 8.4, 14, .55); shimmer(36.5, 5.8, 46, 1.0); shimmer(43.8, 2.4, 20, .6)
for i in range(60): put(W, modal(rng.uniform(2400, 5200), [(1, 1, .05), (1.5, .4, .03)], .2, .022), 19.55 + rng.exponential(.7), 1, rng.uniform(-.8, .8), hall=.4)
# the keyboard rises out of the bay
x = np.stack([lp(noise(N(2.6)), 170) * 2.4, lp(noise(N(2.6)), 170) * 2.4], 1) * np.interp(tt(2.6), [0, .5, 1.2, 2.6], [0, 1, .7, 0])[:, None]; put(W, x * .36, 22.1, bay=.3)
put(W, creak(1.7, [(0, 14), (.9, 34), (1.7, 8)], ((95, 1, .05), (170, .9, .04), (310, .6, .03), (540, .3, .02)), 1.6), 22.4, hall=.4); put(W, splash(1.0, 2.6, 250, 5200), 22.62, hall=.35); put(W, boom(.9, 60, 30, 1.0, 2.6, 4), 22.75, bay=.4)
x = np.stack([noise_sweep(2.4, [(0, 900), (2.4, 2200)], .7), noise_sweep(2.4, [(0, 900), (2.4, 2400)], .7)], 1) * np.interp(tt(2.4), [0, .4, 1.2, 2.4], [0, 1, .6, 0])[:, None]; put(W, x * .17, 22.8, hall=.25)
# undo: the world on rewind, the jam, the snap
t = tt(2.0); wf = 260 + 900 * (1 - (t / 2) ** 2); rew = np.sin(sweep(wf * 2.0)) * .05 * (.6 + .4 * np.sin(TAU * 13 * t)) + bp(noise(len(t)), 1500, 6000, 1) * (np.sin(TAU * 17 * t) > 0) * .07; put(W, rew * asr(len(t), .05, .05), 25.0, 1.0, .1, hall=.15); put(W, whoosh(1.9, [(0, 2800), (1.9, 350)], .30, .2), 25.05, hall=.2)
for k in range(13):
    t = 27.0 + k * np.pi / 46
    if t < 27.86: put(W, modal(240 + 40 * (k % 2), [(1, 1, .02), (2.7, .6, .012), (5.1, .4, .006)], .10, .16 + .012 * k), t, 1, .3 * (-1) ** k, room=.2)
put(W, creak(.86, [(0, 24), (.86, 130)]), 27.0, hall=.2); put(W, whoosh(.16, [(0, 300), (.16, 4500)], .9, .95), 27.85)
put(W, boom(1.45, 150, 28, .8, 3.0, 7), T['snap'], bay=.5); put(W, bp(noise(N(.5)), 500, 8000, 1) * ad(N(.5), .001, .055) * 1.3, T['snap'], hall=.5, bay=.3); put(W, thunder(1.1, 3.2), T['snap'] + .03, bay=.3); put(W, tear[:N(.7)] * .45, T['snap'] + .03, hall=.4); put(W, cymbal(2.5, .18), T['snap'], hall=.4)
# no sky: rain that falls up, towers that let go
put(W, whoosh(.5, [(0, 1800), (.5, 200)], .55, .12), 29.0)
for i in range(52): u = rng.uniform() ** .7; put(W, bloop(rng.uniform(380, 900) * (1 + .5 * u), .05 + .06 * u, 3.2, .16), 29.25 + 2.6 * u, 1, rng.uniform(-.9, .9))
for t, f in [(29.7, 130), (30.3, 105), (30.9, 150), (31.35, 92)]: put(W, creak(.7, [(0, 20), (.5, 44), (.7, 10)], ((f, 1, .05), (f * 2.3, .8, .035), (f * 4.1, .5, .02)), 1.0), t, 1, rng.uniform(-.6, .6))
put(W, boom(1.2, 110, 30, .7, 2.6, 7), 32.10, bay=.5); put(W, squelch(1.6, 80), 32.12, hall=.4); put(W, whoosh(.5, [(0, 300), (.2, 3000), (.5, 800)], .7, .25), 32.02, hall=.3)
# fountains
for i in range(9): t = T['fountains'] + .08 + i * .05; x = noise_sweep(2.1, [(0, 500), (.35, 3200), (1.2, 1800), (2.1, 900)], .9) * np.interp(tt(2.1), [0, .04, .5, 1.2, 2.1], [0, 1, .7, .5, 0]); put(W, lp(x, 4200, 1) * .085, t, 1, -.8 + i * .2, hall=.35); put(W, boom(.22, 90, 45, .25, .8, 9), t, 1, -.8 + i * .2)
for i in range(26): put(W, bloop(rng.uniform(500, 1500), .035, 2.4, .12), 35.7 + rng.uniform(0, 1.2), 1, rng.uniform(-.8, .8), hall=.4)
put(W, whoosh(1.5, [(0, 300), (.75, 1500), (1.5, 420)], .50, .52), 36.0, hall=.35); put(W, boom(.5, 70, 34, .6, 1.8, 6), 36.64, bay=.3)
# camera.roll
put(W, creak(1.0, [(0, 12), (.25, 60), (1.0, 8)], ((82, 1, .06), (151, .9, .05), (262, .7, .035), (480, .4, .02)), 2.0), 38.03, hall=.4); put(W, whoosh(.8, [(0, 250), (.3, 1300), (.8, 300)], .6, .35), 38.0, hall=.3); put(W, creak(.7, [(0, 40), (.7, 10)], ((90, 1, .06), (170, .9, .05), (300, .6, .03)), 1.5), 39.12, hall=.4); put(W, whoosh(.6, [(0, 1200), (.6, 300)], .45, .3), 39.1, hall=.3)
# the bridge: letters fall, the span follows
t = tt(1.18); put(W, np.sin(sweep(np.interp(t, [0, .25, 1.18], [900, 1150, 240]))) * .075 * asr(len(t), .1, .05), 42.52, 1, .3, hall=.35); put(W, creak(.5, [(0, 30), (.5, 80)], v=1.2), 42.5, 1, .2, hall=.3)
put(W, splash(1.5, 2.6, 220, 6500), 43.7, 1, .1, hall=.4); put(W, boom(1.2, 100, 30, .8, 2.6, 6), 43.7, bay=.5)
for i in range(15): t = 43.72 + (i / 15) ** 1.3 * 1.1; f = rng.uniform(140, 420); tm = tt(.8); y = sum(a * np.sin(sweep(f * k * (1 + .5 * np.exp(-tm * 9)))) * np.exp(-tm / dd) for k, a, dd in [(1, 1, .14), (2.41, .7, .10), (4.2, .5, .07), (7.3, .3, .04)]); put(W, y * .085, t, 1, -.3 + rng.uniform(-.4, .4), hall=.4, bay=.15)
put(W, creak(1.2, [(0, 60), (1.2, 12)], ((120, 1, .06), (233, .9, .05), (402, .7, .035), (770, .4, .02)), 1.5), 43.74, 1, -.3, hall=.4)
# the cap: snap, spring, spin
put(W, modal(1, [(1830, 1, .05), (2960, .7, .04), (4310, .4, .03), (760, .8, .04)], .4, .42), 46.02, hall=.35); t = tt(.9); put(W, np.sin(sweep(170 * (1 + .55 * np.sin(TAU * 17 * t) * np.exp(-t * 4)) * (1 + .6 * t))) * np.exp(-t / .30) * .30, 46.04, hall=.25)
ts = 46.15 + tt(6.6); rot = np.cumsum(np.where(ts - 46 < 1.6, 5.5, 2.4) / np.pi * 2) / SR; fl = np.clip(np.sin(TAU * rot), 0, 1) ** 3; put(W, bp(noise(len(ts)), 380, 2100, 1) * fl * np.interp(ts, [46.15, 46.4, 47.4, 48, 50.4, 52.6], [.6, 1, .5, .8, .8, 0]) * .16, 46.15, 1, .1)
# the dive: wind, towers going by, lines of code smashed
ts = tt(6.35); wind = np.stack([noise_sweep(6.35, lambda t: np.interp(t, [0, .25, 1.5, 4.5, 5.3, 6.35], [300, 420, 900, 1300, 900, 300]), .8) for _ in (0, 1)], 1) * np.interp(ts, [0, .2, 1.4, 3.6, 4.6, 5.4, 6.1, 6.35], [0, .15, .9, 1, .55, .30, .10, 0])[:, None]; put(W, wind * .17, 47.65)
for i, t in enumerate([47.9, 48.3, 48.62, 48.85, 49.25, 49.55, 49.95, 50.3, 50.75]): dd = .55; f = rng.uniform(500, 900); put(W, whoosh(dd, [(0, f * 1.6), (dd * .5, f), (dd, f * .45)], .55, .5), t - dd * .5, 1, np.linspace(-.9, .9, N(dd)) * (-1) ** i)
for i, (nm, t) in enumerate(J['smash']):
    k = 1 - i * .16; w = .3 if i < 2 else 0; put(W, bp(noise(N(.6)), 300, 7000 - i * 900, 1) * ad(N(.6), .001, .05) * .85 * k, t, hall=w)
    for _ in range(14): put(W, modal(rng.uniform(500, 2600), [(1, 1, .05), (2.6, .5, .03), (4.9, .3, .02)], .3, .09 * k), t + rng.exponential(.07), 1, rng.uniform(-.8, .8), hall=w)
    if i < 3: put(W, boom(1.0 * k, 120, 36, .35, 1.2, 10), t, bay=.25 if i < 2 else 0)
t = tt(1.15); put(W, np.sin(sweep(np.geomspace(1400, 90, len(t)))) * .05 * (t / 1.15) ** .4 * asr(len(t), .05, .01), 52.85)
# the flood of blue
put(W, boom(1.5, 110, 29, 1.3, 4.2, 4), tb, bay=.5); x = np.stack([noise_sweep(4.2, [(0, 250), (.9, 1800), (2.2, 3000), (4.2, 900)], .8) for _ in (0, 1)], 1) * np.interp(tt(4.2), [0, .25, 1.1, 2.2, 4.2], [.2, .6, 1, .6, 0])[:, None]; put(W, x * .30, tb, hall=.4)
for i in range(46): put(W, celesta(hz(62 + [0, 4, 7, 12, 16, 19, 24, 28, 31, 36][i % 10]), .030), tb + .25 + i / 46 * 2.2, 1, rng.uniform(-.9, .9), hall=.5)
for i in range(30):  # stitches
    u = i / 29; t = 57.6 + 2.7 * u ** .85; put(W, modal(520 * 2 ** (u * 1.5), [(1, 1, .018), (2.7, .5, .010)], .08, .09), t, 1, -.7 + 1.4 * u, hall=.3); put(W, bp(noise(N(.05)), 1500, 6000) * asr(N(.05), .02, .02) * .13, t - .04, 1, -.7 + 1.4 * u)
put(W, splash(.6, 2.4, 200, 3500), 57.5, hall=.3); put(W, boom(.45, 34, 58, .9, 2.2, 2), 57.5)
for _ in range(16): put(W, bloop(rng.uniform(110, 300), .10, 1.9, .25), 58.2 + rng.uniform(0, 1.8), 1, rng.uniform(-.4, .4), hall=.2)

# ================================================================ glue
G = 'glue'; put(G, creak(2.7, [(0, 9), (1.6, 20), (2.7, 34)], ((210, 1, .03), (430, .8, .02), (820, .5, .012), (1500, .25, .008)), .75), 10.2, 1, 0, hall=.35); t = tt(2.9); put(G, np.sin(sweep(np.geomspace(240, 62, len(t)))) * .09 * asr(len(t), .6, .1) * (1 + .3 * np.sin(TAU * 5 * t)), 10.15, hall=.3)
p, _ = scr(-60, -330, 13.0); put(G, bloop(58, .95, 2.6, .55), 13.0, 1, p, hall=.3, bay=.3); put(G, boom(.8, 80, 36, .45, 1.6, 9), 13.0, bay=.3); put(G, splash(.85, 1.8, 250, 5000), 13.02, 1, p, hall=.3); put(G, squelch(1.0, 95), 13.0, 1, p, hall=.25)
k = 0
for s in J['strands']:
    t = 9 + s['t1']
    if s['kind'] in (1, 2, 3) and t < 19.3: p, d = scr(s['x'], s['z'], t); put(G, squelch(1.1 / (1 + d / 700), rng.uniform(105, 190)), t, 1, p, hall=.25); k += 1
    if s['kind'] == 1 and t < 18.6 and k % 2 == 0: p, d = scr(s['x'], s['z'], t + .3); f = rng.uniform(85, 170); put(G, creak(rng.uniform(.9, 1.5), [(0, 8), (.6, 30), (1.5, 12)], ((f, 1, .06), (f * 2.3, .8, .04), (f * 4.2, .5, .025), (f * 6.9, .25, .015)), .9 / (1 + d / 900)), t + .25, 1, p, hall=.35)
t = tt(2.5); put(G, creak(2.5, [(0, 10), (1.5, 45), (2.5, 260)], ((260, 1, .02), (560, .8, .015), (1150, .6, .009), (2300, .25, .005))) * (t / 2.5) ** 1.5, 16.95, 1, 0, hall=.25)
t = tt(2.6); put(G, sum(np.sin(sweep(f * (1 + .22 * (t / 2.6) ** 2))) for f in (73, 78, 147, 155.6)) * .055 * (t / 2.6) ** 2 * asr(len(t), .1, .03), 16.85)
for t, a in [(28.1, .8), (28.35, .6), (32.2, .9), (32.4, .6)]: put(G, squelch(a, 110), t, 1, rng.uniform(-.5, .5), hall=.3)
for i in range(7): put(G, squelch(.35, rng.uniform(90, 150)), 46.6 + i * .4 + rng.uniform(0, .2), 1, rng.uniform(-.8, .8), hall=.2)

# ================================================================ the cursor: wind from its speed, a small glass voice for its nerves
fr = np.arange(len(CUR)) / 60; v = np.interp(tl, fr, CUR[:, 3]); v = np.convolve(v, np.hanning(960) / np.hanning(960).sum(), 'same'); a = np.clip(v / 2600, 0, 1.2) ** 1.15 * (tl > 20.2) * (1 - ((tl > 54.12) & (tl < tb - .5))); fc = 300 + 1500 * np.clip(v / 3000, 0, 1.3)
cp = np.array([scr(CUR[i, 0], CUR[i, 2], i / 60)[0] for i in range(len(CUR))]); cpan = np.interp(tl, fr, cp); put('cursor', pan(noise_sweep(END, lambda t: fc, 1.2) * a * .18, cpan * .8), 0, hall=.15)


def voice(seq, d, amp=.10):  # a pitch gesture, in midi notes
    t = tt(d); f = hz(curve(t, [(i * d / (len(seq) - 1), s) for i, s in enumerate(seq)])); ph = sweep(f); return (np.sin(ph) + .28 * np.sin(2 * ph) * np.exp(-t * 4) + .12 * np.sin(3.01 * ph) * np.exp(-t * 8)) * asr(len(t), .012, min(.09, d * .4)) * amp


for t, seq, d, a in [(20.25, [57, 69, 76], .35, .09), (21.75, [81, 78], .12, .10), (22.02, [74, 81], .13, .10), (22.34, [78, 85], .13, .10), (22.62, [85, 73], .24, .10), (23.45, [78, 78.4, 85], .25, .09), (24.30, [69, 74], .12, .08), (24.55, [71, 76], .12, .08), (26.75, [74, 81, 86], .35, .10), (27.35, [84, 79, 84], .16, .10), (27.62, [86, 80, 86], .16, .11), (28.12, [90, 66], .30, .12), (29.75, [80, 73], .28, .09), (30.45, [74, 71, 69], .4, .08), (31.3, [76, 83], .14, .10), (33.22, [78, 78, 86], .20, .10), (33.62, [72, 84], .16, .09), (34.55, [81, 76], .14, .09), (35.16, [83, 79], .14, .09), (35.9, [84, 74], .25, .09), (37.9, [80, 86], .12, .09), (38.35, [88, 70, 84], .35, .10), (39.02, [82, 76], .10, .09), (39.72, [88, 72], .22, .10), (40.4, [78, 84], .12, .09), (41.3, [88, 74, 82], .28, .10), (42.45, [84, 90], .12, .10), (44.2, [81, 69], .35, .09), (44.75, [74, 78, 86], .3, .10), (46.3, [93, 70], .28, .12), (47.3, [76, 92], .3, .10), (62.82, [78, 85], .16, .10), (63.77, [85, 78], .14, .09), (64.46, [78, 86], .16, .10), (64.86, [74, 74], .07, .09)]: put('cursor', voice(seq, d, a), t, 1.0, cpan[min(N(t), NS - 1)] * .8, hall=.30, room=.2)
put('cursor', whoosh(.30, [(0, 2400), (.3, 500)], .6, .85), 53.70)

# ================================================================ goats
put('goats', goat(300, .62, 2.3, 10), 33.20, 1, -.25, hall=.15, room=.25)
for i in range(12): put('goats', goat(rng.uniform(230, 420), rng.uniform(.45, .75), .95, rng.uniform(8.5, 12), rng.uniform(.9, 1.15)), 33.36 + i * .045 + rng.uniform(0, .10), 1, -.8 + i * .145, hall=.22, room=.15)
put('goats', goat(262, .55, 1.9, 9, .94), 34.92, 1, -.2, hall=.15, room=.25)
for t, f, v_, p in [(38.6, 330, .20, -.5), (40.2, 270, .22, .4), (41.5, 350, .22, 0), (43.9, 300, .60, .5), (48.4, 340, .30, -.5), (50.3, 290, .34, .5), (50.95, 380, .28, -.3)]: put('goats', goat(f, .6, v_ * 1.5, 10), t, 1, p, hall=.3)
put('goats', goat(285, .78, 1.9, 9.5), 63.02, 1, -.35, hall=.10, room=.25); put('goats', goat(310, .30, 1.3, 11), 67.02, 1, -.35, hall=.08, room=.25)

# ================================================================ air, sea, birds


def ocean(seed):
    r = np.random.default_rng(seed); x = lp(noise(NS, r), 900, 1) * .8 + bp(noise(NS, r), 900, 4000, 1) * .25; gr = np.arange(0, END + 2, 1.3); return x * np.interp(tl, gr, r.uniform(.35, 1, len(gr)))


lev = curve(tl, [(0, 0), (.5, 0), (1.2, .9), (9, .55), (18.6, .42), (19.4, .05), (19.7, .4), (25, .5), (28.9, .4), (29.02, .06), (32.05, .05), (32.3, .5), (36.4, .4), (36.8, .08), (43.2, .08), (43.7, .5), (46.4, .4), (47.4, 0), (55.5, 0), (57, .55), (61, .62), (66, .62), (67.4, .30), (67.96, 0), (70, 0)]); put('amb', np.stack([ocean(5), ocean(6)], 1) * lev[:, None] * .060, 0)
sp = np.linalg.norm(np.gradient(CAM[:, :3], 1 / 60, axis=0), axis=1); sp = np.convolve(sp, np.hanning(15) / np.hanning(15).sum(), 'same'); sv = np.interp(tl, np.arange(len(sp)) / 60, sp); a = np.clip(sv / 2200, 0, 1) ** 1.1 * ((tl < 47.6) | (tl > tb)); put('amb', np.stack([noise_sweep(END, lambda t: 260 + 700 * np.clip(sv / 2400, 0, 1.2), 1.0) for _ in (0, 1)], 1) * a[:, None] * .26, 0, hall=.1)
for t in list(np.arange(9.7, 12.8, .62)) + list(np.arange(60.6, 66.4, .9)): put('amb', gull(.55, rng.uniform(1250, 1700)), t + rng.uniform(0, .3), 1, rng.uniform(-.9, .9), hall=.5)
for t, f, v_ in [(13.9, 1150, .8), (14.45, 1000, 1.0), (14.95, 880, 1.1), (15.4, 760, 1.0), (15.9, 620, .8)]: put('amb', gull(v_, f), t, 1, .35, hall=.3)  # the one that is stuck
put('amb', lp(noise(N(2.2)), 260) * asr(N(2.2), .8, .6) * .10, 36.7, hall=.5)
print('effects', round(time.time() - t0w, 1), 's', flush=True)

# ================================================================ rooms, the film's own injuries, the mix
wetgate = np.where(tl < T['shad'], 1, np.exp(-np.maximum(tl - T['shad'], 0) / .05)); wetgate = np.where(tl >= tb, 1, wetgate); dry29 = 1 - curve(tl, [(0, 0), (28.98, 0), (29.06, 1), (32.02, 1), (32.1, 0), (99, 0)]) * .92


def render(k):
    s = ST[k]; o = s.d[:NS].copy(); gt = (wetgate * dry29)[:, None]
    for buf, ir, g in [(s.h, HALL, .85), (s.b, BAY, 1.0), (s.r, ROOM, .9)]:
        if np.abs(buf).max() > 0:  # the tail of the dive must not survive into the silence, so each side of it has its own room
            a = buf.copy(); a[N(54.1):] = 0; b = buf.copy(); b[:N(54.1)] = 0; w = conv(a[:NS + SR], ir)[:NS]; w[N(54.2):] = 0; o += (w + conv(b[:NS + SR], ir)[:NS]) * gt * g
    return o


R = {k: render(k) for k in ST}


def roll_field(x):  # camera.roll turns the sound field with the picture
    r = np.zeros(NS); prev = J['rolls'][0][1]
    for t0, v in J['rolls'][1:]:
        dx = np.maximum(tl - t0, 0); b = v - prev; prev = v; r += b * (np.where(tl > t0, 1 - np.exp(-5.2 * dx) * np.cos(8.2 * dx), 0) if t0 < tb else np.clip(dx / 1.6, 0, 1))
    th = np.deg2rad(r); m, s = (x[:, 0] + x[:, 1]) * .5, (x[:, 0] - x[:, 1]) * .5; c, q = np.cos(th), np.sin(th); s2 = s * c + lp(m, 2500, 1) * q * .75; m2 = m * (c * .35 + .65) - s * q * .6; return np.stack([m2 + s2, m2 - s2], 1)


def fps_chop(x):  # six pictures a second: each slot stammers its first moment, then holds its breath
    i0, i1 = N(T['fps']), N(T['fpsfix']); L = SR // 6; y = x.copy(); g = int(L * .27)
    for a in range(i0 - i0 % L, i1, L):
        b = min(a + L, i1); src = x[a:a + L]; st = np.concatenate([src[:g], src[:g] * .8, src[:g] * .5, np.zeros((L - 3 * g, 2))]); k = np.arange(L) % g; st *= np.minimum(1, np.minimum(k, g - k) / 90)[:, None]; lo = max(a, i0); y[lo:b] = st[lo - a:b - a]
    return y


def crush(x):  # resolution = 108: a tenth of the samples, a handful of levels
    i0, i1 = N(T['res']), N(T['resfix']); y = x.copy(); s = lp(x[i0:i1], 3600, 2); h = 10; s = s[(np.arange(i1 - i0) // h) * h]; pk = np.abs(s).max() + 1e-9; y[i0:i1] = lp(np.round(s / pk * 11) / 11 * pk, 9000, 1) * .9; return y


MIX = dict(music=1.00, glueM=1.0, keys=.88, world=.74, glue=.80, cursor=.95, goats=1.0, amb=.80)
duck = np.ones(NS)  # every small key gets 60 ms of air in front of the orchestra, or the typing is a rumour
for p in J['press']:
    if .5 < p['t'] < 9.2: i = N(p['t'] - .004); n = N(.30); duck[i:i + n] = np.minimum(duck[i:i + n], 1 - .50 * np.exp(-np.arange(n) / SR / .075) * np.minimum(np.arange(n) / N(.003), 1))
gduck = curve(tl, [(0, 1), (33.12, 1), (33.22, .42), (33.95, .50), (34.15, 1), (34.85, 1), (34.95, .45), (35.3, .6), (35.45, 1), (62.95, 1), (63.02, .45), (63.7, .6), (63.9, 1), (99, 1)])  # the goats have the floor
CUT = dict(music=duck * gduck, glueM=gduck, world=duck * gduck, amb=duck, keys=gduck)
for k in ['music', 'glueM', 'world', 'cursor', 'goats', 'amb']: R[k] = crush(fps_chop(roll_field(R[k])))
ride = curve(tl, [(0, .95), (9, 1.0), (11, .92), (18, .95), (19.5, 1.05), (22, .95), (25, 1.0), (29, 1.0), (33, .95), (38, 1.0), (46, 1.05), (51, 1.1), (54, 1.0), (55.5, 1.12), (58, 1.10), (61, 1.18), (64, 1.50), (70, 1.50)]); hole = np.ones(NS)
for a, b, v_ in [(19.40, 19.50, .06), (27.955, 28.0, .0), (47.50, 47.66, .30), (45.90, 46.0, .12), (37.90, 38.0, .22)]: i, j = N(a), N(b); hole[i:j] = np.minimum(hole[i:j], v_ + (1 - v_) * np.clip(1 - np.arange(j - i) / SR / .02, 0, 1))  # the breath before each disaster
sil0, sil1 = N(54.17), N(tb); f = N(.02)
os.makedirs('out/stems', exist_ok=True)
for k in R: R[k] *= (ride * hole * MIX[k] * CUT.get(k, 1))[:, None]; R[k][sil0 - f:sil0] *= np.linspace(1, 0, f)[:, None]; R[k][sil0:sil1] = 0; np.save(f'out/stems/{k}.npy', R[k].astype(np.float32))


# ---------------------------------------------------------------- master
def lufs(x):
    y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0), axis=0); L, H = N(.4), N(.1); c = np.cumsum(np.concatenate([np.zeros((1, 2)), y ** 2]), 0); k = np.arange(0, len(x) - L, H); z = (c[k + L] - c[k]).sum(1) / L; l = -.691 + 10 * np.log10(z + 1e-12); m = l > -70; r = -.691 + 10 * np.log10(z[m].mean()) - 10; return -.691 + 10 * np.log10(z[m & (l > r)].mean())


def shelf(x, f, db):  # RBJ low shelf: the weight stays, the part only a subwoofer hears does not eat the headroom
    A = 10 ** (db / 40); w = TAU * f / SR; c, s = np.cos(w), np.sin(w) / 2 * np.sqrt(2) * 2 * np.sqrt(A); b = [A * ((A + 1) - (A - 1) * c + s), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - s)]; a = [(A + 1) + (A - 1) * c + s, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - s]; return lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)


def limit(x, ceil, look=.004, rel=.09):  # look-ahead limiter on the 4x oversampled peak
    u = np.abs(resample_poly(x, 4, 1, axis=0)).max(1)[:len(x) * 4].reshape(-1, 4).max(1); g = minimum_filter1d(np.minimum(1, ceil / np.maximum(u, 1e-9)), 2 * N(look) + 1); out = np.empty(len(g)); c = np.exp(-1 / (rel * SR)); y = 1.0
    for i, v in enumerate(g): y = min(v, 1 - (1 - y) * c); out[i] = y
    w = np.hanning(2 * (N(look) // 2) + 3); out = np.convolve(np.pad(out, len(w) // 2, 'edge'), w / w.sum(), 'valid')[:len(g)]; return x * out[:, None], out


mix = shelf(hp(sum(R.values()), 28, 2), 62, -4.5); c1 = np.exp(-1 / (.03 * SR)); e = np.sqrt(lfilter([1 - c1], [1, -c1], (mix ** 2).mean(1))) + 1e-6; gr = np.minimum(1, (e / np.percentile(e, 88)) ** -.32); mix *= lfilter([1 - c1], [1, -c1], gr)[:, None]
mix[sil0:sil1] = 0; target = -14.0; gain = 10 ** ((target - lufs(mix)) / 20)
for it in range(6):
    y, red = limit(mix * gain, 10 ** (-1.6 / 20)); l = lufs(y)
    if abs(l - target) < .05: break
    gain *= 10 ** ((target - l) / 20)
y[sil0:sil1] = 0; y[-N(.03):] *= np.linspace(1, 0, N(.03))[:, None]
print('LUFS %.2f  TP %.2f dBTP  max reduction %.1f dB' % (lufs(y), 20 * np.log10(np.abs(resample_poly(y, 4, 1, axis=0)).max()), 20 * np.log10(red.min())))
np.save('out/stems/_gain.npy', (red * gain).astype(np.float32)); d = np.round(np.clip(y, -1, 1) * 8388607).astype(np.int32); b = np.zeros((len(d), 2, 3), np.uint8)
for i in range(3): b[:, :, i] = (d >> (8 * i)) & 255
with wave.open('soundtrack.wav', 'wb') as wv: wv.setnchannels(2); wv.setsampwidth(3); wv.setframerate(SR); wv.writeframes(b.tobytes())
print('soundtrack.wav', len(y) / SR, 's;', round(time.time() - t0w, 1), 's of work')
