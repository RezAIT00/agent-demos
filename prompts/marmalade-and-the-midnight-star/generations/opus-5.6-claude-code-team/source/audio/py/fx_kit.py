"""Tools for effects: slices of recorded clips, noise, tones, and the place of a sound as the camera hears it.

Every maker returns (2, n) float32 whose loudest 50 ms lie at -20 dB rms, so a recipe's dB means the same for every source."""
import importlib
import json
import sys
import types
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

import sampler
from tempo import SHOTS, SR

AUDIO = Path(__file__).resolve().parent.parent
ROOT = AUDIO.parent
REJECT = {"403936", "429116", "188240", "135387", "422652", "427393", "222749"}       # clipped, noisy or nearly empty


@lru_cache(1)
def clips():
    d = {}
    for r in json.loads((AUDIO / "cache" / "clips.json").read_text()):
        i = Path(r["file"]).stem; r["id"] = i
        if i not in REJECT:
            d.setdefault(r["role"], []).append(r); d[i] = [r]
    return d


def nrm(y, db=-20.0):
    k = min(2400, y.shape[1]); e = np.convolve((y ** 2).mean(0), np.ones(k) / k, "valid")[::64] if y.shape[1] >= k else np.array([(y ** 2).mean()])
    return (y * (10 ** (db / 20) / (np.sqrt(e.max()) + 1e-9))).astype(np.float32)


def blunt(y, knee=.4, top=.62):
    """Needles of one or two samples, as dry box and wood recordings have them, rounded: they would ring out of every mix as a click."""
    a = np.abs(y); k = a > knee
    if k.any():
        y = y.copy(); y[k] = np.sign(y[k]) * (knee + (top - knee) * np.tanh((a[k] - knee) / (top - knee)))
    return y


def filt(y, hp=None, lp=None, order=2):
    if hp:
        y = signal.sosfilt(signal.butter(order, hp, "high", fs=SR, output="sos"), y, axis=1)
    if lp and lp < 20000:
        y = signal.sosfilt(signal.butter(order, lp, "low", fs=SR, output="sos"), y, axis=1)
    return np.asarray(y, np.float32)


def env(n, pts):
    return np.interp(np.arange(n) / SR, [p[0] for p in pts], [p[1] for p in pts]).astype(np.float32)


