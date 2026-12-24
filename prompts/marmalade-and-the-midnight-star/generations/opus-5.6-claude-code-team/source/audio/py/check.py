"""Does a sound file keep the contract?   python check.py ../scratch/scratch.wav
Length, loudness, peak; the tune note by note (in the note data and heard in the file); accents within one frame; the cut on f1201; the silences."""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

import measure
import score
from tempo import BEAT, SR, SYNC, f2t, t

# Marmalade's Waltz as the contract writes it: (beat inside the eight bars, note, beats)
TUNE = [(0, "A4", 1), (1, "D5", 1), (2, "F#5", 1), (3, "A5", 2), (5, "G5", 1), (6, "F#5", 1), (7, "E5", 1), (8, "D5", 1), (9, "E5", 3), (12, "B4", 1), (13, "E5", 1), (14, "G5", 1), (15, "B5", 2), (17, "A5", 1),
        (18, "F#5", 1), (19, "G5", 1), (20, "E5", 1), (21, "D5", 3)]
# where the film quotes it: track, first film bar, tune bars, semitones up, minor
QUOTES = [("vln1", 3, (1, 6), 12, 0), ("glass", 9, (7, 8), 12, 0), ("pzv", 14, (1, 2), 12, 0), ("mbox", 28, (1, 2), 12, 1), ("vln1", 39, (1, 4), 14, 0), ("svln", 47, (1, 2), 12, 0), ("vln1", 49, (3, 4), 12, 0), ("vln1", 51, (7, 8), 12, 0), ("vln1", 53, (1, 2), 14, 0),
          ("svln", 59, (1, 2), 0, 0), ("vln1", 68, (7, 8), 0, 0)]
NAMES = "C C# D D# E F F# G G# A A# B".split()


