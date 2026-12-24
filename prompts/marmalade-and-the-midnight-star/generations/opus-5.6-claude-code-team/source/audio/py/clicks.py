"""Find clicks: python clicks.py a.wav b.wav   A click is a jump between two samples far above what the sound around it does (after a 6 kHz high-pass), one to three samples long."""
import sys

import numpy as np
import soundfile as sf
from scipy import ndimage, signal

from tempo import SR, t2f

for f in sys.argv[1:]:
    x, _ = sf.read(f, dtype="float32", always_2d=True); y = signal.sosfilt(signal.butter(4, 6000, "high", fs=SR, output="sos"), x, axis=0); e = np.abs(y).max(1)
    m = 96; q = e[: len(e) // m * m].reshape(-1, m); pk = q.max(1); med = np.median(q, 1); around = ndimage.median_filter(pk, 15); k = np.flatnonzero((pk > 8 * around + 2e-3) & (pk > 14 * med)); near = np.sqrt(ndimage.uniform_filter1d((y ** 2).mean(1), 960))
    hits = [i for i in k if (q[i] > .5 * pk[i]).sum() <= 6]
    print(f"{f.split('/')[-1]}: {len(hits)} suspicious places", [(round(i * m / SR, 3), f"f{t2f(i * m / SR):.0f}", f"{20 * np.log10(pk[i]):.0f} dB") for i in hits[:14]])
