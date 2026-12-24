"""One look at a passage: python picture.py <mix.wav> <first bar> <out.jpg> [folder of stems, comma list of tracks]"""
import sys

import numpy as np
import soundfile as sf

from pic import Pic
from tempo import SR, SYNC, EXTRA, f2t, t

COL = ["#ffcf5c", "#6cc4ff", "#ff7d6c", "#8fe08a", "#d7a3ff", "#ffffff", "#ff9fd0", "#9aa7b8"]


def env(x, w=.05):
    k = int(w * SR); e = np.convolve((x ** 2).mean(0), np.ones(k) / k, "same")[::480]
    return np.arange(len(e)) * .01, 10 * np.log10(e + 1e-9)


x, _ = sf.read(sys.argv[1], dtype="float32", always_2d=True); x = x.T; b0 = int(sys.argv[2]); t0 = t(b0); T1 = t0 + x.shape[1] / SR
p = Pic(t0, T1, 1700, f"{sys.argv[1].split('/')[-1]} from bar {b0}")
p.spec(x.mean(0), offset=t0, lo=40, hi=16000, height=420); p.spec(x.mean(0), offset=t0, lo=200, hi=2200, height=420, nfft=8192, rng=(-95, -35), notes=True)
tt, e = env(x); p.lines([(tt + t0, e, "#ffffff", "mix")], -60, 0, "dB rms")
if len(sys.argv) > 4:
    for grp in sys.argv[5].split("/"):
        ser = []
        for i, k in enumerate(grp.split(",")):
            y, _ = sf.read(f"{sys.argv[4]}/{k}.wav", dtype="float32", always_2d=True); a, b = env(y.T); ser.append((a + t0, b, COL[i % len(COL)], k))
        p.lines(ser, -70, 0, "dB", height=170)
n = int(np.ceil((T1 - t0) / 2)) * 3
p.marks([(t0 + i * 2 / 3, str(b0 + i // 3) if i % 3 == 0 else "") for i in range(n)], "#5c6b80")
p.marks([(f2t(f), f"f{f}") for f in {**SYNC, **EXTRA} if t0 <= f2t(f) <= T1], "#7dffb0")
p.save(sys.argv[3])
