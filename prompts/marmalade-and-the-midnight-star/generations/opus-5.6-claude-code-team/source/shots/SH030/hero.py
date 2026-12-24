"""09. SH030, f625-816: the lamplighter's dance. Fast between the lamps, hanging still in the taps (f641, f689, f737, f785). Pole in the left paw (the lamps are on his left), lantern on the tail,
right paw free for a star from Hazel and a hat for her. Each tap is a different idea: stretch, pirouette, without looking, jump."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, hero_path as hp, motion as mo, stage

GLASS = {f: (-3.2 + 0.06, y, 2.60) for f, y in zip(hp.TAPS, (-52.0, -46.0, -40.0, -34.0))}
SKIP = {"arm.R": (4, -20, 0), "elbow.R": 40, "hips": (0, 0, 0), "torso": (-6, 0, 0), "head": (-4, 0, 0), "tail": (34, 0, 8), "ears": (4, 0, 0)}
TAP1 = {"body": (0.03, 0.0, 0.040), "hips": (-4, 4, -10), "torso": (-10, 6, -16), "neck": (-4, 0, -4), "head": (-16, 10, -6), "arm.R": (-30, 34, 0), "elbow.R": 16, "wrist.R": (-30, 0, 0), "grip.R": 0.0, "tail": (40, -26, 8), "ears": (10, 0, 0)}
TAP2 = {"body": (0.0, 0.0, 0.045), "hips": (-8, 0, 8), "torso": (-16, -4, 6), "neck": (0, 0, 0), "head": (-12, 14, 12), "arm.R": (-30, 46, 0), "elbow.R": 14, "wrist.R": (-20, 0, 0), "grip.R": 0.1, "tail": (46, 18, 10), "ears": (8, 0, 0)}
TAP3 = {"body": (0.0, 0.0, 0.01), "hips": (-4, -8, 6), "torso": (-8, -6, 4), "head": (-6, -26, 8), "arm.R": (30, -6, 0), "elbow.R": 100, "tail": (30, 10, 8)}
OH = {"body": (0.0, -0.03, -0.02), "hips": (-8, 0, 0), "torso": (-16, 0, 0), "head": (2, 0, 0), "arm.R": (20, 40, 0), "elbow.R": 70, "grip.R": 0.0, "ears": (16, -10, 0), "tail": (56, 0, -4)}
LIMBO = {"body": (0.0, 0.055, -0.075), "hips": (-34, 0, 4), "torso": (-46, 0, 4), "neck": (-4, 0, 0), "head": (14, 0, 6), "arm.R": (-30, 66, 0), "elbow.R": 24, "wrist.R": (-24, 0, 0), "grip.R": 0.0, "tail": (34, 0, 4), "ears": (-20, 10, 0)}
PAST = {"body": (0.0, 0.01, 0.0), "hips": (2, -10, 0), "torso": (-2, -22, 4), "head": (0, -34, 8), "arm.R": (-10, 30, 0), "elbow.R": 50, "tail": (30, 0, 8)}
WIND = {"body": (0.0, -0.02, -0.075), "hips": (22, 0, 0), "torso": (18, 0, 6), "neck": (-10, 0, 0), "head": (-24, 0, 0), "arm.R": (-52, 14, 0), "elbow.R": 20, "tail": (4, 0, -4), "ears": (-22, 8, 0)}
TAP4 = {"body": (0.0, 0.0, 0.0), "hips": (-8, 0, -8), "torso": (-20, 6, -12), "head": (-10, 8, -4), "arm.R": (-44, 52, 0), "elbow.R": 20, "grip.R": 0.0, "leg.L": (62, 6, 0), "knee.L": 92, "ankle.L": -20, "leg.R": (-34, 4, 0), "knee.R": 34, "ankle.R": -50,
        "tail": (30, -10, 6), "ears": (-14, 4, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs, energy=1.0)
    a.head_yields()
    F = a.F
    way = lambda f: tuple(hp.at(f, "SH030").pos[:2])
    # ------------------------------------------------ feet: skips between the lamps, planted under the taps
    base, yaw = a.base.copy(), a.yaw.copy()
    a.walk(625, 635, None, "skip", cycle=32, phase=0.0, start="moving", end="stand", arms={"L": 0, "R": 0.45})
    a.step("L", 638, (0.0, 0.05), move=4)
    a.step("R", 641, (0.03, -0.09), move=4)
    # f644-655 one turn, thrown
    a.jump(645, 654, 0.13, turn=360, crouch=0.05, legs={"leg.L": (30, 6, 0), "knee.L": 80, "leg.R": (-6, 4, 0), "knee.R": 20, "ankles": -40})
    a.walk(657, 676, None, "skip", cycle=24, phase=0.0, start="join", end="join", arms={"L": 0, "R": 0.4})
    # f680-689 a pirouette on the right toe, straight into the tap
    a.jump(677, 687, 0.11, turn=360, crouch=0.06, legs={"leg.L": (58, 26, 0), "knee.L": 112, "ankle.L": -40, "leg.R": (-4, 2, 0), "knee.R": 24, "ankle.R": -34})
    a.step("L", 694, (0.0, 0.10), move=4)
    a.walk(698, 748, None, "skip", cycle=26, phase=0.0, start="join", end="stand", arms={"L": 0, "R": 0.5})
    # under the tower: quick low steps
    a.walk(752, 774, None, "run", cycle=10, start="join", end="stand", arms=0, bounce=0.004, lean=0, lift=0.06, drop=2, yaw=5, chest=4)
    a.jump(779, 791, 0.34, crouch=0.09)
    a.step("L", 797, (0.0, 0.10), move=4)
    a.walk(801, 816, None, "skip", cycle=28, phase=0.5, start="join", end="moving", arms={"L": 0, "R": 1})
    # ------------------------------------------------ poses
    a.pose(a.f0, SKIP)
    a.mood(a.f0, "delighted")
    a.pose(641, TAP1, move=6, style="pop")
    a.pose(651, mo.plus(SKIP, {"arm.R": (0, 80, 0), "elbow.R": -20, "torso": (-8, 0, 0)}), move=6, style="soft")
    # f665 the star: the right paw goes out without a look, the look comes after the bite
    a.pose(661, SKIP, move=6, style="soft")
    a.tweak(665, {"torso": (-6, -14, 6), "head": (-4, -10, 6)}, move=6)
    a.paw("R", 665, (0.75, 0.55, -0.02), "chest", move=6)
    a.tweak(666, {"grip.R": 0.85}, move=2)
    a.paw("R", 673, (0.46, 0.92, 0.60), "head", move=5, swivel=10)                     # hat to Hazel, who runs a step or two ahead on his right: a small bow towards her
    a.tweak(673, {"torso": (12, -8, 4), "head": (12, -6, 8), "hat": (18, -8, 0)}, move=5)
    a.tweak(680, {"hat": (0, 0, 0), "torso": (-6, 0, 0), "head": (-4, 0, 0)}, move=5)
    a.paw("R", 681, at=(0, 0, 0), space="free", move=6)
    a.pose(689, TAP2, move=5, style="pop")
    a.pose(702, SKIP, move=7, style="soft")
    # f706 bites, chews, taps the third one without looking
    a.paw("R", 702, (0.30, 0.96, -0.30), "chest", move=8, style="soft", swivel=4)      # from below and in front, not through the cheek
    a.paw("R", 707, (0.02, 1.44, -0.54), "head", move=4, swivel=2)
    a.paw("R", 716, (0.42, 0.62, -0.16), "chest", move=6, swivel=20)
    a.tweak(708, {"head": (10, 0, 0)}, move=3)
    a.tweak(712, {"head": (-8, 0, 6)}, move=4)
    a.pose(737, TAP3, move=6, style="soft", keep=("grip.R",))
    # f749 oh
    a.paw("R", 750, (0.55, 0.5, 0.45), "chest", move=4, style="snap")
    a.pose(750, OH, move=4, style="snap")
    a.pose(759, LIMBO, move=6, style="soft")
    a.paw("R", 757, (0, 0, 0), "free", move=5)
    a.pose(769, PAST, move=6, style="pop")
    a.pose(778, WIND, move=5, style="soft")
    a.pose(785, TAP4, move=5, style="snap")
    a.pose(792, mo.plus(WIND, {"body": (0, 0.02, 0.02), "arm.R": (40, 30, 0)}), move=5, style="soft")
    a.pose(800, SKIP, move=7, style="pop")
    # ------------------------------------------------ the pole
    side = hk.keyed([(600, (0.15, -0.62, 0.78), 1), (641, (0.15, 0.1, 1.0), 8), (648, (0.96, 0.05, 0.28), 6), (658, (0.15, -0.62, 0.78), 7), (680, (0.10, -0.05, 1.0), 6), (700, (0.15, -0.62, 0.78), 9), (737, (0.4, 0.0, 0.9), 9),
                     (747, (0.2, -0.75, 0.62), 7), (758, (0.55, -0.70, -0.18), 6), (770, (0.1, -0.5, 0.86), 8), (778, (0.25, -0.35, 0.9), 6), (800, (0.15, -0.62, 0.78), 9)])
    slide = hk.keyed([(600, -0.66, 1), (641, -0.75, 8), (650, -0.10, 6), (660, -0.66, 8), (680, -0.70, 6), (700, -0.66, 8), (737, -0.70, 8), (750, -0.40, 8), (770, -0.66, 8), (800, -0.66, 8)])
    if objs.get("PRP_pole") is not None:
        a.stick(objs["PRP_pole"], "L", hk.own(a, side), slide=slide, front=hk.own(a, lambda f: (1.0, 0.0, -0.05)), touch=[(f, g, 7, 6) for f, g in GLASS.items()])
    REST = (0.22, 0.50, -0.30)
    a.paw("L", a.f0, REST, "chest", move=1, swivel=10)
    for f, at, mv, back in ((641, (0.62, 0.22, 0.74), 6, 649), (689, (0.62, 0.20, 0.76), 5, 698), (737, (0.62, -0.02, 0.70), 7, 746), (785, (0.66, 0.24, 0.72), 5, 796)):
        a.paw("L", f, at, "chest", move=mv, style="pop")
        a.paw("L", back, (0.72, 0.25, -0.05) if f == 641 else REST, "chest", move=7, swivel=10)
    a.paw("L", 659, REST, "chest", move=6, swivel=10)
    a.paw("L", 757, (0.80, 0.10, 0.05), "chest", move=6)
    a.paw("L", 770, REST, "chest", move=7, swivel=10)
    # ------------------------------------------------ eyes and face
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: way(f + 60) + (1.2,))
    a.look(a.f0, lens, head=0.5)                                                # in he skips, and he knows that we are there
    a.look(633, GLASS[641], head=0.6, move=5, blink=False)
    a.look(646, lens, head=0.8, move=4, blink=False)                            # the first whirl: the same, the head finds us first
    a.look(661, lambda f: way(f + 60) + (1.0,), head=0.4, move=6, blink=False)
    a.look(668, lambda f: tuple(np.ravel(stage.HAZEL_030.at(f)).tolist()[:2]) + (0.62,), head=0.6, move=5, blink=False)
    a.look(681, lens, head=0.8, move=5, blink=False)                            # the whirl the way dancers do it: the head stays with us, whips round first and has us again before the tap, which needs no look
    a.look(697, lambda f: way(f + 60) + (1.1,), head=0.5, move=7)
    a.look(710, lens, head=0.45, move=6, blink=False)                           # both cheeks full, and he looks at us: what?
    a.look(728, (1.5, -34.5, 1.2), head=0.35, move=8)
    a.look(747, (-1.6, -36.0, 1.5), head=0.5, move=4, blink=False)
    a.look(757, (-1.5, -36.6, 2.1), head=0.2, move=5, blink=False)
    a.look(768, (-1.9, -38.2, 1.4), head=0.7, move=5, blink=False)
    a.look(775, GLASS[785], head=0.6, move=5)
    a.look(795, lens, head=0.45, move=7, blink=False)                           # all four! Did you see?
    a.mood(641, dict(smile=0.8, brow_up=0.8, mouth_o=0.25, wide=0.3), move=5)
    a.mood(647, "delighted", move=5)
    a.mood(673, {"smile": 0.9, "blink.R": 0.95, "brow_up.L": 0.9, "squint.R": 0.5}, move=3)      # a wink with the hat
    a.mood(680, "delighted", move=5)
    a.mood(688, dict(smile=1.0, wide=0.3, brow_up=0.9, mouth_open=0.4, pupil_big=0.4), move=4)       # round, tap, and he has us again: eyes open. The blink comes after it
    a.blink(695)
    a.mood(698, "content", move=6)
    a.face(703, mouth_open=0.9, move=4)
    a.mood(708, dict(cheek_puff=0.9, smile=0.6, squint=0.4), move=2)
    a.add("jaw", lambda f: (4 + 4 * math.sin(f * 2 * math.pi / 7), 0, 0), 709, 746, fade=3)
    a.mood(737, dict(cheek_puff=0.7, smile=0.8, squint=0.5, brow_up=0.2), move=6)
    a.mood(750, "startled", move=3)
    a.mood(759, dict(grin=0.7, wide=0.6, brow_up=0.8, brow_sad=0.4), move=4)
    a.mood(769, dict(smile=0.8, brow_up=0.9, wide=0.3, mouth_o=0.3), move=5)
    a.mood(778, "determined", move=4)
    a.mood(785, "delighted", move=4)
    hk.lantern_tail(a, objs)
    a.breathe([(a.f0, 34, 1.0)])
    a.alive(energy=0.8, shift=0, blinks=False)
    for f in (634, 657, 681, 716, 731, 775, 803):
        a.blink(f)
    a.finish()
    hk.check_touch(a)
    # ------------------------------------------------ sound
    hk.steps(a, strength=0.4)
    for f, g in GLASS.items():
        hk.cue(f, "pole_tap", g, 0.6)
    p = hp.at
    hk.cue(648, "cloth_swish", None, 0.5)
    hk.cue(654, "land", None, 0.4)
    hk.cue(665, "paw_take", None, 0.3)
    hk.cue(673, "hat_tip", None, 0.3)
    hk.cue(681, "cloth_swish", None, 0.6)
    hk.cue(708, "bite", None, 0.5)
    hk.cue(749, "gasp_cat", None, 0.5)
    hk.cue(757, "cloth_swish", None, 0.4)
    hk.cue(779, "jump", None, 0.4)
    hk.cue(791, "land", None, 0.6)
    hk.breath(a, (655, 700, 772, 797), 0.3)
