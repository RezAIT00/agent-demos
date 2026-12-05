"""Lay every sound on the picture's timeline, put it in a space, and master."""
import os

import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import lfilter

from ..config import DURATION, EV, WORK
from . import score
from . import sfx as F
from . import synth as S

SR = S.SR
AUDIO = os.path.join(WORK, "audio")
DRIVE = 1.12


def places(bus):
    """The beds: wind, water, air."""
    # shots 1-4: wind in the cedars over near-silence, and a creek far below
    bus.add(0.0, F.wind(25.0, ((0.0, 0.0), (1.6, 1.05), (5.0, 1.30), (7.0, 0.9), (7.2, 0.30), (12.8, 0.32),
                               (13.0, 0.85), (13.9, 0.70), (14.2, 0.28), (17.8, 0.3), (18.2, 0.60), (21.3, 0.62),
                               (22.4, 0.80), (23.1, 1.5), (24.2, 2.0), (24.95, 2.2), (25.0, 0.0)),
                        seed="cedars"), wet=0.12)
    bus.add(0.0, F.creek(21.0, ((0.0, 0.0), (2.0, 1.15), (6.9, 1.15), (7.2, 0.30), (13.0, 0.90), (14.2, 0.30),
                                (18.0, 0.45), (21.0, 0.0))), wet=0.35)
    bus.add(5.2, F.bird(1.6, vel=0.20, seed="dawn-a", where=-0.5), wet=0.7)
    bus.add(21.45, F.bird(1.7, vel=0.45, seed="sun-a", where=0.4), wet=0.55)
    bus.add(21.9, F.bird(1.3, vel=0.30, seed="sun-b", where=-0.6), wet=0.6)
    # shot 5: nothing but air
    bus.add(25.0, F.rushing(3.0, ((0.0, 3.1), (0.12, 4.0), (0.7, 3.4), (1.35, 3.8), (2.05, 2.3), (2.75, 1.7),
                                  (2.93, 0.85), (3.0, 0.0)),
                            ((0.0, 700), (0.7, 950), (1.35, 560), (2.05, 760), (2.75, 520), (3.0, 420)), seed="fall"),
            wet=0.08)
    bus.add(EV["snap"], F.rushing(4.15, ((0.0, 0.0), (0.1, 1.05), (0.5, 0.65), (2.0, 0.52), (2.75, 0.18),
                                         (3.0, 0.070), (4.0, 0.10), (4.15, 0.0)),
                                  ((0.0, 700), (1.0, 620), (2.8, 420), (4.15, 500)), seed="held"), wet=0.12)
    # shot 6: the updraft
    bus.add(31.75, F.rushing(7.3, ((0.0, 0.0), (0.3, 1.7), (0.8, 0.95), (3.0, 0.75), (5.0, 0.85), (6.4, 1.15),
                                   (7.25, 1.7), (7.3, 0.0)),
                             ((0.0, 350), (0.6, 1300), (2.0, 800), (4.0, 1000), (7.3, 1500)), seed="up"), wet=0.15)
    # shot 7: high clear air
    bus.add(39.0, F.rushing(5.2, ((0.0, 0.8), (0.4, 0.32), (1.3, 0.24), (2.7, 0.20), (4.8, 0.22), (5.2, 0.0)),
                            ((0.0, 1800), (1.3, 900), (5.2, 1100)), seed="high"), wet=0.2)
    # shot 8: the valley below
    bus.add(44.0, F.rushing(8.1, ((0.0, 0.0), (0.2, 0.28), (4.0, 0.2), (7.7, 0.22), (8.1, 0.0)),
                            ((0.0, 900), (8.1, 800)), seed="valley"), wet=0.2)
    bus.add(44.0, F.waterfall(8.2, ((0.0, 0.0), (0.5, 0.55), (4.0, 0.42), (7.6, 0.25), (8.2, 0.0))), wet=0.3)
    # shot 9: a quiet morning on the far side
    bus.add(51.7, F.wind(6.6, ((0.0, 0.0), (0.5, 0.26), (2.9, 0.22), (3.1, 0.46), (3.9, 0.20), (5.6, 0.16),
                               (6.3, 0.0)), seed="far", whistle=0.2), wet=0.1)
    bus.add(51.9, F.waterfall(6.4, ((0.0, 0.0), (0.8, 0.20), (5.4, 0.18), (6.4, 0.0)), seed="far-fall", where=-0.6),
            wet=0.45)
    bus.add(53.35, F.bird(1.2, vel=0.30, seed="far-a", where=-0.45), wet=0.6)
    bus.add(55.05, F.bird(0.9, vel=0.22, seed="far-b", where=0.6), wet=0.6)