def edge(y, a=.003, r=.05):
    n = y.shape[1]; k = max(2, min(n // 2, int(a * SR))); j = max(2, min(n // 2, int(r * SR))); y = y.copy()
    y[:, :k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2; y[:, -j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    return y


class Kit:
    def __init__(self, seed):
        self.r = np.random.default_rng(seed); self.last = {}

    def pick(self, role, only=None):
        rs = [c for c in clips()[role] if not only or c["id"] in only]; i = int(self.r.integers(len(rs)))
        if len(rs) > 1 and self.last.get(role) == i:
            i = (i + 1) % len(rs)
        self.last[role] = i
        return rs[i]

    def c(self, role, ev=None, d=None, st=0.0, hp=None, lp=None, a=.003, r=.06, pre=.012, at=None, only=None, bend=0.0, wob=0.0, stay=False):
        """A slice of a recording. role: folder or clip number; ev: which event in it ("r" = any); st: semitones; bend: semitones gliding in over the slice; at: start in seconds."""
        c = self.pick(role, only); path = "fsd50k/" + c["file"].split("fsd50k/")[-1]; e = c["events"] or [0.]
        if at is None:
            k = int(self.r.integers(len(e))) if ev == "r" else ev if ev is not None else None
            at = 0. if k is None else max(0., e[k % len(e)] - pre)
            if ev == "r" and d is None:
                nx = [x for x in e if x > at + .15]; d = min(.5, (nx[0] - at - .02) if nx else .5)
        ratio = 2 ** (st / 12); left = (c["dur"] - at) / ratio; n = int(min(d or left, left) * SR)
        if n < 64:
            n = int(min(.05, c["dur"]) * SR); at = 0.
        k = ratio * 2 ** ((bend * np.linspace(0, 1, n) + wob * np.sin(2 * np.pi * 6.5 * np.arange(n) / SR)) / 12)
        y = sampler.read(path, at, k)
        return blunt(nrm(edge(filt(y, hp, lp), a, r)))

    def loop(self, cid, d, st=0.0, hp=None, lp=None, a=.5, r=.8, at=.05, cut=0.):
        """A recording as long as needed: passes overlap by a second, never the same start. cut: seconds at its end to leave out (a recording that fades out leaves a hole at every joint)."""
        c = clips()[str(cid)][0]; path = "fsd50k/" + c["file"].split("fsd50k/")[-1]; n = int(d * SR); ratio = 2 ** (st / 12); out = np.zeros((2, n), np.float32); p, cross = 0, int(min(1.0, c["dur"] / 4) * SR); first = True
        while p < n:
            s = at if first else float(self.r.uniform(.05, c["dur"] * .25)); m = min(n - p, int((c["dur"] - s - .05 - cut) / ratio * SR))
            if m < cross:
                m = min(n - p, cross)
            y = sampler.read(path, s, np.full(m, ratio)); w = np.ones(m, np.float32)
            if not first:
                w[:min(cross, m)] = np.sin(np.linspace(0, np.pi / 2, cross))[:m]
            if p + m < n:
                w[-cross:] *= np.cos(np.linspace(0, np.pi / 2, cross))
            out[:, p:p + m] += y * w; first = False
            if p + m >= n:
                break
            p += m - cross
        return nrm(edge(filt(out, hp, lp), a, r))

    def n(self, d, lo, hi, pts=None, order=2):
        """Band of noise with an envelope [(second, value)]."""
        m = int(d * SR); y = filt(self.r.standard_normal((2, m)).astype(np.float32), lo, hi, order)
        return nrm(y * (env(m, pts) if pts else np.hanning(m).astype(np.float32)))

    def sw(self, d, f0, f1, q=1.5, pts=None):
        """Noise through a band that glides from f0 to f1."""
        import fx_scratch
        m = int(d * SR); y = fx_scratch.sweep(self.r.standard_normal((2, m)).astype(np.float32), np.geomspace(f0, f1, m), q)
        return nrm(y * (env(m, pts) if pts else np.hanning(m).astype(np.float32)))

    def tone(self, d, fs, pts, glide=0.0, spread=.0):
        """Sum of sines [(Hz, level)] with an envelope; glide in semitones over the time."""
        m = int(d * SR); t = np.arange(m) / SR; y = np.zeros((2, m)); g = 2 ** (glide * np.linspace(0, 1, m) / 12)
        for f, v in fs:
            ph = 2 * np.pi * np.cumsum(f * g) / SR
            y[0] += v * np.sin(ph + self.r.uniform(0, 6)); y[1] += v * np.sin(ph * (1 + spread * 1e-3) + self.r.uniform(0, 6) * spread)
        if not spread:
            y[1] = y[0]
        return nrm(y.astype(np.float32) * env(m, pts))

    def ring(self, f, d=1.2, partials=((1, 1), (2.76, .5), (5.4, .25), (8.93, .1)), dec=.5):
        """A small glass or metal thing that rings."""
        m = int(d * SR); t = np.arange(m) / SR; y = sum(v * np.sin(2 * np.pi * f * p * t + self.r.uniform(0, 6)) * np.exp(-6.9 * t / (dec * 2 / (1 + p * .5))) for p, v in partials if f * p < 20000)
        y = np.stack([y, np.roll(y, 9)]); y[:, :24] *= np.linspace(0, 1, 24)
        return nrm(y.astype(np.float32))

    def boom(self, d=1.0, f0=42, drop=60, dec=.8):
        m = int(d * SR); t = np.arange(m) / SR; y = np.sin(2 * np.pi * np.cumsum(f0 + drop * np.exp(-t / .05)) / SR) * np.exp(-6.9 * t / dec); y[:96] *= np.linspace(0, 1, 96)
        return nrm(np.stack([y, y]).astype(np.float32))

    def grains(self, d, make, rate, shape=None):
        """Many little sounds strewn over d seconds. make(i, x) -> (sound, dB), x = place in the time 0-1."""
        m = int(d * SR); out = np.zeros((2, m + SR), np.float32); k = max(1, int(d * rate)); ts = np.sort(self.r.uniform(0, 1, k))
        for i, x in enumerate(ts):
            y, db = make(i, x); a = int(x * m); g = 10 ** (db / 20) * (np.interp(x, [p[0] for p in shape], [p[1] for p in shape]) if shape else 1); p = self.r.uniform(-.7, .7); q = min(y.shape[1], out.shape[1] - a)
            out[0, a:a + q] += y[0, :q] * g * np.cos((p + 1) * np.pi / 4) * 1.4; out[1, a:a + q] += y[1, :q] * g * np.sin((p + 1) * np.pi / 4) * 1.4
        return nrm(edge(out, .002, .1))


def layers(*ls):
    """[(second, sound, dB)] -> one sound; earliest start is time 0 of the result. Returns (start, sound)."""
    t0 = min(l[0] for l in ls); n = max(int((l[0] - t0) * SR) + l[1].shape[1] for l in ls); out = np.zeros((2, n), np.float32)
    for at, y, db in ls:
        a = int((at - t0) * SR); out[:, a:a + y.shape[1]] += y * np.float32(10 ** (db / 20))
    return t0, out


# ------------------------------------------------------------------ the ear at the camera
class Ear:
    """Camera of one shot, from 08's plain numpy path or from the validator's data. at(frame, pos) -> (pan, effective distance in metres of a 35 mm lens)."""

    def __init__(self, shot):
        self.first, self.last = next((a, b) for s, a, b in SHOTS if s == shot[:5]); self.how = "none"
        n = self.last - self.first + 1; self.pos = np.zeros((n, 3)); self.right = np.tile([1., 0, 0], (n, 1)); self.lens = np.full(n, 35.0)
        try:
            for m in ("bpy", "mathutils"):                      # some camera files import Blender's modules at the top without needing them for the path
                if m not in sys.modules:
                    sys.modules[m] = types.ModuleType(m); sys.modules[m].Vector = sys.modules[m].Matrix = sys.modules[m].Euler = sys.modules[m].Quaternion = None
            if str(ROOT) not in sys.path:
                sys.path.insert(0, str(ROOT))
            mv = importlib.import_module(f"shots.{shot}.camera").move()
            self.first = mv.first; self.pos = np.asarray(mv.pos, float); self.right = np.array([mv.basis(i)[0] for i in range(len(mv.pos))]); self.lens = np.asarray(mv.lens, float); self.how = "path"
        except Exception as e:
            f = ROOT / "build" / "shotdata" / f"{shot}.json"; self.how = f"none ({type(e).__name__})"
            if f.exists():
                d = json.loads(f.read_text()); c = d["camera"]; self.first = d["frames"][0]; self.pos = np.array(c["position"], float); n = len(self.pos); key = next((k for k in c if "right" in k or "rot" in k or "matrix" in k or "forward" in k or "look" in k), None)
                self.lens = np.array(c.get("lens", [35.0] * n), float).reshape(-1)[:n]; self.right = self._right(c, key, n); self.how = "shotdata"

    def _right(self, c, key, n):
        if key:
            v = np.array(c[key], float).reshape(n, -1)
            if v.shape[1] == 3 and "rot" not in key:
                r = v if "right" in key else np.cross(v, [0, 0, 1.0]); return r / (np.linalg.norm(r, axis=1)[:, None] + 1e-9)
            if v.shape[1] == 4:                                 # quaternion w x y z: the camera's x axis
                w, x, y, z = v.T; return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], 1)
            if v.shape[1] in (9, 16):
                k = 3 if v.shape[1] == 9 else 4; return v.reshape(n, k, k)[:, :3, 0]
        d = np.gradient(self.pos, axis=0); r = np.cross(d, [0, 0, 1.0]); return r / (np.linalg.norm(r, axis=1)[:, None] + 1e-9)

    def at(self, frames, pos):
        i = np.clip(np.round(np.asarray(frames)).astype(int) - self.first, 0, len(self.pos) - 1); v = np.asarray(pos, float) - self.pos[i]; d = np.linalg.norm(v, axis=1) + 1e-6
        return np.clip((v * self.right[i]).sum(1) / d * 1.5, -1, 1), np.maximum(.8, d * 35.0 / np.clip(self.lens[i], 20, 90))

    def speed(self):
        """Metres per second, one value per frame."""
        return np.linalg.norm(np.gradient(self.pos, axis=0), axis=1) * 24


def place(y, start, ear, pos, near=6.0, slope=.75, far=-26.0, close=5.0):
    """(dry, wet) of a sound that begins at start seconds: pan, level, air and room follow the camera while it sounds."""
    n = y.shape[1]; q = np.arange(0, n + 1200, 1200); pan, d = ear.at((start + q / SR) * 24 + 1, pos)
    g = np.clip(-20 * slope * np.log10(d / near), far, close); x = np.arange(n); g = 10 ** (np.interp(x, q, g) / 20); a = (np.interp(x, q, pan) * .85 + 1) * np.pi / 4
    dm = float(np.median(d)); y = filt(y, lp=float(np.clip(17000 * (18 / max(dm, 18)) ** .7, 2200, 19000)), order=1); m, s = y.mean(0), (y[0] - y[1]) / 2 * min(1, 6 / dm)
    dry = np.stack([(m + s) * np.cos(a) * 1.414, (m - s) * np.sin(a) * 1.414]) * g
    return dry.astype(np.float32), (dry * float(np.clip(.06 + .10 * np.log10(max(dm, 1) / 3 + 1), .05, .35))).astype(np.float32)
