"""Measuring sound: BS.1770 loudness, true peak, onsets, width, and pictures of all of it (Pillow, see pic.py).

    python measure.py ../scratch/scratch.wav            report + plots in audio/plots/<name>_*.jpg
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal

from tempo import BAR, EXTRA, SHOTS, SR, SYNC, f2t

PLOTS = Path(__file__).resolve().parent.parent / "plots"


def kweight(x):
    """K-weighting at 48 kHz (coefficients from ITU-R BS.1770-4)."""
    y = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=-1)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=-1)


def blocks(x, win, hop):
    p = np.concatenate([np.zeros((1,)), np.cumsum((kweight(x) ** 2).sum(0))])
    a = np.arange(0, x.shape[1] - int(win * SR) + 1, int(hop * SR))
    return a / SR + win / 2, (p[a + int(win * SR)] - p[a]) / int(win * SR)


def db(p):
    return -0.691 + 10 * np.log10(np.maximum(p, 1e-12))


def integrated(x):
    _, p = blocks(x, .4, .1)
    p = p[db(p) > -70]
    if not len(p):
        return -120.0
    g = db(p.mean()) - 10
    return float(db(p[db(p) > g].mean()))


def curve(x, win=.4, hop=.05):
    t, p = blocks(x, win, hop)
    return t, db(p)


def true_peak(x):
    m = 0.0
    for a in range(0, x.shape[1], SR * 10):
        m = max(m, float(np.abs(signal.resample_poly(x[:, max(0, a - 200):a + SR * 10 + 200], 4, 1, axis=1)).max()))
    return 20 * np.log10(max(m, 1e-9))


def width(x, win=.4, hop=.1):
    """Side against mid, dB, per window; and correlation."""
    m, s = (x[0] + x[1]) / 2, (x[0] - x[1]) / 2
    n, h = int(win * SR), int(hop * SR)
    a = np.arange(0, x.shape[1] - n, h)
    cm, cs = np.concatenate([[0], np.cumsum(m ** 2)]), np.concatenate([[0], np.cumsum(s ** 2)])
    return a / SR + win / 2, 10 * np.log10((cs[a + n] - cs[a] + 1e-12) / (cm[a + n] - cm[a] + 1e-12))


def onset_near(x, frame, span=.12, hop=48):
    """Time offset (frames of film) of the first strong rise in spectral energy near a film frame. 1 ms hop."""
    c = f2t(frame)
    a, b = int(max(0, (c - span - .04)) * SR), int((c + span + .04) * SR)
    y = x[:, a:b].mean(0) + .35 * (x[0, a:b] - x[1, a:b])
    n = 480
    f = np.lib.stride_tricks.sliding_window_view(np.pad(y, (n, 0)), n)[::hop] * np.hanning(n * 2)[n:][::-1]   # looks back only: an attack is never seen early
    mag = np.log1p(3000 * np.abs(np.fft.rfft(f, axis=1)) / n)
    flux = np.maximum(0, mag[3:] - mag[:-3]).sum(1)
    t = a / SR + (np.arange(len(flux)) + 3) * hop / SR
    ok = np.abs(t - c) <= span
    top = np.where(ok, flux, -1).max()          # the first attack that is at least 60 % as strong as the strongest one
    k = np.argmax(ok & (flux >= .6 * top))
    while k + 1 < len(flux) and flux[k + 1] > flux[k]:
        k += 1
    # start of that rise: go back to 30 % of the peak
    j = k
    while j > 0 and flux[j - 1] > .3 * flux[k] and t[j - 1] > c - span:
        j -= 1
    return float((t[j] - c) * 24), float(flux[k] / (np.median(flux[ok]) + 1e-6))


def report(x, name=""):
    out = {"seconds": x.shape[1] / SR, "integrated": round(integrated(x), 2), "true_peak": round(float(true_peak(x)), 2)}
    t, m = curve(x, .4, .05)
    out["loudest_momentary"] = (round(float(m.max()), 1), round(float(t[m.argmax()]), 2))
    ts, s = curve(x, 3.0, .1)
    out["loudest_short_term"] = (round(float(s.max()), 1), round(float(ts[s.argmax()]), 2))
    out["shots"] = {}
    for sid, a, b in SHOTS:
        k = (t >= f2t(a)) & (t <= f2t(b))
        out["shots"][sid] = round(float(db(np.mean(10 ** ((m[k] + .691) / 10)))), 1)
    out["sync"] = {}
    for f, what in SYNC.items():
        off, strength = onset_near(x, f)
        out["sync"][f] = (what, round(off, 2), round(strength, 1))
    return out


def level(x, a, b):
    """Plain RMS in dBFS between two times."""
    seg = x[:, int(max(0, a) * SR):int(b * SR)]
    return float(10 * np.log10((seg ** 2).mean() + 1e-14))


def plot(x, name):
    from pic import Pic
    y = x.mean(0); T = x.shape[1] / SR
    p = Pic(0, T, 1900, name); p.spec(y)
    a, m = curve(x, .4, .05); b, s = curve(x, 3, .1); c, w = width(x)
    p.lines([(a, m, "#e80", "momentary 0.4 s"), (b, s, "#4af", "short-term 3 s")], -70, -5, "LUFS", 220, 10)
    p.lines([(c, w, "#4c8", "side against mid, dB")], -30, 6, "dB", 110, 6)
    p.marks([(f2t(q[1]), q[0][2:]) for q in SHOTS]); p.marks([(f2t(f), "") for f in SYNC], "#ff5050")
    out = [p.save(PLOTS / f"{name}_overview.jpg")]
    from PIL import Image
    ims = []
    for f, what in SYNC.items():        # close-ups, one second round each sync point
        c = f2t(f); i0 = int((c - .5) * SR); seg = x[:, i0:i0 + SR].mean(0)
        q = Pic(c - .5, c + .5, 440, f"f{f} {what}"); q.spec(seg, nfft=1024, height=230, offset=c - .5)
        e = np.sqrt(signal.convolve(seg ** 2, np.ones(240) / 240, "same")); q.lines([(c - .5 + np.arange(len(seg))[::40] / SR, 20 * np.log10(e[::40] + 1e-6), "#6ff", "dBFS")], -80, 0, "", 110, 20); q.marks([(c, "")])
        q.save(PLOTS / "_t.jpg"); ims.append(Image.open(PLOTS / "_t.jpg").copy())
    W, H = ims[0].size; sheet = Image.new("RGB", (W * 4, H * 2))
    for k, im in enumerate(ims):
        sheet.paste(im, (k % 4 * W, k // 4 * H))
    (PLOTS / "_t.jpg").unlink(); sheet.save(PLOTS / f"{name}_sync.jpg", quality=88)
    return out[0], PLOTS / f"{name}_sync.jpg"


if __name__ == "__main__":
    import soundfile as sf
    p = Path(sys.argv[1])
    x, sr = sf.read(p, dtype="float32", always_2d=True)
    assert sr == SR
    r = report(x.T)
    print(json.dumps(r, indent=1))
    print(*plot(x.T, sys.argv[2] if len(sys.argv) > 2 else p.stem), sep="\n")
