"""09. SH130, f2497-2688: the sleigh. One paw on the hat, one round Pip. He points into the sky on every burst (f2541, f2589, f2637) and forgets the hat each time.
f2564-2622 one whole turn to his right, always with his face to the lens that goes round them: up on his knees over the backrest, up to the burst, past us, and in the dip (f2609) both leave the seat."""
import math

import numpy as np

from core import anim
from lib import hero_kit as hk, hero_path as hp, hero_seat as seat, hero_weather, motion as mo, stage

SIT = mo.plus(seat.SIT, {"torso": (-4, 0, 0), "head": (-2, 0, 0), "ears": (-20, 8, 0)})
POINT = {"hips": (-2, 6, -4), "torso": (-6, 8, -8), "head": (-4, 4, -2), "ears": (-10, 0, 0)}
BACK = {"hips": (-10, 0, 3), "torso": (-14, 0, 5), "neck": (-4, 0, 0), "head": (-10, 0, 6), "ears": (-20, 10, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs, on_path=False)
    a.head_yields()                                                            # where a paw holds on, the head squeezes past the arm
    hk.hide(shot, objs, "PRP_pole", "PRP_handlantern")
    R = seat.in_sleigh(a)
    F = a.F
    ins = lambda x, y, z: (lambda f: tuple(np.asarray(stage.in_sleigh((x, y, z), f), float).reshape(3)))
    ahead = lambda l, u, d=20.0: ins(l, -d, u)
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else ahead(6, 2, 4.0)
    a.pose(a.f0, SIT)
    a.mood(a.f0, dict(grin=0.8, wide=0.4, brow_up=0.7, smile=0.6))
    a.look(a.f0, ahead(2, 1), head=0.4)
    a.wind(a.f0, a.f1, (0, 0, 0))
    v = np.gradient(np.array([np.asarray(stage.sleigh(f).pos, float).reshape(3) for f in F]), axis=0) * 24
    a.wind_v = -0.30 * v + np.stack([1.2 * np.sin(F * 0.9), 1.2 * np.sin(F * 1.1 + 1), 1.0 * np.sin(F * 0.7)], 1)
    # Pip's far shoulder
    hold = ins(-0.33, 0.47, 0.56 + 0.20)
    a.paw("R", a.f0, hold, "world", move=1, swivel=10)
    a.paw("R", 2559, ins(-0.17, 0.93, 1.33), "world", move=9, swivel=10)         # Pip climbs onto the backrest: he holds on to the small foot
    a.paw("R", 2627, hold, "world", move=6, swivel=10)                           # and has him back in the seat after the dip
    a.paw("R", 2648, (0, 0, 0), "free", move=10)                                 # Pip stands at the dashboard now
    HAT = (0.52, 0.30, 0.90)
    a.paw("L", a.f0, HAT, "head", move=1, swivel=16)
    a.look(2522, ins(-0.24, 0.30, 0.85), head=0.45, move=7)                     # all right down there?
    a.face(2524, smile=0.9, brow_up=0.4, move=6)
    for f, l, u in ((2541, 8, 9), (2589, 5, 12), (2637, 9, 10)):
        T = ahead(l, u, 14.0)
        a.look(f - 4, T, head=0.6, move=6, blink=False)
        a.tweak(f, POINT, move=5, style="pop")
        a.paw("L", f, (0.35, 0.80, 0.62), "chest", move=5, style="pop", swivel=8)
        a.tweak(f, {"grip.L": 1.0, "index.L": 1.0}, move=4)
        a.mood(f, dict(wide=0.5, brow_up=1.0, mouth_o=0.7, pupil_big=0.4), move=4)
        if f == 2589:                                                           # the lens is behind him now: he throws himself round to the burst on the right of the picture, over Pip, and we have his profile with the mouth open
            a.look(f - 3, ahead(-11, 9, -9.0), head=1.0, move=6, blink=False)
            a.tweak(f, {"body": (0.06, -0.1, 0.30), "hips": (0, 0, 0), "torso": (-8, -14, 0), "head": (-10, 0, 0)}, move=6, style="pop")      # still up on his knees, looking out over the backrest
            a.mood(f + 2, dict(wide=0.8, brow_up=1.0, mouth_o=0.5, mouth_open=0.7, smile=0.4, pupil_big=0.4), move=4)
        if f != 2637:                                                           # ... the hat!
            a.tweak(f + (11 if f == 2541 else 15), BACK if f == 2541 else {**BACK, "hips": (0, 0, 0), "body": (0.02, -0.03, 0.22)}, move=8, style="soft")
            a.mood(f + 10, "delighted", move=6)
            a.tweak(f + 14, {"hat": (-26, 10, 0)}, move=6, style="soft")
            a.paw("L", f + 19, HAT, "head", move=5, style="snap", swivel=16)
            a.tweak(f + 19, {"grip.L": 0.7, "index.L": 0.0, "hat": (0, 0, 0)}, move=4)
            a.tweak(f + 22, {"hips": (-6, 0, 0), "torso": (2, 0, 0), "head": (-2, 0, 0)}, move=8, style="soft")
    # f2555-2583 Pip climbs onto the backrest behind him and spreads his arms, and the lens goes round behind them both: he turns and looks up at him, one paw on the small foot. Careful! ... look at you!
    a.look(2556, ins(-0.17, 0.80, 1.72), head=0.95, move=8, blink=True)
    a.tweak(2562, {"hips": (-2, -14, 0), "torso": (0, -42, 0), "head": (-4, 0, 6)}, move=9, style="soft")
    a.mood(2559, dict(wide=0.5, brow_up=0.8, brow_sad=0.35, smile=0.4, mouth_o=0.2), move=5)
    a.look(2577, lens, head=1.0, move=7, blink=False)                            # f2577 over his shoulder to us, who are right behind them now: did you see him?
    a.tweak(2575, {"body": (0.11, -0.1, 0.27), "hips": (0, 0, 0), "torso": (8, -20, 0), "head": (-2, 0, 4), "leg.L": (16, 10, 0), "leg.R": (10, 12, 0), "knee.L": 100, "knee.R": 96}, move=11, style="soft")      # up on his knees, round on the seat like a child at the rear window: the backrest hid his mouth
    a.mood(2574, "delighted", move=5)
    # he never turns back: round over the backrest, past us, and the dip throws him the rest of the way (one whole turn to his right, f2564-2622), so that his face stays with the lens
    turn = hk.keyed([(2497, 0.0, 1), (2564, 0.0, 1), (2575, -105.0, 11), (2589, -112.0, 8), (2597, -118.0, 6), (2606, -200.0, 9), (2622, -360.0, 16)], "soft")
    a.add("hips", np.array([(0.0, float(turn(f)), 0.0) for f in F]))
    a.look(2601, lens, head=0.9, move=6, blink=False)
    a.paw("R", 2606, (0.90, 0.15, 0.30), "chest", move=7, style="soft", swivel=8)      # lets go of the small foot before Pip flies
    # f2609 the dip: nothing under him for a moment
    q = (F - 2609) / 16.0
    up = np.where((q > 0) & (q < 1), 4 * q * (1 - q), 0) * 0.17
    a.base += np.einsum("nij,j->ni", R, np.array((0, 0, 1.0))) * up[:, None]
    a.tweak(2612, {"leg.L": (100, 18, 0), "leg.R": (92, 20, 0), "knee.L": 20, "knee.R": 34, "torso": (-14, 0, 0), "head": (-12, 0, 0), "ears": (20, 10, 0), "shoulders": (0, 14, 0), "body": (0, 0, 0.12)}, move=5, style="snap")
    a.tweak(2621, {"body": (0, 0, 0.0)}, move=8, style="soft")
    a.paw("L", 2613, (0.95, -0.30, 0.40), "chest", move=5, style="snap", swivel=8)
    a.tweak(2613, {"grip.L": 0.0}, move=4)
    a.mood(2612, dict(wide=0.9, brow_up=1.0, mouth_open=1.0, smile=0.8), move=4)
    a.look(2615, lens, head=0.5, move=6, blink=False)
    a.tweak(2626, {"leg.L": (74, 10, 0), "leg.R": (68, 12, 0), "knee.L": 62, "knee.R": 48, "torso": (16, 0, 0), "hips": (6, 0, 0), "head": (-10, 0, 0), "ears": (-20, 20, 0), "shoulders": (0, 0, 0), "body": (0, 0, -0.02)}, move=3, style="slam")
    a.tweak(2632, {"torso": (0, 0, 0), "hips": (-6, 0, 0), "body": (0, 0, 0)}, move=6, style="soft")
    a.mood(2627, dict(blink=1.0, grin=0.9, smile=0.9), move=3)
    a.laugh(2627, 2638, every=6, size=0.9)
    a.face(2636, dict(blink=0.0, wide=0.7), move=3)                             # the third burst: eyes open again (the mood of f2637 does not know the lids, it was written before them)
    a.paw("L", 2637, (1.05, 0.05, 0.85), "chest", move=5, style="pop", swivel=8)  # out to the side, clear of the cheek: the lens is ahead on his left, a paw that points forward would cover his face
    a.paw("L", 2645, (1.0, 0.15, 0.10), "chest", move=6, style="soft", swivel=12)  # and down again on the outside
    # f2648 he sits up (the sleigh climbs, so upright means forward): the train! It runs on their right, far below. One paw on the edge, nose over it, neck and neck
    train = lambda f: tuple(np.asarray(stage.train_point("loco", f, shot="SH130"), float).reshape(3))
    a.tweak(2650, {"body": (0, 0, 0.10), "hips": (4, 8, 2), "torso": (6, 18, 6), "neck": (0, 0, 0), "head": (2, 0, -8), "ears": (-6, -6, 0), "leg.L": (52, 10, 0), "leg.R": (48, 12, 0)}, move=9, style="pop")
    a.look(2645, train, head=0.05, move=5, blink=False)                          # mostly with the eyes: the lens is on his other side
    a.mood(2649, dict(mouth_open=0.55, smile=0.85, brow_up=0.9, wide=0.7), move=5)          # an open mouth: a grin with the eyes to the side looks sly (00)
    a.paw("R", 2651, ins(-0.45, 0.02, 0.70), "world", move=6, swivel=14)
    a.paw("L", 2650, (0.30, 0.52, -0.34), "chest", move=6, style="soft", swivel=12)
    a.tweak(2650, {"index.L": 0.0, "grip.L": 0.5, "grip.R": 0.6}, move=6)
    # f2660 did you see that? To us: chest and head come round to the lens. No blink on this turn: f2660 would be a half open lid (00)
    a.look(2654, lens, head=0.95, move=7, blink=False)
    a.tweak(2662, {"body": (0.03, 0, 0.14), "hips": (4, 6, -2), "torso": (4, 20, -4), "head": (-2, 0, 6), "ears": (6, -4, 0)}, move=8, style="soft")
    a.mood(2662, dict(mouth_open=0.7, smile=0.9, brow_up=0.9, wide=0.6, pupil_big=0.5), move=6, style="soft")
    a.tweak(2680, {"head": (-3, 0, 12)}, move=8, style="soft")
    a.breathe([(a.f0, 26, 1.0), (2609, 20, 0.0), (2628, 40, 1.4), (2660, 14, 1.4)])
    a.alive(energy=0.8, blinks=False, shift=0)
    for f in (2510, 2523, 2566, 2584):
        a.blink(f)
    # the tail goes up inside the backrest and streams away over its top, it does not go through the wood
    # while the lens is behind him (f2560-2606) it lies on the seat, inside the back board; in his turn it swings round on the far side of him (his right), never between his face and the lens
    def tail(f, j):
        up = np.array((0.26, 0.40, 2.4) if j < 3 else (0.26 + 0.9 * math.sin(f / 5.0 - j * 1.0), 3.0, 1.55 + 1.3 * math.sin(f / 4.0 - j * 1.25)))
        low = np.array((0.42, 0.05, 0.55) if j < 3 else (0.40, -0.9, 0.50))
        if f < 2606:
            q = up + (low - up) * float(mo.smooth((f - 2560) / 12.0))
        else:
            p = float(mo.smooth((f - 2606) / 17.0))
            q = (1 - p) ** 2 * low + 2 * p * (1 - p) * np.array((-1.9, 0.3, 0.9)) + p * p * up
        return np.asarray(stage.in_sleigh(tuple(q), min(max(f, 2497), 2688)), float).reshape(3)
    a.pull("tail", a.f0 - 40, a.f1 + 40, tail)
    hero_weather.soft_ears(a)
    a.finish()
    p = lambda f: np.asarray(stage.sleigh(f).pos, float).reshape(3)
    for f, s in ((2541, 0.6), (2589, 0.6), (2637, 0.7)):
        hk.cue(f + 1, "cat_wow", p(f), s)
    for f in (2560, 2608):
        hk.cue(f, "hat_catch", p(f), 0.3)
    hk.cue(2611, "cat_whoop", p(2611), 0.9)
    hk.cue(2625, "seat_thump", p(2625), 0.6)
    hk.cue(2628, "cat_laugh", p(2628), 0.6)
