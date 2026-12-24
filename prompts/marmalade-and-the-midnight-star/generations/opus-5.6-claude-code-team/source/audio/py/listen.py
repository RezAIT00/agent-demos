"""Measure rendered stems note by note, as a strict ear would:   python listen.py <folder of stems> <first bar> <last bar> [mix.wav]

Every note is heterodyned at its own pitch: the size of the result is its level over time, the turning of its phase its pitch.
  late    when the note has reached half its loudness, against the written time (ms). Bows and winds may be 10-40 late, struck things 0-10
  cents   pitch against equal temperament, middle of the note; wob = how much it moves (vibrato, desks)
  bow     level at the end of the note against its middle, dB
Then the loudness of each track per bar, and how the tune stands in the mix."""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

import check
import measure
import score
from tempo import BEAT, SR, t


def tone(x, f, a, b, bw=18.0):
    """Complex envelope of pitch f from a to b seconds, 1 kHz rate."""
    i, j = max(0, int(a * SR)), min(len(x), int(b * SR)); y = x[i:j] * np.exp(-2j * np.pi * f * np.arange(j - i) / SR)
    y = signal.decimate(signal.decimate(y, 8, ftype="fir"), 6, ftype="fir")
    return signal.sosfiltfilt(signal.butter(2, bw, fs=1000, output="sos"), y)


def notes(x, track, t0, b0, b1):
    s = score.build(); ns = sorted((q for q in s.notes if q.track == track and t(b0) - .01 <= q.time < t(b1 + 1) - .01), key=lambda q: q.time)
    rows = []
    for k, q in enumerate(ns):
        if q.dur < .12 or any(p.pitch in (q.pitch, q.pitch - 12, q.pitch + 12) and p is not q and -1.2 < p.time - q.time < .15 for p in ns):
            continue                                        # a pitch still ringing cannot be timed
        f = 440 * 2 ** ((q.pitch - 69) / 12); a = q.time - t0
        if a < .02:
            continue
        z = tone(x, f, a - .25, a + q.dur + .1); e = np.abs(z); o = min(250, int(a * 1000)); body = e[o:o + int(min(q.dur, .8) * 1000)]
        if len(body) < 60 or body.max() < 1e-5:
            continue
        half = np.median(np.sort(body)[-len(body) // 2:]) / 2; i = int(np.argmax(e[max(0, o - 120):] > half)) + max(0, o - 120) - o
        m0, m1 = o + int(.35 * q.dur * 1000), o + int(.85 * q.dur * 1000); ph = np.unwrap(np.angle(z[m0:m1])); w = e[m0:m1]
        fr = np.gradient(ph) * 1000 / 2 / np.pi; c = 1200 * np.log2(np.maximum(1, f + fr) / f); mean = float((c * w).sum() / (w.sum() + 1e-12))
        end = 20 * np.log10((e[o + int(q.dur * 900) - 20:o + int(q.dur * 900) + 20].mean() + 1e-9) / (e[m0:m1].mean() + 1e-9)) if q.dur > .3 else np.nan
        rows.append((q, i, mean, float(np.sqrt((w * (c - mean) ** 2).sum() / w.sum())), end))
    return rows


def table(folder, b0, b1, tracks=None):
    t0 = t(b0); L = {}
    print("track      notes  late ms: median  5 %  95 %   cents: median  worst   wob   bow dB")
    for p in sorted(Path(folder).glob("*.wav")):
        x, _ = sf.read(p, dtype="float32", always_2d=True); x = x.T; tr = p.stem
        L[tr] = [measure.integrated(x[:, int((t(b) - t0) * SR):int((t(b + 1) - t0) * SR)]) for b in range(b0, b1 + 1)]
        if tr in ("bd", "crash", "tam", "susp", "snare", "sleigh", "wood", "tri", "belltree", "marktree", "slide", "heart"):
            continue
        r = notes(x.mean(0), tr, t0, b0, b1)
        if r:
            la, ce, wo, en = (np.array([q[k] for q in r], float) for k in (1, 2, 3, 4)); w = int(np.argmax(np.abs(ce))); q = r[w][0]
            print(f"{tr:10s}{len(r):5d}   {np.median(la):14.0f} {np.percentile(la, 5):5.0f} {np.percentile(la, 95):5.0f} {np.median(ce):15.1f} {ce[w]:+6.1f} ({check.name(q.pitch)} bar {q.time / 2 + 1:.2f}) {np.median(wo):4.1f} {np.nanmedian(en) if np.isfinite(en).any() else 0:6.1f}")
    print("\nloudness per bar, LUFS (near sound only)\n" + " " * 10 + "".join(f"{b:7d}" for b in range(b0, b1 + 1)))
    for tr in sorted(L, key=lambda k: -max(L[k])):
        print(f"{tr:10s}" + "".join(f"{v:7.1f}" if v > -70 else "      -" for v in L[tr]))
    return L


if __name__ == "__main__":
    b0, b1 = int(sys.argv[2]), int(sys.argv[3]); table(sys.argv[1], b0, b1)
    if len(sys.argv) > 4:
        x, _ = sf.read(sys.argv[4], dtype="float32", always_2d=True); x = np.concatenate([np.zeros((2, int(t(b0) * SR)), np.float32), x.T], 1)
        print(f"\nmix {measure.integrated(x[:, int(t(b0) * SR):]):.1f} LUFS"); check.tune(x, (b0, b1 - 1))
