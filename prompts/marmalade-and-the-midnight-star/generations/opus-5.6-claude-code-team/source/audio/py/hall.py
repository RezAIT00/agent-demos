"""A concert hall as numbers: early reflections from image sources for each seat, and one long diffuse tail. Generated, nobody's recording.

seat = (x, y): metres, x to the right, y away from the listener. The listener stands at (0, 0), 2.2 m high, in a 26 x 44 x 17 m shoebox."""
import numpy as np
from scipy import signal

SR = 48000
BANDS = (125, 250, 500, 1000, 2000, 4000, 8000, 16000)
RT60 = (2.35, 2.30, 2.15, 2.00, 1.80, 1.45, 0.95, 0.55)
W, L, H = 26.0, 44.0, 17.0
C = 343.0


def _bandsplit(x):
    """Split along the last axis into octave bands that sum back to x (complementary low-passes, zero phase)."""
    out, rest = [], x
    for f in BANDS[:-1]:
        sos = signal.butter(2, f * 2 ** 0.5, fs=SR, output="sos")
        lo = signal.sosfiltfilt(sos, rest, axis=-1)
        out.append(lo)
        rest = rest - lo
    return out + [rest]


def tail(seconds=3.2, seed=7, scale=1.0, width=1.0):
    """Stereo late reverb (2, n), energy 1. scale stretches the reverb time."""
    n = int(seconds * SR)
    rng = np.random.default_rng(seed)
    t = np.arange(n) / SR
    mid, side = rng.standard_normal((2, n))
    lr = np.stack([mid + width * side, mid - width * side])
    out = np.zeros_like(lr)
    for k, (b, rt) in enumerate(zip(_bandsplit(lr), RT60)):
        if BANDS[k] <= 125:            # deep notes reach both ears alike
            m = b.mean(0); b = np.stack([m * 1.2 + 0.25 * (b[0] - m), m * 1.2 + 0.25 * (b[1] - m)])
        out += b * 10 ** (-3 * t / (rt * scale))
    rise = np.clip(t / 0.035, 0, 1) ** 1.5
    out *= rise
    fade = int(0.25 * SR); out[:, -fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    return (out / np.sqrt((out ** 2).sum() / 2)).astype(np.float32)


def early(seat, order=2, seed=3):
    """Stereo early reflections (2, n) for one seat, without the direct sound. Level is relative to a direct sound of 1."""
    rng = np.random.default_rng(seed)
    x, y = seat
    src = np.array([x + W / 2, 6.0 + y, 1.6]); lis = np.array([W / 2, 6.0, 2.2])
    d0 = np.linalg.norm(src - lis)
    n = int(0.13 * SR)
    out = np.zeros((2, n))
    for i in range(-order, order + 1):
        for j in range(-order, order + 1):
            for k in range(-1, 2):
                nref = abs(i) + abs(j) + abs(k)
                if nref == 0 or nref > order + 1:
                    continue
                im = np.array([(i * W + (src[0] if i % 2 == 0 else W - src[0])), (j * L + (src[1] if j % 2 == 0 else L - src[1])), (k * H + (src[2] if k % 2 == 0 else H - src[2]))])
                v = im - lis
                d = np.linalg.norm(v)
                delay = (d - d0) / C * SR + rng.uniform(-6, 6)
                a = d0 / d * 0.80 ** nref
                pan = np.clip(v[0] / d * 1.25, -1, 1)
                gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
                itd = pan * 0.00045 * SR
                for ch, g, dl in ((0, gl, delay + max(0, itd)), (1, gr, delay + max(0, -itd))):
                    m = int(dl)
                    if 0 <= m < n - 40:
                        spread = 1 + 5 * nref           # rough walls smear each reflection a little
                        k2 = np.hanning(2 * spread + 3)[1:-1]
                        k2 /= np.sqrt((k2 ** 2).sum())
                        out[ch, m:m + len(k2)] += g * a * k2 * (1 if rng.random() > .25 else -1)
    sos = signal.butter(1, 7000, fs=SR, output="sos")
    return signal.sosfilt(sos, out, axis=-1).astype(np.float32)


def convolve(x, ir):
    """x (2, n) with ir (2, m), left with left, cut to n."""
    return np.stack([signal.oaconvolve(x[c], ir[c])[:x.shape[1]] for c in (0, 1)]).astype(np.float32)