def creature(bus):
    """Everything the little one does, and what happens to it."""
    # shot 2: asleep, waking, stretching, a yawn, washing, a look out
    for i, t in enumerate((7.35, 8.45)):
        bus.add(t, F.breath(0.75, vel=0.55, seed=("sleep", i), lo=500, hi=1500), wet=0.2)
    bus.add(EV["wake"], F.grains(0.45, 120, 1200, 5000, 0.55, "wake", where=(-0.25, 0.25)), wet=0.25)
    bus.add(EV["wake"] + 0.05, F.voice(0.10, ((0, 900), (1, 1150)), vel=0.28, seed="mm"), wet=0.3)
    bus.add(EV["stretch"], F.grains(0.80, 90, 900, 4200, 0.55, "stretch", where=(-0.3, 0.3)), wet=0.25)
    bus.add(EV["stretch"] + 0.25, F.creak(0.5, vel=0.35, seed="nest", f=420), wet=0.3)
    bus.add(EV["yawn"] - 0.05, F.yawn(vel=1.1), wet=0.35)
    bus.add(EV["groom"], F.grains(0.80, 60, 2200, 6500, 0.50, "groom", where=(-0.1, 0.1), length=(0.015, 0.05),
                                  shape=[(0, 1), (0.8, 1)]), wet=0.2)
    for i in range(5):
        bus.add(EV["groom"] + 0.05 + i * 0.15, F.breath(0.09, vel=0.55, seed=("rub", i), lo=2000, hi=6000), wet=0.15)
    bus.add(EV["peek"] + 0.02, F.claws([0.0, 0.14], vel=0.55, seed="peek"), wet=0.35)
    # shot 3
    for key, p in (("ear_flick_l", -0.35), ("ear_flick_r", 0.35)):
        bus.add(EV[key], F.whoosh(0.13, 1200, 3200, vel=0.28, seed=key, where=(p, p)), wet=0.2)
    bus.add(EV["leaf_pass"] - 0.30, F.whoosh(0.75, 900, 2400, vel=0.30, seed="leafpass", where=(0.7, -0.6)), wet=0.25)
    bus.add(EV["leaf_pass"] - 0.15, F.rustle(0.45, vel=0.40, seed="leafpass-r"), wet=0.25)
    bus.add(EV["shrink"], F.voice(0.14, ((0, 1900), (0.4, 2600), (1, 2000)), vel=0.35, seed="eep", breath=0.4), wet=0.3)
    bus.add(EV["shrink"] + 0.05, F.grains(0.3, 100, 1500, 5000, 0.35, "shrink"), wet=0.2)
    # shot 4: claws on bark, one careful step at a time
    steps = [18.0 + i * 4 / 24 for i in range(9)]
    bus.add(0.0, F.claws(steps, vel=1.9, seed="creep", where=-0.15), wet=0.22)
    bus.add(18.55, F.creak(0.7, vel=0.45, seed="bough-a", f=240), wet=0.25)
    bus.add(EV["wiggle"] + 0.18, F.grains(0.55, 110, 1500, 5000, 0.5, "wiggle"), wet=0.2)
    bus.add(EV["wiggle"] + 0.78, F.voice(0.16, ((0, 2100), (1, 1500)), vel=0.35, seed="doubt", vib=0.03), wet=0.3)
    bus.add(0.0, F.claws([EV["scramble"] + i * 0.042 for i in range(8)], vel=2.7, seed="scramble"), wet=0.2)
    bus.add(EV["scramble"], F.rustle(0.4, vel=0.8, seed="moss"), wet=0.2)
    bus.add(EV["scramble"] + 0.02, F.voice(0.24, ((0, 2200), (0.3, 3200), (1, 2300)), vel=1.3, seed="slip", vib=0.04),
            wet=0.3)
    bus.add(20.9, F.creak(0.45, vel=0.55, seed="bough-b", f=200), wet=0.3)
    # the gust, the leaves torn away, the feather, the leap
    bus.add(EV["gust"] - 0.25, F.whoosh(2.1, 160, 1500, vel=3.4, seed="gust", where=(-0.9, 0.7), peak=0.42), wet=0.25)
    bus.add(EV["gust"], F.rushing(1.85, ((0.0, 0.3), (0.25, 2.3), (0.9, 1.7), (1.8, 2.4), (1.85, 0.0)),
                                  ((0.0, 260), (0.5, 800), (1.85, 650)), seed="roar"), wet=0.15)
    bus.add(EV["gust"] + 0.05, F.tearing(1.5, vel=1.6, seed="torn"), wet=0.2)
    bus.add(EV["feather_snatch"], F.whoosh(0.30, 1400, 4200, vel=0.55, seed="quill", where=(-0.5, 0.8)), wet=0.2)
    bus.add(EV["feather_snatch"] + 0.18, F.voice(0.14, ((0, 2000), (1, 2900)), vel=0.4, seed="oh"), wet=0.25)
    bus.add(0.0, F.claws([EV["leap"] + 0.10, EV["leap"] + 0.15], vel=1.2, seed="kick"), wet=0.25)
    bus.add(EV["leap"] + 0.10, F.whoosh(0.55, 400, 2600, vel=0.9, seed="off", where=(-0.2, 0.6)), wet=0.2)
    # shot 5: falling
    bus.add(25.06, F.voice(0.55, ((0, 2500), (0.2, 3100), (1, 1500)), vel=0.50, seed="falling", vib=0.05,
                           where=0.2), wet=0.45)
    bus.add(25.0, F.flutter(2.0, vel=0.85, rate=17, seed="loose",
                            level=((0.0, 0.9), (0.7, 0.6), (1.35, 0.8), (2.0, 0.1))), wet=0.15)
    for t, p, seed in ((25.35, 0.7, "pine-a"), (25.66, -0.5, "pine-b"), (26.30, 0.5, "pine-c")):
        bus.add(t, F.whoosh(0.34, 2600, 500, vel=0.7, seed=seed, where=(p, -p)), wet=0.2)
        bus.add(t + 0.06, F.grains(0.2, 160, 1500, 6000, 0.45, seed, where=(p - 0.3, p + 0.1)), wet=0.15)
    bus.add(EV["eyes_open"] - 0.02, F.breath(0.5, vel=1.6, seed="look", lo=900, hi=3200, shape=0.7), wet=0.3)
    bus.add(27.72, F.breath(0.24, vel=2.0, seed="crouch", lo=700, hi=2500, shape=0.8), wet=0.25)
    bus.add(EV["snap"] - 0.004, F.snap(vel=1.45), wet=0.30)
    bus.add(EV["snap"] + 0.12, F.flutter(1.5, vel=0.55, rate=22, seed="kite",
                                         level=((0.0, 1.0), (0.5, 0.45), (1.5, 0.0))), wet=0.2)
    bus.add(29.30, F.voice(0.20, ((0, 1700), (0.6, 2500), (1, 2400)), vel=0.32, seed="wow", breath=0.3), wet=0.5)
    # shot 6: the river of leaves, and the feather
    bus.add(32.0, F.whoosh(1.1, 250, 2600, vel=1.5, seed="lift", where=(-0.2, 0.2), peak=0.35), wet=0.25)
    bus.add(32.2, F.grains(6.7, 130, 1500, 6500, 0.55, "river", where=(-0.9, 0.9),
                           shape=[(0, 0.4), (0.6, 1.0), (3.0, 0.6), (5.0, 0.8), (6.7, 1.0)]), wet=0.3)
    for i, (t, p0, p1) in enumerate(((32.5, -0.8, 0.6), (33.7, 0.9, -0.5), (35.2, -0.6, 0.7), (36.4, 0.7, -0.8))):
        bus.add(t, F.whoosh(0.55, 500, 2200, vel=0.65, seed=("pass", i), where=(p0, p1)), wet=0.25)
    bus.add(36.9, F.whoosh(1.0, 3600, 1400, vel=0.35, seed="feather-near", where=(0.8, 0.05)), wet=0.35)
    # (the drawing that shows the quill in its teeth starts a frame and a half before the nominal time)
    bite = EV["catch"] - 0.065
    bus.add(bite - 0.01, F.thud(0.40, seed="chomp", f0=500, f1=240), wet=0.2)
    bus.add(bite, F.click(0.9, "teeth", f=4200, wood=1400).repeat(2).reshape(-1, 2) * 0.8, wet=0.3)
    # shot 7: out of the mist
    bus.add(38.85, F.whoosh(1.1, 300, 4200, vel=1.5, seed="burst", where=(0.0, 0.0), peak=0.2), wet=0.4)
    bus.add(40.3, F.flutter(1.3, vel=0.40, rate=13, seed="ears"), wet=0.3)
    bus.add(40.55, F.chirp(0.55, seed="joy", f=2700, where=0.1), wet=0.5)
    bus.add(40.70, F.chirp(0.45, seed="joy2", f=3200, where=0.1), wet=0.5)
    bus.add(41.65, F.whoosh(1.7, 300, 1100, vel=0.5, seed="bank", where=(0.6, -0.5)), wet=0.35)
    # shot 8: dragonflies and the leaves going down the valley
    for i, (t, dur, p, rate) in enumerate(((45.2, 1.3, (-0.9, -0.1), 37), (46.2, 1.0, (0.9, 0.2), 41),
                                           (47.1, 1.4, (-0.3, 0.9), 34), (47.9, 0.9, (0.6, -0.8), 44),
                                           (49.0, 1.5, (-0.8, 0.5), 39), (50.1, 1.2, (0.4, 0.95), 36))):
        bus.add(t, F.wings(dur, vel=1.05 if i % 2 else 0.8, rate=rate, seed=("fly", i), path=p), wet=0.2)
    bus.add(44.0, F.grains(7.8, 70, 1500, 6000, 0.40, "valley-leaves", where=(0.0, 0.8),
                           shape=[(0, 0.8), (4.0, 0.5), (7.8, 0.2)]), wet=0.35)
    # shot 9: a landing nobody would call graceful
    land = EV["land"]
    bus.add(land - 0.34, F.whoosh(0.40, 700, 3000, vel=0.85, seed="in", where=(-0.7, 0.25), peak=0.85), wet=0.15)
    bus.add(land - 0.01, F.thud(1.5, seed="hit", f0=150, f1=60, where=0.15), wet=0.25)
    bus.add(land, F.rustle(1.0, vel=1.35, seed="shaken", where=(-0.3, 0.8)), wet=0.25)
    bus.add(0.0, F.claws([land + 0.01, land + 0.05, land + 0.10, land + 0.30, land + 0.42, land + 0.47, land + 0.55],
                         vel=1.1, seed="scrabble", where=0.2), wet=0.2)
    bus.add(land + 0.03, F.creak(0.75, vel=0.75, seed="far-bough", f=210), wet=0.25)
    bus.add(land + 0.04, F.voice(0.16, ((0, 2300), (0.35, 2700), (1, 1300)), vel=0.55, seed="oof", breath=0.4,
                                 where=0.2), wet=0.3)
    for t, v in ((land + 0.16, 0.65), (land + 0.30, 0.8), (land + 0.45, 0.6)):
        bus.add(t, F.thud(v, seed=("roll", t), f0=120, f1=64, where=0.2), wet=0.2)
    bus.add(52.92, F.voice(0.09, ((0, 1600), (1, 2100)), vel=0.25, seed="huh", where=0.2), wet=0.3)
    bus.add(53.04, F.rustle(0.3, vel=0.45, seed="up", where=(0.0, 0.4)), wet=0.2)
    for i, t in enumerate((53.20, 53.51)):
        bus.add(t, F.breath(0.28, vel=2.1, seed=("pant", i), lo=900, hi=3000, where=0.2), wet=0.2)
    bus.add(53.93, F.grains(0.2, 80, 2500, 6000, 0.30, "take", where=(0.1, 0.3)), wet=0.2)
    bus.add(53.25, F.wings(1.4, vel=0.50, rate=38, seed="one", path=(-0.9, -0.1)), wet=0.3)
    bus.add(54.55, F.wings(0.9, vel=0.35, rate=40, seed="one-b", path=(-0.15, -0.95)), wet=0.35)
    bus.add(EV["release"] - 0.05, F.whoosh(1.5, 500, 2200, vel=0.75, seed="gift", where=(0.2, -0.75), peak=0.3),
            wet=0.4)
    bus.add(EV["leaf_head"], F.grains(0.12, 190, 1500, 4500, 1.9, "tap", where=(0.15, 0.25)), wet=0.25)
    bus.add(EV["leaf_head"] + 0.01, F.thud(0.16, seed="tap-t", f0=300, f1=180, where=0.2), wet=0.25)
    bus.add(EV["look_up"] + 0.12, F.voice(0.17, ((0, 1900), (0.7, 2500), (1, 2750)), vel=0.95, seed="hm",
                                          where=0.1), wet=0.35)
    bus.add(57.18, F.chirp(1.05, seed="hello", f=2900, where=0.05), wet=0.4)
    bus.add(57.31, F.chirp(0.85, seed="hello2", f=3450, where=0.05), wet=0.4)


