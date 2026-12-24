"""Tone and space of a finished file: octave bands against 500 Hz, side against mid, mono loss.   python tone.py file.wav [more.wav]
Big orchestras on record lie near: 63 -4, 125 0, 250 +1, 500 0, 1k -3, 2k -8, 4k -14, 8k -22, 16k -34 dB (+-4); side against mid -9 to -4 dB."""
import sys

import numpy as np
import soundfile as sf
from scipy import signal

from tempo import SR, t

PARTS = {"f97 b3-8": (3, 8), "b14-24": (14, 24), "b28-37": (28, 37), "f1825 b39-42": (39, 42), "waltz b47-56": (47, 56), "lullaby b57-66": (57, 66)}
B = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
for f in sys.argv[1:]:
    x, _ = sf.read(f, dtype="float32", always_2d=True); x = x.T; print(f.split("/")[-1] + "\n" + " " * 15 + "".join(f"{b:6d}" for b in B) + "   side/mid  mono loss")
    for n, (a, b) in PARTS.items():
        y = x[:, int(t(a) * SR):int(t(b + 1) * SR)]
        if y.shape[1] < SR:
            continue
        fr, P = signal.welch(y, SR, nperseg=8192); P = P.mean(0); L = np.array([10 * np.log10(P[(fr >= c / 2 ** .5) & (fr < c * 2 ** .5)].sum() + 1e-20) for c in B]); m, s = y.mean(0), (y[0] - y[1]) / 2
        print(f"{n:15s}" + "".join(f"{v:6.0f}" for v in L - L[3]) + f"{10 * np.log10((s ** 2).mean() / (m ** 2).mean()):9.1f}{10 * np.log10((m ** 2).mean() / ((y ** 2).mean())):10.1f}")
