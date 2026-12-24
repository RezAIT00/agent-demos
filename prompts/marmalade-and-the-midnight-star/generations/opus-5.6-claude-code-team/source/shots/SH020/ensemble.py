"""10. SH020, The Hero and the Sneeze (f481-624). His shot. Far behind and out of focus: CRD_06 and CRD_24 with the garland, an old couple. A third of the frame away from his face, still on f545-600 except for the sneeze (f561)."""
import math

import numpy as np

from core import allow, world as W
from lib import ensemble as en, motion as mo, stage

A = stage.A                                                       # takes a vector
SNEEZE = 561
LAUGH = 604                           # from here on the old rabbit laughs until the cut
MOUTH = (0.12, 0.94, -1.00)           # a paw before the mouth (space "head")
HIM = (0.0, -14.5, 0.9)


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    crew(C)
    couple(C)
    C.cue(604, "laugh_far", (-1.1, -9.2, 0.9), 0.2)
    C.finish()


def crew(C):
    """The cat on tiptoe gets the snow of the bough on its head, stays frozen, then wipes it off. The rabbit jumps, holds its heart, breathes out."""
    kit = {}
    for i, (k, (x, y), yaw) in enumerate(stage.TREE_CREW):
        if k in C.o:
            kit[k] = C.actor(k, (x, y), yaw, energy=0.8, detail=1)
            kit[k].eyes_open(SNEEZE - 2, SNEEZE + 22)
    a, b = kit.get("CRD_06"), kit.get("CRD_24")
    if a is not None:                                           # on tiptoe, both arms up; hangs, looks, hangs
        up = mo.POSES["reach_up.R"]
        a.pose(a.f0, up)
        a.tweak(a.f0, {"arm.L": (120, 10, 0), "elbow.L": 30}, 1, "float")
        a.hand("LR", a.f0, "pinch", 1)
        a.look(a.f0, a.base[0] + en.turned(172, 0.6, 0.1, 1.9), head=0.6)
        a.mood(a.f0, "content")
        a.pose(500, {"torso": (4, 24, 0), "arm.R": (40, 10, 0), "elbow.R": 60, "arm.L": (60, 6, 0), "elbow.L": 50}, 11, "soft")      # takes the next piece
        a.hand("LR", 498, "hold", 6)
        a.look(498, lambda f: b.base[0] + (0, 0, 0.9) if b is not None else HIM, head=0.8)
        a.pose(522, up, 12, "soft")
        a.hand("LR", 522, "pinch", 8)
        a.tweak(523, {"arm.L": (126, 14, 0), "elbow.L": 24, "torso": (-12, 0, 5)}, 12, "soft")
        a.look(520, a.base[0] + en.turned(172, 0.6, -0.2, 1.9), head=0.6)
        f = SNEEZE + 6                                          # the snow comes down: hunched, eyes shut, nothing moves for ten frames
        a.pose(f, {"torso": (16, 0, 0), "head": (14, 0, 0), "body": (0, 0, -0.045), "arms": (34, 34, 0), "elbows": 112, "shoulders": (4, 22, 0), "ears": (-34, 26, 0), "tail": (58, 0, 0)}, 3, "snap")
        a.hand("LR", f, "splay", 2, "snap")
        a.mood(f - 1, dict(blink=1.0, frown=0.6, nose_scrunch=0.7, brow_down=0.4), 2)
        a.pivot(f + 14, 172 - 140, move=9, first="R")           # turns round to him: who was that? (the outline must read without sharpness: 00, 22 Dec)
        a.face(f + 8, {"blink.L": 0.0, "brow_up.L": 0.9}, move=4)
        a.look(f + 8, HIM, head=0.9, move=6)
        a.mood(f + 12, "startled", 4)
        a.pose(f + 16, {"hips": (24, 0, 0), "torso": (30, 0, -4), "neck": (-12, 0, 0), "head": (-24, 0, -8), "body": (0, -0.03, -0.03), "arms": (-34, 44, 0), "elbows": 18, "ears": (24, 8, 0), "tail": (64, 0, 0)}, 7, "pop")      # bent far forward, neck long, arms behind, tail up
        a.hand("LR", f + 15, "splay", 4, "pop")
        a.step("L", f + 17, (0.02, 0.09), move=6, lift=0.05)
        a.tweak(f + 27, {"torso": (35, 0, 5), "head": (-26, 0, 10)}, 8, "soft")                          # and from the other side
        a.pose(f + 38, {"hips": (6, 0, 0), "torso": (10, 0, 0), "head": (-2, 0, 0), "arm.L": (50, -22, 0), "arm.R": (50, -22, 0), "elbows": 104, "shoulders": (2, 8, 0)}, 8, "pop")      # holds its belly
        a.step("L", f + 38, (0.0, 0.03), move=6, lift=0.04)
        a.mood(f + 37, "delighted", 5)
        a.laugh(f + 38, f + 62, every=6.5, size=1.4)
    if b is not None:                                           # hands it up
        b.pose(b.f0, "carry")
        b.hand("LR", b.f0, "hold", 1)
        b.look(b.f0, lambda f: a.base[0] + (0, 0, 1.6) if a is not None else HIM, head=0.6)
        b.tweak(497, {"arms": (92, 4, 0), "elbows": 20, "torso": (-6, 0, 0)}, 10, "soft")
        b.tweak(511, {"arms": (40, -10, 0), "elbows": 70, "torso": (6, 0, 0)}, 12, "soft")
        b.mood(b.f0, "content")
        f = SNEEZE + 3
        b.jump(f, f + 11, 0.24, turn=92, crouch=0.03)
        b.mood(f, "startled", move=2)
        b.look(f + 1, HIM, head=0.9, move=4)
        b.tweak(f + 2, {"arms": (24, 88, 0), "elbows": 34, "shoulders": (6, 16, 0), "ears": (-20, 16, 0), "tail": (50, 0, 0), "torso": (-10, 0, 0)}, 3, "snap")
        b.hand("LR", f + 2, "splay", 2, "snap")
        b.tweak(f + 13, {"shoulders": (8, 24, 0), "ears": (-26, 20, 0), "tail": 0, "torso": (12, 0, 0), "head": (-4, 0, 0), "body": (0, 0, -0.03), "arms": (64, 46, 0), "elbows": 116}, 6, "pop")
        for q in "LR":                                          # both paws before the mouth, elbows wide: oh no!
            b.paw(q, f + 13, at=(0.20, 0.92, -1.02), space="head", move=6)
            b.palm(q, f + 11, f + 44, face=(-0.2, -1.0, 0.1), fingers=(-0.5, 0.1, 0.85), blend=5)
        b.hand("LR", f + 12, "open", 4)
        b.mood(f + 14, dict(wide=1.0, brow_up=1.0, brow_sad=0.8), 4)
        b.tweak(f + 24, {"torso": (17, 0, 5), "head": (-6, 0, 7)}, 8, "soft")
        b.paw("LR", f + 45, space="free", move=9)                # phew
        b.tweak(f + 46, {"shoulders": 0, "ears": 0, "torso": (-5, 0, 4), "arms": (12, -20, 0), "elbows": 34}, 9, "soft")
        b.hand("LR", f + 46, "rest", 8)
        b.mood(f + 42, dict(smile=0.9, brow_sad=0.35, brow_up=0.5, mouth_open=0.3), 6)
        C.cue(SNEEZE + 6, "soft_drop", (-0.9, -9.3, 0.1), 0.2)