def card(bus):
    """Paper, brush and stone."""
    ink = EV["ink"]
    bus.add(ink - 0.01, F.thud(0.22, seed="drop", f0=700, f1=280, where=-0.5), wet=0.35)
    bus.add(ink + 0.12, F.brush_stroke(1.56, ((0.0, 0.2), (0.15, 1.0), (0.40, 0.35), (0.50, 0.1), (0.62, 0.9),
                                              (0.93, 0.5), (1.0, 0.1), (1.12, 1.0), (1.45, 0.7), (1.56, 0.0)),
                                       vel=2.2, seed="title", where=(-0.55, 0.5)), wet=0.2)
    bus.add(EV["seal"] - 0.004, F.stamp(vel=1.9), wet=0.25)
    bus.add(EV["tagline"] + 0.02, F.brush_stroke(1.06, ((0.0, 0.5), (0.2, 0.9), (0.4, 0.4), (0.55, 0.8), (0.8, 0.5),
                                                        (1.06, 0.0)), vel=1.6, seed="tag", where=(-0.4, 0.4)), wet=0.2)


def limiter(x, ceiling=0.89, window=0.004, release=0.08):
    """Look-ahead peak limiting: never clips, never pumps hard."""
    peak = np.abs(x).max(1)
    k = int(window * SR) | 1
    hold = maximum_filter1d(peak, k * 2 + 1)
    need = np.minimum(1.0, ceiling / (hold + 1e-9))
    smooth_ = uniform_filter1d(need, k)
    a = np.exp(-1.0 / (release * SR))
    slow = lfilter([1 - a], [1, -a], smooth_, zi=[a * 1.0])[0]
    gain = np.minimum(smooth_, slow)
    return x * gain[:, None]


