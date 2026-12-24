"""Scratch score + rough effects -> audio/scratch/scratch.wav. Run: python render_scratch.py [--conduct]

--conduct renders the music a few times and corrects each passage until it is as loud as levels.PLAN says; the result stays in scratch/section.json."""
import json
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numba as nb
import numpy as np
import soundfile as sf
from scipy import signal

import fx_scratch
import hall
import levels
import measure
import score
import synth
from tempo import N, SR, f2t, t

OUT = Path(__file__).resolve().parent.parent / "scratch"
# level of each track at fff, dB, and place: -1 left .. 1 right, depth 0 close .. 1 far (more hall)
MIX = {"vln1": (-3, -.55, .35), "vln2": (-7, -.25, .4), "vla": (-8, .25, .45), "vc": (-4, .5, .4), "db": (-3, .65, .5), "svln": (-7, -.2, .2), "svc": (-5, .15, .2),
       "fl": (-11, -.12, .55), "picc": (-15, -.1, .55), "ob": (-13, .08, .55), "cl": (-11, -.2, .55), "bn": (-10, .2, .55), "hn": (-6, -.35, .75), "flg": (-7, -.25, .75), "tpt": (-7, .3, .75), "tbn": (-8, .45, .75), "tuba": (-6, .55, .75),
       "harp": (-9, -.65, .4), "glass": (-9, -.05, .35), "glock": (-15, -.4, .6), "mbox": (-10, 0, .25), "lampbell": (-5, 0, .5), "tubb": (-9, .3, .8), "xylo": (-11, -.3, .6), "tri": (-13, .2, .6), "belltree": (-15, .1, .6),
       "timp": (-7, .05, .7), "bd": (-6, .1, .7), "heart": (8, 0, .1), "crash": (-11, .1, .7), "tam": (-14, 0, .8), "susp": (-14, .1, .7), "snare": (-17, 0, .7), "sleigh": (-20, .35, .6), "wood": (-14, .2, .6), "slide": (-12, 0, .3),
       "pzl": (-5, .45, .4), "pzh": (-8, .05, .4), "pzv": (-9, -.5, .4)}
# the conductor's correction per passage of levels.PLAN, dB (music only)
SECTION = json.loads((OUT / "section.json").read_text()) if (OUT / "section.json").exists() else []
SECTION = SECTION if len(SECTION) == len(levels.PLAN) else [0.] * len(levels.PLAN)          # the plan has changed since: conduct again


def gain_db(level):
    return 38 * (np.asarray(level) - 1)


@nb.njit(cache=True)
def _limit(x, ceil, look, rel):
    n = x.shape[1]; g = np.ones(n, np.float32)
    for i in range(n):
        p = max(abs(x[0, i]), abs(x[1, i]))
        if p > ceil:
            g[i] = ceil / p
    # hold the minimum over the look-ahead, then release
    out = np.empty(n, np.float32); cur = 1.0
    for i in range(n):
        m = 1.0
        for k in range(i, min(n, i + look), 8):
            for q in range(k, min(n, k + 8)):
                if g[q] < m:
                    m = g[q]
        if m < cur:
            cur = cur + (m - cur) * .035
            if cur < m:
                cur = m
        else:
            cur = cur + (m - cur) * rel
        out[i] = min(cur, 1.0)
    return out


def limiter(x, ceil_db=-1.4):
    """Look-ahead limiter on 4x oversampled peaks."""
    c = 10 ** (ceil_db / 20)
    up = np.abs(signal.resample_poly(x, 4, 1, axis=1))[:, :x.shape[1] * 4].reshape(2, -1, 4).max(2).astype(np.float32)
    g = _limit(up, c, 160, 1 / (.12 * SR))
    y = x * g
    pk = np.abs(signal.resample_poly(y, 4, 1, axis=1)).max()
    return y * min(1, c / pk), g


def breath(n):
    """The orchestra takes a breath before its great downbeats, so that they land on something."""
    g = np.ones(n, np.float32)
    for bar, ln, depth in ((3, .11, .10), (39, .06, .3), (46, .08, .08)):
        b = int(t(bar) * SR); a = b - int(ln * SR); k = int(.035 * SR)
        g[a:a + k] = np.linspace(1, depth, k); g[a + k:b] = depth
    return g


