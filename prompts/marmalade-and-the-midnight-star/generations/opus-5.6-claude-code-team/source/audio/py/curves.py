"""Two mixes under each other in one picture: loudness, width, and the stretch from the heartbeat to the lullaby large.   python -B curves.py old.wav new.wav out.jpg"""
import sys

import numpy as np
import soundfile as sf

import measure
from pic import Pic
from tempo import SHOTS, f2t

A = [sf.read(p, dtype="float32", always_2d=True)[0].T for p in sys.argv[1:3]]; col = ("#8a93a8", "#ffb347"); lab = ("before", "now")
p = Pic(0, 140, 1800, "Loudness before (grey) and now (orange), dashed names = shots")
C = [measure.curve(x, .4, .05) for x in A]; S = [measure.curve(x, 3, .1) for x in A]; W = [measure.width(x) for x in A]
p.lines([(*s, c, f"{n}: 3 s, LUFS") for s, c, n in zip(S, col, lab)], -40, -4, "LUFS", 300, 6)
p.lines([(*s, c, f"{n}: 0.4 s, LUFS") for s, c, n in zip(C, col, lab)], -48, -4, "LUFS", 260, 8)
p.lines([(*s, c, f"{n}: side against mid, dB") for s, c, n in zip(W, col, lab)], -24, 6, "dB", 130, 6)
p.marks([(f2t(a), s[2:]) for s, a, b in SHOTS]); p.save(sys.argv[3].replace(".jpg", "_a.jpg"))
q = Pic(72, 114, 1800, "f1729 to f2737: heart, ignition, slide, snow, waltz, sleigh")
def env(x, w=480):
    e = (x[:, :x.shape[1] // w * w] ** 2).mean(0).reshape(-1, w).mean(1); return np.arange(len(e)) * w / 48000, 10 * np.log10(e + 1e-9)
q.lines([(*s, c, f"{n}: 0.4 s, LUFS") for s, c, n in zip(C, col, lab)], -48, -4, "LUFS", 260, 8)
for x, c, n in zip(A, col, lab):
    q.lines([(*env(x), c, f"{n}: 10 ms, dBFS")], -72, 0, "dBFS", 170, 12)
q.marks([(f2t(f), f"f{f}") for f in (1777, 1825, 2017, 2161, 2209, 2497, 2545, 2593, 2641, 2689)]); q.save(sys.argv[3].replace(".jpg", "_b.jpg"))
from PIL import Image
a, b = (Image.open(sys.argv[3].replace(".jpg", s)) for s in ("_a.jpg", "_b.jpg")); im = Image.new("RGB", (a.width, a.height + b.height), "#14161c"); im.paste(a, (0, 0)); im.paste(b, (0, a.height)); im.save(sys.argv[3], quality=88)
