"""The balance sheet of the orchestra: python -B balance.py [first bar] [last bar]
One line per track, one column per passage of levels.PLAN: loudest second (LUFS, near sound, conductor's gain not included), then timing and tuning of its notes.
Renders and measures in the same process, nothing is written. The whole film takes about half a minute."""
import sys
import time
from concurrent.futures import ProcessPoolExecutor

import orchestra                                        # sets the thread limits first
import numpy as np

import check
import levels
import listen
import measure
import sampler
import score
from tempo import SR, t


def job(a):
    tr, b0, b1 = a; s = score.build(); t0, t1 = t(b0), t(b1 + 1); pre = min(t0, .6)
    near, _ = sampler.hall_track(sampler.render_track(s, tr, t0 - pre, t1 + 1, 0, t0, t1), tr); near = near[:, int(round(pre * SR)):]
    out = []
    for k, (a, b, _) in enumerate(levels.PLAN):
        if a < b0 or b > b1:
            continue
        x = near[:, int((t(a) - t0) * SR):int((t(b + 1) - t0) * SR)]; _, p = measure.blocks(x, 1.0, .25); v = float(measure.db(p.max())) if len(p) else -99.
        out.append(v)
    r = [] if tr in ("bd", "crash", "tam", "susp", "snare", "sleigh", "wood", "tri", "belltree", "marktree", "slide", "heart") else [(q.pitch, q.time, i, c) for q, i, c, w, e in listen.notes(near.mean(0), tr, t0, b0, b1)]
    return tr, out, r


if __name__ == "__main__":
    b0, b1 = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1, 70); T = time.time(); s = score.build()
    cnt = {}
    for q in s.notes:
        if t(b0) - .01 <= q.time < t(b1 + 1) - .01:
            cnt[q.track] = cnt.get(q.track, 0) + 1
    with ProcessPoolExecutor(min(8, len(cnt))) as ex:
        R = list(ex.map(job, [(k, b0, b1) for k in sorted(cnt, key=lambda k: -cnt[k])]))
    ps = [p for p in levels.PLAN if p[0] >= b0 and p[1] <= b1]
    print("bar from " + "".join(f"{p[0]:4d}" for p in ps) + "   late 5/50/95 % ms   cents med  worst")
    for tr, v, r in sorted(R, key=lambda x: list(sampler.SEAT).index(x[0])):
        la = np.array([q[2] for q in r if q[2] > -119]) if r else np.array([]); c = [q for q in r if abs(q[3]) < 60]; w = max(c, key=lambda q: abs(q[3])) if c else None
        print(f"{tr:9s}" + "".join(f"{x:4.0f}" if x > -62 else "   ." for x in v) + (f"   {np.percentile(la, 5):5.0f}{np.median(la):5.0f}{np.percentile(la, 95):5.0f}      {np.median([q[3] for q in c]):6.1f} {w[3]:+6.0f} {check.name(w[0])} bar {w[1] / 2 + 1:.2f}" if len(la) and c else ""))
    print(f"{time.time() - T:.0f} s")