def passage_bus(k):
    """All notes of one passage of levels.PLAN -> (first sample, dry, wet). Independent of the others, so they render side by side."""
    synth.RNG = np.random.default_rng(100 + k); rng = np.random.default_rng(k)
    s = score.build(); notes = [q for q in s.notes if levels.passage(q.time) == k]
    if not notes:
        return 0, np.zeros((2, 1), np.float32), np.zeros((2, 1), np.float32)
    a0 = max(0, int((min(q.time for q in notes) - .05) * SR)); n0 = min(N, int((max(q.time + q.dur for q in notes) + 7) * SR)) - a0
    dry = np.zeros((2, n0), np.float32); wet = np.zeros((2, n0), np.float32)
    for q in notes:
        d = s.level(q.track, q.time)
        y = synth.voice(q, max(d, .05))
        jit = 0 if q.sync else rng.normal(0, .006)
        a = max(0, int((q.time + jit) * SR) - a0); n = min(y.shape[1], n0 - a)
        y = y[:, :n]
        base, pan, depth = MIX[q.track]
        g = 10 ** ((base + gain_db(q.vel)) / 20)
        if q.dur > .5 and q.track in ("vln1", "vln2", "vla", "vc", "db", "hn", "flg", "tpt", "tbn", "tuba", "fl", "picc", "ob", "cl", "bn", "svln", "svc") or q.art == "roll":   # follow the swell inside the note
            pt = np.linspace(0, n / SR, 40)
            rel = [gain_db(s.level(q.track, q.time + min(x, q.dur))) - gain_db(d) for x in pt]
            g = g * 10 ** (np.interp(np.arange(n) / SR, pt, rel) / 20)
        l, r = np.cos((pan * .8 + 1) * np.pi / 4) * 1.414, np.sin((pan * .8 + 1) * np.pi / 4) * 1.414
        y = np.stack([y[0] * l, y[1] * r]) * g
        dry[:, a:a + n] += y * (1 - .45 * depth); wet[:, a:a + n] += y * (.35 + .5 * depth)
    return a0, dry, wet


def music(buses):
    dry = np.zeros((2, N), np.float32); wet = np.zeros((2, N), np.float32)
    for (a, d, w), g in zip(buses, SECTION):
        dry[:, a:a + d.shape[1]] += d * 10 ** (g / 20); wet[:, a:a + w.shape[1]] += w * 10 ** (g / 20)
    br = breath(N); dry *= br; wet *= br
    rev = hall.convolve(wet, hall.tail(3.0) * .42)
    # f1201: everything cuts. The hall may ring, but only briefly and quietly
    a = int(f2t(1201) * SR); m = np.ones(N, np.float32); k = int(.012 * SR); e = int(f2t(1290) * SR)
    m[a:a + k] = np.linspace(1, 0, k); m[a + k:e] = 0
    dry *= m
    tail = np.ones(N, np.float32); tail[a:e] = np.exp(-np.arange(e - a) / (.045 * SR))
    a, e = int((f2t(2161) + .12) * SR), int(f2t(2177) * SR); tail[a:e] = np.exp(-np.arange(e - a) / (.07 * SR)); rev *= tail       # he is in the snow: muffled, one beat of silence
    # f1825 is the widest moment: open the sides of the hall there, keep the verses narrower
    w = np.interp(np.arange(N) / SR, [0, 3.9, 4.0, 18, 47, 54, 75.9, 76.0, 84, 90, 92, 112, 113, 140], [1.0, .9, 1.05, .9, .95, .5, .4, 1.55, 1.45, 1.1, 1.15, 1.15, .9, .95]).astype(np.float32)
    mus = dry + rev
    mid, side = (mus[0] + mus[1]) / 2, (mus[0] - mus[1]) / 2 * w
    return np.stack([mid + side, mid - side])


def main():
    global SECTION
    t0 = time.time()
    with ProcessPoolExecutor(8) as ex:
        f = ex.submit(fx_scratch.build); buses = list(ex.map(passage_bus, range(len(levels.PLAN)))); fx = f.result()
    print(f"notes {time.time() - t0:.0f} s")
    fx = fx + hall.convolve(fx, hall.tail(2.0, seed=9)) * .10
    mus = music(buses)
    for k in range(8 if "--conduct" in sys.argv else 0):
        SECTION, err = levels.correct(SECTION, mus + fx)
        print("off by", " ".join(f"{a}:{e:+.1f}" for (a, _, _), e in zip(levels.PLAN, err)))
        if np.abs(err).max() < .3:
            break
        SECTION = [round(float(v), 2) for v in SECTION]; mus = music(buses)
        (OUT / "section.json").write_text(json.dumps(SECTION))
    finish(mus, fx)
    print(f"{time.time() - t0:.0f} s")


def finish(mus, fx):
    x = mus * 10 ** (0 / 20) + fx
    fade = np.ones(N, np.float32); a = int(f2t(3337) * SR); fade[a:] = np.cos(np.linspace(0, np.pi / 2, N - a)) ** 1.5; fade[-480:] = 0
    x = signal.sosfilt(signal.butter(2, 28, "high", fs=SR, output="sos"), x, axis=1).astype(np.float32) * fade
    g = 0.
    for k in range(12):        # loudness and limiter chase each other
        y, red = limiter(x * 10 ** (g / 20))
        L = measure.integrated(y)
        if abs(-14 - L) < .05:
            break
        g += (-14 - L) * .8
    print(f"gain {g:.1f} dB, limiter at most {20 * np.log10(red.min()):.1f} dB, active {100 * (red < .98).mean():.1f} % of the time")
    tmp = OUT / "scratch.tmp.wav"
    sf.write(tmp, y.T, SR, subtype="PCM_24"); tmp.replace(OUT / "scratch.wav")
    return y


if __name__ == "__main__":
    main()
