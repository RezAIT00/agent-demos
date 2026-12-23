"""Sound engine for the film: everything is placed in SCENE frames and land coordinates, and lands in film time through flight.json. No synthesis: only recordings, moved, filtered, slowed and layered.
The timeline is a ring: whatever runs over the last frame continues at the first."""
import os, sys, json, glob, numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, maximum_filter1d, gaussian_filter1d
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(H); sys.path[:0] = [H, os.path.join(R, "flight")]
from measure import load, lufs
SR, CODES = 48000, ["jp", "eg", "is", "br", "us", "in", "au", "ke"]
FILES = {os.path.basename(p).rsplit(".", 1)[0]: p for p in glob.glob(os.path.join(H, "downloads", "*", "*", "*.*")) if p.endswith((".mp3", ".ogg"))}
db = lambda x: 10 ** (np.asarray(x, float) / 20)
def qm(q): w, x, y, z = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1), np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1), np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], -2)
def filt(x, lo=None, hi=None, n=2):
    if lo: x = signal.sosfilt(signal.butter(n, lo, "highpass", fs=SR, output="sos"), x, axis=0)
    if hi: x = signal.sosfilt(signal.butter(n, hi, "lowpass", fs=SR, output="sos"), x, axis=0)
    return x
class Film:
    def __init__(s, path):
        F = json.load(open(path)); s.n = len(F); s.L = int(round(s.n / 30 * SR)); s.sec = s.L / SR; s.sf = np.array([e["scene_frame"] for e in F]); s.t = np.arange(s.n) / 30.; C = np.array([e["cam"] for e in F]); s.pos = C[:, :3]; s.R = qm(C[:, 3:7]); W = np.array([e["wedges"] for e in F]); s.Wp = W[:, :, :3]; s.Wr = qm(W[:, :, 3:]); s.core = np.array([e["core_pos"] for e in F], float); s.cs = np.array([e["core_scale"] for e in F]); s.night = np.array([e["night"] for e in F]); s.gap = np.array([e["gap"] for e in F])
        s.v = np.linalg.norm(np.diff(s.pos, axis=0, append=s.pos[:1]), axis=1) * 30; j = int(np.argmin(np.abs(s.sf - 1622.5))); s.v[j - 1:j + 2] = s.v[j + 2]; s.v = gaussian_filter1d(s.v, 3, mode="wrap")
    def T(s, f): return float(np.interp(f, s.sf, s.t))                                # scene frame -> film seconds
    def at(s, Y, t): x = (np.asarray(t) % s.sec) * 30; i = np.floor(x).astype(int) % s.n; k = (x - np.floor(x)).reshape(-1, *[1] * (Y.ndim - 1)); return Y[i] * (1 - k) + Y[np.minimum(i + 1, s.n - 1)] * k
    def world(s, cc, p, t):
        if cc == "core": return s.at(s.core, t)
        k = CODES.index(cc); return s.at(s.Wp[:, k], t) + s.at(s.Wr[:, k], t) @ np.asarray(p, float)
