"""Can one hear the effects through the music? Per stretch of frames, in 20 bands a third of an octave or so wide: how far the effects (and the air) stand above or below the music as the master leaves it.
python -B heard.py 1825 1889 1907 1930 1985 2016 [--step 8]     about 0 dB and more in a band = plainly heard there, -6 = a colour, below -12 = masked. Loudest 30 % of the time in each band counts."""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

import fx as effects
from tempo import N, SR, f2t

A = Path(__file__).resolve().parent.parent / "final"; a = [x for x in sys.argv[1:] if not x.startswith("--")]
if "--step" in sys.argv:
    st = int(a.pop()); a = list(range(int(a[0]), int(a[1]) + 1, st))
F = [int(x) for x in a]; f0, f1 = F[0], F[-1]; i0 = (f0 - 1) * 2000; n = (f1 - f0) * 2000
rd = lambda k: sf.read(A / f"{k}.wav", start=i0, stop=i0 + n, dtype="float32", always_2d=True)[0]  # noqa: E731
lean = 10 ** (np.interp(f0 + np.arange(n) / 2000, [q[0] for q in effects.LEAN], [q[1] for q in effects.LEAN]) / 20)
music = rd("music") * lean[:, None]; fx = rd("fx") + rd("ambience"); edges = np.geomspace(60, 15000, 21)


def bands(x):
    q, t, S = signal.spectrogram(x.T, SR, nperseg=2048, noverlap=1536, mode="psd"); S = S.max(0); return t * 24 + f0, np.stack([S[(q >= l) & (q < h) if ((q >= l) & (q < h)).any() else [int(np.argmin(abs(q - l)))]].sum(0) for l, h in zip(edges, edges[1:])])


t, M = bands(music); _, E = bands(fx); D = 10 * np.log10((E + 1e-13) / (M + 1e-13)); loud = 10 * np.log10(E + 1e-13)
for p, q in zip(F, F[1:]):
    w = (t >= p) & (t < q); d = np.where(loud[:, w] > -75, D[:, w], -40); v = np.quantile(d, .85, axis=1); top = np.argsort(-v)[:4]
    print(f"f{p}-{q}: " + ", ".join(f"{np.sqrt(edges[i] * edges[i + 1]):.0f} Hz {v[i]:+.0f}" for i in sorted(top)) + f"   bands above -6 dB: {(v > -6).sum()} of 20")
