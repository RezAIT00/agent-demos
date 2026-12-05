"""The music.  One motif, a rise of a fourth and two steps up the D pentatonic
(A D E F#): alone on a bamboo flute when we first meet it, full-voiced over the
valley, and gone down to a single note when the ink touches the paper.

Everything from the updraft on moves at 120 to the minute, so that the burst
(0:39) and the climax (0:44) fall on the beat."""
import numpy as np

from ..config import EV
from . import synth as S
from .synth import m

BEAT = 0.5


class Bus:
    def __init__(self, n):
        self.dry = np.zeros((n, 2))
        self.send = np.zeros((n, 2))

    def add(self, t, x, wet=0.25, gain=1.0):
        s = int(round(t * S.SR))
        a = max(0, -s)
        s = max(0, s)
        e = min(len(self.dry), s + len(x) - a)
        if e <= s:
            return
        part = x[a:a + e - s] * gain
        self.dry[s:e] += part
        self.send[s:e] += part * wet


def line(bus, table, vel, wet, seed, gain=1.0, shift=0, breathy=1.0, vib=1.0):
    """table: (time, duration, note name[, level[, scoop]])."""
    notes = []
    for row in table:
        n = (row[0], row[1], m(row[2]) + shift) + tuple(row[3:])
        notes.append(n)
    x, t0 = S.flute(notes, vel=vel, seed=seed, breathy=breathy, vib=vib)
    bus.add(t0, x, wet=wet, gain=gain)


def alone(bus):
    """The first meeting: free time, much air in the tube."""
    real, quiet_ = bus.add, 0.52
    bus = Bus.__new__(Bus)
    bus.add = lambda t, x, wet=0.25, gain=1.0: real(t, x, wet, gain * quiet_)
    line(bus, [(7.85, 0.95, "A4", 0.75, 0.9), (8.80, 0.55, "D5", 0.85), (9.35, 0.28, "E5", 0.7),
               (9.63, 1.30, "F#5", 0.8)], 0.80, 0.75, "first", breathy=1.35)
    line(bus, [(12.95, 0.26, "E5", 0.55), (13.21, 0.80, "D5", 0.6)], 0.70, 0.8, "peek", breathy=1.4)
    line(bus, [(14.15, 0.62, "A4", 0.8, 0.8), (14.77, 0.58, "D5", 0.9), (15.35, 0.28, "E5", 0.8),
               (15.63, 0.92, "F#5", 1.0)], 0.86, 0.7, "meet", breathy=1.15)
    line(bus, [(16.62, 0.24, "E5", 0.7), (16.86, 0.30, "D5", 0.7), (17.16, 0.22, "E5", 0.7),
               (17.38, 0.85, "B4", 0.75)], 0.80, 0.7, "meet2", breathy=1.2)


