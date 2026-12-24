"""The orchestra: turns the notes of score.py into players in a hall.

    dry = render_track(score, "vln1", t0, t1)      one track, (2, n), at its place in the hall but without the hall
    mix = hall_mix({track: dry})                   direct sound, early reflections of each seat, one common tail

How a note is made
  - Loudness comes from the score alone. Every sample was measured (index.py) and is brought to one reference, so no sample sticks out.
  - Layers: soft and loud recordings are cross-faded by the dynamic, inside the note too; a gentle filter does the rest.
  - A section is several desks: each reads another recording or a neighbour's, a few cents off, some milliseconds apart.
  - Slow bows: the score's time is when the note is heard. The sample is entered shortly before it speaks and starts earlier by the length of its attack.
  - Slurs: the new note enters after its attack and overlaps the old one, with a short slide in pitch.
  - Takes alternate and no two notes get the same start, length, level or tuning.
Transposition stays within 3 semitones (4 for a few bells and the deepest kettledrum); a horn asked for a note its library does not have is an error."""
import json
from functools import lru_cache
from pathlib import Path

import numba as nb
import numpy as np
import soundfile as sf
from scipy import signal

import hall
from tempo import BEAT, N, SR

AUDIO = Path(__file__).resolve().parent.parent
REF = -20.0             # K-weighted loudness of one desk at full level, dB


# ------------------------------------------------------------------ samples
@lru_cache(1)
def index():
    d = {}
    for r in json.loads((AUDIO / "cache" / "index.json").read_text()):
        d.setdefault(r["group"], []).append(r)
    return d


