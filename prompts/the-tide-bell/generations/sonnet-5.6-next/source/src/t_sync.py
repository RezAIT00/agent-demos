"""t_sync.py - sync check: detect audio onsets (spectral flux) and compare them with the picture's cue times,
which are read from the animation modules themselves (so the check is against what is actually drawn)."""
import numpy as np, soundfile as sf
from scipy.signal import stft

a, sr = sf.read('../work/score.wav')
m = a.mean(1)
f, t, Z = stft(m, sr, nperseg=1024, noverlap=768)
mag = np.abs(Z)
flux = np.maximum(0, np.diff(mag, axis=1)).sum(0)
tt = t[1:]


def onset_near(t0, win=0.18):
    sel = (tt > t0 - win) & (tt < t0 + win)
    i = np.argmax(flux[sel])
    return tt[sel][i], flux[sel][i], np.median(flux[(tt > t0 - 2) & (tt < t0 + 2)])


import s2, s4, s5, s6, s9
cues = [
    ('S2 shell tap 1 (hit)', 7 + 2.83), ('S2 shell tap 2 (hit)', 7 + 3.28), ('S2 shell crack', 7 + 3.76),
    ('S2 roll splash', 7 + 4.42), ('S4 rope falls', 18 + s4.T_DROP), ('S4 grab thump', 18 + s4.T_GRAB),
    ('S4 STRIKE (deep note)', 18 + s4.T_STRIKE),
    ('S5 far bell answers', s5.T0 + s5.T_BELL1), ('S5 deeper bell', s5.T0 + s5.T_BELL2),
    ('S5 hold begins (breath in, 0.75 s)', s5.T0 + s5.T_HOLD),
    ('S6 FIRST DROWNED BELL on the cut', s6.T0), ('S6 burst hit', 32 + 3.35 + 1.45),
    ('S8 harp motif at full scale', 44.0),
    ('S9 small shake (first jingle)', 52 + 2.72), ('S9 final ring / ink touches paper', 52 + s9.T_TITLE),
    ('S9 hanko press thump', 52 + s9.T_SEAL),
]
print(f'{"cue":40s} {"picture":>8s} {"audio onset":>12s} {"delta ms":>9s} {"strength x median":>18s}')
for name, c in cues:
    o, v, med = onset_near(c)
    print(f'{name:40s} {c:8.2f} {o:12.3f} {1000*(o-c):9.0f} {v/ (med+1e-9):18.1f}')