def edge(bus):
    """Low strings, trembling, creeping upward."""
    a = 18.15
    bus.add(a, S.strings([m("D2"), m("A2")], 3.15, vel=0.95, attack=1.6, release=0.5, tremolo=0.78, bright=0.55,
                         shape=((0, 0.25), (1.8, 0.65), (3.15, 1.0)), seed="edge-a"), wet=0.35)
    bus.add(20.0, S.strings([m("Eb3")], 1.30, vel=0.75, attack=0.8, release=0.3, tremolo=0.85, bright=0.7,
                            seed="edge-b"), wet=0.35)
    bus.add(20.55, S.strings([m("Bb3"), m("Eb4")], 0.75, vel=0.65, attack=0.12, release=0.35, tremolo=0.9, bright=0.8,
                             seed="edge-c"), wet=0.4)
    # sunrise: the tremor stops and the light comes up, a peak at a time
    bus.add(EV["sunrise"], S.strings([m("D3"), m("A3"), m("D4"), m("F#4")], 1.45, vel=0.66, attack=0.5, release=0.6,
                                     bright=0.85, seed="sun"), wet=0.5)
    bus.add(EV["sunrise"] + 0.1, S.brass([m("D3"), m("A3"), m("F#4")], 1.3, vel=0.36, attack=0.55, release=0.7,
                                         seed="sun-br"), wet=0.55)
    for dt, name in ((0.04, "A4"), (0.24, "D5"), (0.45, "F#5"), (0.64, "A5")):
        bus.add(EV["sunrise"] + dt, S.harp(m(name), vel=0.75, decay=1.8), wet=0.55)
        bus.add(EV["sunrise"] + dt, S.bell(m(name) + 12, vel=0.28, decay=1.0), wet=0.6)
    # and the tremor again, climbing, into the gust
    for t, name, dur, v in ((22.55, "D2", 0.30, 0.8), (22.85, "Eb2", 0.30, 0.95)):
        bus.add(t, S.strings([m(name), m(name) + 12], dur, vel=v, attack=0.08, release=0.15, tremolo=0.8, bright=0.7,
                             seed=("climb", t)), wet=0.3)
    bus.add(23.15, S.strings([m("E2"), m("E3"), m("Bb3")], 1.05, vel=1.15, attack=0.10, release=0.2, tremolo=0.85,
                             bright=0.85, seed="gust-s"), wet=0.3)
    bus.add(23.15, S.taiko(0.8, 52.0, seed=3, decay=0.8), wet=0.35)
    bus.add(23.55, S.strings([m("F3"), m("C4"), m("E4")], 0.65, vel=0.9, attack=0.04, release=0.2, tremolo=0.9,
                             bright=1.0, seed="snatch-s"), wet=0.3)
    bus.add(23.15, S.roll(m("D2"), 1.80, 0.12, 0.85, rate=14.0), wet=0.3)
    # the leap: one great breath in, cut off by the fall
    bus.add(EV["leap"], S.strings([m("A2"), m("E3"), m("A3"), m("C#4"), m("E4"), m("A4")], 0.80, vel=1.05, attack=0.5,
                                  release=0.04, bright=1.0, glide=1.0, seed="leap-s"), wet=0.2)
    bus.add(EV["leap"], S.brass([m("A2"), m("E3"), m("A3")], 0.80, vel=0.7, attack=0.55, release=0.04, seed="leap-b"),
            wet=0.2)
    bus.add(23.9, S.cymbal(vel=0.62, decay=0.9, seed=4, swell=1.10), wet=0.15)


def held(bus):
    """After the snap, one high string, and nothing else."""
    a = EV["snap"] + 0.02
    bus.add(a, S.strings([m("A5")], 4.15, vel=0.92, attack=0.16, release=1.0, bright=0.8, players=5, spread=0.35,
                         vib=0.55, shape=((0, 1.0), (0.5, 0.65), (2.6, 0.70), (4.15, 0.68)), seed="held"), wet=0.65)
    bus.add(a + 0.9, S.strings([m("D6")], 3.0, vel=0.20, attack=1.4, release=0.8, bright=0.6, players=4, spread=0.6,
                               vib=0.4, seed="held-hi"), wet=0.75)
    bus.add(31.05, S.harp(m("D5"), vel=0.35, decay=2.0), wet=0.8)