def render():
    n = int(round(DURATION * SR))
    music = score.build(n)
    beds = score.Bus(n)
    places(beds)
    fx = score.Bus(n)
    creature(fx)
    card(fx)
    hall = S.impulse(2.5, pre=0.028, seed=1)
    air = S.impulse(0.9, pre=0.015, seed=2, bright=0.8)
    mus = music.dry * 0.88 + S.reverb(music.send, hall) * 0.62
    bed = beds.dry + S.reverb(beds.send, air) * 0.45
    eff = fx.dry + S.reverb(fx.send, air) * 0.55

    # the fall is silent but for the air: the music stops dead, hall and all
    t = np.arange(n) / SR
    cut = np.interp(t, (0.0, 24.985, 25.045, EV["snap"] - 0.03, EV["snap"], DURATION),
                    (1.0, 1.0, 0.0, 0.0, 1.0, 1.0))
    mus *= cut[:, None]
    # and the valley's last chord clears before the landing
    clear = np.interp(t, (0.0, 51.85, 52.30, 52.9, 53.65, DURATION), (1.0, 1.0, 0.22, 0.12, 1.0, 1.0))
    mus *= clear[:, None]

    x = mus * 0.92 + bed * 0.80 + eff * 0.95
    x = S.band(x, lo=28.0)
    # the last half second goes to black and to silence together
    out = np.interp(t, (0.0, 0.05, EV["fade_out"] - 0.2, DURATION - 0.02, DURATION), (0.0, 1.0, 1.0, 0.0, 0.0))
    x *= out[:, None]
    stems = dict(music=mus, beds=bed, effects=eff)
    return x, stems


def build():
    os.makedirs(AUDIO, exist_ok=True)
    x, stems = render()
    peak = np.abs(x).max()
    x = x / (peak + 1e-9) * DRIVE                 # the loudest moments just lean on the limiter
    x = limiter(x)
    path = os.path.join(AUDIO, "soundtrack.wav")
    sf.write(path, x.astype(np.float32), SR, subtype="PCM_24")
    gain = DRIVE / (peak + 1e-9)
    for name, s in stems.items():
        sf.write(os.path.join(AUDIO, "stem_%s.wav" % name), (s * gain).astype(np.float32), SR, subtype="FLOAT")
    print("soundtrack %.2fs peak %.3f (pre-gain %.3f) -> %s" % (len(x) / SR, np.abs(x).max(), peak, path))
    return path


if __name__ == "__main__":
    build()
