"""A piece of the mix for a movie of a few shots, exactly as long as its picture; the last second goes down softly inside the picture, nothing of the next shot is in it.
python -B cut.py ../final/mix.wav ../preview/b3_f1-624.wav 1 624 [seconds of the soft end, 1.0]"""
import sys

import numpy as np
import soundfile as sf

import measure
from tempo import SR

src, out, f0, f1 = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); d = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0; FR = SR // 24
x, _ = sf.read(src, start=(f0 - 1) * FR, stop=f1 * FR, dtype="float64", always_2d=True); n = len(x); m = int(d * SR)
assert n == (f1 - f0 + 1) * FR, "the source is shorter than the picture"
x[n - m:] *= np.cos(np.linspace(0, np.pi / 2, m))[:, None]; x[-1] = 0
if f0 > 1:
    x[:240] *= np.linspace(0, 1, 240)[:, None]
sf.write(out, x, SR, subtype="PCM_24"); y = x.T.astype(np.float32)
print(f"{out}: f{f0}-{f1}, {n / SR:.4f} s, {measure.integrated(y):.1f} LUFS, {measure.true_peak(y):.2f} dBTP, soft end from f{f1 + 1 - d * 24:.0f}")
