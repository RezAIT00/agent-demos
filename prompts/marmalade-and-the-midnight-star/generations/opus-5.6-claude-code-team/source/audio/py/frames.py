"""Level of every stem, frame by frame (dBFS), and the colour of the sum (centroid Hz).   python -B frames.py 440 470 [step] [old]     old: also the finished final/mix.wav"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

A = Path(__file__).resolve().parent.parent
a, b = int(sys.argv[1]), int(sys.argv[2]); step = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 1
names = ["final/music.wav", "final/fx.wav", "final/ambience.wav"] + (["final/mix.wav"] if "old" in sys.argv else []) + [x for x in sys.argv[3:] if x.endswith(".wav")]
X = [sf.read(A / n, start=(a - 1) * 2000, stop=b * 2000, dtype="float32", always_2d=True)[0] for n in names]
print("frame " + " ".join(f"{n.split('/')[-1][:-4]:>8}" for n in names) + "   colour of the first three together")
for f in range(a, b + 1, step):
    s = [x[(f - a) * 2000:(f - a + step) * 2000] for x in X]; y = sum(s[:3]).mean(1); S = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2; q = np.fft.rfftfreq(len(y), 1 / 48000)
    print(f"{f:5d} " + " ".join(f"{10 * np.log10((x ** 2).mean() + 1e-10):8.0f}" for x in s) + f"   {(S * q).sum() / (S.sum() + 1e-12):6.0f}")