def name(p):
    return NAMES[p % 12] + str(p // 12 - 1)


def salience(x, a, b, p):
    """Rank of pitch p among its neighbours (+-6 semitones) by the summed energy of its first harmonics. 1 = the strongest."""
    seg = x[:, int(a * SR):int(b * SR)].mean(0); seg = seg * np.hanning(len(seg)); n = 1 << 17
    S = np.abs(np.fft.rfft(seg, n)); f = np.fft.rfftfreq(n, 1 / SR)
    def s(q):
        v = 0
        for h, w in ((1, 1), (2, .5), (3, .3)):
            c = 440 * 2 ** ((q - 69) / 12) * h; k = (f > c * 2 ** (-.4 / 12)) & (f < c * 2 ** (.4 / 12)); v += w * S[k].max()
        return v
    v = {q: s(q) for q in range(p - 6, p + 7)}
    return 1 + sum(u > v[p] for u in v.values()), v


def tune(x=None, bars=(1, 70)):
    sc, bad, ranks = score.build(), [], []
    for tr, bar, (b0, b1), up, minor in QUOTES:
        if not bars[0] <= bar <= bars[1]:
            continue
        got = []
        for beat, nm, d in TUNE:
            if not (b0 - 1) * 3 <= beat < b1 * 3:
                continue
            tm = t(bar, 1 + beat - (b0 - 1) * 3); p = score.midi(nm) + up - (1 if minor and nm[0] == "F" else 0)
            on = [q for q in sc.notes if q.track == tr and abs(q.time - tm) < .01]
            top = max((q.pitch for q in on), default=None)
            ok = any(q.pitch == p for q in on)
            if not ok:
                bad.append(f"{tr} bar {bar} beat {beat}: wanted {name(p)}, has {name(top) if top else 'nothing'}")
            if x is not None:
                r, _ = salience(x, tm + .06, tm + min(d, 1.5) * BEAT - .03, p); ranks.append(r); got.append(f"{name(p)}{'' if r <= 2 else f'(rank {r})'}")
        print(f"  bars {bar}-{bar + b1 - b0} {tr:5s} tune bars {b0}-{b1}:", " ".join(got))
    print("  note data:", "every note as in the contract" if not bad else bad)
    if ranks:
        print(f"  heard in the file: {sum(r == 1 for r in ranks)} of {len(ranks)} are the strongest pitch within a tritone, {sum(r <= 3 for r in ranks)} among the three strongest")
    return bad


def cut(x):
    c = f2t(1201); L = measure.level
    v = [L(x, c - .3, c), L(x, c + .05, c + .15), L(x, c + .15, c + .35), L(x, c + .5, c + 1.0)]
    print(f"  f1201: {v[0]:.1f} dBFS before; {v[1] - v[0]:+.1f} dB after 0.1 s, {v[2] - v[0]:+.1f} dB after 0.25 s, {v[3] - v[0]:+.1f} dB after 0.75 s")
    a, b = f2t(2161) + .35, t(46, 2) - .02
    print(f"  after the landing f2161 the level falls to {L(x, b - .1, b) - L(x, f2t(2161), f2t(2161) + .15):+.1f} dB before the triangle;  sneeze: {L(x, f2t(553) + .05, f2t(561) - .02):.1f} dBFS before, {L(x, f2t(561), f2t(561) + .1):.1f} on it")


def shape(x):
    """The long line: one top, its approach, the slide, the silence, the waltz that grows, the second crest."""
    L = lambda a, b: measure.level(x, a, b); W = lambda a, b: (lambda m, s: 10 * np.log10((s ** 2).mean() / (m ** 2).mean()))((x[0] + x[1])[int(a * SR):int(b * SR)], (x[0] - x[1])[int(a * SR):int(b * SR)])          # noqa: E731
    top = lambda f, d, w=.05: max(L(f2t(f) + a, f2t(f) + a + w) for a in np.arange(0, d, .01))                    # noqa: E731
    low = lambda a, b, w=.03: min(L(q, q + w) for q in np.arange(a, b - w, .005))                    # noqa: E731
    tt, p = measure.blocks(x, .4, .02); mom = lambda a, b: float(measure.db(p[(tt >= a + .2) & (tt <= b - .2)].max())); mean = lambda b0, b1: float(measure.db(p[(tt >= t(b0) + .1) & (tt <= t(b1 + 1) - .1)].mean()))          # noqa: E731
    h1, h2, ig, op = top(1801, .25), top(1817, .1), top(1825, .3), top(97, .3)
    print(f"  loudest 50 ms, dBFS: heart f1801 {h1:.1f}, f1817 {h2:.1f}, silence before f1825 {low(f2t(1820), f2t(1825) - .01):.1f}, ignition f1825 {ig:.1f} ({ig - h2:+.1f} over the heart), f97 {op:.1f} ({ig - op:+.1f})")
    m, i = max((float(measure.db(v)), k) for k, v in enumerate(p)); print(f"  loudest 0.4 s of the film: {m:.1f} LUFS at {tt[i]:.2f} s (f{tt[i] * 24 + 1:.0f});  first 2 s of f97 {mom(4, 6):.1f}, of f1825 {mom(76, 78):.1f};  side/mid {W(4, 6):+.1f} and {W(76, 78):+.1f} dB")
    print("  means, LUFS: " + ", ".join(f"{n} {mean(a, b):.1f}" for n, a, b in (("f97", 3, 4), ("flight", 5, 8), ("hymn", 22, 24), ("ignition", 39, 42), ("slide", 43, 45), ("waltz", 47, 48), ("..", 49, 50), ("..", 51, 52), ("sleigh", 53, 54), ("..", 55, 56), ("end", 68, 69))))
    print("  bars 39-56: " + " ".join(f"{b}:{mean(b, b):.1f}" for b in range(39, 57)))
    print(f"  snow f2161: quietest {low(f2t(2166), f2t(2177) - .01):.1f} dBFS;  cut f1201: 20 ms before {L(50 - .02, 50):.1f}, 20 ms after {L(50.005, 50.025):.1f}, wind and hall 0.3 s later {L(50.3, 50.5):.1f}")
    print(f"  dark act f1205 to f1400: loudest 0.4 s {mom(f2t(1205), f2t(1400)):.1f} LUFS")
    print("  room before the bangs: " + ", ".join(f"f{f} {L(f2t(f) - .4, f2t(f) - .25):.1f} -> {low(f2t(f) - .15, f2t(f)):.1f} -> {top(f, .15):.1f}" for f in (1137, 2545, 2593, 2641)))


ACCENTS = {**SYNC, 641: "lamp D", 689: "lamp F#", 737: "lamp A", 785: "lamp D", 1137: "sour note", 1409: "idea", 1585: "slip", 1601: "catch", 1801: "heartbeat", 2177: "triangle", 2545: "firework", 2593: "firework", 2641: "firework"}


def attack(y, f):
    """First moment within two frames of f where new tone arrives half as fast as at the strongest place (log spectrum, 21 ms windows, 5 ms steps): a hit counts from its beginning, not from its loudest crackle."""
    a = int((f2t(f) - .125) * SR); y = y.mean(0)[a:a + int(.23 * SR)]; S = np.array([np.abs(np.fft.rfft(y[i:i + 1024] * np.hanning(1024))) for i in range(0, len(y) - 1024, 240)]); F = np.maximum(0, np.diff(np.log1p(200 * S / 1024), axis=0)).sum(1)
    at = (np.arange(len(F)) * 240 + 240 + 512) / SR - .125; F[np.abs(at) > .085] = 0; i = int(np.argmax(F >= .5 * F.max())); return at[i] * 24


def stems(f):
    """A second opinion where steps and voices of the crowd lie over the beat: the attack in music and effects by themselves."""
    d = Path(__file__).resolve().parent.parent / "final"; rd = lambda n: sf.read(d / f"{n}.wav", stop=int(140 * SR), dtype="float32", always_2d=True)[0].T          # noqa: E731
    return "; by themselves: " + ", ".join(f"{n} {attack(rd(n), f):+.2f}" for n in ("music", "fx"))


def accents(x):
    for f, what in sorted(ACCENTS.items()):
        if f == 1201 or f2t(f) > x.shape[1] / SR - .2:
            continue
        off, st = measure.onset_near(x, f, .09); c = f2t(f); step = measure.level(x, c, c + .12) - measure.level(x, c - .12, c - .005)
        print(f"  f{f:<5d}{what:22s} onset {off:+.2f} frames, flux {st:5.1f} x median, step {step:+5.1f} dB {'' if abs(off) <= 1 else '  <-- LATE/EARLY' + stems(f)}")


if __name__ == "__main__":
    p = Path(sys.argv[1]); x, sr = sf.read(p, dtype="float32", always_2d=True); x = x.T
    print(p.name, sr, "Hz", sf.info(p).subtype, f"{x.shape[1] / sr:.4f} s, {x.shape[1]} samples; {measure.integrated(x):.2f} LUFS, {measure.true_peak(x):.2f} dBTP")
    print("tune"); tune(x); print("accents"); accents(x); print("silence"); cut(x); print("shape"); shape(x) if x.shape[1] > 139 * SR else 0
