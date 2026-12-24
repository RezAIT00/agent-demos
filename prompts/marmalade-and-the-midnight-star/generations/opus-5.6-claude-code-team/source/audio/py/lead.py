"""Bars 39-42 (f1825-2016, the star lights up): the tune leads. Mix v9.

The tubular bells rang a loud D#6 (third partial of G#4, octave of D#5) over G#6, A6 and F#6 of the tune. Here the tune gets louder and the bells
step back. Notes and timing stay. Only the DIFFERENCE is played and added to the music of v8, so every sample before f1825 stays as it was.
Run it after every fresh `music.py`:  python audio/py/lead.py [base.wav] [out.wav]      (base: audio/preview/mix_v8_music.wav)"""
import sys, json, time
from pathlib import Path
import numpy as np, soundfile as sf
from scipy import signal
import levels, music, sampler, score
from tempo import SR, t
from music import f2t
AUDIO = Path(__file__).resolve().parent.parent
TUNE = {"vln1": 3.0, "fl": 3.0, "picc": 3.0, "ob": 3.0, "cl": 3.0}          # dB
RIDE = [(39, 2, 39, 3, 2.0)]                             # the tune on top of that: from, to, dB (its second note stood in the ring of the first chord)
BACK = {"tubb": -3.0, "glock": -3.0}
RING = [(39, 2, 39, 3, 920, 1060), (39, 3, 40, 1, 1160, 1340), (40, 3, 41, 1, 1160, 1340), (41, 2, 41, 3, 1160, 1340)]          # bells: from, to, Hz: this overtone (B5, D#6) is taken out of their sound
ALL = -.2                                               # dB for everything in the two passages, holds the loudness


def passage(k, keep=None):
    """-> (first sample, dry, wet) of what has to be added to passage k. keep: folder with finished tracks (for trials)."""
    s = score.build(); a = levels.PLAN[k][0]; t0, t1 = t(a), t(levels.PLAN[k + 1][0]); pre = .6; n = int(round((t1 - t0 + pre + music.TAIL) * SR)); near, send = np.zeros((2, n), np.float32), np.zeros((2, n), np.float32); tt = t0 - pre + np.arange(n) / SR
    for x in sorted({q.track for q in s.notes if t0 - .01 <= q.time < t1 - .01}):
        g = 10 ** ((TUNE.get(x, 0) + BACK.get(x, 0) + ALL) / 20)
        if g == 1:
            continue
        if keep:
            z = np.load(f"{keep}/{a}_{x}.npz"); d, w = z["d"], z["w"]
        else:
            d, w = (v[:, :n] for v in sampler.hall_track(sampler.render_track(s, x, t0 - pre, t0 - pre + n / SR, k, t0, t1), x))
        y, z = d * (g - 1), w * (g - 1)
        if x in TUNE:
            for b0, c0, b1, c1, v in RIDE:
                e = np.interp(tt, [t(b0, c0) - .06, t(b0, c0) - .01, t(b1, c1) - .06, t(b1, c1) - .01], [0, 1, 1, 0]).astype(np.float32) * np.float32(g * (10 ** (v / 20) - 1)); y = y + d * e; z = z + w * e
        if x == "tubb":
            for b0, c0, b1, c1, lo, hi in RING:
                e = np.interp(tt, [t(b0, c0) - .05, t(b0, c0) - .01, t(b1, c1) - .05, t(b1, c1) + .05], [0, 1, 1, 0]).astype(np.float32); sos = signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos")
                y = y - .85 * g * e * signal.sosfiltfilt(sos, d, axis=1).astype(np.float32); z = z - .85 * g * e * signal.sosfiltfilt(sos, w, axis=1).astype(np.float32)
        near += y; send += z
    return int(round((t0 - pre) * SR)), near, send


def main(base, out, keep=None):
    T = time.time(); x = sf.read(base, dtype="float32")[0].T; gains = json.loads(music.GAINS.read_text()); ks = [k for k, p in enumerate(levels.PLAN) if p[0] in (39, 41)]
    d = music.assemble([passage(k, keep) for k in ks], [gains[k] for k in ks], x.shape[1]); a = int(f2t(1825) * SR); y = x.copy(); e = np.ones(x.shape[1] - a, np.float32); e[:240] = np.linspace(0, 1, 240); y[:, a:] += d[:, a:] * e
    sf.write(out, y.T, SR, subtype="FLOAT"); print(f"{out}: before f1825 the difference is {20 * np.log10(np.abs(d[:, :a]).max() + 1e-12):.0f} dBFS (left out), after f2160 {20 * np.log10(np.abs(d[:, int(f2t(2160) * SR):]).max() + 1e-12):.0f}   {time.time() - T:.0f} s")


if __name__ == "__main__":
    main(*(sys.argv[1:] or [str(AUDIO / "preview/mix_v8_music.wav"), str(AUDIO / "final/music.wav")]))
