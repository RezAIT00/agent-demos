"""The final music with real instruments.   python -B music.py [--bars 1 13] [--conduct] [--fx scratch|none] [--mix]

Every passage of levels.PLAN is played side by side in its own process, then: the conductor's gain per passage, breaths before the great downbeats, the hall, the cut on
f1201, the muffled landing, the width of the picture. Writes audio/final/music.wav (or preview/music_b01-13.wav for a part), and with --mix the mix with the effects.
The conductor's gains stay in audio/final/section.json."""
import argparse
import json
import os
import time
from pathlib import Path

for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMBA_NUM_THREADS"):
    os.environ.setdefault(k, "1")
import numpy as np
import soundfile as sf
from scipy import signal

import hall
import jobs as pool
import levels
import measure
import sampler
import score
from tempo import N, SR, f2t, t

AUDIO = Path(__file__).resolve().parent.parent
GAINS = AUDIO / "final" / "section.json"
# the music alone, where an effect carries the passage
ALONE = {(11, 13): -24.5, (38, 38): -27, (25, 25): -18}
TAIL = 6.0


def plan():
    return [(a, b, ALONE.get((a, b), v)) for a, b, v in levels.PLAN]


def passage_bus(k):
    s = score.build(); a, b, _ = levels.PLAN[k]; t0, t1 = t(a), t(b + 1)
    if k + 1 < len(levels.PLAN):
        t1 = t(levels.PLAN[k + 1][0])                  # bars 26-27 are silent in the plan, notes there would belong to the passage before
    pre = min(t0, .6); n = int(round((t1 - t0 + pre + TAIL) * SR)); near, send = np.zeros((2, n), np.float32), np.zeros((2, n), np.float32)
    flake = f2t(447) if a == 9 else 0; notes = s.notes          # bar 10: every string and bell is damped by f447, then one new bell on f449
    for late in ((False, True) if flake else (False,)):
        s.notes = [q for q in notes if (q.time >= flake) == late] if flake else notes
        for track in sorted({q.track for q in s.notes if t0 - .01 <= q.time < t1 - .01}):
            d, w = (x[:, :n] for x in sampler.hall_track(sampler.render_track(s, track, t0 - pre, t0 - pre + n / SR, k, t0, t1), track))
            if flake and not late:
                e = np.interp(t0 - pre + np.arange(n) / SR, [f2t(438), f2t(447)], [1, .05]).astype(np.float32); d, w = d * e, w * e
            near += d; send += w
    return int(round((t0 - pre) * SR)), near, send


def curve(n, pts):
    return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts]).astype(np.float32)


def breath(n):
    """The orchestra breathes in before its great downbeats. Players stop, the hall rings on."""
    g = np.ones(n, np.float32)
    for bar, beat, ln, depth in ((3, 1, .13, .10), (24, 3, .15, .04), (39, 1, .20, .06), (46, 1, .10, .08), (53, 1, .06, .4), (54, 1, .20, .05), (55, 1, .20, .05), (56, 1, .20, .05)):
        b = int((t(bar, beat) - .012) * SR)
        if b + 480 > n:
            break
        a = b - int(ln * SR); k = int(.045 * SR)
        g[a:a + k] = np.linspace(1, depth, k); g[a + k:b] = depth; g[b:b + 480] = np.linspace(depth, 1, 480)
        if bar in (54, 55, 56):                        # the bang has the downbeat; the orchestra comes back up under the sparks
            m = min(n - b, int(.9 * SR)); g[b:b + m] = np.interp(np.arange(m) / SR, [0, .10, .9], [depth, .28, 1])
    return g