class Mix:
    def __init__(s, film): s.f = film; s.bus = {}; s.used = {}; s.log = []; s._c = {}
    def b(s, n): return s.bus.setdefault(n, np.zeros((s.f.L, 2), np.float32))
    def put(s, n, t, x):                                                              # add x at film second t, on the ring
        i = np.arange(len(x)) + int(round(t * SR)); L = s.f.L; b = s.b(n)
        a = i[0] % L; k = 0
        while k < len(x): m = min(L - a, len(x) - k); b[a:a + m] += x[k:k + m].astype(np.float32); k += m; a = 0
    def clip(s, i, lo=35, hi=None, rate=1.):
        """recording by number, gently cleaned, levelled to -23 LUFS so all cue levels mean the same"""
        k = (i, lo, hi, rate)
        cf = os.path.join(H, "out", "cache", "_".join(str(q) for q in (i[:24], lo, hi, round(rate, 3))) + ".npy")
        if k not in s._c and os.path.exists(cf): s._c[k] = np.load(cf).astype(np.float64)
        if k not in s._c:
            x = load(FILES[str(i)], SR, 60).astype(np.float64); a = np.abs(x).max(1); g = np.where(a > 2e-4)[0]; x = x[g[0]:g[-1] + 1]
            if rate != 1: x = signal.resample_poly(x, int(round(1000 / rate)), 1000, axis=0)
            x = filt(x, lo, hi); x *= db(-23 - max(-60, lufs(x))); s._c[k] = x; os.makedirs(os.path.dirname(cf), exist_ok=True); np.save(cf, x.astype(np.float32))
        s.used.setdefault(str(i), set()); return s._c[k].copy()
    def note(s, i, name, t, **k): s.used[str(i)].add(name); s.log.append(dict(sound=name, clip=str(i), film_s=round(t % s.f.sec, 2), film_frame=int(t % s.f.sec * 30) + 1, **k))
    @staticmethod
    def fade(x, a, b):
        n = len(x); a, b = min(int(a * SR), n // 2), min(int(b * SR), n // 2); x = x.copy()
        if a: x[:a] *= np.sin(np.linspace(0, np.pi / 2, a))[:, None] ** 2
        if b: x[n - b:] *= np.cos(np.linspace(0, np.pi / 2, b))[:, None] ** 2
        return x
    @staticmethod
    def steady(x, need):
        """the calmest stretch of a recording, looped with long cross-fades if it is too short"""
        w = SR // 10; r = 10 * np.log10((x[:len(x) // w * w].mean(1).reshape(-1, w) ** 2).mean(1) + 1e-9); n = min(len(r), int(np.ceil(need / w)) + 1); best = min(range(0, len(r) - n + 1, 5), key=lambda i: np.percentile(r[i:i + n], 95) - np.percentile(r[i:i + n], 10)); y = x[best * w:best * w + n * w]; c = min(int(1.5 * SR), len(y) // 3); u = np.sin(np.linspace(0, np.pi / 2, c))[:, None]; out = y
        while len(out) < need: out = np.concatenate([out[:-c], out[-c:] * u[::-1] + y[:c] * u, y[c:]])
        return out[:need]
    def bed(s, name, i, f0, f1, level, fade=(1., 1.), bus="bed", lo=60, hi=None, rate=1., gain=None):
        """stereo background between two scene frames. gain(t) = extra dB over film seconds"""
        a, b = s.f.T(f0), s.f.T(f1); b += s.f.sec * (b <= a); a -= fade[0] / 2; b += fade[1] / 2; x = s.steady(s.clip(i, lo, hi, rate), int((b - a) * SR)) * db(level + 23); x = s.fade(x, *fade)
        if gain: t = np.arange(0, len(x), 480) / SR + a; x *= np.interp(np.arange(len(x)) / SR + a, t, db(gain(t)))[:, None]
        s.put(bus, a, x); s.note(i, name, a, until=round(b, 2), level=level)
    def hit(s, name, i, f, level, rate=1., pan=0., lo=30, hi=None, dur=None, at=None, bus="hit", fade=(.01, .3), pre=.4, sec=None):
        """one event: its loudest moment sits exactly on scene frame f (or film second sec). level = LUFS of the loudest 400 ms"""
        x = s.clip(i, lo, hi, rate); e = signal.fftconvolve((x ** 2).sum(1), np.ones(480) / 480, "same"); p = int(at * SR / rate) if at is not None else int(e.argmax()); on = p
        if at is None: q = e[max(0, p - SR // 4):p + 1]; on = max(0, p - SR // 4) + int(np.argmax(q > .25 * e[p]))                                   # start of the attack, not its middle
        a = max(0, on - int(pre * SR)); y = x[a:a + int(dur * SR)] if dur else x[a:]; w = min(len(y), int(.4 * SR)); cs_ = np.concatenate([[0.], np.cumsum((y ** 2).mean(1))]); m = np.sqrt(((cs_[w:] - cs_[:-w]) / w).max()); y = y / m * db(level); y = s.fade(y, *fade); th = (pan + 1) * np.pi / 4; y = y * np.array([np.cos(th), np.sin(th)]) * 1.414; t = (s.f.T(f) if sec is None else sec) - (on - a) / SR; s.put(bus, t, y); s.note(i, name, t + (on - a) / SR, level=level)
    def spot(s, name, i, cc, p, f0, f1, level, ref=30., roll=1., fade=(.5, .9), bus="spot", lo=60, hi=None, rate=1., near=False, doppler=0., at=None, steady=False, width=.35, p1=None):
        """a sound that belongs to a place on a land: level, side, dullness (and doppler) follow the camera. near = its loudest moment falls on the closest approach. p1 = second position, reached at f1"""
        a, b = s.f.T(f0) - fade[0] / 2, s.f.T(f1) + fade[1] / 2; n = int((b - a) * SR); tc = np.arange(0, b - a + .01, .01) + a; f = s.f; W = f.world(cc, p, tc)
        if p1 is not None: q = ((tc - tc[0]) / (tc[-1] - tc[0]))[:, None]; W = W * (1 - q) + f.world(cc, p1, tc) * q
        r = W - f.at(f.pos, tc); d = np.linalg.norm(r, axis=1); M = f.at(f.R, tc); side = np.einsum("ij,ij->i", M[:, :, 0], r) / d; ahead = -np.einsum("ij,ij->i", M[:, :, 2], r) / d; x = s.clip(i, lo, hi, rate)
        if steady: x = s.steady(x, n + SR)
        e = signal.fftconvolve((x ** 2).sum(1), np.ones(SR // 5) / (SR // 5), "same"); k = d.argmin(); st = at * SR if at is not None else (int(e.argmax()) - (tc[k] - a) * SR if near else (0 if steady else max(0, int(e.argmax()) - .35 * n)))
        if doppler: idx = st + (tc - a) * SR - doppler * np.clip(gaussian_filter1d(d - d[k], 4), -400, 400) / 343 * SR; idx = np.interp(np.arange(n) / SR + a, tc, idx)
        else: idx = st + np.arange(n)
        g_ = np.arange(len(x)); c = np.stack([np.interp(idx, g_, x[:, q], left=0, right=0) for q in (0, 1)], 1); mono = c.mean(1); dull = signal.sosfilt(signal.butter(1, 1600, "lowpass", fs=SR, output="sos"), mono); I = lambda y: np.interp(np.arange(n) / SR + a, tc, gaussian_filter1d(y, 4)); g = I(db(level + 23) * (ref / np.maximum(d, ref)) ** roll * (.8 + .2 * np.clip(ahead + .6, 0, 1))); far = I(np.clip(d / 700, 0, .85)); th = (I(np.clip(side * .9, -.9, .9)) + 1) * np.pi / 4
        m = mono * (1 - far) + dull * far; w = I(width * np.clip(1.6 * ref / np.maximum(d, 1), 0, 1)); y = np.stack([m * np.cos(th), m * np.sin(th)], 1) * 1.414 * (1 - w)[:, None] + c * w[:, None]; y = y * g[:, None]; pk = maximum_filter1d(np.abs(y).max(1), 481); y *= gaussian_filter1d(minimum_filter1d(np.minimum(1, db(level + 13) / np.maximum(pk, 1e-6)), 481), 120)[:, None]      # single splashes must not poke through
        s.put(bus, a, s.fade(y, *fade)); s.note(i, name, float(tc[k]), nearest_m=round(float(d[k])), level=level)
    def room(s, bus, f0, f1, amount, secs=2.8, tone=2600):
        """the closed world answers: long echo tail on one bus between two scene frames"""
        x = s.b(bus); a, b = s.f.T(f0), s.f.T(f1); t = np.arange(s.f.L) / SR; env = np.clip((t - a) / 1.2, 0, 1) * np.clip((b - t) / .8, 0, 1); rng = np.random.default_rng(3); n = int(secs * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / secs)[:, None]; ir[:int(.045 * SR)] = 0; ir = filt(ir, 140, tone, 1); ir /= np.sqrt((ir ** 2).sum(0)); w = signal.fftconvolve(x * env[:, None], ir, axes=0); y = w[:s.f.L].copy(); y[:len(w) - s.f.L] += w[s.f.L:]; s.bus[bus] = (x + y * amount).astype(np.float32)
def true_peak(x): return float(20 * np.log10(np.abs(signal.resample_poly(np.vstack([x[-2000:], x, x[:2000]]), 4, 1, axis=0)).max() + 1e-9))
def limiter(x, ceil=-1.8, look=.004, rel=.09):
    """look-ahead peak limiter on the ring, true peaks (4x)"""
    P = SR; y = np.vstack([x[-P:], x, x[:P]]); pk = np.abs(signal.resample_poly(y, 4, 1, axis=0)).max(1)[:len(y) * 4].reshape(-1, 4).max(1); need = np.minimum(1, db(ceil) / np.maximum(pk, 1e-9)); n = int(look * SR); g = minimum_filter1d(need, 2 * n + 1); k = np.exp(-1 / (rel * SR)); from numba import njit
    @njit(cache=False)
    def smooth(g, k):
        o = np.empty_like(g); v = 1.
        for i in range(len(g)): v = g[i] if g[i] < v else v * k + g[i] * (1 - k); o[i] = v
        return o
    g = smooth(g, k); g = signal.convolve(np.pad(g, n, mode="edge"), np.hanning(2 * n + 1) / np.hanning(2 * n + 1).sum(), "valid"); return (y * np.minimum(g, 1)[:, None])[P:-P], float(20 * np.log10(g.min()))