def _drums(bus, t0, beats, vel, busy=1.0, seed=0):
    """The running taiko figure: a big stroke, two answers, two rim clicks."""
    for bar in range(int(beats // 4) + 1):
        base = bar * 4
        figure = ((0.0, "big", 1.0), (0.75, "sm", 0.45), (1.0, "sm", 0.6), (1.5, "sm", 0.5), (2.0, "big", 0.85),
                  (2.5, "sm", 0.35), (3.0, "ka", 0.8), (3.25, "ka", 0.45), (3.5, "sm", 0.65))
        for i, (b, kind, v) in enumerate(figure):
            at = base + b
            if at >= beats:
                break
            if busy < 1.0 and kind != "big" and (i % 2 == 1 or busy < 0.5):
                continue
            t = t0 + at * BEAT
            if kind == "big":
                bus.add(t, S.taiko(vel * v, 55.0, seed=seed + bar * 20 + i, where=-0.2), wet=0.30)
            elif kind == "sm":
                bus.add(t, S.taiko(vel * v, 92.0, seed=seed + bar * 20 + i, where=0.3, decay=0.25), wet=0.25)
            else:
                bus.add(t, S.rim_click(vel * v, seed=seed + bar * 20 + i), wet=0.2)


def into_the_wind(bus):
    t0 = EV["updraft"]
    _drums(bus, t0, 10, 0.80, seed=100)
    # a roll that tightens into the burst
    for k in range(16):
        t = 37.0 + 2.0 * (k / 16.0)
        bus.add(t, S.taiko(0.25 + 0.55 * (k / 15.0) ** 1.5, 78.0 - k, seed=300 + k, where=(-0.3, 0.3)[k % 2],
                           decay=0.2), wet=0.25)
    bus.add(t0, S.taiko(1.0, 48.0, seed=99, decay=0.9), wet=0.4)
    # bows bouncing, the figure climbing a step each bar
    steps = (("D4", "A4", "D5", "A4"), ("E4", "B4", "E5", "B4"), ("F#4", "C#5", "F#5", "C#5"),
             ("G4", "D5", "G5", "D5"), ("A4", "E5", "A5", "E5"))
    cuts = (32.0, 33.5, 35.0, 36.0, 37.0, 39.0)
    for seg, figure in enumerate(steps):
        t = cuts[seg]
        k = 0
        while t < cuts[seg + 1] - 1e-6:
            bus.add(t, S.spiccato(m(figure[k % 4]), 0.20, vel=0.55 + 0.09 * seg + (0.18 if k % 4 == 0 else 0),
                                  seed=("sp", seg, k)), wet=0.35)
            t += BEAT / 2
            k += 1
    for seg, root in enumerate(("D", "E", "F#", "G", "A")):
        dur = cuts[seg + 1] - cuts[seg]
        bus.add(cuts[seg], S.strings([m(root + "2"), m(root + "3")], dur - 0.06, vel=0.55 + 0.1 * seg, attack=0.15,
                                     release=0.25, bright=0.7, seed=("low", seg)), wet=0.3)
    # the long line above, rising
    for i, (t, dur, name, v) in enumerate(((32.0, 1.5, "D5", 0.42), (33.5, 1.5, "E5", 0.52), (35.0, 1.0, "F#5", 0.62),
                                           (36.0, 1.0, "G5", 0.72), (37.0, 1.95, "A5", 0.85))):
        bus.add(t, S.strings([m(name), m(name) - 12], dur, vel=v, attack=0.25 if i == 0 else 0.1, release=0.2,
                             bright=0.95, seed=("line", i)), wet=0.45)
    bus.add(36.0, S.brass([m("G3"), m("B3"), m("D4")], 0.95, vel=0.5, attack=0.4, release=0.2, seed="in-b1"), wet=0.4)
    bus.add(37.0, S.brass([m("A3"), m("C#4"), m("E4")], 1.9, vel=0.66, attack=0.9, release=0.2, seed="in-b2",
                          shape=((0, 0.45), (1.9, 1.0))), wet=0.4)
    # the catch
    for i, name in enumerate(("D5", "E5", "F#5", "A5", "D6")):
        bus.add(EV["catch"] - 0.16 + 0.04 * i, S.harp(m(name), vel=0.75, decay=1.1), wet=0.5)
    bus.add(EV["catch"], S.bell(m("D6"), vel=0.7, decay=1.2), wet=0.5)
    line(bus, [(37.55, 0.17, "A5", 0.8), (37.72, 0.18, "B5", 0.9), (37.90, 0.85, "D6", 1.0)], 0.75, 0.55, "catch-fl")
    bus.add(37.3, S.cymbal(vel=0.8, decay=1.1, seed=7, swell=1.70), wet=0.2)


def chord(bus, t, dur, root, notes_s, notes_br, notes_ch, vel, name, ch_vel=1.0, release=0.5):
    bus.add(t, S.strings([m(x) for x in notes_s], dur, vel=vel, attack=0.12, release=release, bright=1.0,
                         seed=(name, "s")), wet=0.45)
    bus.add(t, S.strings([m(root + "2"), m(root + "3")], dur, vel=vel * 0.9, attack=0.08, release=release,
                         bright=0.6, seed=(name, "b")), wet=0.3)
    bus.add(t, S.brass([m(x) for x in notes_br], dur, vel=vel * 0.62, attack=0.10, release=release * 0.8,
                       seed=(name, "br")), wet=0.45)
    if notes_ch:
        bus.add(t - 0.05, S.choir([m(x) for x in notes_ch], dur, vel=vel * ch_vel, attack=0.22, release=release + 0.2,
                                  seed=(name, "ch")), wet=0.65)


def above_the_mist(bus):
    t0 = EV["burst"]
    bus.add(t0, S.cymbal(vel=1.0, decay=2.0, seed=11), wet=0.35)
    bus.add(t0, S.taiko(1.0, 46.0, seed=400, decay=1.0), wet=0.45)
    bus.add(t0, S.timpani(m("D2"), 1.0, seed=1, decay=1.4), wet=0.4)
    for i, name in enumerate(("D3", "A3", "D4", "E4", "F#4", "A4", "B4", "D5", "E5", "F#5", "A5", "B5", "D6")):
        bus.add(t0 + 0.02 + i * 0.045, S.harp(m(name), vel=0.72, decay=1.7), wet=0.55)
    chord(bus, 39.0, 1.95, "D", ("D4", "F#4", "A4"), ("D3", "A3", "F#4"), (), 0.78, "c39")
    chord(bus, 41.0, 0.97, "G", ("D4", "G4", "B4"), ("D3", "G3", "B3"), ("G3", "D4", "B4"), 0.70, "c41", ch_vel=0.55)
    chord(bus, 42.0, 0.97, "E", ("E4", "G4", "B4"), ("E3", "G3", "B3"), ("E3", "B3", "G4"), 0.72, "c42", ch_vel=0.7)
    chord(bus, 43.0, 0.97, "A", ("E4", "A4", "C#5"), ("E3", "A3", "C#4"), ("A3", "E4", "C#5"), 0.84, "c43", ch_vel=0.9,
          release=0.25)
    # violins sing it broad
    for i, (t, dur, name, v) in enumerate(((39.0, 1.0, "F#5", 0.80), (40.0, 1.0, "A5", 0.86), (41.0, 1.5, "D6", 0.92),
                                           (42.5, 0.5, "B5", 0.82), (43.0, 0.5, "A5", 0.82), (43.5, 0.25, "B5", 0.86),
                                           (43.75, 0.25, "C#6", 0.92))):
        bus.add(t, S.strings([m(name), m(name) - 12], dur - 0.02, vel=v, attack=0.07, release=0.18, bright=1.1,
                             seed=("mist", i)), wet=0.5)
    bus.add(EV["bank"], S.harp(m("D5"), vel=0.5), wet=0.6)
    for i, name in enumerate(("F#4", "A4", "D5", "F#5", "A5")):
        bus.add(EV["bank"] + i * 0.07, S.harp(m(name), vel=0.5, decay=1.6), wet=0.6)
    for t, v in ((40.0, 0.45), (41.0, 0.7), (42.0, 0.55), (43.0, 0.6)):
        bus.add(t, S.taiko(v, 55.0, seed=int(t * 7), where=-0.2), wet=0.4)
    bus.add(43.0, S.roll(m("A2"), 0.95, 0.2, 0.75, rate=15.0), wet=0.3)
    bus.add(42.9, S.cymbal(vel=0.6, decay=0.9, seed=12, swell=1.10), wet=0.2)


# the theme, whole: (beat, beats, note)
THEME = ((0, 1, "A5"), (1, 1, "D6"), (2, 0.5, "E6"), (2.5, 1.5, "F#6"), (4, 0.5, "E6"), (4.5, 0.5, "D6"),
         (5, 1, "E6"), (6, 2, "B5"),
         (8, 1, "D6"), (9, 0.5, "E6"), (9.5, 0.5, "F#6"), (10, 1.5, "A6"), (11.5, 0.5, "B6"), (12, 0.5, "A6"),
         (12.5, 0.5, "F#6"), (13, 0.75, "E6"), (13.75, 2.1, "D6"))


def climax(bus):
    t0 = EV["climax"]
    bus.add(t0, S.cymbal(vel=1.1, decay=2.2, seed=21), wet=0.35)
    bus.add(t0 + 4.0, S.cymbal(vel=0.8, decay=1.8, seed=22), wet=0.35)
    # the flute, full voice, with a second a breath behind it, and violins an octave under
    table = [(t0 + b * BEAT, d * BEAT, n, 1.0) for b, d, n in THEME]
    line(bus, table, 1.55, 0.42, "theme", breathy=0.65)
    line(bus, [(t + 0.012, d, n, lv) for t, d, n, lv in table], 0.75, 0.55, "theme-2", breathy=0.5, vib=0.8)
    for i, (b, d, name) in enumerate(THEME):
        bus.add(t0 + b * BEAT, S.strings([m(name) - 12, m(name) - 24], d * BEAT - 0.01, vel=0.80, attack=0.05,
                                         release=0.14, bright=1.05, seed=("theme-v", i)), wet=0.45)
        if b == int(b) and d >= 1:
            bus.add(t0 + b * BEAT, S.bell(m(name), vel=0.40, decay=0.7), wet=0.5)
    chords = ((44.0, 2.0, "D", ("D4", "F#4", "A4"), ("D3", "A3", "D4"), ("D4", "A4", "D5", "F#5")),
              (46.0, 2.0, "G", ("D4", "G4", "B4"), ("D3", "G3", "B3"), ("D4", "G4", "B4", "D5")),
              (48.0, 1.0, "B", ("D4", "F#4", "B4"), ("F#3", "B3", "D4"), ("D4", "F#4", "B4", "D5")),
              (49.0, 1.0, "G", ("D4", "G4", "B4"), ("G3", "B3", "D4"), ("D4", "G4", "B4", "E5")),
              (50.0, 0.9, "A", ("E4", "A4", "C#5"), ("E3", "A3", "C#4"), ("E4", "A4", "C#5", "E5")),
              (50.9, 0.95, "D", ("D4", "F#4", "A4"), ("D3", "A3", "F#4"), ("D4", "A4", "D5", "F#5")))
    for t, dur, root, ss, br, ch in chords:
        chord(bus, t, dur - 0.02, root, ss, br, ch, 0.82, ("cl", t), ch_vel=1.15, release=0.45 if t < 50.5 else 0.55)
        bus.add(t, S.timpani(m(root + "2"), 0.72, seed=int(t), decay=0.9), wet=0.35)
    _drums(bus, t0, 14, 0.74, seed=500)
    bus.add(50.9, S.taiko(1.0, 48.0, seed=600, decay=0.8), wet=0.45)
    bus.add(50.9, S.cymbal(vel=0.7, decay=1.0, seed=23), wet=0.35)
    for i, name in enumerate(("D4", "F#4", "A4", "D5", "F#5", "A5", "D6")):
        bus.add(46.0 + i * 0.05, S.harp(m(name), vel=0.45), wet=0.6)
        bus.add(48.0 + i * 0.05, S.harp(m(name), vel=0.45), wet=0.6)


def quiet(bus):
    """After the landing: almost nothing, then one note for the ink."""
    bus.add(53.7, S.strings([m("D3"), m("A3"), m("E4"), m("F#4")], 1.75, vel=0.26, attack=0.9, release=0.7,
                            bright=0.55, players=4, seed="q1"), wet=0.65)
    bus.add(55.45, S.strings([m("G3"), m("B3"), m("D4"), m("A4")], 1.85, vel=0.24, attack=0.7, release=1.0,
                             bright=0.55, players=4, seed="q2"), wet=0.65)
    for i, name in enumerate(("D5", "F#5", "A5", "B5", "D6")):        # the feather going
        bus.add(EV["release"] + 0.03 + i * 0.13, S.harp(m(name), vel=0.46 - 0.035 * i, decay=1.9), wet=0.65)
    bus.add(EV["leaf_head"], S.harp(m("A5"), vel=0.50, decay=1.4), wet=0.6)
    bus.add(EV["leaf_head"] + 0.01, S.bell(m("A6"), vel=0.22, decay=0.8), wet=0.6)
    for i, name in enumerate(("D4", "A4", "D5", "F#5")):              # its eyes on us
        bus.add(EV["look_us"] + i * 0.055, S.harp(m(name), vel=0.46, decay=2.0), wet=0.65)
    # one note, as the ink touches the paper
    line(bus, [(EV["ink"] + 0.03, 3.10, "D5", 0.95, 1.1)], 0.45, 0.85, "ink", breathy=1.25, vib=1.1)
    bus.add(EV["seal"], S.harp(m("D3"), vel=0.40, decay=2.2), wet=0.7)
    bus.add(EV["tagline"] + 0.35, S.strings([m("D3"), m("A3"), m("F#4")], 1.55, vel=0.17, attack=0.8, release=0.7,
                                            bright=0.45, players=4, seed="end"), wet=0.75)
    bus.add(EV["tagline"] + 1.05, S.harp(m("D6"), vel=0.28, decay=1.6), wet=0.75)


def build(n):
    bus = Bus(n)
    alone(bus)
    edge(bus)
    held(bus)
    into_the_wind(bus)
    above_the_mist(bus)
    climax(bus)
    quiet(bus)
    return bus