def assemble(buses, gains, N=N):
    near = np.zeros((2, N), np.float32); send = np.zeros((2, N), np.float32)
    for (a, d, w), g in zip(buses, gains):
        m = min(d.shape[1], N - a)
        if m <= 0:
            continue
        near[:, a:a + m] += d[:, :m] * np.float32(10 ** (g / 20)); send[:, a:a + m] += w[:, :m] * np.float32(10 ** (g / 20))
    br = breath(N); near *= br; send *= br
    tt = np.arange(N) / SR; c = f2t(1201); m = np.where(tt < f2t(1290), np.clip(1 - (tt - c) / .004, 0, 1), 1).astype(np.float32); near *= m; send *= m          # the cut: on the frame, hard
    rev = hall.convolve(send, sampler.tail_ir())
    hush = lambda a, e, d: np.where((tt >= a) & (tt < e), np.exp(-np.clip(tt - a, 0, 9) / d), 1).astype(np.float32)                    # noqa: E731
    rev *= hush(f2t(553), f2t(587), .06) * np.where((tt >= c) & (tt < f2t(1290)), .6, 1).astype(np.float32) * hush(f2t(2161) + .06, f2t(2177), .035); near *= hush(f2t(553), f2t(561), .05) * hush(f2t(2161) + .06, f2t(2177), .04)            # he is in the snow: muffled
    dip = lambda *q: np.interp(tt, f2t(np.array(q[::2], float)), q[1::2]).astype(np.float32); rev *= dip(440, 1, 448.5, .13, 463, .13, 466, 1)          # f449: the hall holds its breath for one flake  # noqa: E731
    x = near + rev
    x = x + .42 * signal.sosfilt(signal.butter(1, 230, "low", fs=SR, output="sos"), x, axis=1).astype(np.float32); x = sampler.tilt(x, -1.3, 2300)     # warmth, measured with tone.py
    w = curve(N, [(0, .75), (3.9, .42), (4.0, .45), (8, .45), (10, .52), (18, .6), (24, .6), (47, .65), (50, .5), (54, .3), (59, .35), (70, .4), (75.9, .3), (75.99, 1.08), (78, 1.0), (83.9, .92), (84.1, .62), (90, .6), (92, .42), (96, .5), (100, .72), (104, .8), (112, .8), (113, .58), (124, .6), (134, .7), (140, .7)])
    mid, side = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2 * w
    x = signal.sosfilt(signal.butter(2, 28, "high", fs=SR, output="sos"), np.stack([mid + side, mid - side]), axis=1).astype(np.float32)
    f0 = f2t(3337); fade = np.where(tt < f0, 1, np.cos(np.clip((tt - f0) / (140 - f0), 0, 1) * np.pi / 2) ** 1.5).astype(np.float32); fade[tt > 139.99] = 0
    return x * fade


def conduct(buses, gains, use, n, rounds=6):
    want = np.array([p[2] for p in plan()], float); gains = np.array(gains, float)
    for _ in range(rounds):
        x = assemble(buses, gains, n); err = np.zeros(len(want)); err[use] = (want - levels.measured(x, use))[use]
        if np.abs(err).max() < .3:
            break
        gains = np.clip(gains + .9 * err, -24, 24)
    return gains, x, err


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--bars", type=int, nargs=2, default=(1, 70)); ap.add_argument("--conduct", action="store_true"); ap.add_argument("--mix", action="store_true"); ap.add_argument("--out"); a = ap.parse_args()
    T = time.time(); full = tuple(a.bars) == (1, 70)
    n = N if full else int((t(a.bars[1] + 1) + 3) * SR); use = [k for k, p in enumerate(levels.PLAN) if p[0] >= a.bars[0] and p[1] <= a.bars[1]]
    gains = json.loads(GAINS.read_text()) if GAINS.exists() else [0.] * len(levels.PLAN)
    order = sorted(use, key=lambda k: levels.PLAN[k][0] - levels.PLAN[k][1])
    got = dict(zip(order, pool.run(passage_bus, order)))
    buses = [got.get(k, (0, np.zeros((2, 1), np.float32), np.zeros((2, 1), np.float32))) for k in range(len(levels.PLAN))]
    print(f"played {time.time() - T:.0f} s")
    if a.conduct or not GAINS.exists():
        gains, x, err = conduct(buses, gains, use, n); GAINS.parent.mkdir(exist_ok=True); GAINS.write_text(json.dumps([round(float(v), 2) for v in gains]))
        print("off by", " ".join(f"{levels.PLAN[k][0]}:{err[k]:+.1f}" for k in use)); print("gains ", " ".join(f"{levels.PLAN[k][0]}:{gains[k]:+.1f}" for k in use))
    else:
        x = assemble(buses, gains, n)
    if not full:
        x[:, -SR:] *= np.linspace(1, 0, SR, dtype=np.float32)
    out = Path(a.out) if a.out else AUDIO / ("final" if full else "preview") / ("music.wav" if full else f"music_b{a.bars[0]:02d}-{a.bars[1]:02d}.wav"); out.parent.mkdir(exist_ok=True)
    pk = np.abs(x).max(); print(f"peak {20 * np.log10(pk):.1f} dB, {measure.integrated(x):.1f} LUFS")
    sf.write(out, x.T, SR, subtype="FLOAT")
    if a.mix:
        import master
        master.mix(x, full)
    print(f"{out}  {time.time() - T:.0f} s")


if __name__ == "__main__":
    main()