def couple(C):
    """Arm in arm, a few steps to the right; from f514 on they stand and look at the lights, well clear of his face, so that they are there for the sneeze. The cat has to laugh; the old rabbit is late, looks round and wishes him good health."""
    pair = []
    stop = 514
    for i, (k, dy) in enumerate((("CRD_01", 0.0), ("CRD_08", -0.42))):
        if k not in C.o:
            continue
        w = lambda f, dy=dy, i=i: (2.37 - 0.36 * (1 - i) + 0.08 * i - 0.021 * max(0.0, stop - 4 * i - f) - 0.05 * i, -8.6 + dy)
        a = C.actor(k, w(C.first), 90, energy=0.8, detail=1)
        a.eyes_open(SNEEZE - 2, C.last + 2)
        cut = stop - 4 * i
        en.go(a, a.f0, cut, w, gait="walk", cycle=(25, 27)[i], phase=0.37 * i, face=90.0, start="moving", end="stand", arms={"L": 0.7 * i, "R": 0.7 - 0.7 * i})
        a.paw("RL"[i], a.f0, at=lambda f, w=w, i=i: A((w(f)[0] + (0.24, -0.20)[i], -8.81, 0.60)), space="world", move=1)
        a.look(a.f0, lambda f, w=w, i=i: (w(f)[0] + 0.3, -8.6 - 0.42 * (1 - i), 0.95), head=0.5)
        a.look(508 + 7 * i, (1.5, -2.0, 7), head=0.6)
        a.mood(a.f0, "content")
        a.paw("RL"[i], SNEEZE + (5, 12)[i], space="free", move=5)
        pair.append(a)
    if len(pair) < 2:
        return
    a, b = pair
    f = SNEEZE + 5                                              # the cat wants to run and help; the old rabbit holds it back by the coat: leave him, he is all right
    a.mood(f, "startled", 2)
    a.tweak(f + 1, {"shoulders": (4, 20, 0), "ears": (-14, 12, 0), "torso": (-6, 0, 0)}, 3, "snap")
    a.look(f + 1, HIM, head=0.9, move=5)
    a.pivot(f + 9, -48, move=9, first="L")
    a.lean(f + 14, forward=17, left=0, move=6, style="pop")
    a.tweak(f + 13, {"shoulders": (0, 6, 0), "ears": (20, 6, 0), "torso": (14, 0, 0), "head": (-16, 0, 0), "arms": (74, 26, 0), "elbows": 6, "tail": (50, 0, 0)}, 6, "pop")
    a.hand("LR", f + 11, "splay", 4, "pop")
    a.mood(f + 11, "worried", 4)
    a.face(f + 12, mouth_open=0.6, wide=0.7, move=4)
    for j in range(5):                                          # runs on the spot
        a.step("LR"[j % 2], f + 15 + 5.5 * j, (0.0, -0.05), move=5, lift=0.10, peel=34)
    a.add("torso", lambda q: (4 * math.sin(2 * math.pi * q / 11), 5 * math.sin(2 * math.pi * q / 11), 0), f + 13, f + 40)
    a.lean(f + 46, forward=0, left=0, move=8, style="soft")
    a.tweak(f + 44, {"arms": (10, -22, 0), "elbows": 30, "torso": (2, 0, 0), "head": 0, "ears": 0, "tail": 0}, 9, "soft")
    a.hand("LR", f + 44, "rest", 7)
    a.mood(f + 42, "delighted", 6)
    a.look(f + 44, lambda q: b.base[b.i(q)] + (0, 0, 0.9), head=0.7)
    f = SNEEZE + 13                                             # the rabbit: only the ears are quick
    b.tweak(SNEEZE + 4, {"ears": (24, -8, 0)}, 3, "snap")
    b.face(SNEEZE + 6, {"brow_up": 1.0, "wide": 0.7}, move=3)
    b.look(SNEEZE + 7, HIM, head=0.9, move=6)
    b.pivot(SNEEZE + 15, -62, move=9, first="R")
    b.step("L", SNEEZE + 18, at=(2.01 + 0.40, -8.84), move=6, lift=0.05)
    b.step("R", SNEEZE + 21, at=(2.01 + 0.62, -9.02), move=6, lift=0.05)
    hold = lambda q, k: a.base[a.i(q)] + (0.10 + 0.02 * math.sin(q / 2.0), -0.13 + 0.15 * k, 0.47 * a.h)
    b.paw("R", SNEEZE + 17, at=lambda q: hold(q, 0), space="world", move=5, style="pop")
    b.hand("R", SNEEZE + 17, "hold", 4)
    b.paw("L", SNEEZE + 14, at=MOUTH, space="head", move=5, style="pop")
    b.lean(SNEEZE + 21, forward=-13, left=0, move=6, style="pop")
    b.tweak(SNEEZE + 19, {"torso": (-8, 0, 0), "head": (10, 0, 0), "body": (0, -0.03, -0.045), "ears": (-20, 10, 0)}, 6, "pop")
    b.mood(SNEEZE + 15, dict(wide=0.9, brow_up=1.0, mouth_o=0.5, mouth_open=0.2, pupil_big=0.2), 4)      # all of them stare at the snow on his head (00): eyes wide, one paw at the mouth, the other one has the coat
    b.mood(SNEEZE + 34, dict(wide=0.5, brow_up=1.0, smile=0.7, mouth_open=0.25), 6)
    b.mood(LAUGH, dict(smile=0.7, mouth_open=0.6, wide=0.5, brow_up=1.0, pupil_big=0.5), 5)      # and laughs, lids open, until the cut. No grin and no puffed cheeks: they push the lower lid flat across its eyes, and this is the last picture of the opening
    b.laugh(LAUGH + 2, C.last + 4, every=8)
    b.shake_head(SNEEZE + 33, SNEEZE + 45, size=11, every=8)      # no, no
    b.look(SNEEZE + 33, lambda q: a.base[a.i(q)] + (0, 0, 0.85), head=0.6)
    b.lean(SNEEZE + 50, forward=0, left=0, move=9, style="soft")
    b.step("L", SNEEZE + 47, (0.0, 0.0), move=6, lift=0.04)
    b.step("R", SNEEZE + 53, (0.0, 0.0), move=6, lift=0.04)
    b.tweak(SNEEZE + 50, {"torso": (2, 0, 0), "head": 0, "body": 0, "ears": 0}, 9, "soft")
    b.look(LAUGH - 3, HIM, head=0.97)                           # with the whole head: eyes that roll up slide behind the lid
    allow.add("overlap", C.first, C.last, "holds the friend by the coat", who="CRD_08")
    allow.add("foot_slide", SNEEZE + 10, SNEEZE + 50, "runs on the spot", who="CRD_01")
    b.paw("LR", SNEEZE + 50, space="free", move=9)
    b.hand("LR", SNEEZE + 50, "rest", 7)
