"""09. SH140, f2689-2976: the ridge. He looks at his star. Without looking he lays the end of his scarf round Pip (f2745-2785). When Pip leans on him he does not move any more, not a whisker. One very slow blink (f2949)."""
import numpy as np

from core import world as W
from lib import hero_kit as hk, hero_seat as seat, motion as mo


def apply(shot, scene, objs):
    a, pip, at = seat.ridge(shot, objs)
    a.head_yields([(2745, 2778)])
    star = tuple(W.STAR)
    face = tuple(at(0.0, 0.06, 0.24))
    a.pose(a.f0, mo.plus(seat.QUIET, {**seat.ARM, "arm.L": (-8, 17, 0), "elbow.L": 6, "wrist.L": (-30, 0, 0)}))
    a.mood(a.f0, dict(smile=0.6, wide=0.2, brow_up=0.35, pupil_big=0.7, mouth_open=0.08))
    a.look(a.f0, star, head=0.45)
    # a long breath out
    a.tweak(2716, {"torso": (8, 0, 4), "shoulders": (4, -8, 0)}, move=16, style="soft")
    a.mood(2716, seat.REST, move=16, style="soft")
    # f2736 Pip shivers a little: he sees it from the corner of his eye
    a.look(2736, face, head=0.10, move=8, blink=True)
    # f2745 the scarf: takes the end, lifts it over, lays it round. He looks back at the star on the way
    a.paw("L", 2747, (-0.10, 0.42, -0.20), "chest", move=9, style="soft", swivel=20)
    a.tweak(2748, {"grip.L": 0.85}, move=3)
    a.paw("L", 2760, tuple(at(0.04, 0.06, 0.54)), "world", move=11, style="soft", swivel=24)
    a.look(2756, face, head=0.40, move=9, blink=False)
    a.tweak(2762, {"torso": (4, 10, 10), "hips": (0, 4, 3), "head": (0, 0, 8)}, move=12, style="soft")
    a.paw("L", 2772, tuple(at(0.14, -0.04, 0.36)), "world", move=9, style="soft", swivel=14)
    seat.scarf_round_pip(a, at, 2752, a.f1 + 10)
    seat.together(a, at, 2783)
    a.tweak(2786, {"grip.L": 0.25, "torso": (4, 3, 7), "hips": (0, 1, 1), "head": (-3, 0, 6)}, move=11, style="soft")
    a.face(2770, smile=0.75, brow_up=0.3, move=8, style="soft")
    # until the lens has come round (f2842) he looks past Pip up to the star: straight at it the eye showed us only its white, a big tear (00, 23 Dec 00:00)
    brow, to = np.asarray(at(-0.42, 0.0, 0.62), float), np.asarray(at(1, 0, 0), float) - at(0, 0, 0)
    d = np.asarray(star, float) - brow
    flat, turn = float(np.hypot(d[0], d[1])), np.radians(38)
    past = tuple(brow + (np.array((d[0], d[1], 0.0)) / flat * np.cos(turn) + to * np.sin(turn)) * flat + (0, 0, d[2]))
    a.look(2790, past, head=0.5, move=12, blink=True)
    a.face(2792, brow_up=0.7, brow_sad=0.4, wide=0.4, blink=0.0, squint=0.0, move=10, style="soft")      # we see him from the side here: with REST the brow lay on the eye and he looked cross
    # f2805 the yawn: he hears it and keeps his face straight, nearly
    a.look(2818, face, head=0.0, move=6, blink=False)
    a.tweak(2827, {"head": (-3, 18, 6)}, move=6, style="soft", overlap=0)            # only the eyes go to Pip, the face stays where it is
    a.face(2822, {"smile.L": 0.95, "squint.L": 0.2}, move=8, style="soft")
    a.look(2842, star, head=0.45, move=9, blink=False)
    a.tweak(2854, {"head": (-3, 0, 6)}, move=9, style="soft", overlap=0)             # the lens is round: straight up to the star
    a.mood(2850, seat.REST, move=14, style="soft")
    # f2862 "I was not asleep." Of course not
    a.look(2861, face, head=0.0, move=5, blink=False)
    a.look(2872, star, head=0.45, move=8, blink=False)
    # f2893-2915 the weight arrives. The eyes go wide, everything else stops
    a.mood(2901, dict(smile=0.35, wide=0.45, brow_up=0.7, pupil_big=0.7), move=5, style="soft")
    a.look(2905, face, head=0.12, move=10, blink=False)
    a.tweak(2914, {"torso": (4, 2, 4), "shoulder.L": (6, -6)}, move=12, style="soft")
    a.mood(2927, dict(seat.REST, smile=0.6, brow_sad=0.25), move=16, style="soft")
    a.look(2934, star, head=0.40, move=18, blink=False)
    seat.breath(a)
    a.blink(2952, hold=2, down=9, up=12)                                         # the slowest blink in the film, shut from f2949 on
    a.keep_blinks = False
    for f in (2703, 2812, 2880):
        a.blink(f, down=4, up=6)
    a.finish()
    hk.cue(2752, "cloth_soft", pip, 0.35)
    hk.cue(2772, "cloth_soft", pip, 0.35)
    hk.cue(2716, "breath_out_slow", None, 0.3)
    hk.cue(2930, "purr", None, 0.35, until=3072)
    hk.breath(a, (2716, 2780, 2852, 2958), 0.3)
