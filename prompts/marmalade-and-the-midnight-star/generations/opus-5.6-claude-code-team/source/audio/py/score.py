"""The score of "Marmalade and the Midnight Star" as data. One source for the scratch synth and for the sampler.

build() -> Score with .notes (list of Note, sorted by time) and .dyn (track -> dynamic curve, 0-1).
A line is written as "A4:1 D5:1 F#5:1", pitch:beats, chords "D4+F#4+A4:3", rests "R:1", flags after the length:
    .  short    >  accent    -  detached (breath after it)    '  very soft
Nothing here knows how a note is made; tracks and articulations are names.

Long-range plan
    1-10   Marmalade's Waltz once through in D (figure in bars 1-2 is the tune taken apart)
    11-13  bassoon comedy on the same notes
    14-17  short form of the tune (bars 1 2 7 8), closed; the four lamps ring D F# A D on top of it
    18-21  second tune in G, ends open on D7
    22-24  the tune's second half as a hymn: bar 8, the home note, never comes. Its last note goes sour instead
    25-27  falling line, cut on f1201, wind
    28-30  the tune in D minor, one note at a time; cello turns F into F# at the idea
    31-35  roots climb D E F# (G#) A B: one long scale that needs an E
    36-38  a thin B and its fifth. Heartbeat
    39-42  that E: the tune at full power, E major
    43-46  downhill: E, D, C, off the end, snow
    47-52  great waltz in D, from two players (solo violin, tuba) to everybody in six bars: the tune and "We Wish You a Merry Christmas" fit on the same chords (D G E7 A | Bm Em A7 | D)
    53-56  E major again, bars 1 2 5 6 of the tune; ends on A, which is the way home to D
    57-62  "Silent Night" (first four bars and the last line), the tune answers in bars 59-60
    63-67  the opening figure, half as fast; pause; ting
    68-70  the tune's last two bars: now it gets its home note, on the frame where the title is finished
"""
import re
from bisect import bisect_right
from dataclasses import dataclass

from tempo import BEAT, t

PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    m = re.fullmatch(r"([A-G])(##|#|bb|b)?(-?\d)", name)
    if not m:
        raise ValueError(f"note name {name!r}")
    p, acc, o = m.groups()
    return PC[p] + {None: 0, "#": 1, "##": 2, "b": -1, "bb": -2}[acc] + 12 * (int(o) + 1)


@dataclass
class Note:
    track: str
    time: float        # seconds, on the grid (players' timing is added by the renderer)
    dur: float         # seconds
    pitch: int         # midi
    vel: float         # 0-1, already with the dynamic curve at the start of the note
    art: str = "sus"
    sync: bool = False  # True: never humanise the time, a picture beat sits on it
    slur: bool = False  # True: connects to the note before it on the same track (legato)


class Score:
    def __init__(self):
        self.notes = []
        self.curves = {}

    # ---- dynamics
    def dyn(self, tracks, *pts):
        """dyn("vln1 vln2", (1, 1, .2), (3, 1, .9)): (bar, beat, level), straight lines between, and it stays there."""
        for tr in tracks.split():
            c = self.curves.setdefault(tr, [])
            c += [(t(b, q), v) for b, q, v in pts]

    def level(self, track, time):
        c = self.curves.get(track)
        if not c:
            return 0.6
        k = bisect_right([p[0] for p in c], time + 1e-6)
        if k == 0:
            return c[0][1]
        if k == len(c):
            return c[-1][1]
        (t0, a), (t1, b) = c[k - 1], c[k]
        return b if t1 <= t0 else a + (b - a) * (time - t0) / (t1 - t0)

    # ---- notes
    def n(self, tracks, bar, beat, pitches, dur, vel=1.0, art="sus", sync=False, slur=False):
        for tr in tracks.split():
            for p in (pitches.split("+") if isinstance(pitches, str) else [pitches] if isinstance(pitches, int) else pitches):
                self.notes.append(Note(tr, t(bar, beat), dur * BEAT, midi(p) if isinstance(p, str) else p, vel, art, sync, slur))

    def line(self, tracks, bar, text, beat=1.0, art="sus", vel=1.0, oct=0, sync=False, legato=True):
        """Play a melody. "|" is only for the eye, but it is checked: it must fall on a bar line."""
        for tr in tracks.split():
            b = beat
            tied = False
            for tok in text.split():
                if tok == "|":
                    near = 1 + 3 * round((b - 1) / 3)
                    if -0.03 <= near - b <= 0.26:       # a last note may be a little short: a breath
                        b = near
                    else:
                        raise ValueError(f"bar line at beat {b} in {tr} bar {bar}: {text}")
                    continue
                m = re.fullmatch(r"([^:]+):([\d./]+?)([.>'\-]*)", tok)
                if not m:
                    raise ValueError(tok)
                what, d, fl = m.groups()
                d = eval(d) if "/" in d else float(d)
                if what != "R":
                    v = vel * (1.15 if ">" in fl else 1) * (0.7 if "'" in fl else 1)
                    a = "stac" if "." in fl else art
                    ln = d * (0.45 if a == "stac" else 0.82 if "-" in fl else 1.0)
                    for p in what.split("+"):
                        self.notes.append(Note(tr, t(bar, b), ln * BEAT, midi(p) + 12 * oct, v, a, sync, tied and legato and a == "sus" and "+" not in what))
                    tied = "-" not in fl and a == "sus"
                else:
                    tied = False
                b += d

    def arp(self, tracks, bar, pitches, step=0.5, beat=1.0, count=None, ring=1.5, art="pluck", vel=1.0):
        ps = [midi(p) for p in pitches.split()]
        for i in range(count or len(ps)):
            for tr in tracks.split():
                self.notes.append(Note(tr, t(bar, beat + i * step), ring * BEAT, ps[i % len(ps)], vel * (1.08 if i % len(ps) == 0 else 0.94), art))

    def gliss(self, track, bar, beat, lo, hi, dur, scale=(0, 2, 4, 5, 7, 9, 11), root="D", vel=1.0, ring=2.0, sync=False, art="pluck"):
        r = PC[root[0]] + (1 if root.endswith("#") else 0)
        a, b = midi(lo), midi(hi)
        ps = [p for p in range(min(a, b), max(a, b) + 1) if (p - r) % 12 in scale]
        if a > b:
            ps.reverse()
        for i, p in enumerate(ps):
            x = (i / len(ps)) ** 0.88
            self.notes.append(Note(track, t(bar, beat + x * dur), ring * BEAT, p, vel * (0.62 + 0.38 * i / len(ps)), art, sync and i == 0))

    def done(self):
        for c in self.curves.values():
            c.sort(key=lambda p: p[0])
        out = []
        for x in self.notes:
            x.vel = max(0.03, min(1.2 if x.art == "hit" else 1.0, x.vel * self.level(x.track, x.time)))
            out.append(x)
        out.sort(key=lambda q: (q.time, q.track, q.pitch))
        self.notes = out
        return self


# The library has no horn between C4 and D5. So the horns stay at or below Eb4 or at or above B4, and what lies between belongs to "flg" (a third pair: flugelhorns, made of
# darkened trumpets), trombones, violas and clarinets. sampler.py stops with an error if a horn is asked for such a note.


