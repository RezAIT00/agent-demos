"""Music + effects + backgrounds -> one master at -14 LUFS, true peak -2.3 dBTP (AAC at 320k adds up to a decibel, the film may not pass -1), 24 bit, exactly 140 s.   python -B master.py [out.wav] [--keep]
Effects are built fresh from build/cues.json (--keep: take final/fx.wav and final/ambience.wav as they are). Never writes audio/final/mix.wav unless told to: that name is what everybody's movies pick up."""
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

import fx as effects
import measure
from render_scratch import limiter
from tempo import N, SR

AUDIO = Path(__file__).resolve().parent.parent


def duck(music, fx, depth_db=3.0):
    """The music leans back a little while an effect speaks: at most depth_db, 30 ms down, 400 ms back."""
    e = np.sqrt(np.maximum(0, (fx ** 2).mean(0)[:N // 480 * 480].reshape(-1, 480).mean(1))); m = np.sqrt((music ** 2).mean(0)[:N // 480 * 480].reshape(-1, 480).mean(1)) + 1e-4
    want = np.clip(e / (e + m) * 1.6 - .5, 0, 1) * depth_db; g = np.zeros_like(want); cur = 0.
    for i, w in enumerate(want):
        cur += (w - cur) * (.35 if w > cur else .025); g[i] = cur
    return music * 10 ** (-np.interp(np.arange(N), np.arange(len(g)) * 480 + 240, g) / 20).astype(np.float32)


def shave(x, knee=.55, top=1.12):
    """Rounds the tips of drums and bangs before the limiter sees them, so that one drum does not pull the whole orchestra down. Below the knee nothing changes."""
    a = np.abs(x); k = a > knee; y = x.copy(); w = top - knee
    y[k] = np.sign(x[k]) * (knee + w * np.tanh((a[k] - knee) / w)); return y


# the gain of v6 (dB). As long as the whole film stays within .1 of -14 LUFS with it, the opening keeps its level to the sample; None = search freely
LOCK = 1.5564351753549852


def master(x, target=-14.0, ceil=-2.3):
    g = LOCK or target - measure.integrated(x)
    for i in range(12):
        y, red = limiter(shave(x * np.float32(10 ** (g / 20))), ceil); L = measure.integrated(y)
        if abs(target - L) < (.1 if LOCK and i == 0 else .04):
            break
        g += (target - L) * .85
    print(f"master: gain {g:+.1f} dB, {L:.2f} LUFS, peak {measure.true_peak(y):.2f} dBTP, limiter at most {20 * np.log10(red.min()):.1f} dB, below -1 dB for {100 * (red < .89).mean():.1f} % of the time")
    r = red[:len(red) // 2000 * 2000].reshape(-1, 2000).min(1); top = []
    for f in np.argsort(r):
        if all(abs(f - q) > 24 for q in top):
            top.append(f)
        if len(top) == 8:
            break
    print("limiter works hardest at", ", ".join(f"f{f + 1} {20 * np.log10(r[f]):.1f}" for f in top))
    return y


def thumb_room(music, f0=2177):
    """f2177 belongs to the thumb. music.py mutes everything from f2161 to f2177; the ringing drum of f2161 used to come back at full strength on this very frame, like a second drum. Now
    the triangle is 5 dB softer, the middle comes back by the violin's f2193, the low ringing stays away until the new chord on f2209."""
    a, b = (int(round(effects.f2t(f) * SR)) for f in (f0 - 6, 2210)); x = music[:, a:b]; f = f0 - 6 + np.arange(b - a) / 2000
    high = lambda hz: signal.sosfilt(signal.butter(4, hz, "high", fs=SR, output="sos"), x, axis=1)                    # noqa: E731
    k, e = np.interp(f, [f0, 2192], [0, 1]), np.interp(f, [2204, 2209], [0, 1]); y = (high(1500) * (1 - k) + high(250) * k) * 10 ** (np.interp(f, [f0 + 6, 2192], [-5, 0]) / 20)
    z = music.copy(); z[:, a:b] = (y * (1 - e) + x * e).astype(np.float32); return z


def aac_room(y, f=1825, dip=1.0):
    """v10: after near silence the AAC encoder overshoots the first attack of f1825 by 1.65 dB (-0.65 dBTP in the film, the limit is -1). 1 dB less for its first 20 ms, back within 40 ms."""
    c = (f - 1) * 2000; t = (np.arange(c - 480, c + 4800) - c) / SR; g = 10 ** (-dip * np.interp(t, [-.006, -.002, .02, .06], [0, 1, 1, 0]) / 20); y = y.copy(); y[:, c - 480:c + 4800] = (y[:, c - 480:c + 4800] * g).astype(y.dtype); return y


def mix(music, full=True, out=None, fx=None, amb=None):
    if fx is None:
        fx, amb = effects.build()
        for n, x in (("fx", fx), ("ambience", amb)):
            sf.write(AUDIO / "final" / f"{n}.wav", x.T, SR, subtype="FLOAT")
    n = music.shape[1]; y = duck(effects.cotton(thumb_room(music[:, :N]), .6), fx) * 10 ** (np.interp(np.arange(N) / SR, [effects.f2t(f) for f, _ in effects.LEAN], [v for _, v in effects.LEAN]) / 20).astype(np.float32) + fx + amb if full else music + (fx + amb)[:, :n]
    y = signal.sosfilt(signal.butter(2, 28, "high", fs=SR, output="sos"), y, axis=1).astype(np.float32); y[:, int(139.5 * SR):] *= np.linspace(1, 0, max(0, n - int(139.5 * SR)), dtype=np.float32) if full else 1
    y = aac_room(master(y)) if full else y
    out = Path(out) if out else AUDIO / "preview" / "mix.wav"; tmp = out.with_suffix(".tmp.wav"); sf.write(tmp, y.T, SR, subtype="PCM_24"); tmp.replace(out); print(out)
    return y


if __name__ == "__main__":
    T = time.time(); x, _ = sf.read(AUDIO / "final" / "music.wav", dtype="float32", always_2d=True); A = [a for a in sys.argv[1:] if a != "--keep"]; rd = lambda n: sf.read(AUDIO / "final" / f"{n}.wav", dtype="float32", always_2d=True)[0].T; mix(x.T, True, A[0] if A else None, *((rd("fx"), rd("ambience")) if "--keep" in sys.argv else ())); print(f"{time.time() - T:.0f} s")
