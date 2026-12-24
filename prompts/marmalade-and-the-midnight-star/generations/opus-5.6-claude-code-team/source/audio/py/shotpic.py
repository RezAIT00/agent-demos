"""One shot as a picture: spectrum of the mix, spectrum of the effects, level of every stem frame by frame, named moments.   python -B shotpic.py mix.wav out.jpg 1 480 "64 cloud" "97 reveal" ..."""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from pic import Pic
from tempo import f2t

A = Path(__file__).resolve().parent.parent / "final"; a, b = int(sys.argv[3]), int(sys.argv[4]); t0, t1 = f2t(a), f2t(b + 1)
rd = lambda p: sf.read(p, start=int(t0 * 48000), stop=int(t1 * 48000), dtype="float32", always_2d=True)[0].T  # noqa: E731
mix, music, fx, air = rd(sys.argv[1]), *(rd(A / f"{n}.wav") for n in ("music", "fx", "ambience"))


def level(x, w=2000):
    e = (x[:, :x.shape[1] // w * w] ** 2).mean(0).reshape(-1, w).mean(1); return t0 + (np.arange(len(e)) + .5) * w / 48000, 10 * np.log10(e + 1e-9)


p = Pic(t0, t1, 1800, f"f{a} to f{b}: the whole mix, below it the effects alone, below that every stem frame by frame")
p.spec(mix.mean(0), height=300, offset=t0); p.spec(fx.mean(0), height=260, offset=t0)
p.lines([(*level(music), "#6fa8ff", "music, dBFS"), (*level(fx), "#ffb347", "effects"), (*level(air), "#6fcf97", "air"), (*level(mix), "#ffffff", "mix")], -72, -4, "dBFS", 300, 12)
p.marks([(f2t(float(m.split()[0])), "f" + m) for m in sys.argv[5:]]); p.save(sys.argv[2])
