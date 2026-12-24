"""Pictures of sound with Pillow only (this PC has no matplotlib). Panels stacked under one time axis.

    p = Pic(t0, t1, width=1800); p.spec(y); p.lines([(t, v, colour, label)], lo, hi, "LUFS"); p.marks([(sec, "f97")]); p.save(path)"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import signal

SR = 48000
_f = Path("C:/Windows/Fonts/segoeui.ttf")
FONT = ImageFont.truetype(str(_f), 14) if _f.exists() else ImageFont.load_default()
STOPS = np.array([[8, 6, 20], [50, 15, 90], [130, 30, 120], [210, 60, 90], [250, 140, 60], [255, 235, 160]], float)


def heat(v):
    """0-1 -> RGB, dark to light."""
    x = np.clip(v, 0, 1) * (len(STOPS) - 1); i = np.minimum(x.astype(int), len(STOPS) - 2); a = (x - i)[..., None]
    return (STOPS[i] * (1 - a) + STOPS[i + 1] * a).astype(np.uint8)


class Pic:
    def __init__(self, t0, t1, width=1800, title=""):
        self.t0, self.t1, self.w, self.title, self.rows, self.m = t0, t1, width, title, [], []

    def x(self, t):
        return 60 + (np.asarray(t, float) - self.t0) / (self.t1 - self.t0) * self.w

    def spec(self, y, sr=SR, lo=30, hi=20000, height=360, nfft=4096, offset=0.0, rng=(-110, -30), notes=False):
        """y: mono, its first sample is at time offset."""
        hop = max(64, int(len(y) / self.w / 1.5)); nov = max(0, nfft - hop)
        f, t, S = signal.spectrogram(y, sr, nperseg=nfft, noverlap=nov, mode="psd")
        L = 10 * np.log10(S + 1e-15)
        col = np.interp(np.arange(self.w), self.x(t + offset) - 60, np.arange(len(t)), left=-1, right=-1)
        g = np.geomspace(hi, lo, height); fi = np.clip(np.interp(g, f, np.arange(len(f))), 0, len(f) - 1.001)
        a = fi.astype(int); w = (fi - a)[:, None]
        L = L[a] * (1 - w) + L[a + 1] * w
        im = L[:, np.clip(np.round(col).astype(int), 0, len(t) - 1)]; im[:, col < 0] = -200
        ticks = [(k, str(k) if k < 1000 else f"{k // 1000}k") for k in (50, 100, 200, 500, 1000, 2000, 5000, 10000) if lo < k < hi]
        if notes:
            ticks = [(440 * 2 ** ((p - 69) / 12), "C D EF G A B"[p % 12] + str(p // 12 - 1)) for p in range(24, 109) if p % 12 in ((0, 7) if hi / lo > 16 else (0, 2, 4, 5, 7, 9, 11)) and lo < 440 * 2 ** ((p - 69) / 12) < hi]
        self.rows.append((height, heat((im - rng[0]) / (rng[1] - rng[0])), [(height * np.log(hi / k) / np.log(hi / lo), s) for k, s in ticks], [], "Hz"))

    def lines(self, series, lo, hi, name="", height=150, step=None):
        """series: list of (t, v, colour, label)."""
        step = step or (hi - lo) / 5
        ticks = [((hi - v) / (hi - lo) * height, f"{v:g}") for v in np.arange(lo, hi + 1e-6, step)]
        self.rows.append((height, None, ticks, [(self.x(t), np.clip((hi - np.asarray(v, float)) / (hi - lo), -.02, 1.02) * height, c, lab) for t, v, c, lab in series], name))

    def marks(self, ms, colour="#ffffff"):
        self.m += [(t, s, colour) for t, s in ms if self.t0 <= t <= self.t1]

    def save(self, path):
        gap, top = 10, 40 if self.m or self.title else 10
        H = top + sum(r[0] + gap for r in self.rows) + 24
        im = Image.new("RGB", (self.w + 75, H), "#14161c"); d = ImageDraw.Draw(im); y = top
        d.text((62, 2), self.title, "#dde", FONT)
        for h, arr, ticks, ser, name in self.rows:
            if arr is not None:
                im.paste(Image.fromarray(arr), (60, y))
            else:
                d.rectangle((60, y, 60 + self.w, y + h), fill="#1d2029")
            for ty, s in ticks:
                if arr is None:
                    d.line((60, y + ty, 60 + self.w, y + ty), "#333844")
                d.text((6, y + ty - 9), s, "#99a", FONT)
            for k, (px, py, c, lab) in enumerate(ser):
                ok = (px >= 60) & (px <= 60 + self.w)
                if ok.sum() > 1:
                    d.line(list(zip(px[ok].tolist(), (y + py[ok]).tolist())), c, 2)
                d.text((70 + 260 * k, y + 2), lab, c, FONT)
            d.text((6, y + h - 14), name, "#667", FONT)
            for t, s, c in self.m:
                q = float(self.x(t)); d.line((q, y, q, y + h), c)
            y += h + gap
        for k, (t, s, c) in enumerate(self.m):
            d.text((float(self.x(t)) + 2, 20), s, c, FONT)
        span = self.t1 - self.t0; st = next(s for s in (.05, .1, .2, .5, 1, 2, 5, 10, 20) if span / s <= 20)
        for t in np.arange(np.ceil(self.t0 / st) * st, self.t1 + 1e-9, st):
            q = float(self.x(t)); d.line((q, y - gap, q, y - gap + 5), "#99a"); d.text((q - 12, y - 4), f"{t:g}", "#99a", FONT)
        Path(path).parent.mkdir(parents=True, exist_ok=True); im.save(path, quality=88)
        return path