@lru_cache(400)
def load(file):
    x, sr = sf.read(AUDIO / "src" / file, dtype="float32", always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    x = x - x[: sr * 2].mean(0)
    return np.ascontiguousarray(np.concatenate([np.zeros((16, 2), np.float32), x, np.zeros((32, 2), np.float32)]).T), sr


def _table(taps=16, steps=512, cut=.94, beta=8.0):
    """Windowed sinc for reading between samples."""
    x = np.arange(-taps // 2 + 1, taps // 2 + 1)[None, :] - np.arange(steps + 1)[:, None] / steps
    w = np.i0(beta * np.sqrt(np.clip(1 - (x / (taps / 2)) ** 2, 0, 1))) / np.i0(beta)
    h = np.sinc(x * cut) * cut * w
    return (h / h.sum(1, keepdims=True)).astype(np.float32)


TABLE = _table()


@nb.njit(cache=True, fastmath=True)
def _read(x, pos, table):
    n = len(pos); out = np.zeros((2, n), np.float32); T = table.shape[1]; S = table.shape[0] - 1; m = x.shape[1]
    for i in range(n):
        p = pos[i]; k = int(p); a = (p - k) * S; j = int(a); a -= j; k0 = k - T // 2 + 1
        if k0 < 0 or k0 + T >= m:
            continue
        l = 0.; r = 0.
        for q in range(T):
            w = table[j, q] * (1 - a) + table[j + 1, q] * a
            l += w * x[0, k0 + q]; r += w * x[1, k0 + q]
        out[0, i] = l; out[1, i] = r
    return out


def read(file, start, ratio):
    """Read a file from start seconds; ratio is an array of speeds (1 = original pitch), one per output sample."""
    x, sr = load(file)
    pos = 16 + start * sr + np.concatenate([[0], np.cumsum(ratio[:-1])]) * (sr / SR)
    return _read(x, pos, TABLE)


WIDE = 6.0              # last resort where a library has a hole: one player from below, one from above, tone corrected. Not for horns: see score.py, "flg"


def choose(group, pitch, want, rng, avoid=(), limit=3.0, spread=0.0, side=0):
    """Best sample for a pitch in a layer rank: near in pitch, not the one just played. spread adds chance, so that desks differ. Never returns nothing."""
    rs = index()[group]
    if min(abs(pitch - r["midi"]) for r in rs) > limit + .6:
        lo, hi = [r for r in rs if r["midi"] < pitch], [r for r in rs if r["midi"] > pitch]
        d = lambda c: min((abs(pitch - r["midi"]) for r in c), default=99.)                    # noqa: E731
        rs = (lo, hi)[side % 2] if d((lo, hi)[side % 2]) <= WIDE - 1 else min(lo, hi, key=d); near = d(rs); rs = [r for r in rs if abs(pitch - r["midi"]) < near + .5]
        if near > (3.6 if group.startswith("hn") else WIDE):
            raise ValueError(f"{group}: no recording near midi {pitch} (nearest {near:.0f} semitones)")
        limit = WIDE
    ls = sorted({r["layer"] for r in rs}); want = ls[min(want, len(ls) - 1)] if want >= 0 else ls[0]
    best, bs = None, 1e9
    for r in rs:
        d = abs(pitch - r["midi"] - r["cents"] / 100)
        if d > limit + .6:
            continue
        s = d + 2.2 * abs(ls.index(r["layer"]) - ls.index(want)) + (1.6 if r["file"] in avoid else 0) + rng.random() * (.3 + spread)
        if s < bs:
            best, bs = r, s
    return best


def body(y, shift):
    """A transposed recording carries its body along: take the brilliance back (up) or give some (down). Only felt beyond 2 semitones."""
    return y if abs(shift) <= 2.5 else tilt(y, float(np.clip(-1.0 * shift, -8, 6)), 1300)


def cents(r):
    """Tuning to correct. Very short sounds are measured less surely: do not overdo it."""
    c = r["cents"]
    return c if r["kind"] == "s" else float(np.clip(c, -45, 45))


# ------------------------------------------------------------------ shapes
def ramp(n, k, power=1.0):
    e = np.ones(n, np.float32); k = int(min(max(k, 8), n))
    e[:k] = (.5 - .5 * np.cos(np.linspace(0, np.pi, k))) ** power
    return e


def release(n, hold, r):
    """1 until hold samples, then a fall that is steep at first and soft at the end (r: samples to -60 dB)."""
    e = np.ones(n, np.float32); hold = int(hold)
    if hold < n:
        t = np.arange(n - hold) / r
        e[hold:] = 10 ** (-3 * t) * np.clip((n - hold - np.arange(n - hold)) / (.1 * r + 1), 0, 1)
    return e


def tilt(y, db, fc=2500.0):
    """High shelf: soft notes lose brilliance. Gentle, first order."""
    if abs(db) < .3:
        return y
    A = 10 ** (db / 20); K = np.tan(np.pi * fc / SR)
    sq = np.sqrt(A)
    b = np.array([A * 1 + K * sq, K * sq - A * 1]) / (1 + K * sq) if db < 0 else np.array([A + K * sq, K * sq - A]) / (1 + K * sq)
    a = np.array([1, (K * sq - 1) / (1 + K * sq)])
    return signal.lfilter(b, a, y, axis=-1).astype(np.float32)


# ------------------------------------------------------------------ players
# desks: how many read at once; det: cents of spread; lag: ms of spread; att: attack seconds soft..loud; rel: release s; lay: number of layers used
SEC = {
    "vln1": dict(g="vln", desks=4, det=7, lag=16, solo=2), "vln2": dict(g="vln", desks=4, det=8, lag=17, solo=1), "vla": dict(g="vla", desks=3, det=7, lag=16), "vc": dict(g="vc", desks=3, det=6, lag=15), "db": dict(g="db", desks=3, det=5, lag=14),
    "hn": dict(g="hn", desks=2, det=5, lag=10), "flg": dict(g="tpt", desks=2, det=5, lag=10), "tpt": dict(g="tpt", desks=2, det=4, lag=8), "tbn": dict(g="tbn", desks=2, det=4, lag=9), "tuba": dict(g="tuba", desks=1, det=2, lag=5),
    "fl": dict(g="fl", desks=2, det=5, lag=9), "picc": dict(g="picc", desks=1, det=2, lag=5), "ob": dict(g="ob", desks=1, det=2, lag=5), "cl": dict(g="cl", desks=1, det=2, lag=5), "bn": dict(g="bn", desks=1, det=2, lag=5),
    "svln": dict(g="svln", desks=1, det=1.5, lag=0), "svc": dict(g="svc", desks=1, det=1.5, lag=0), "choir": dict(g="voice_a", desks=5, det=11, lag=22)}
STRINGS = {"vln1", "vln2", "vla", "vc", "db", "svln", "svc"}
# seat: x to the right, y away from the listener, metres; width of the group; spill: how much hall
SEAT = {"vln1": (-6.5, 4, .9), "vln2": (-3, 6, .8), "vla": (3, 6, .8), "vc": (6, 4.5, .8), "db": (8.5, 7, .6), "svln": (-1.8, 2.5, .35), "svc": (1.8, 2.5, .35), "choir": (0, 15, 1.2),
        "fl": (-1.8, 9, .3), "picc": (-3.2, 9, .2), "ob": (1.2, 9, .2), "cl": (-1.8, 10.5, .25), "bn": (1.6, 10.5, .25), "hn": (-5, 12, .5), "flg": (-3.5, 12.5, .5), "tpt": (2.5, 13, .35), "tbn": (5, 13, .4), "tuba": (7, 13, .25),
        "harp": (-9, 6, .7), "glass": (-3.5, 5, 1.0), "glock": (-5, 11, .4), "mbox": (0, 3, .5), "lampbell": (0, 9, .8), "tubb": (6, 14, .5), "xylo": (-4, 11, .4), "tri": (3, 12, .3), "belltree": (2, 12, .9), "marktree": (0, 11, 1.2),
        "timp": (1, 14, .5), "bd": (3, 14, .5), "heart": (0, 3, .4), "crash": (3.5, 14, .9), "tam": (0, 15, .9), "susp": (2, 14, .9), "snare": (-1, 13, .4), "sleigh": (5, 12, .6), "wood": (3, 11, .3), "slide": (0, 6, .3),
        "pzl": (6.5, 5, .7), "pzh": (1, 6, .9), "pzv": (-5.5, 4, .8)}
# the balance: dB of each track at full level, before the hall
BAL = {"vln1": 1.5, "vln2": -2.5, "vla": -7.5, "vc": -4.5, "db": -5, "svln": 1, "svc": -4, "choir": -9, "fl": -5, "picc": -9, "ob": -9, "cl": -8, "bn": -8, "hn": -5.5, "flg": -6.5, "tpt": -5, "tbn": -7, "tuba": -8,
       "harp": -11, "glass": -4, "glock": 4, "mbox": -5, "lampbell": -12, "tubb": 0, "xylo": -6, "tri": 3, "belltree": -8, "marktree": -8, "timp": -3.5, "bd": 4, "heart": -17, "crash": 14, "tam": 0, "susp": -6,
       "snare": -2, "sleigh": 3, "wood": 5, "slide": -26, "pzl": -5, "pzh": -8, "pzv": 0}


def level_db(v):
    """Score level 0-1 to dB. Flatter than the scratch: real players at p are not 25 dB below f."""
    return 30 * (np.asarray(v, float) - 1)


class Player:
    """One track. Remembers what it just played."""

    def __init__(self, score, track, seed=0):
        self.s, self.tr = score, track
        self.rng = np.random.default_rng([sum(map(ord, track)), seed])
        self.last = []          # files used recently
        self.prev = {}          # voice (rank in the chord) -> pitch before

    def curve(self, q, tt):
        """dB inside the note, relative to its written level: the dynamic line, plus a little life."""
        lv = np.array([self.s.level(self.tr, q.time + min(max(x, 0), q.dur)) for x in tt])
        base = self.s.level(self.tr, q.time)
        rel = level_db(lv) - level_db(base)
        if q.dur > .9:                    # long notes grow a little and give way again
            z = np.clip(tt / q.dur, 0, 1); rel = rel + 1.6 * np.sin(np.pi * z ** .8) - .6
        return rel

    def desk(self, group, q, d, k, cfg, slur, frm):
        """One desk: (start sample, sound) for a sustained note."""
        rng, stac = self.rng, False
        det = (rng.normal(0, cfg["det"] * .5) + (k - (cfg["desks"] - 1) / 2) * cfg["det"] * .55) if cfg["desks"] > 1 else rng.normal(0, cfg["det"])
        lag = abs(rng.normal(0, cfg["lag"])) / 1000 if cfg["desks"] > 1 else rng.normal(0, .003)
        ls = len({r["layer"] for r in index()[group]})
        top = d * (ls - 1); lo = int(np.floor(np.clip(top, 0, ls - 1 - 1e-6))) if ls > 1 else 0
        w = float(np.clip((top - lo - .25) / .5, 0, 1)) if ls > 1 else 0.
        out, begin = None, None
        for lay, g in ((lo, np.cos(w * np.pi / 2)), (lo + 1, np.sin(w * np.pi / 2))):
            if g < .05:
                continue
            lim = 3.0
            r = choose(group, q.pitch, lay, rng, self.last, lim, .9 if cfg["desks"] > 1 else 0, k)
            self.last = (self.last + [r["file"]])[-max(3, cfg["desks"]):]
            att = (.045 + .11 * (1 - d) ** 1.3) if self.tr in STRINGS or self.tr == "choir" else (.022 + .04 * (1 - d))
            if q.sync:
                att *= .55
            rise = max(.0, r["half"] - r["on"])
            if slur:
                into, att = r["half"] + rng.uniform(.06, .22), .07 if self.tr in STRINGS else .035
                lead = att * .8
            else:                          # the natural start if it is quick, otherwise the end of the slow swell
                into = max(r["on"] - .004, r["half"] - att * 1.3) if rise > att * 1.3 else max(0, r["on"] - .004)
                lead = min(att, rise + .01) * .75 if rise <= att * 1.3 else att * .8
            rel = {"vln1": .28, "vln2": .28, "vla": .3, "vc": .34, "db": .4, "svln": .3, "svc": .36, "choir": .5}.get(self.tr, .16)
            n = int((q.dur + lead + rel) * SR)
            t = np.arange(n) / SR
            drift = np.interp(t, np.linspace(0, q.dur + 1, 6), rng.normal(0, 2.2 if cfg["desks"] > 1 else 1.4, 6))
            c = (q.pitch - r["midi"]) * 100 - cents(r) + det + drift
            if slur and frm is not None and 0 < abs(frm - q.pitch) <= 5 and self.tr in STRINGS:      # slide from the old note, last 40 % of the way only
                c = c + (frm - q.pitch) * 40 * np.clip(1 - t / (.055 + .02 * rng.random()), 0, 1) ** 2
            if q.art == "sour":            # the note goes off: every desk sags, and not by the same amount
                c = c - (25 + 30 * k + 25 * rng.random()) * np.clip((t - .06) / .5, 0, 1) ** 1.3
            if self.tr == "svc":           # the solo cello was recorded nearly straight; give it a warm vibrato that arrives late
                c = c + np.clip((t - .18) / .35, 0, 1) * 13 * np.sin(2 * np.pi * (5.3 + .25 * np.sin(1.7 * t)) * t + rng.uniform(0, 6))
            avail = r["end"] - into - .05
            y = read(r["file"], into, 2 ** (c / 1200)) * 10 ** ((REF - r["db"]) / 20) * g
            if avail < n / SR:             # a short recording: carry on from an earlier place, cross-faded
                y = self._extend(y, r, into, 2 ** (c / 1200), n, avail, 10 ** ((REF - r["db"]) / 20) * g)
            y = body(y, q.pitch - r["midi"])
            y *= ramp(n, att * SR) * release(n, (q.dur + lead - (.02 if self.tr in STRINGS else .0)) * SR, rel * SR)
            if out is None:
                out, begin = y, lead
            else:
                m = min(out.shape[1], y.shape[1]); out = out[:, :m] + y[:, :m]
        return (lag - (begin or 0), out) if out is not None else None

    def _extend(self, y, r, into, ratio, n, avail, g):
        x, sr = load(r["file"]); f = int(.12 * SR); a = int(max(.3, avail - .15) * SR); back = into + .25
        while a < n:
            z = read(r["file"], back, ratio[a:]) * g if a + f < n else None
            if z is None:
                break
            w = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
            y[:, a:a + f] = y[:, a:a + f] * np.sqrt(1 - w) + z[:, :f] * np.sqrt(w); y[:, a + f:] = z[:, f:]
            a += int(max(.3, avail - .4) * SR)
        return y

    def hit(self, group, q, d, gain=0., hold=None, rel=.25, det=2.0, limit=3.0, lay=None, pitch=None, spread=.4):
        """Struck and plucked things and short notes: the whole recording, damped after hold seconds if given."""
        rng = self.rng; p = q.pitch if pitch is None else pitch
        ls = len({r["layer"] for r in index()[group]}); lay = int(round(d * (ls - 1) + rng.normal(0, .12))) if lay is None else lay
        self.side = getattr(self, "side", 0) + 1; r = choose(group, p, int(np.clip(lay, 0, ls - 1)), rng, self.last, limit, spread, self.side)
        self.last = (self.last + [r["file"]])[-4:]
        ratio = 2 ** (((p - r["midi"]) * 100 - cents(r) + rng.normal(0, det)) / 1200)
        into = max(0., r["on"] - .002); ln = (r["dur"] - into) / ratio
        if hold is not None:
            ln = min(ln, hold + rel)
        n = int(ln * SR)
        y = read(r["file"], into, np.full(n, ratio)) * 10 ** ((REF - r["db"] + gain) / 20)
        y = body(y, p - r["midi"]); y[:, :48] *= np.linspace(0, 1, 48)
        if hold is not None:
            y *= release(n, hold * SR, rel * SR)
        k = min(n, 1200); y[:, -k:] *= np.linspace(1, 0, k)
        return -(max(0, r["half"] - r["on"]) * .5), y

    def unpitched(self, group, d, gain=0., pick=None, ratio=1.0, hold=None, rel=.4, into=None):
        rng = self.rng; rs = index()[group]
        if pick:
            rs = [r for r in rs if any(w in Path(r["file"]).stem for w in pick)]
        rs = [r for r in rs if r["file"] not in self.last[-1:]] or rs
        r = rs[int(rng.integers(len(rs)))]; self.last = (self.last + [r["file"]])[-4:]
        ratio = ratio * 2 ** (rng.normal(0, 6) / 1200); st = max(0., r["on"] - .002) if into is None else into
        ln = (r["dur"] - st) / ratio if hold is None else min((r["dur"] - st) / ratio, hold + rel); n = int(ln * SR)
        y = read(r["file"], st, np.full(n, ratio)) * 10 ** ((REF - r["db"] + gain) / 20)
        y[:, :32] *= np.linspace(0, 1, 32)
        if hold is not None:
            y *= release(n, hold * SR, rel * SR)
        k = min(n, 2400); y[:, -k:] *= np.linspace(1, 0, k)
        return 0., y, r

    # -------------------------------------------------------------- one note, all desks -> list of (seconds from the written time, sound)
    def play(self, q, rank, accent):
        tr, d, rng = self.tr, float(np.clip(q.vel, .03, 1)), self.rng
        cfg = SEC.get(tr); out = []
        gain = level_db(q.vel) + accent
        if cfg and q.art not in ("stac", "spic", "pizz", "marc", "hit"):
            g = cfg["g"]
            group = g + "_trem" if q.art == "trem" and g in ("vln", "vla", "vc") else "hn_mute" if q.art == "stopped" else g if g == "voice_a" else g + "_sus"
            frm = self.prev.get(rank); slur = q.slur and frm is not None
            desks = [(group, k) for k in range(cfg["desks"])]
            high = max(r["midi"] for r in index()[group])
            if group == "tpt_sus" and d > .75 and tr != "flg":
                desks[-1] = ("tpt_loud", 1)
            if g == "vln":                 # the section's samples stop at D6. Above, and as a silk edge below, solo violins form a section
                if q.pitch > high + 3:
                    desks = [("svln_sus", k) for k in range(5)]
                elif q.art == "sus" and q.pitch > 62:
                    desks += [("svln_sus", 4 + k) for k in range(cfg["solo"])]
            nd = len(desks)
            for gr, k in desks:
                c2 = {**cfg, "desks": max(cfg["desks"], nd)}
                at, y = self.desk(gr, q, d, k, c2, slur, frm)
                if q.art == "trem" and gr == "svln_sus":        # high tremolo: many small bows, never together
                    t = np.arange(y.shape[1]) / SR; f = 11 + rng.normal(0, .8)
                    y = y * (.55 + .45 * np.abs(np.sin(np.pi * (f * t + .25 * np.sin(4 * t + k) + rng.random())))).astype(np.float32)
                y = tilt(y, -9 * (1 - d) ** 1.4 + (1.5 if d > .9 else 0))
                if tr == "flg":                # a wide mouthpiece and a big bell: the trumpet without its edge
                    y = tilt(y, -7, 1300)
                w = (k - (nd - 1) / 2) / max(1, nd - 1) if nd > 1 else 0
                out.append((at, self.spread(y, w), gain - 10 * np.log10(nd) + (-5 if gr == "svln_sus" and g == "vln" and q.pitch <= high + 3 else 0)))
            self.prev[rank] = q.pitch
        elif cfg:
            g = cfg["g"]
            sh = {"vln": "vln_spic", "vla": "vla_spic", "vc": "vc_spic", "db": "db_spic", "svln": "vln_spic", "svc": "vc_spic"}.get(g, g + "_stac")
            if q.art == "pizz":
                sh = {"vln": "vln_pizz", "vla": "vla_pizz", "vc": "vc_pizz", "db": "db_pizz"}[g]
            nd = {"vln": 3, "vla": 2, "vc": 2, "db": 2, "hn": 2, "tpt": 2, "tbn": 2}.get(g, 1)
            for k in range(nd):
                p = q.pitch
                r = self.hit(sh, q, min(1, d + (.2 if q.art == "marc" else 0)), hold=max(q.dur, .09) + .05, rel=.35 if q.art != "pizz" else .9, det=cfg["det"], pitch=p)
                at, y = r; out.append((at + abs(rng.normal(0, cfg["lag"] * .5)) / 1000, self.spread(tilt(y, -6 * (1 - d) ** 1.4), (k - (nd - 1) / 2) / max(1, nd - 1)), gain - 10 * np.log10(nd) + (4.5 if q.art == "spic" else 2)))
        else:
            out = self.special(q, d, gain)
        return out

    def spread(self, y, w):
        """Desks sit side by side inside their section."""
        a = (np.clip(w, -1, 1) * .8 + 1) * np.pi / 4
        return np.stack([y[0] * np.cos(a), y[1] * np.sin(a)]) * np.float32(1.414)

    def special(self, q, d, gain):
        tr, rng = self.tr, self.rng
        H = lambda *a, **k: self.hit(*a, **k)                    # noqa: E731
        if tr in ("pzl", "pzh", "pzv"):
            groups = {"pzl": [("db_pizz", 0, 0), ("vc_pizz", 12 if q.pitch < 36 else 0, -3)], "pzh": [("vla_pizz", 0, 0), ("vln_pizz", 0, -2)], "pzv": [("vln_pizz", 0, 0), ("vln_pizz", 0, 0)]}[tr]
            out = []
            for g, up, dg in groups:
                lo, hi = min(r["midi"] for r in index()[g]), max(r["midi"] for r in index()[g])
                p = q.pitch + up
                if p < lo - 3 or p > hi + 3:
                    if p > hi + 3 and g == "vln_pizz":           # above the section: harp harmonics do it better than a squeezed sample
                        r = H("harp", q, d, hold=.5, rel=.6)
                        out.append((r[0], r[1], gain - 1))
                    continue
                r = H(g, q, d, pitch=p, hold=.9, rel=.8)
                if r:
                    out.append((r[0] + abs(rng.normal(0, .007)), self.spread(r[1], rng.uniform(-.5, .5)), gain + dg))
            return out
        if tr == "harp":
            if q.art == "harm":            # harmonic: the string an octave below, touched in the middle -> pure and soft
                r = H("vibes", q, .3, hold=max(1.2, q.dur), rel=1.2) if q.pitch >= 53 else H("harp", q, .2)
                h = H("harp", q, .1)
                return [(r[0], tilt(r[1], -8, 1500), gain - 5), (h[0], tilt(h[1], -10, 1200), gain - 3)]
            r = H("harp", q, d, hold=max(q.dur, .8) + .5, rel=1.6)
            return [(r[0], self.spread(tilt(r[1], -5 * (1 - d)), np.clip((q.pitch - 62) / 45, -.6, .6)), gain)]
        if tr in ("glass", "mbox", "lampbell"):
            return self.glass(q, d, gain)
        if tr == "glock":
            r = H("glock", q, d, limit=4); return [(r[0], tilt(r[1], -3), gain)]
        if tr == "xylo":
            r = H("xylo", q, d, limit=4); return [(r[0], r[1], gain)]
        if tr == "tubb":
            r = H("tubb", q, d, limit=4); return [(r[0], r[1], gain)]
        if tr == "timp":
            if q.art == "roll":
                r = H("timp_roll", q, d, hold=q.dur, rel=.9, limit=4); y = r[1]
                lv = self.curve(q, np.linspace(0, y.shape[1] / SR, 60)); y = y * 10 ** (np.interp(np.arange(y.shape[1]), np.linspace(0, y.shape[1], 60), lv) / 20).astype(np.float32)
                return [(0, y, gain + 1)]
            r = H("timp", q, d, limit=5, lay=1 if d > .5 else 0)
            return [(r[0], tilt(r[1], -4 * (1 - d)), gain)]
        if tr in ("bd", "heart"):
            if tr == "heart":
                a = self.unpitched("bd", d, pick=["pp", "mp"], ratio=.9, hold=.16, rel=.35); y = signal.sosfilt(signal.butter(2, 110, "low", fs=SR, output="sos"), a[1]).astype(np.float32)
                return [(0, y * ramp(y.shape[1], .035 * SR), gain)]          # felt, not struck
            a = self.unpitched("bd", d, pick=["_f", "_ff"] if d > .6 else ["mp", "mf"]); return [(0, a[1], gain)]
        if tr == "crash":
            a = self.unpitched("crash", d, pick=["crash1_ff"] if d > .7 else ["mf"]); out = [(0, a[1], gain)]     # cymbal 1 blooms for ten seconds, cymbal 2 only gives the bite
            if d > .9:
                b = self.unpitched("crash", d, pick=["fff"]); out.append((0, b[1], gain - 4))
            return out
        if tr == "tam":
            a = self.unpitched("gong", d); return [(0, a[1], gain)]
        if tr == "susp":                   # a real crescendo roll, laid so that its top falls on the end of the note
            rs = [r for r in index()["susp"] if "cresc" in r["file"]]; r = min(rs, key=lambda r: abs(self.peak(r) - q.dur - .3)); pk = self.peak(r); st = max(0., pk - q.dur); n = int(min(r["dur"] - st, q.dur + 3.5) * SR)
            y = read(r["file"], st, np.ones(n)); y = y * 10 ** ((REF + 4) / 20) / (np.sqrt((y[:, int(max(0, q.dur - .3) * SR):int(q.dur * SR)] ** 2).mean()) + 1e-6) * .7; y *= ramp(n, min(.5, q.dur / 3) * SR)
            return [(0, y.astype(np.float32), gain - 3)]
        if tr == "tri":
            a = self.unpitched("tri", d, pick=["Triangle3_Hit", "Triangle1_Hit_v2"] if q.dur < 2 else ["Triangle1_Hit"], hold=max(.3, q.dur * .9) if q.dur < 1 else None); return [(0, a[1], gain)]
        if tr == "belltree":
            a = self.unpitched("marktree", d, pick=["asc"] if q.art == "up" else ["desc"], hold=q.dur + .6, rel=1.8); return [(0, a[1], gain + 3)]
        if tr == "snare":
            if q.art == "roll":
                a = self.unpitched("snare", d, pick=["rollSN"], hold=q.dur, rel=.12); y = a[1]; lv = self.curve(q, np.linspace(0, y.shape[1] / SR, 40)); y = y * 10 ** (np.interp(np.arange(y.shape[1]), np.linspace(0, y.shape[1], 40), lv) / 20).astype(np.float32); return [(0, y, gain)]
            a = self.unpitched("snare", d, pick=["HitSN_v3", "HitSN_v5"] if d < .5 else ["HitSN_v6", "HitSN_v7"]); return [(0, a[1], gain)]
        if tr == "sleigh":
            a = self.unpitched("sleigh2", d, pick=["hit_1", "hit_2", "hit_3", "quiet"] if d < .6 else ["hit"], hold=.22, rel=.3, ratio=rng.uniform(.97, 1.03)); return [(0, a[1], gain)]
        if tr == "wood":
            a = self.unpitched("wood", d, pick=["_mp", "_pp", "vl1"] if d < .5 else ["_f", "vl2"], ratio=1.0); return [(0, a[1], gain)]
        if tr == "slide":
            import synth
            return [(0, synth.voice(q, d), gain + 2)]
        raise KeyError(tr)

    def peak(self, r):
        x, sr = load(r["file"]); w = int(.1 * sr); e = np.convolve((x ** 2).mean(0), np.ones(w) / w, "same")[::200]
        return float(np.argmax(e) * 200 / sr)

    def glass(self, q, d, gain):
        """The celesta of this film: glockenspiel for the spark, vibraphone or chimes for the body, one octave rule each, and a breath of wine glass on long notes."""
        out, p = [], q.pitch; H = self.hit
        if q.sync and p >= 96:
            gain = gain + 7                # the tings the story waits for
        mb = self.tr == "mbox"
        if 76 <= p <= 111:
            r = H("glock", q, d * .5, limit=4); out.append((r[0], tilt(r[1], -7 if not mb else -3, 5000), gain - (4 if not mb else 0)))
        if 70 <= p <= 99:
            r = H("chime", q, d, limit=3.4); out.append((r[0], r[1], gain - (1 if not mb else 9)))
        if p <= 91:
            r = H("vibes", q, d * .7, limit=3); out.append((r[0], tilt(r[1], -3), gain - (2.5 if not mb else 6)))
        if p > 99:                       # the highest: triangle-like spark with its lower octave
            r = H("chime", q, d, pitch=p - 12, limit=3.4); out.append((r[0], r[1], gain - 8))
        if self.tr == "lampbell":
            r = H("vibes", q, .8, pitch=p - 12 if p - 12 >= 53 else p); out.append((r[0], r[1], gain - 4))
        return [(a, self.spread(y, self.rng.uniform(-.35, .35)), g) for a, y, g in out]


# ------------------------------------------------------------------ a track
def phrase_accent(q, rng):
    """The waltz inside the hand: one leans, two and three float; and nobody plays two notes alike."""
    b = (q.time / BEAT) % 3
    a = .9 if b < .02 or b > 2.98 else -.5 if abs(b - 1) < .06 else -.2 if abs(b - 2) < .06 else -.9
    return a + rng.normal(0, .7)


HUM = {"harp": .004, "glass": .004, "timp": .004, "sleigh": .008, "glock": .004, "xylo": .003, "snare": .004, "tubb": .004, "wood": .005}


def render_track(score, track, t0=0.0, t1=140.0, seed=0, first=None, until=None):
    """(2, n) from t0 to t1 seconds: the players at their desks, no hall, balance not yet applied. Only notes that start in first..until are played."""
    P = Player(score, track, seed); n = int(round((t1 - t0) * SR)); out = np.zeros((2, n), np.float32)
    first, until = t0 if first is None else first, t1 if until is None else until
    notes = [q for q in score.notes if q.track == track and first - .01 <= q.time < until - .01]
    groups = {}
    for q in notes:
        groups.setdefault(round(q.time, 4), []).append(q)
    late = 0.0
    for tm in sorted(groups):
        chord = sorted(groups[tm], key=lambda q: -q.pitch)
        late = .5 * late + P.rng.normal(0, HUM.get(track, .006))                # timing wanders, it does not jitter
        for rank, q in enumerate(chord):
            t = q.time + (0 if q.sync else float(np.clip(late, -.018, .018)) + P.rng.normal(0, .002))
            b = (q.time / BEAT) % 3
            if not q.sync and abs(b - 1) < .02:
                t -= .010
            acc = phrase_accent(q, P.rng)
            for at, y, g in P.play(q, rank, acc):
                if SEC.get(track) and q.art not in ("stac", "spic", "pizz", "marc", "hit"):
                    m = y.shape[1]; pt = np.linspace(0, m / SR, 40); y = y * 10 ** (np.interp(np.arange(m) / SR, pt, P.curve(q, pt + at)) / 20).astype(np.float32)
                a = int(round((t + at - t0) * SR)); y = y * np.float32(10 ** (g / 20))
                if a < 0:
                    if t0 == 0 and a > -int(.2 * SR):                          # the film starts inside a sound: enter with a tiny ramp
                        y = y[:, -a:]; y = y.copy(); y[:, :96] *= np.linspace(0, 1, 96, dtype=np.float32); a = 0
                    else:
                        continue
                m = min(y.shape[1], n - a)
                if m > 0:
                    out[:, a:a + m] += y[:, :m]
    return out


# ------------------------------------------------------------------ the hall
def seat_gains(track):
    """Distance decides the balance between direct sound, reflections and tail."""
    x, y, w = SEAT[track]; d = np.hypot(x, y + 6) / 10
    return 1 / d ** .55, .55 * d ** .1, .30 * d ** .45


def place(dry, track):
    """Direct sound at its seat: panned by level and by time between the ears, as wide as the group is."""
    x, y, w = SEAT[track]; m, s = (dry[0] + dry[1]) / 2, (dry[0] - dry[1]) / 2 * min(1.2, w + .1)
    p = np.clip(x / 10, -1, 1); a = (p * .72 + 1) * np.pi / 4; l, r = np.cos(a) * 1.414, np.sin(a) * 1.414
    k = int(round(abs(p) * .00032 * SR)); L, R = m * l + s, m * r - s
    if k:
        if p > 0:
            L = np.concatenate([np.zeros(k, np.float32), L[:-k]])
        else:
            R = np.concatenate([np.zeros(k, np.float32), R[:-k]])
    far = np.hypot(x, y + 6)
    out = np.stack([L, R])
    if far > 14:                           # air and heads between us and the back row
        out = signal.sosfilt(signal.butter(1, 13000 * 14 / far, "low", fs=SR, output="sos"), out, axis=1)
    return out.astype(np.float32)


@lru_cache(64)
def _early(track):
    return hall.early(SEAT[track][:2], seed=3 + sum(map(ord, track)) % 50)


def hall_track(dry, track, gain=0.):
    """-> (direct + early, send to the common tail)."""
    g = np.float32(10 ** ((BAL[track] + gain) / 20)); dg, eg, tg = seat_gains(track)
    d = place(dry, track) * g
    e = hall.convolve(d, _early(track))
    return d * np.float32(dg) + e * np.float32(eg), (d * .8 + e * .6) * np.float32(tg)


@lru_cache(2)
def tail_ir(seconds=3.2, scale=1.08):
    """The late hall: 24 ms after the direct sound, a little darker than the strings."""
    ir = hall.tail(seconds, scale=scale); ir = np.concatenate([np.zeros((2, int(.024 * SR)), np.float32), ir], 1)
    return signal.sosfilt(signal.butter(1, 130, "high", fs=SR, output="sos"), ir, axis=1).astype(np.float32)