def build():
    s = Score()
    n, line, arp, dyn = s.n, s.line, s.arp, s.dyn

    # =================================================================== 1-2  the snowflake: magic from the first sample
    # The flake turns: the tune's first notes A D F#, taken apart. "glass" is celesta made of glockenspiel and vibraphone.
    dyn("glass", (1, 1, .62), (2, 1, .66), (2, 3.9, .8), (3, 1, .75), (8, 3.9, .75), (9, 1, .62), (10, 1, .5), (11, 1, .5))
    line("glass", 1, "A5:.5 D6:.5 F#6:.5 A6:.5 F#6:.5 E6:.5 | B5:.5 D6:.5 G6:.5 B6:.5 A6:.25 B6:.25 C#7:.25 E7:.25", art="bell", legato=False)
    n("tri", 1, 1, "D7", 3, .35, "hit", sync=True)
    n("belltree", 1, 1, "D7", 2.5, .4, "down", sync=True)
    dyn("harp", (1, 1, .55), (2, 1, .55), (2, 3.9, .85), (3, 1, .9), (4, 3.9, .85), (5, 1, .7), (8, 3.9, .6), (9, 1, .5), (10, 3, .35))
    line("harp", 1, "D4+A4:1 F#5:1 A5:1 | G4+B4:1 E5:1 R:1", art="harm", legato=False)
    s.gliss("harp", 2, 2.4, "A3", "A6", 1.6, root="D", vel=1.0)
    dyn("vln1", (1, 1, .36), (1, 3, .46), (2, 1, .44), (2, 3.9, .9), (3, 1, .95))
    dyn("vln2", (1, 1, .34), (1, 3, .42), (2, 1, .40), (2, 3.9, .88), (3, 1, .92))
    n("vln1", 1, 1, "A6", 3, art="trem"); n("vln2", 1, 1, "D6+F#6", 3, art="trem")
    n("vln1", 2, 1, "B6", 3, art="trem"); n("vln2", 2, 1, "E6+G6", 3, art="trem")
    dyn("vla", (1, 1, .2), (2, 1, .22), (2, 3.9, .88), (3, 1, .88))
    dyn("vc db", (2, 1, .15), (2, 3.9, .9), (3, 1, .95))
    n("vla", 2, 1, "C#5+E5", 3, art="trem"); n("vc", 2, 1, "A2+E3", 3, art="trem"); n("db", 2, 1, "A1", 3)
    dyn("hn", (2, 1.5, .15), (2, 3.9, .85), (3, 1, .9)); dyn("tbn tuba", (2, 2, .2), (2, 3.9, .8), (3, 1, .9))
    n("hn", 2, 1.5, "G3+C#4", 2.5); n("tbn", 2, 1.5, "E4", 2.5, .8); n("tbn", 2, 2, "A2+E3", 2)
    dyn("timp", (2, 2, .12), (2, 3.9, .85), (3, 1, 1.0)); n("timp", 2, 2, "A2", 2, art="roll")
    dyn("susp", (1, 1, 1)); n("susp", 2, 1, "C4", 3, .9, "swell")

    # =================================================================== 3-4  f97: the valley. The biggest "ahh" of act one (f1825 must still top it)
    n("timp", 3, 1, "D3", 1, .85, "hit", sync=True); n("timp", 3, 1, "A2", 1, .7, "hit", sync=True); n("bd", 3, 1, "C2", 2, .55, "hit", sync=True)
    n("crash", 3, 1, "C4", 5, .62, "hit", sync=True)          # no tubular bells and no gong here: they belong to f1825
    line("vln1", 3, "A5:1 D6:1 F#6:1 | A6:2 G6:1", sync=False)
    line("vln2", 3, "A4+D5:1 D5+F#5:1 F#5+A5:1 | A5+F#5:2 G5+E5:1", legato=False)
    dyn("fl picc", (3, 1, .85), (4, 3.9, .8)); dyn("ob cl", (3, 1, .8), (4, 3.9, .75))
    line("fl", 3, "A5:1 D6:1 F#6:1 | A6:2 G6:1"); line("ob cl", 3, "A4:1 D5:1 F#5:1 | A5:2 G5:1")
    line("hn", 3, "A3+D4:3 | A3+D4:2 A3+C#4:1", legato=False); dyn("flg", (3, 1, .85), (4, 3.9, .75)); line("flg", 3, "F#4:1.5 G4:.5 A4:1 | D5:2 C#5:1")
    dyn("tpt", (3, 1, .8), (3, 3, .55), (4, 1, .7), (4, 3.9, .55)); line("tpt", 3, "A4+D5:3- | A4+D5:2 A4+C#5:1", legato=False)
    line("tbn", 3, "D3+A3+F#3:3 | D3+A3+F#3:2 C#3+A3:1", legato=False); line("tuba", 3, "D2:3 | D2:2 C#2:1")
    line("vla", 3, "D4+F#4:3 | D4+F#4:2 E4+G4:1", art="trem", legato=False)
    line("vc", 3, "D3:1 A3:1 D4:1 | F#3:1 D3:1 C#3:1"); line("db", 3, "D2:3 | D2:2 C#2:1")
    arp("harp", 3, "D3 A3 D4 F#4 A4 D5 F#5 A5 F#5 D5 A4 F#4", .25); arp("harp", 4, "D3 A3 D4 F#4 A4 D5 F#5 A5 G5 E5 C#5 A4", .25)
    dyn("glock", (3, 1, .5), (8, 3, .5)); line("glock", 3, "A5:1 D6:1 F#6:1 | A6:2 G6:1", art="bell", legato=False)
    n("timp", 4, 1, "D3", 1, .7, "hit"); n("timp", 4, 3, "A2", 1, .7, "hit")
    dyn("sleigh", (3, 1, .55), (4, 3.9, .5), (5, 1, .55), (8, 3.9, .4))
    for b in range(3, 9):
        for k in range(6):
            n("sleigh", b, 1 + k * .5, "C5", .4, 1.0 if k % 2 == 0 else .6, "hit")

    # =================================================================== 5-8  the flight. The tune runs on, the train runs under it
    dyn("vln1", (4, 3.9, .9), (5, 1, .8), (6, 1, .82), (6, 3.9, .62), (7, 1, .7), (8, 1, .86), (8, 3.9, .6), (9, 1, .32), (10, 1, .22), (10, 1.8, .06))
    dyn("vln2", (4, 3.9, .86), (5, 1, .72), (8, 1, .75), (8, 3.9, .55), (9, 1, .3), (10, 1, .2), (10, 1.8, .06))
    line("vln1", 5, "F#6:1 E6:1 D6:1 | E6:3- | B5:1 E6:1 G6:1 | B6:2 A6:1")
    line("vln2", 5, "F#5:1 E5:1 D5:1 | C#5+E5:3- | B4:1 E5:1 G5:1 | B5:2 A5:1", legato=False)
    dyn("vla", (4, 3.9, .8), (5, 1, .62), (8, 3.9, .5), (9, 1, .28), (10, 1, .2), (10, 1.8, .06)); dyn("vc", (4, 3.9, .85), (5, 1, .72), (8, 3.9, .5), (9, 1, .28), (10, 1, .2), (10, 1.8, .06))
    dyn("db", (4, 3.9, .85), (5, 1, .7), (8, 3.9, .5), (9, 1, .25))
    for b, (r1, r2, x, y) in zip(range(5, 9), [("B2", "F#3", "B3+D4", "D4+F#4"), ("A2", "E3", "A3+C#4", "C#4+G4"), ("E3", "B2", "B3+E4", "E4+G4"), ("G2", "D3", "B3+D4", "D4+G4")]):
        for q in range(3):      # chuff: long short-short, like wheels over a joint
            n("vc", b, 1 + q, r1 if q % 2 == 0 else r2, .4, 1.0, "spic"); n("vc", b, 1.5 + q, r1, .2, .62, "spic"); n("vc", b, 1.75 + q, r1, .2, .72, "spic")
            n("vla", b, 1.5 + q, x if q != 1 else y, .2, .8, "spic"); n("vla", b, 1.75 + q, x if q != 1 else y, .2, .65, "spic")
        n("db", b, 1, r1, .8, 1.0, "pizz", False); s.notes[-1].pitch -= 12
        n("db", b, 3, r2, .8, .8, "pizz"); s.notes[-1].pitch -= 12 if r2 != "B2" else 0
    dyn("hn", (4, 3.9, .8), (5, 1, .68), (6, 1, .6), (7, 1, .55), (8, 1, .72), (8, 3.9, .4))
    line("hn", 5, "B3+D4:3 | A3+C#4:3- | G3+B3:3 | B3+D4:3", legato=False); dyn("flg", (5, 1, .62), (6, 1, .55), (7, 1, .5), (8, 1, .66), (8, 3.9, .4)); line("flg", 5, "D4:2 F#4:1 | G4:3- | E4:2 G4:1 | G4:2 F#4:1")
    dyn("tbn", (5, 1, .5), (6, 3, .4)); line("tbn", 5, "B2+F#3:3- | A2+E3:3-", legato=False)
    dyn("fl picc", (5, 1, .6), (6, 2, .55), (6, 3.9, .8), (7, 1, .6), (8, 1, .65), (8, 3.9, .7)); dyn("cl ob", (5, 1, .55), (8, 3.9, .6), (9, 1, .3))
    line("fl", 6, "R:1 E5:.25 F#5:.25 G5:.25 A5:.25 B5:.25 C#6:.25 D6:.25 E6:.25 | G6:1. E6:.25 F#6:.25 G6:.25 A6:.25 B6:1. | B5:.25 C6:.25 D6:.25 E6:.25 F#6:.25 G6:.25 A6:.25 B6:.25 C#7:.25 D7:.25 C#7:.25 B6:.25")
    line("picc", 6, "R:2 A5:.25 B5:.25 C#6:.25 D6:.25 | E6:.5. R:2.5 | R:1 D6:.25 E6:.25 F#6:.25 G6:.25 A6:.25 B6:.25 A6:.25 G6:.25")
    line("cl", 5, "D5:.25 F#5:.25 B5:.25 F#5:.25 D5:.25 F#5:.25 B5:.25 F#5:.25 D5:.25 F#5:.25 B5:.25 D6:.25 | C#5:.25 E5:.25 G5:.25 A5:.25 C#5:.25 E5:.25 G5:.25 A5:.25 C#6:.25 A5:.25 G5:.25 E5:.25 "
               "| E4:.25 G4:.25 B4:.25 E5:.25 G4:.25 B4:.25 E5:.25 G5:.25 B4:.25 E5:.25 G5:.25 B5:.25 | G4:.25 B4:.25 D5:.25 G5:.25 B4:.25 D5:.25 G5:.25 B5:.25 G5:.25 D5:.25 B4:.25 G4:.25", vel=.8)
    line("glock", 7, "B5:1 E6:1 G6:1 | B6:2 A6:1", art="bell", legato=False)
    n("timp", 5, 1, "B2", 1, .8, "hit"); n("timp", 6, 1, "A2", 1, .7, "hit"); n("timp", 7, 1, "E3", 1, .55, "hit"); n("timp", 8, 1, "G2", 1, .6, "hit")
    dyn("tpt", (8, 1, .4), (8, 2, .55), (8, 3.9, .35)); n("tpt", 8, 1, "B4+D5", 2.6)

    # =================================================================== 9-10  the flake drops back in. One clear ting
    line("glass", 9, "F#5+F#6:1 G5+G6:1 E5+E6:1 | D5+D6:1", art="bell", legato=False)
    n("glass", 10, 2, "D7+D8", 3, .8, "bell", sync=True)          # f449, the smallest sound of the film: everybody else has stopped at f445
    line("vln1", 9, "G5+C#6:3 | F#5+D6:.75", legato=False); line("vln2", 9, "E5+A5:3 | D5+A5:.75", legato=False)
    line("vla", 9, "C#4+G4:3 | D4+F#4:.75", legato=False); line("vc", 9, "A2:3 | D3:.75"); n("db", 9, 1, "A1", 3); n("db", 10, 1, "D2", .75)
    line("harp", 9, "A3:.5 E4:.5 G4:.5 C#5:.5 E5:.5 A5:.5 | D3+A3:.7 R:2", art="pluck", legato=False)
    dyn("bn", (10, 3, .5), (11, 1, .62), (12, 1, .5), (12, 2.5, .75), (13, 1, .6)); n("bn", 10, 3, "F#2", .4, 1, "stac")   # eyes cross

    # =================================================================== 11-13  the tickle. Bassoon plays the tune on tiptoe
    dyn("pzl", (11, 1, .6), (12, 1, .5), (12, 2.4, .8), (13, 1, .6)); dyn("pzh", (11, 1, .5), (12, 1, .4), (12, 2.4, .85), (13, 1, .6))
    line("bn", 11, "A2:.5. G#2:.25. A2:.25. D3:.5. R:.5 F#3:.5. R:.5")
    line("pzl", 11, "D2:1 A2:1 R:1", art="pizz", legato=False); line("pzh", 11, "R:1 F#4+A4:1 F#4+A4:.5 R:.5", art="pizz", legato=False)
    line("bn", 12, "E3:1/6 F3:1/6 F#3:1/6 G3:1/6 G#3:1/6 A3:1/6 A#3:.125 B3:.125 C4:.125 C#4:.125")   # rises with the tickle
    line("pzh", 12, "A4:.25 A#4:.25 B4:.25 C5:.25 C#5:.125 D5:.125 D#5:.125 E5:.125", art="pizz", legato=False)
    dyn("cl", (12, 1, .3), (12, 2.4, .7)); line("cl", 12, "A4:.25 A#4:.25 B4:.25 C5:.25 C#5:.125 D5:.125 D#5:.125 E5:.125")
    dyn("vln2", (12, 1, .12), (12, 2.4, .6)); n("vln2", 12, 1, "E5+Bb5", 1.45, art="trem")        # total stop at f553, sneeze at f561
    # f577 the snow drops from the hat: nobody plays. One beat of nothing. f588-600 he shakes it off
    dyn("fl", (13, 1, .55), (13, 2.4, .45)); line("fl", 13, "R:11/16 A5:3/32 Bb5:3/32 A5:3/32 Bb5:3/32 A5:3/32 Bb5:3/32 A5:3/32 G#5:3/32")
    n("pzh", 13, 3, "C#5+G5", .5, 1.0, "pizz"); n("pzl", 13, 3, "A2", .5, 1.0, "pizz"); n("glock", 13, 3, "A6", 1, .8, "bell"); n("pzh", 13, 3.375, "E5", .3, .7, "pizz")      # the paw waves: out f609, in f615
    line("cl", 13, "R:2.67 E5:.33.")

    # =================================================================== 14-17  he skips up Main Street; each lamp is a bell: D F# A D
    dyn("cl fl ob", (14, 1, .66), (17, 3.9, .62)); dyn("pzl pzh", (14, 1, .66), (17, 3, .62)); dyn("bn", (14, 1, .58), (17, 3, .55))
    line("cl", 14, "A4:.8 R:1.2 F#5:.67 G5:.33. | A5:.8 R:.87 A5:.33. G5:1- | F#5:.8 R:.87 G5:.33. E5:1- | D5:.8 R:.87 A4:.33. D5:1.")
    line("fl", 14, "R:3 | R:1.33 C#6:.33. D6:.34. B5:1. | R:1.67 D6:.33. C#6:1. | R:1.33 E6:.33. D6:.34. A6:1.")
    line("pzv", 14, "A5:1 D6:1 F#6:1 | A6:1 R:1 G6:1 | F#6:1 R:.67 G6:.33 E6:1 | D6:1 R:1 D6:1", art="pizz", legato=False); dyn("pzv", (14, 1, .5), (17, 3, .5))
    for b, (r, c) in zip(range(14, 18), [("D2", "F#4+A4"), ("D2", "F#4+A4"), ("A2", "G4+C#5"), ("D2", "F#4+A4")]):
        n("pzl", b, 1, r, .8, 1, "pizz"); n("bn", b, 1, midi_up(r), .4, .8, "stac")
        n("pzh", b, 3, c, .5, .7, "pizz")                                                 # oom - (lamp) - pah
        n("wood", b, 1.67, "C5", .1, .32, "hit"); n("wood", b, 2.67, "C5", .1, .28, "hit")   # skip rhythm
        for k in (1, 3):
            n("sleigh", b, k, "C5", .4, .5, "hit")
    dyn("tuba", (15, 1, .5), (17, 1, .5)); line("tuba", 15, "D2:.6 R:1.4 A2:.5 R:.5 | A2:.5 R:1.5 E2:.5 R:.5 | D2:.6")   # Bramble totters past
    dyn("lampbell", (14, 1, .84), (15, 2, .9), (16, 2, .97), (17, 2, 1.05), (17, 3, 1.05))
    for b, p in zip(range(14, 18), ("D5", "F#5", "A5", "D6")):
        n("lampbell", b, 2, p, 6, 1.0, "bell", sync=True)
    n("lampbell", 16, 2, "D5+F#5", 5, .4, "bell", sync=True); n("lampbell", 17, 2, "D5", 5, .95, "bell", sync=True); n("harp", 17, 2, "D4+D5", 3, 1, "harm", sync=True); n("harp", 16, 2, "D4+F#4+A4", 3, 1, "harm", sync=True)          # the chord is complete
    dyn("vln2 vla", (14, 1, .3), (17, 3, .34)); line("vln2", 16, "R:1.06 D5:.94 C#5:1- | R:1.06 D5:1.7", sync=True); line("vla", 16, "R:1.06 F#4:.94 G4:1- | R:1.06 F#4:1.7", sync=True)          # the strings open with the lamp, not before it

    # =================================================================== 18-21  skaters: a second tune, gliding, G major
    dyn("cl", (18, 1, .6), (18, 3, .68), (19, 3, .55), (20, 1, .66), (21, 3, .5)); dyn("harp", (18, 1, .5), (21, 3, .5))
    line("cl", 18, "D5:2 E5:.5 D5:.5 | B4:2 G4:1 | C5:2 D5:.5 C5:.5 | A4:1.5- F#4:.5. A4:.5. C5:.5.")
    arp("harp", 18, "G2 D3 B3 D4 G4 B4 D5 B4 G4 D4 B3 D4", .25); arp("harp", 19, "E2 B2 G3 B3 E4 G4 B4 G4 E4 B3 G3 B3", .25)
    arp("harp", 20, "A2 E3 C4 E4 G4 C5 E5 C5 G4 E4 C4 E4", .25); arp("harp", 21, "D3 A3 C4 F#4 A4 C5 D5 C5 A4 F#4 D4 C4", .25)
    dyn("vln1", (17, 3.9, .2), (18, 1, .3), (19, 1, .42), (20, 1, .36), (21, 1, .4), (21, 3.9, .35)); dyn("vln2 vla", (18, 1, .28), (21, 3.9, .3)); dyn("vc", (18, 1, .42), (21, 3.9, .4))
    line("vln1", 18, "B5:3 | G5:1 A5:1 B5:1 | E6:2 D6:1 | C6:3-"); line("vln2", 18, "D5:3 | E5:3 | E5:3 | D5:3-"); line("vla", 18, "G4:3 | G4:3 | C4+G4:3 | F#4+C5:3-", legato=False)
    for b, (r, c) in zip(range(18, 22), [("G2", "D3"), ("E2", "B2"), ("A2", "E3"), ("D2", "A2")]):
        n("pzl", b, 1, r, 1, .85, "pizz"); n("vc", b, 1, midi(r) + 12, 2.8, .7)
    dyn("fl", (19, 1, .5), (21, 3, .5)); line("fl", 19, "R:1 B5:.25 C6:.25 D6:.25 E6:.25 F#6:.25 G6:.25 A6:.25 B6:.25 | C7:.5. R:2.5")        # the fox spins
    line("bn", 20, "R:2 E3:.25. D#3:.25. E3:.25. C#3:.25. | D3:.5. R:2.5"); n("xylo", 20, 3, "E5", .1, .4, "hit"); n("xylo", 20, 3.25, "D#5", .1, .35, "hit"); n("xylo", 20, 3.5, "E5", .1, .4, "hit"); n("xylo", 20, 3.75, "C#5", .1, .4, "hit")   # he windmills
    dyn("pzh", (21, 1, .6)); line("pzh", 21, "F#4+C5:1 F#4+C5:1 F#4+C5:.5 A4+D5:.5", art="pizz", legato=False)      # the conga line
    n("wood", 21, 1, "C5", .1, .5, "hit"); n("wood", 21, 2, "C5", .1, .5, "hit"); n("wood", 21, 3, "C5", .1, .5, "hit"); n("wood", 21, 3.5, "C5", .1, .6, "hit")
    n("tri", 18, 1, "D7", 2, .35, "hit"); n("tri", 20, 1, "D7", 2, .3, "hit")

    # =================================================================== 22-24  the tree: second half of the tune as a hymn. The last note goes sour
    dyn("vln1", (22, 1, .55), (23, 1, .78), (24, 1, .7), (24, 2.8, .5), (24, 2.95, .92), (24, 3.5, .7), (25, 1, .5)); dyn("vln2 vla vc", (22, 1, .5), (23, 1, .7), (24, 1, .62), (24, 2.8, .45), (24, 2.95, .9), (24, 3.5, .66), (25, 1, .5)); dyn("db", (22, 1, .5), (23, 1, .62), (24, 3.9, .55))
    line("vln1", 22, "B5:1 E6:1 G6:1 | B6:2 A6:1 | F#6:1 G6:.78 "); line("vln2", 22, "G4+B4:1 B4+E5:1 E5+G5:1 | G5+B5:2 F#5+A5:1 | D5+F#5:1 D5+G5:.78", legato=False)
    n("vln1", 24, 3, "Eb6+E6", 1, 1.0, "sour", sync=True); n("vln2", 24, 3, "Eb5+F5", 1, 1.0, "sour", sync=True); n("vla", 24, 3, "Bb3", 1, .9, "sour", sync=True)      # the right note and the wrong one together, sagging
    n("glass", 24, 3, "Eb6+E6", 2, .9, "bell", sync=True); n("cl", 24, 3, "Bb4", .9, 1, sync=True)
    line("vla", 22, "E4+G4:3 | D4+G4:2 D4+F#4:1 | D4+A4:1.75", legato=False); line("vc", 22, "E3:2 D3:1 | G3:3 | A2+E3:1.75", legato=False); line("db", 22, "E2:2 D2:1 | G2:3 | A1:1.75")   # the floor goes before the wrong note comes
    dyn("hn", (22, 1, .4), (23, 1, .6), (24, 2.9, .5)); line("hn", 22, "B3:3 | B3+D4:2 A3+D4:1 | A3+C#4:1.75", legato=False)
    dyn("harp", (22, 1, .55), (24, 3, .5)); arp("harp", 22, "E3 B3 E4 G4 B4 E5", .5); arp("harp", 23, "G3 D4 G4 B4 D5 G5", .5); arp("harp", 24, "A3 D4 E4 A4", .5)
    n("timp", 23, 1, "G2", 2, .5, "hit"); dyn("timp", (3, 1.1, 1), (22, 1, .9), (24, 1, .25), (24, 3.9, .4)); n("timp", 24, 1, "A2", 1.7, 1, "roll")
    dyn("fl cl", (22, 1, .4), (23, 1, .52), (24, 2.7, .4), (24, 3, .6)); line("fl", 22, "B5:1 E6:1 G6:1 | B6:2 A6:1 | F#6:1 G6:.75"); line("cl", 22, "G4:3 | B4:3 | A4:1.75")

    # =================================================================== 25  the star sputters: tremor and a falling line. All of it stops on f1201
    dyn("vln1 vln2", (25, 1, .45), (26, 1, .95), (26, 2, .95)); dyn("vla vc", (25, 1, .42), (26, 1, .92), (26, 2, .92)); dyn("db", (25, 1, .4), (26, 1, .92), (26, 2, .92)); dyn("timp", (25, 1, .3), (26, 1, .95), (26, 2, .95))
    line("vln1", 25, "Bb5:.5 A5:.5 Ab5:.5 G5:.5 F#5:.5 F5:.9", art="trem", legato=False); line("vln2", 25, "Db5+E5:.5 C5+Eb5:.5 B4+D5:.5 Bb4+Db5:.5 A4+C5:.5 Ab4+B4:.9", art="trem", legato=False)
    line("vla", 25, "G4:1 F#4:1 E4:1.4", art="trem", legato=False); line("vc", 25, "Bb2:1 A2:1 Ab2:1.4", art="trem", legato=False); n("db", 25, 1, "E2", 3.4, art="trem"); n("timp", 25, 1, "E2", 3.4, art="roll")
    dyn("hn", (25, 1.9, .2), (26, 1, .75), (26, 2, .75)); n("hn", 25, 2, "E3+Bb4", 2.4, art="stopped")

    # =================================================================== 28-30  a music box remembers the tune, in minor. Then a warm cello: F becomes F#
    dyn("mbox", (28, 1, .5), (30, 1, .42)); line("mbox", 28, "A5:1 D6:1 F6:1 | A6:2 G6:1 | F6:1", art="bell", legato=False)
    dyn("svc", (30, 2, .3), (30, 3.9, .55), (31, 1, .5)); line("svc", 30, "F#3:1.02 G3:.5 A3:.48", beat=2, sync=True)
    dyn("vla", (30, 1.9, .1), (30, 3.9, .25)); n("vla", 30, 2, "D3+A3", 2)

    # =================================================================== 31-35  the climb: D E F#, slip, A B. The tune's first three notes, one step higher each time
    dyn("vln1", (31, 1, .32), (33, 3.9, .62), (34, 1, .82), (35, 1, .55), (35, 3.9, .82)); dyn("vln2 vla", (31, 1, .28), (33, 3.9, .55), (34, 1, .82), (34, 3, .45), (35, 1, .5), (35, 3.9, .75))
    dyn("vc db", (31, 1, .34), (33, 3.9, .58), (34, 1, .82), (35, 1, .5), (35, 3.9, .75))
    line("vln1", 31, "A4:1 D5:1 F5:1- | B4:1 E5:1 G5:1- | C#5:1 F#5:1 A5:.95-"); line("vln1", 35, "E5:.5 A5:.5 C#6:.5 F#5:.5 B5:.5 D#6:.5")
    for b, ps, bass in ((31, "D4 A3 F4 A3 D4 A3", "D2"), (32, "E4 B3 G4 B3 E4 B3", "E2"), (33, "F#4 C#4 A4 C#4 F#4 C#4", "F#2")):
        arp("vla", b, ps, .5, ring=.42, art="spic"); arp("vc", b, " ".join(x for x in ps.split()[::2]), 1, ring=.8, art="spic")
        for k, p in enumerate(ps.split()):
            n("vln2", b, 1.25 + k * .5, midi(p) + 12, .2, .6, "spic")
        n("db", b, 1, bass, 2.9); n("vc", b, 1, midi(bass) + 12, 2.9, .8)
    line("svc", 31, "D3:3 | E3:3 | F#3:2.8"); dyn("svc", (31, 1, .5), (33, 3, .6)); dyn("cl", (31, 1, .3), (33, 3, .5)); line("cl", 31, "R:2 F4:.5 A4:.5 | B4:2 G4:.5 B4:.5 | C#5:2.8")
    n("vln1", 34, 1, "G#5+D6+F6", .3, 1, "marc", sync=True); n("vln2", 34, 1, "B4+F5", .3, 1, "marc", sync=True); n("vla", 34, 1, "D4+G#4", .3, 1, "marc", sync=True); n("vc", 34, 1, "G#2+F3", .3, 1, "marc", sync=True); n("db", 34, 1, "G#1", .3, 1, "marc", sync=True)
    dyn("hn", (34, 1, .75), (35, 1, .35), (35, 3.9, .55)); n("hn", 34, 1, "B3", .3, 1, "marc", sync=True); dyn("tbn", (8, 3.9, .4), (34, 1, .75), (34, 2, .5)); n("tbn", 34, 1, "F4", .3, 1, "marc", sync=True); n("timp", 34, 1, "G#2", .4, .6, "hit", sync=True); n("xylo", 34, 1, "G#5+D6", .1, .7, "hit", sync=True)
    dyn("harp", (31, 1, .35), (33, 3, .4), (34, 2, .95), (34, 3.9, .7), (35, 1, .5)); s.gliss("harp", 34, 2, "E3", "E7", .95, root="A", sync=True)      # one paw on the candy cane
    line("pzl", 34, "R:2.5 E2:.5", art="pizz", legato=False); dyn("pzl", (34, 3, .5))
    arp("vla", 35, "E4 A4 C#5 F#4 B4 D#5", .5, ring=.42, art="spic"); arp("vln2", 35, "A4 E5 A5 B4 F#5 B5", .5, ring=.42, art="spic"); n("vc", 35, 1, "A2+E3", 1.45); n("vc", 35, 2.5, "B2+F#3", 1.45); n("db", 35, 1, "A1", 1.45); n("db", 35, 2.5, "B1", 1.45)
    line("hn", 35, "A3+C#4:1.5 B3+D#4:1.45", legato=False); dyn("cl", (35, 1, .36), (35, 3.9, .6)); line("cl", 35, "E4:1.5 F#4:1.45")

    # =================================================================== 36-38  the top. One thin violin. f1777: the flame goes in, and almost nothing
    dyn("svln", (36, 1, .30), (36, 3, .24), (37, 1, .28), (37, 2.5, .3), (37, 3.8, .04), (38, 1, .02)); line("svln", 36, "B5:3 | E6:1 F#6:1.95", art="thin")
    dyn("glass", (24, 3, .8), (38, 1, .5)); n("glass", 38, 1, "B6", 2, 1, "bell", sync=True)
    dyn("heart", (38, 2.5, .85), (38, 3.5, 1))
    n("heart", 38, 2.5, "E1", .4, 1, "hit", sync=True); n("heart", 38, 2.5 + 4.5 / 16, "E1", .3, .6, "hit", sync=True)
    n("heart", 38, 3.5, "E1", .4, 1, "hit", sync=True)          # lub ... and where the second half should come there is nothing, then f1825

    # =================================================================== 39-42  f1825: ignition. The tune in E major with everything we have
    for tr in ("vln1", "vln2", "vla", "vc", "db"):
        dyn(tr, (39, 1, 1.0), (40, 3.9, .96), (41, 1, .95), (42, 1, 1.0), (42, 3.9, .9))
    dyn("hn tbn tuba tpt", (39, 1, 1.0), (40, 3, .9), (41, 1, .92), (42, 1, .95), (42, 3.9, .85)); dyn("fl picc ob cl bn", (39, 1, .95), (42, 3.9, .9))
    n("timp", 39, 1, "E2+E3", 1, 1.2, "hit", sync=True); n("bd", 39, 1, "C2", 3, 1.15, "hit", sync=True); n("crash", 39, 1, "C4", 6, 1.0, "hit", sync=True); n("tam", 39, 1, "C3", 8, 1.0, "hit", sync=True)
    dyn("tubb", (39, 1, 1.15), (40, 1, 1.05), (42, 3, .9)); line("tubb", 39, "E5:1 B4:1 G#4:1 | E5:1 B4:1 D#5:1 | C#5:1 G#4:1 E4:1 | B4:1 F#4:1 B4:1", art="hit", legato=False)
    line("vln1", 39, "B5+B6:1 E6:1 G#6:1 | B6:2 A6:1 | G#6:1 F#6:1 E6:1 | F#6:3-", legato=False); line("vln2", 39, "B4+E5:1 E5+G#5:1 G#5+B5:1 | B5+E5:2 A5+F#5:1 | G#5+E5:1 F#5+C#5:1 E5+G#4:1 | F#5+B4:3-", legato=False)
    line("fl", 39, "B5:1 E6:1 G#6:1 | B6:2 A6:1 | G#6:1 F#6:1 E6:1 | F#6:3-"); line("picc", 39, "B5:1 E6:1 G#6:1 | B6:2 A6:1 | G#6:1 F#6:1 E6:1 | F#6:1 G#6:.25 A6:.25 B6:.25 C#7:.25 D#7:.5 F#7:.5"); line("ob cl", 39, "B4:1 E5:1 G#5:1 | B5:2 A5:1 | G#5:1 F#5:1 E5:1 | F#5:3-")
    line("tpt", 39, "B4+E4:1 E5+G#4:1 G#5+B4:1 | B5+E5:2 A5+D#5:1 | G#5+E5:1 F#5+C#5:1 E5+G#4:1 | F#5+B4:3-", legato=False)
    line("hn", 39, "G#3+B3:3 | G#3+B3:2 A3+B3:1 | G#3+C#4:3 | F#3+B3:3", legato=False); dyn("flg", (39, 1, 1), (42, 3.9, .88)); line("flg", 39, "G#4:1.5 A4:.5 B4:1 | B4:1 E5:1 D#5:1 | C#5:2 B4:1 | B4:3")
    line("tbn", 39, "E3+B3+E4:1.5 E3+B3+F#4:.5 E3+B3+G#4:1 | E3+B3+E4:1 E3+B3+G#4:1 D#3+B3+F#4:1 | C#3+G#3+E4:2 C#3+G#3+G#4:1 | B2+F#3+F#4:1 B2+F#3+E4:1 B2+F#3+D#4:1", legato=False); line("tuba", 39, "E2:3 | E2:2 D#2:1 | C#2:3 | B1:3-"); n("tuba", 39, 1, "E1", 5.9, .95)
    line("vla", 39, "E4+G#4:3 | E4+B4:2 D#4+A4:1 | E4+G#4:3 | E4+B4:1.5 D#4+A4:1.5", art="trem", legato=False)
    line("vc", 39, "E3:1 B3:1 E4:1 | G#3:1 E3:1 D#3:1 | C#3:1 G#3:1 C#4:1 | B2:1 F#3:1 B3:1"); line("db", 39, "E2:3 | E2:2 D#2:1 | C#2:3 | B1:3-"); n("db", 39, 1, "E1", 5.9, 1.0); line("bn", 39, "E3:3 | E3:2 D#3:1 | C#3:3 | B2:3-")
    dyn("harp", (39, 1, 1), (42, 3.9, .95))
    s.gliss("harp", 39, 1, "E2", "E7", 1.5, root="E"); arp("harp", 40, "E3 B3 E4 G#4 B4 E5 G#5 B5 A5 F#5 D#5 B4", .25); arp("harp", 41, "C#3 G#3 C#4 E4 G#4 C#5 E5 G#5 E5 C#5 G#4 E4", .25); s.gliss("harp", 42, 1.5, "B2", "B6", 2.4, root="E")
    dyn("glock", (39, 1, .9), (42, 3, .8)); line("glock", 39, "B5:.5 E6:.5 G#6:.5 B6:.5 G#6:.5 E6:.5 | B5:.5 E6:.5 G#6:.5 B6:.5 A6:.5 F#6:.5 | G#6:.5 E6:.5 F#6:.5 C#6:.5 E6:.5 G#5:.5 | F#6:.5 B5:.5 D#6:.5 F#6:.5 A6:.5 B6:.5", art="bell", legato=False)
    dyn("sleigh", (39, 1, .85), (42, 3.9, .75)); dyn("timp", (39, 1, 1), (42, 1, .7), (42, 3.9, .95))
    for b in range(39, 43):
        for k in range(6):
            n("sleigh", b, 1 + k * .5, "C5", .4, 1 if k % 2 == 0 else .6, "hit")
    n("timp", 40, 1, "E3", 1, .8, "hit"); n("timp", 40, 2, "B2", 1, .6, "hit"); n("timp", 40, 3, "B2", 1, .7, "hit"); n("timp", 41, 1, "C#3", 1, .8, "hit"); n("bd", 41, 1, "C2", 2, .7, "hit"); n("crash", 41, 1, "C4", 4, .65, "hit"); n("timp", 42, 1, "B2", 2.9, .9, "roll")
    n("susp", 42, 1, "C4", 3, .8, "swell")
    for tr, ps in (("tbn", "E3+B3"), ("tpt", "E4+B4+E5"), ("hn", "E3+B3"), ("tuba", "E2"), ("vc", "E3"), ("vla", "E4+B4"), ("vln2", "E5+B5")):          # teeth for the first chord
        n(tr, 39, 1, ps, .45, 1.0, "marc", sync=True)
    for q in s.notes:
        q.sync |= abs(q.time - t(39)) < 1e-4                 # everybody exactly on the frame

    # =================================================================== 43-46  downhill. The tune at double speed, a whole step lower each bar; off the end, flump
    dyn("xylo cl", (43, 1, .72), (45, 1.9, .78)); dyn("fl", (43, 1, .5), (45, 1.9, .66)); dyn("picc", (43, 1, .6), (45, 1.9, .7)); dyn("bn", (43, 1, .6), (45, 2, .6)); dyn("pzh", (43, 1, .72), (45, 2, .72)); dyn("pzl", (43, 1, .6), (45, 2, .6)); dyn("tuba", (46, 1, .8))
    for b, tune, runs, r, c in ((43, "B4:.5. E5:.5. G#5:.5. B5:.5> B5:.25 G#5:.25 A5:.5.", "E6:.25 D#6:.25 E6:.25 F#6:.25 G#6:.25 F#6:.25 E6:.25 D#6:.25 C#6:.25 D#6:.25 E6:.25 C#6:.25", "E2 B2", "G#4+B4"),
                                (44, "A4:.5. D5:.5. F#5:.5. A5:.5> A5:.25 F#5:.25 G5:.5.", "D6:.25 C#6:.25 D6:.25 E6:.25 F#6:.25 E6:.25 D6:.25 C#6:.25 B5:.25 C#6:.25 D6:.25 B5:.25", "D2 A2", "F#4+A4")):
        line("xylo", b, tune, art="hit", oct=1, legato=False); line("cl", b, tune); line("fl", b, "R:1.5 " + " ".join(runs.split()[6:]))          # the flute only answers
        for k in range(3):
            n("pzl", b, 1 + k, r.split()[k % 2], .3, 1, "pizz"); n("pzh", b, 1.5 + k, c, .3, .8, "pizz")
            if k != 1:
                n("bn", b, 1 + k, midi(r.split()[k % 2]) + 12, .3, .9, "stac")
    line("xylo", 45, "G5:.25 A5:.25 B5:.25 C6:.25", art="hit", legato=False); line("fl cl", 45, "G5:.25 A5:.25 B5:.25 C6:.25"); line("picc", 45, "G5:.25 A5:.25 B5:.25 C6:.25")
    n("pzl", 45, 1, "C2", .3, 1, "pizz"); n("bn", 45, 1, "C3", .3, 1, "stac"); n("pzh", 45, 1.5, "E4+G4", .3, .9, "pizz")
    dyn("vln1 vln2 vla", (45, 1.9, .3), (45, 3.9, .66), (46, 1, .4)); n("vln1", 45, 2, "E6+G6", 1.9, art="trem"); n("vln2", 45, 2, "C#5+Bb5", 1.9, art="trem"); n("vla", 45, 2, "E4+A4", 1.9, art="trem")   # in the air, f2129
    dyn("slide", (45, 2, .66), (45, 3.9, .68)); n("slide", 45, 2, "D5", .85, 1, "up", sync=True); n("slide", 45, 2.9, "D6", 1.05, 1, "down")
    dyn("snare", (43, 1, .5), (45, 2, .2), (45, 3.9, .6)); n("snare", 45, 2, "C3", 1.9, 1, "roll")
    n("bd", 46, 1, "C2", 1.2, .85, "hit", sync=True); n("tuba", 46, 1, "D2", .3, 1.2, "stac", sync=True); n("pzl", 46, 1, "D2", .5, 1, "pizz", sync=True); n("timp", 46, 1, "D2", .5, .7, "hit", sync=True)   # f2161, snowdrift
    n("tri", 46, 2, "D7", 2, .7, "hit", sync=True)                                                                                                 # two thirds of a second of nothing at all, then ting

    # =================================================================== 47-52  the great waltz. Tune and carol together: "We wish you a merry Christmas ... and a happy new year"
    # chords:  47 D | 48 G | 49 E7 | 50 A7 | 51 Bm Em A7 | 52 D (B7)
    # who plays:  47-48 solo violin and tuba, two plucked chords | 49 clarinet and oboe bring the carol, harp, soft violins | 50 cellos, flute | 51 brass, drums, everybody | 52 bells, crash, away
    dyn("svln", (46, 2.9, .5), (47, 1, .62), (48, 3.9, .68), (49, 1, .7), (50, 3.9, .8), (52, 3, .85))          # Fergus begins alone, and later shows off above the tune
    line("svln", 46, "R:2 A5:.25 B5:.25 C#6:.25 E6:.25"); line("svln", 47, "A5:1 D6:1 F#6:1 | A6:1.5 B6:.25 A6:.25 G6:1")
    line("svln", 49, "G#6:.5 B6:.5 E6:.5 G#6:.5 B6:.5 D7:.5 | C#7:.5 A6:.5 G6:.25 F#6:.25 E6:.25 D6:.25 C#6:.5 E6:.5 | D6:.5 F#6:.5 E6:.5 B6:.5 A6:.25 G6:.25 E6:.25 C#6:.25 | D6:.5 F#6:.5 A6:.5 D7:.5")
    dyn("vln1 vln2 vla vc db", (46, 3.9, .4), (48, 3.9, .46), (49, 1, .60), (50, 1, .60), (50, 3.9, .70), (51, 1, .82), (52, 1, 1.0), (52, 3.9, .98))
    line("vln1", 49, "F#6:1 E6:1 D6:1 | E6:3- | F#6:1 G6:1 E6:1 | D6:2-"); line("vln2", 49, "F#5+B4:1 E5+B4:1 D5+G#4:1 | E5+C#5:3- | F#5+D5:1 G5+E5:1 E5+C#5:1 | D5+A4:2-", legato=False)
    dyn("fl", (46, 2.9, .4), (50, 1, .55), (51, 1, .82), (52, 3.9, .85)); line("fl", 50, "E6:3- | F#6:1 G6:1 E6:1 | D6:2-")
    carol = "B4:1- | E5:1- E5:.5 F#5:.5 E5:.5 D5:.5 | C#5:1- A4:1- A4:.5 A4:.5 | B4:1- E5:1- C#5:1- | D5:2-"          # "(we) wish you a merry Christmas, and a happy new year"
    dyn("cl ob", (48, 2.9, .56), (50, 1, .6), (51, 1, .76), (52, 3.9, .8)); line("cl ob", 48, carol, beat=3); dyn("picc", (46, 3, .6), (51, 1, .8))
    dyn("tpt", (50, 3, .5), (51, 1, .72), (52, 1, .85), (52, 3.9, .82)); line("tpt", 50, "A4:.5 A4:.5 | B4:1- E5:1- C#5:1- | D5:2-", beat=3); dyn("hn", (50, 3, .5), (51, 1, .74), (52, 1, .86), (52, 3.9, .84)); line("hn", 51, "B4:1- E5:1- C#5:1- | D5:2-")
    dyn("glock", (46, 3, .5), (50, 3, .55), (51, 1, .7), (52, 3, .72)); line("glock", 50, "A5:.5 A5:.5 | B5:1- E6:1- C#6:1- | D6:2-", beat=3, art="bell", legato=False)
    dyn("tuba", (47, 1, .6), (48, 3, .6), (50, 3, .62), (51, 1, .76), (52, 3.9, .86)); dyn("tbn", (50, 3, .6), (51, 1, .7), (52, 1, .84), (52, 3.9, .84)); dyn("pzh", (47, 1, .42), (48, 3, .48), (50, 3, .62))
    for b, (r, r5, c) in zip(range(47, 51), [("D2", "A2", "F#4+A4"), ("G2", "D2", "G4+B4"), ("E2", "B2", "G#4+D5"), ("A2", "E2", "G4+C#5")]):
        n("tuba", b, 1, r, .8, 1); n("pzh", b, 1.97, c, .45, .9, "pizz"); n("pzh", b, 3, c, .45, .75, "pizz")
        if b >= 49:
            n("db", b, 1, r, .9, 1, "pizz"); n("vla", b, 1.97, c, .45, .85, "spic"); n("vla", b, 3, c, .45, .75, "spic")
            arp("harp", b, f"{r[:-1]}3 {c.split('+')[0]} {c.split('+')[1]} {c.split('+')[0][:-1]}5 {c.split('+')[1]} {c.split('+')[0]}", .5)
        if b == 50:
            n("vc", b, 1, midi(r) + 12, .9, .9)
    line("tuba", 51, "B1:.8 R:.2 E2:.8 R:.2 A1:.8 R:.2 | D2:.9 R:1.1 B1:.8"); line("db", 51, "B1:.9 R:.1 E2:.9 R:.1 A1:.9 R:.1 | D2:1.9", art="pizz", legato=False); line("vc", 51, "B2:1 E3:1 A2:1 | D3:2-"); line("vla", 51, "D4+F#4:1 E4+B4:1 G4+C#5:1 | F#4+D5:2-", legato=False)
    line("tbn", 51, "D3+F#3:1 E3+B3:1 G3+C#4:1 | F#3+A3:2- D#3+A3:.9", legato=False); arp("harp", 51, "B3 D4 F#4 E4 G4 B4 A3 E4 G4 C#5 E5 G5", .25); arp("harp", 52, "D3 A3 D4 F#4 A4 D5", .25)
    dyn("timp", (47, 1, .6), (50, 3, .2), (50, 3.95, .5), (51, 1, .74), (52, 1, .9), (52, 3.9, .9)); dyn("sleigh", (47, 1, .3), (50, 1, .25), (51, 1, .55), (52, 3.9, .7)); dyn("snare", (47, 1, .3), (50, 3, .35), (51, 1, .45), (52, 2.9, .5), (52, 3.9, .85))
    n("timp", 50, 3, "A2", .95, 1, "roll"); n("timp", 51, 1, "B2", 1, 1, "hit"); n("timp", 52, 1, "D3", 1, 1, "hit")
    for b in range(47, 53):
        for k in range(3):
            if k:
                n("tri", b, 1 + k, "D7", .5, .12 + .02 * (b - 47), "hit")
            if b >= 50:
                n("sleigh", b, 1 + k, "C5", .4, 1 if k == 0 else .7, "hit")
            if k and b >= 51:
                n("snare", b, 1 + k - (.03 if k == 1 else 0), "C3", .1, .8, "hit")
    n("crash", 51, 1, "C4", 3, .45, "hit"); n("bd", 51, 1, "C2", 1, .5, "hit"); n("tubb", 52, 1, "D5", 4, .5, "hit"); n("crash", 52, 1, "C4", 3, .6, "hit"); n("bd", 52, 1, "C2", 1, .6, "hit")
    line("vln1", 52, "R:2 F#5:.25 A5:.25 B5:.25 D#6:.25"); line("hn", 52, "R:2 A3+D#4:.9", legato=False); line("vla", 52, "R:2 F#4+A4:.9", art="trem", legato=False); n("snare", 52, 3, "C3", .9, .9, "roll"); n("timp", 52, 3, "B2", .9, .9, "roll")

    # =================================================================== 53-56  the sleigh: E major, bars 1 2 5 6 of the tune, at a gallop. Fireworks on 54 55 56
    dyn("vln1 vln2", (53, 1, .92), (54, 1, .95), (55, 1, .88), (56, 1, 1.0), (56, 2.5, .85), (56, 3.9, .45)); dyn("vla vc db", (53, 1, .8), (56, 1, .85), (56, 3.9, .4)); dyn("hn", (53, 1, .95), (56, 1, 1), (56, 3.9, .45)); dyn("tpt", (53, 1, .7), (54, 1, .8), (56, 1, .88), (56, 3.9, .3)); dyn("tbn tuba", (53, 1, .75), (56, 1, .82), (56, 3.9, .35)); dyn("fl picc cl ob", (53, 1, .78), (56, 1, .9), (56, 3.9, .4))
    dyn("flg", (53, 1, .95), (56, 1, 1), (56, 3.9, .45)); line("flg", 53, "B3:1 E4:1 G#4:1 | B4:2 A4:1 | C#4:1 F#4:1 A4:1 | C#5:2 B4:1"); line("hn", 53, "G#3+B3:3 | G#3+B3:3 | A3+C#4:3 | A3+C#4:2 G3+D4:1", legato=False); line("vln1", 53, "B5:1 E6:1 G#6:1 | B6:2 A6:1 | C#6:1 F#6:1 A6:1 | C#7:2 B6:1"); line("vln2", 53, "B4+E5:1 E5+G#5:1 G#5+B5:1 | B5+G#5:2 A5+F#5:1 | C#5+A4:1 F#5+C#5:1 A5+F#5:1 | C#6+A5:2 B5+G5:1", legato=False)
    line("tpt", 53, "R:3 | E5+G#4:.33 E5+G#4:.33 E5+G#4:.34 E5+G#4:1.6 R:.4 | C#5+F#4:.33 C#5+F#4:.33 C#5+F#4:.34 C#5+F#4:1.6 R:.4 | E5+A4:.33 E5+A4:.33 E5+A4:.34 E5+C#5:1.6 R:.4", legato=False)
    for b, (r, c) in zip(range(53, 57), [("E2", "G#4+B4"), ("E2", "G#4+B4"), ("F#2", "A4+C#5"), ("A2", "A4+C#5")]):
        for q in range(3):      # gallop
            for d, v in ((0, 1), (.5, .6), (.75, .72)):
                n("vla", b, 1 + q + d, c, .2, v, "spic"); n("vc", b, 1 + q + d, midi(r) + 12, .2, v, "spic")
            n("wood", b, 1 + q, "C5", .1, .4, "hit"); n("wood", b, 1.5 + q, "C5", .1, .22, "hit"); n("wood", b, 1.75 + q, "C5", .1, .3, "hit")
            for d in (0, .5):
                n("sleigh", b, 1 + q + d, "C5", .4, 1 if d == 0 else .6, "hit")
        n("tuba", b, 1, r, 1.6, 1); n("db", b, 1, r, 1.6, 1); n("db", b, 3, r, .8, .8); n("tbn", b, 1, f"{r[:-1]}3+" + ("B3" if b < 55 else "C#4"), 1.6, .8)
        if b == 53:                       # on 54, 55 and 56 the fireworks are the drum
            n("timp", b, 1, "E3", 1, .9, "hit"); n("crash", b, 1, "C4", 3, .5, "hit")
    dyn("sleigh", (53, 1, .85), (56, 1, .85), (56, 3.9, .4)); dyn("glock", (53, 1, .7), (56, 3, .7)); dyn("timp", (53, 1, .85), (56, 3, .8)); dyn("harp", (49, 1, .5), (50, 1, .55), (52, 3, .7), (53, 1, .8), (56, 1, .85), (56, 3.9, .5))
    for b, p in ((54, "B5 E6 G#6 B6"), (55, "C#6 F#6 A6 C#7"), (56, "C#6 E6 A6 E7")):
        arp("glock", b, p, .25, beat=2, ring=3, art="bell")          # the sparks answer one beat after the bang
    line("fl", 53, "E6:.25 F#6:.25 G#6:.25 A6:.25 B6:.5. G#6:.5. E6:.5. B5:.5. | R:1 B6:.25 A6:.25 G#6:.25 F#6:.25 E6:.25 F#6:.25 G#6:.25 A6:.25 | A6:1- F#6:.25 G#6:.25 A6:.25 B6:.25 C#7:1. | C#7:2 B6:1"); line("cl", 53, "B4:1 E5:1 G#5:1 | B5:2 A5:1 | C#5:1 F#5:1 A5:1 | C#6:2 B5:1")
    s.gliss("harp", 56, 1, "A2", "A6", 1.2, root="A"); s.gliss("harp", 56, 2.4, "A6", "A3", 1.5, root="D", vel=.55)

    # =================================================================== 57-62  the rooftop: "Silent Night" for harp and solo cello; the tune answers it in bars 59-60
    dyn("harp", (57, 1, .5), (62, 3, .42)); dyn("svc", (57, 1, .55), (57, 3, .6), (58, 2, .45), (59, 1, .55), (60, 2, .42), (61, 1, .62), (62, 3, .4), (63, 1, .38), (63, 3, .15))
    line("svc", 57, "A3:1.5 B3:.5 A3:1 | F#3:2.8- | A3:1.5 B3:.5 A3:1 | F#3:2 E3:.8- | D4:1.5 A3:.5 F#3:1 | A3:1.5 G3:.5 E3:1 | D3:2.6-")
    for b, ps in ((57, "D3 A3 D4 F#4 D4 A3"), (58, "D3 A3 D4 F#4 A4 F#4"), (59, "B2 F#3 D4 F#4 D4 F#3"), (60, "D3 A3 D4 F#4 G3 E4"), (61, "D3 A3 D4 F#4 A4 F#4"), (62, "A2 E3 C#4 G4 C#4 E3")):
        arp("harp", b, ps, .5, ring=2.4)
    dyn("svln", (59, 1, .34), (60, 1, .42), (60, 3.9, .22)); line("svln", 59, "A4:1 D5:1 F#5:1 | A5:2 G5:.95"); dyn("glass", (59, 1, .3), (62, 1, .3)); line("glass", 59, "A5:1 D6:1 F#6:1 | A6:2 G6:1", art="bell", legato=False)
    dyn("vln2 vla vc", (57, 1, .16), (58, 1, .22), (60, 1, .25), (61, 1, .28), (62, 3.9, .18)); dyn("db", (57, 1, .2), (62, 3, .2))
    line("vla", 57, "D4+F#4:3 | D4+F#4:3 | D4+F#4:3 | D4+F#4:2 E4+G4:1 | D4+F#4:3 | C#4+G4:3", legato=False); line("vln2", 57, "A4:3 | A4:3 | B4:3 | A4:2 B4:1 | A4:3 | A4:3"); line("vc", 57, "D3:3 | D3:3 | B2:3 | D3:3 | D3:3 | A2:3"); line("db", 57, "D2:3 | D2:3 | B1:3 | D2:3 | D2:3 | A1:3")

    # =================================================================== 63-67  the globe: the opening figure at half speed; he looms; pause; ting with the wink
    dyn("glass", (63, 1, .42), (66, 3, .4), (67, 1, .62)); line("glass", 63, "A5:1 D6:1 F#6:1 | A6:1 F#6:1 E6:1 | B5:1 D6:1 G6:1 | B6:1 A6:1 R:1", art="bell", legato=False)
    dyn("harp", (63, 1, .4), (66, 3, .35)); line("harp", 63, "D4+A4:3 | D4+F#4:3 | G3+D4:3 | A3+E4:3", art="harm", legato=False)
    dyn("vln1 vln2", (63, 1, .14), (64, 1, .22), (66, 1, .26), (66, 2.9, .12)); dyn("vla vc", (63, 1, .14), (66, 1, .24), (66, 2.9, .1)); line("vln1", 63, "A6:3 | A6:3 | B6:3 | A6:2.2"); line("vln2", 63, "F#6:3 | F#6:3 | G6:3 | G6:2.2"); line("vla", 63, "D5:3 | D5:3 | D5:3 | C#5:2.2"); line("vc", 64, "D3:3 | G3:3 | A3:2.2")
    dyn("bn pzl", (65, 1, .4), (66, 3, .45), (67, 3, .5)); line("bn", 65, "R:2 D3:.5. R:.5 | E3:.5. R:.5 F#3:.5. R:.5 R:1"); line("pzl", 65, "R:2 D2:1 | E2:1 F#2:1 R:1", art="pizz", legato=False)   # tiptoe: somebody comes closer
    n("glass", 67, 1, "D7+D8", 3, 1.1, "bell", sync=True); n("tri", 67, 1, "D7", 4, .6, "hit", sync=True)
    line("pzl", 67, "R:2 A2:.5 R:.5", art="pizz", legato=False); line("bn", 67, "R:2 A2:.5. R:.5")

    # =================================================================== 68-70  Merry Christmas: the last two bars of the tune, and home on f3265
    dyn("vln1", (68, 1, .42), (68, 3.9, .62), (69, 1, .66), (70, 1, .4), (70, 3.4, .06)); dyn("vln2 vla vc db", (68, 1, .4), (68, 3.9, .58), (69, 1, .62), (70, 1, .38), (70, 3.4, .06)); dyn("hn", (68, 1, .3), (68, 3.9, .45), (69, 1, .5), (70, 1, .28), (70, 3, .05))
    line("vln1", 68, "F#5:1 G5:1 E5:1 | D5+D6:5.4", legato=False); line("vln2", 68, "D5:2 C#5:1 | F#5+A4:5.4", legato=False); line("vla", 68, "B4+G4:2 G4:1 | D4+F#4:5.4", legato=False); line("vc", 68, "G3:1 E3:1 A2:1 | D3+A3:5.4", legato=False); line("db", 68, "G2:1 E2:1 A1:1 | D2:5.4")
    line("hn", 68, "B3+D4:2 A3+C#4:1 | A3+D4:5", legato=False); dyn("cl", (68, 1, .32), (68, 3.9, .46), (69, 1, .5), (70, 1, .28), (70, 3, .05)); line("cl", 68, "G4:2 E4:1 | F#4:5")
    dyn("glass", (68, 1, .6), (69, 1, .62), (70, 1, .4)); line("glass", 68, "F#6:1 G6:1 E6:1 | D6+A6:1 F#6:1 A6:1 | D7:2", art="bell", legato=False)
    dyn("harp", (68, 1, .55), (69, 1, .65), (70, 1, .4)); arp("harp", 68, "G3 D4 G4 B4 E4 G4 B4 E5 A3 G4 C#5 E5", .25); arp("harp", 69, "D3 A3 D4 F#4 A4 D5 F#5 A5 D6", .25, ring=4)
    n("tubb", 69, 1, "D5", 6, .5, "hit", sync=True); n("tubb", 69, 2, "A4", 6, .32, "hit"); n("timp", 69, 1, "D3", 1, .3, "hit"); n("tri", 69, 1, "D7", 4, .3, "hit"); dyn("glock", (69, 1, .5)); n("glock", 69, 1, "D6+F#6", 3, .8, "bell")
    n("belltree", 68, 1, "D7", 3, .5, "up"); n("susp", 68, 1, "C4", 3, .3, "swell")
    return s.done()


def midi_up(name):
    return midi(name) + 12


if __name__ == "__main__":
    from collections import Counter
    s = build()
    print(len(s.notes), "notes;", dict(Counter(q.track for q in s.notes)))
    lo = {}
    for q in s.notes:
        a = lo.setdefault(q.track, [127, 0])
        a[0], a[1] = min(a[0], q.pitch), max(a[1], q.pitch)
    names = "C C# D D# E F F# G G# A A# B".split()
    print({k: tuple(names[p % 12] + str(p // 12 - 1) for p in v) for k, v in lo.items()})
