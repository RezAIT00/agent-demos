"""Render bars of the score with the real instruments.

    python -B orchestra.py 3 8 ../scratch/proto.wav [--tracks vln1,hn,...] [--stems folder] [--seed 0]
Each track runs in its own process (at most 8). Balance: BAL in sampler.py, loudness of the passages: levels.PLAN (only the final mix uses it)."""
import argparse
import os
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMBA_NUM_THREADS"):
    os.environ.setdefault(k, "1")
import numpy as np
import soundfile as sf

import hall
import sampler
import score
from tempo import SR, t

TAIL = 4.0


def one(a):
    track, t0, t1, seed = a
    s = score.build(); pre = min(t0, 1.0)                    # a little run-in so that notes that start early are complete
    dry = sampler.render_track(s, track, t0 - pre, t1 + TAIL, seed, t0, t1)
    near, send = sampler.hall_track(dry, track)
    k = int(round(pre * SR))
    return track, near[:, k:], send[:, k:]


def render(b0, b1, tracks=None, seed=0, pool=None):
    """-> {track: (near, send)} for bars b0..b1 plus TAIL seconds; notes that start after b1 are left out."""
    s = score.build(); t0, t1 = t(b0), t(b1 + 1)
    have = {}
    for q in s.notes:
        if t0 - .01 <= q.time < t1 - .01:
            have[q.track] = have.get(q.track, 0) + 1
    use = [k for k in sorted(have, key=lambda k: -have[k]) if not tracks or k in tracks]
    jobs = [(k, t0, t1, seed) for k in use]
    with ProcessPoolExecutor(min(8, len(jobs))) as ex:
        return {k: (n, w) for k, n, w in ex.map(one, jobs)}


def mix(parts, gains=None):
    near = sum(n * np.float32(10 ** ((gains or {}).get(k, 0) / 20)) for k, (n, w) in parts.items())
    send = sum(w * np.float32(10 ** ((gains or {}).get(k, 0) / 20)) for k, (n, w) in parts.items())
    return near + hall.convolve(send, sampler.tail_ir())


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("b0", type=int); ap.add_argument("b1", type=int); ap.add_argument("out"); ap.add_argument("--tracks"); ap.add_argument("--stems"); ap.add_argument("--seed", type=int, default=0)
    a = ap.parse_args(); T = time.time()
    parts = render(a.b0, a.b1, a.tracks.split(",") if a.tracks else None, a.seed)
    x = mix(parts); pk = np.abs(x).max()
    for k, (n, w) in parts.items():
        print(f"  {k:9s} near peak {20 * np.log10(np.abs(n).max() + 1e-9):6.1f} dB, rms {20 * np.log10(np.sqrt((n ** 2).mean()) + 1e-9):6.1f} dB")
    if a.stems:
        Path(a.stems).mkdir(parents=True, exist_ok=True)
        for k, (n, w) in parts.items():
            sf.write(f"{a.stems}/{k}.wav", n.T, SR, subtype="FLOAT")
    g = 10 ** (-1.5 / 20) / pk
    sf.write(a.out, (x * g).T, SR, subtype="PCM_24")
    print(f"{a.out}: {x.shape[1] / SR:.2f} s, raw peak {20 * np.log10(pk):.1f} dB, {time.time() - T:.0f} s to render")
