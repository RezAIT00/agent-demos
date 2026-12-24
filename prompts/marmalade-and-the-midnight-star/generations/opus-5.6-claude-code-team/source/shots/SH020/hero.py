"""09. SH020, f481-624: the sneeze. Three false starts, each bigger and each let go; then the real one (f561)."""
import math

import numpy as np

from core import anim
from lib import hero_kit as hk, hero_path as hp, motion as mo

SOFT = {"body": (0.012, 0, -0.012), "hips": (0, 4, 4), "torso": (-1, -3, -6), "head": (-4, -2, 5), "arm.L": (10, 34, 0), "elbow.L": 58, "wrist.L": (-14, 0, 0), "grip.L": 0.15, "arm.R": (14, 2, 0), "elbow.R": 64, "ears": (4, 0, 0)}
T1 = {"body": (0.0, -0.012, 0.006), "hips": (-2, 0, 0), "torso": (-8, 0, 2), "neck": (-2, 0, 0), "head": (-9, -5, -4), "shoulders": (0, 14, 0), "arm.L": (6, 46, 0), "elbow.L": 60, "wrist.L": (-24, 0, 0), "grip.L": 0.0, "arm.R": (12, 6, 0), "elbow.R": 62,
      "ears": (-10, 10, 0)}
T2 = {"body": (0.0, -0.024, 0.010), "hips": (-5, 0, -2), "torso": (-14, 0, 3), "neck": (-4, 0, 0), "head": (-11, -4, 4), "shoulders": (2, 22, 0), "arm.L": (2, 54, 0), "elbow.L": 74, "wrist.L": (-30, 0, 0), "grip.L": 0.0, "arm.R": (6, 14, 0), "elbow.R": 60,
      "ears": (-20, 18, 0), "squash": 0.03}
PHEW = {"body": (0.014, 0.004, -0.026), "hips": (2, 4, 5), "torso": (4, -3, -7), "head": (2, -4, 7), "shoulders": (8, -12, 0), "arm.L": (12, 20, 0), "elbow.L": 42, "wrist.L": (6, 0, 0), "grip.L": 0.2, "arm.R": (14, 0, 0), "elbow.R": 62, "ears": (2, 14, 0),
        "squash": -0.03}
W1 = {"body": (0.0, -0.026, 0.006), "hips": (-6, 0, 2), "torso": (-15, 0, -2), "neck": (-5, 0, 0), "head": (-11, -5, -3), "shoulders": (4, 22, 0), "arm.L": (2, 50, 0), "elbow.L": 72, "wrist.L": (-26, 0, 0), "grip.L": 0.0, "arm.R": (6, 18, 0), "elbow.R": 58,
      "ears": (-18, 16, 0), "squash": 0.02}
W2 = {"body": (0.0, -0.038, 0.010), "hips": (-9, 0, -2), "torso": (-22, 0, 2), "neck": (-8, 0, 0), "head": (-15, -3, 3), "shoulders": (6, 28, 0), "arm.L": (-14, 60, 0), "elbow.L": 58, "wrist.L": (-26, 0, 0), "grip.L": 0.0, "arm.R": (-10, 32, 0), "elbow.R": 48,
      "ears": (-28, 22, 0), "squash": 0.045}
W3 = {"body": (0.0, -0.052, 0.012), "hips": (-13, 0, 0), "torso": (-32, 0, 0), "neck": (-12, 0, 0), "head": (-22, -2, 0), "shoulders": (10, 32, 0), "arm.L": (-36, 68, 0), "elbow.L": 36, "wrist.L": (-24, 0, 0), "grip.L": 0.0, "arm.R": (-30, 46, 0), "elbow.R": 38,
      "ears": (-42, 26, 0), "squash": 0.08}
SNEEZE = {"body": (0.0, 0.0, 0.03), "hips": (30, 0, 0), "torso": (42, 0, 0), "neck": (8, 0, 0), "head": (4, 0, 0), "shoulders": (-14, 6, 0), "arm.L": (-74, 34, 0), "elbow.L": 12, "wrist.L": (-20, 0, 0), "grip.L": 0.4,
          "arm.R": (-62, 40, 0), "elbow.R": 22, "ears": (34, 10, 0), "squash": -0.12}
# the weight arrives: knees deep, chin on the chest, arms slap forward after the body has stopped
FOLDED = {"body": (0.0, -0.022, -0.070), "hips": (16, 0, 3), "torso": (22, 0, -4), "neck": (4, 0, 0), "head": (4, 0, 4), "shoulders": (8, -8, 0), "arm.L": (34, 4, 0), "elbow.L": 30, "wrist.L": (30, 0, 0), "grip.L": 0.1, "arm.R": (20, 0, 0), "elbow.R": 58,
          "ears": (-24, 26, 0), "squash": -0.07}
DAZED = {"body": (0.014, 0.0, -0.020), "hips": (3, 4, 6), "torso": (4, -3, -9), "head": (-3, -4, 11), "shoulders": (6, -8, 0), "arm.L": (6, 2, 0), "elbow.L": 24, "wrist.L": (0, 0, 0), "grip.L": 0.0, "arm.R": (16, 0, 0), "elbow.R": 62,
         "ears": (-14, 34, 0)}
# caught: shoulders at the ears, chin in, the head leans away from the paw that comes up beside the cheek: hello
CAUGHT = {"body": (0.030, 0.010, -0.014), "hips": (1, 4, 3), "torso": (0, -4, -3), "neck": (4, 0, -2), "head": (6, 2, -8), "shoulders": (4, 24, 0), "arm.L": (20, 40, 0), "elbow.L": 96, "wrist.L": (0, 0, 0), "grip.L": 0.0, "arm.R": (18, -2, 0),
          "elbow.R": 70, "ears": (-4, 20, 0)}
GASP = dict(mo.STYLES["snap"], antic=3, dip=0.16)                  # before every "ah" he gives a little, then he is pulled up again


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    F = a.F
    nose = hk.nose
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: (-0.5, -18.7, 0.98))
    a.pose(a.f0, hk.FLAKE_STILL)
    a.mood(a.f0, hk.WONDER)
    tip = {}
    far = lambda f: 0.11 * float(mo.smooth((f - 480) / 4) * (1 - mo.smooth((f - 499) / 3)))          # he looks a hand's breadth past the flake: eyes that cross on the tip of the nose show too much white in this lens, and that is mania
    a.look(a.f0, lambda f: tuple(np.add(tip["t"](f), (0, -far(f), 0))) if "t" in tip else tuple(hp.nose(449)), head=0.0)
    # f481 delight: he leans round it without moving it
    a.tweak(488, {"hips": (-1, 4, 5), "torso": (-6, -3, -7), "head": (-7, -1, 7), "arm.L": (12, 40, 0), "elbow.L": 52}, move=10, style="soft")
    a.face(487, smile=0.52, mouth_open=0.10, pupil_big=1.0, wide=0.15, brow_up=1.0, brow_sad=0.25, move=6)                    # wonder, not mania: the corners of the mouth stay narrow, the pupils grow
    # f505 one: a twitch of the nose, then all of him
    a.face(500, nose_scrunch=0.6, move=2)
    a.face(503, nose_scrunch=0.1, move=2)
    a.pose(505, T1, move=5, style=dict(mo.STYLES["snap"], bias=1.0, antic=2, dip=0.05))                      # two frames of start: from a standstill a plain snap is a jump
    a.mood(505, "tickle", move=3)
    hk.tremble(a, 506, 510, mouth_open=0.06, nose_scrunch=0.15)
    a.pose(512, SOFT, move=5, style="soft")
    a.mood(512, dict(wide=0.7, brow_up=0.85, mouth_o=0.12, smile=0.25, pupil_big=0.25), move=4)
    # f519 two: nose up, breath in, holds it, trembles ... gone
    a.pose(519, T2, move=5, style=GASP)
    a.mood(519, "tickle2", move=4)
    hk.tremble(a, 520, 526, mouth_open=0.09, mouth_o=0.10, nose_scrunch=0.15)
    a.pose(531, PHEW, move=5, style="soft")
    a.mood(530, "phew", move=4)
    a.blink(530, hold=3, down=1, up=1)                                # shut for four frames, open at once: no half shut lids
    # f535 three: this one is real, in three breaths
    a.pose(537, W1, move=4, style="snap")
    a.mood(536, "ah1", move=3)
    a.pose(545, W2, move=4, style=GASP)
    a.mood(544, "ah2", move=3)
    hk.tremble(a, 546, 550, mouth_open=0.08, mouth_o=0.08)
    a.pose(553, W3, move=5, style=dict(mo.STYLES["soft"], antic=3, dip=0.12, creep=0.16))
    a.mood(552, "ah3", move=4)
    hk.tremble(a, 553, 559, mouth_open=0.10, mouth_o=0.10)
    a.face(558, blink=0.92, move=5)
    for f, s in ((537, 1.0), (545, 1.4), (553, 2.0)):
        a.add("shoulders", lambda q, f=f, s=s: (0, 5 * s * float(hk.pulse(np.array(q), f, 3, 5)), 0))
    shake = mo.smooth((F - 550) / 6) * (F < 559.5) + 0.5 * mo.smooth((F - 519) / 2) * (F < 526.5)
    a.add("head", np.stack([1.1 * shake * np.sin(F * 2.5), 0.8 * shake * np.sin(F * 1.9 + 1), 0 * F], 1))
    # f561
    a.pose(561, SNEEZE, move=3, style="slam", overlap=0.15)
    a.mood(560, "sneeze", move=2)
    a.jump(559, 567, 0.13, legs={"leg.L": (-30, 10, 0), "knee.L": 40, "leg.R": (-46, 10, 0), "knee.R": 62, "ankles": -40}, crouch=0.03, blend=3)
    a.pose(569, FOLDED, move=4, style="heavy")
    a.mood(570, dict(blink=1.0, frown=0.3, brow_down=0.4, nose_scrunch=0.3), move=4)
    a.pose(577, DAZED, move=7, style=dict(mo.STYLES["soft"], over=0.10, settle=10))
    # f577 the snow of the hat on his face: two blinks out of a white mask
    a.add("head", lambda q: (7 * math.exp(-max(0, q - 577) / 2.5) if q >= 577 else 0, 0, 0))
    a.mood(578, dict(wide=1.0, brow_up=0.8, brow_sad=0.25, pupil_small=0.6, mouth_o=0.32, frown=0.35), move=2)   # a small round mouth: his mouth at rest is a cat's smile, and that is a smirk here
    a.look(566, (0, -20, 0.75), head=0.0, blink=False)
    a.look(574, lens, head=0.3, blink=False)
    a.blink(582, down=1, up=2)                                       # stiff with ice: shut at once, no half shut lids
    a.blink(587, down=1, up=2)
    # f588-600 the shake runs from the nose to the tip of the tail
    def wag(delay, size, f0=588, f1=600):
        w = mo.smooth((F - f0 - delay) / 2.5) * (1 - mo.smooth((F - f1 - delay * 1.2 + 4) / 5))
        return w * size * np.sin((F - f0 - delay) * 2 * math.pi / 4.6)
    Z = 0 * F
    a.add("head", np.stack([Z, wag(0, 27), wag(0.4, 13)], 1))
    a.add("torso", np.stack([Z, wag(1.6, -20), wag(2.0, 8)], 1))
    a.add("hips", np.stack([Z, wag(3.0, 12), wag(3.2, 6)], 1))
    a.add("arm.L", np.stack([wag(2, 10), 14 + 0 * F, Z], 1) * mo.smooth((F - 588) / 3)[:, None] * (1 - mo.smooth((F - 600) / 5))[:, None])
    a.add("ears", np.stack([wag(1.0, 22), wag(1.4, 20), Z], 1))
    a.mood(589, dict(blink=1.0, squint=0.6, cheek_puff=0.5, brow_down=0.4, nose_scrunch=0.5), move=2)
    # f606 did anybody see that? ... hello
    a.mood(601, dict(wide=1.0, brow_up=0.8, mouth_o=0.15, pupil_big=0.2), move=3)
    a.look(600, lens, head=0.85, move=5, blink=False)
    a.pose(606, CAUGHT, move=5, style="pop")
    a.mood(607, "sheepish", move=4)
    ha = hk.pulse(F, 610, 2, 3) + 0.7 * hk.pulse(F, 615, 2, 3) + 0.45 * hk.pulse(F, 620, 2, 4)       # laughs at himself, without a sound
    a.add("shoulders", np.stack([Z, 9 * ha, Z], 1))
    a.add("torso", np.stack([-2.2 * ha, Z, Z], 1))
    a.add("head", np.stack([2.0 * ha, Z, 1.2 * ha], 1))
    a.breathe([(a.f0, 9, 0.35), (498, 10, 0.4), (512, 10, 0.8), (526, 12, 1.5), (536, 30, 0.3), (570, 13, 1.8), (586, 14, 1.2), (604, 20, 1.3)])
    # the tail: out to his right, rolled up tighter with every "ah"; the sneeze blows it out like a paper horn
    T = hk.TAIL
    calm = (1 - mo.smooth((F - 530) / 8)) + mo.smooth((F - 610) / 6)
    live = hk.tail_wave(F, 32, 0.9, phase=8) * calm[:, None] + hk.tail_flick(F, 617, -6, up=4, down=6)              # the tip rolls in on the beat f609 and curls once more on the half beat f617 (the other way it would stretch the tail)
    hk.tail_shape(a, [(a.f0, T["low_curl"], 0.35, 1), (492, T["easy"], 0.35, 14), (506, T["one"], 0.35, 4, "snap"), (514, T["easy"], 0.35, 8), (520, T["two"], 0.35, 5, "snap"), (533, T["easy"], 0.35, 7),
                      (538, T["ah1"], 0.35, 4, "snap"), (546, T["ah2"], 0.35, 4, "snap"), (555, T["ah3"], 0.35, 6), (562, T["whip"], 0.45, 3, "snap"), (572, T["limp"], 0.40, 8), (586, T["limp"], 0.40, 1), (596, T["wide"], 0.35, 8),
                      (604, (0, 22, 64, 108, 86, 50), 0.35, 8, "soft")], lag=1.0, extra=live + np.stack([wag(4.0 + 0.5 * j, 8 + 5 * j, 588, 597) for j in range(6)], 1))
    a.spring["tail"].update(stiff=4.5, damp=0.7)
    hk.lantern_paw(a, objs)
    a.paw("R", 545, (0.58, 0.20, -0.62), "chest", move=5, swivel=16)
    a.paw("R", 553, (0.72, -0.05, -0.55), "chest", move=6, swivel=20)
    a.paw("R", 561, (0.62, -0.62, 0.05), "chest", move=3, style="slam", swivel=20)
    a.paw("R", 569, hk.CARRY, "chest", move=6, swivel=12)
    a.paw("L", 561, (0.90, -0.40, -0.05), "chest", move=3, style="slam", swivel=24)               # out to the side: straight back it grows out of the hat like a chimney
    a.paw("L", 564, (0.95, -0.05, -0.22), "chest", move=3, style="linear", swivel=24)
    a.paw("L", 568, (0.82, 0.25, -0.42), "chest", move=4, style="soft", swivel=20)                # forward round the shoulder, never through it
    a.paw("L", 573, (0, 0, 0), "free", move=6)
    _wave(a, 608, lens)
    a.alive(energy=0.7, blinks=False)
    a.blink(492)
    a.solve()
    tip["t"] = nose(a)
    a.rot, a.done = {}, False
    a.finish()
    _pole(objs)
    _flake(shot, objs, a)
    p = tuple(hk.nose(a)(561))
    hk.cue(500, "sniff", p, 0.25)
    hk.cue(505, "tickle_in", p, 0.4)
    hk.cue(511, "tickle_out", p, 0.3)
    hk.cue(519, "tickle_in", p, 0.6)
    hk.cue(530, "sigh_relief", p, 0.5)
    for f, s in ((537, 0.6), (545, 0.8), (553, 1.0)):
        hk.cue(f, "sneeze_ah", p, s)
    hk.cue(561, "sneeze", p, 1.0)
    hk.cue(567, "land", (0, -14.5, 0), 0.6)
    hk.cue(575, "pole_falls", (1.3, -13.4, 0), 0.4)
    hk.cue(577, "hat_snow_drop", p, 0.9)
    hk.cue(583, "blink_ice", p, 0.2)
    hk.cue(588, "fur_shake", (0, -14.5, 0.8), 0.7, until=600)
    hk.cue(607, "chuckle", p, 0.4)
    hk.breath(a, (530, 574), 0.4)


def _wave(a, f, lens):
    """Hello: the paw comes up beside the cheek (there on frame f) and swings from the elbow, out on f+1, in on f+7, out on f+13. The wrist is two frames late, the fingers follow one after another."""
    F, Z = a.F, 0 * a.F
    a.paw("L", f - 5, (0.62, 0.34, -0.52), "chest", move=4, style="soft", swivel=16)                       # a small dip in front of the coat first
    a.paw("L", f, (0.63, 0.46, 0.46), "chest", move=5, style="pop", swivel=14)
    on = mo.smooth((F - f + 2) / 4)
    w = lambda late: np.cos((F - f - 1 - late) * 2 * math.pi / 12) * mo.smooth((F - f + 2 - late) / 4)
    a.sway("L", np.stack([0.12 * w(0), Z, -0.05 * w(0) ** 2 * on], 1))                                      # an arc: lower at both ends
    t = np.radians(16 + 21 * w(2.0))
    a.open_palm("L", f - 1, 640, to=lens, up=np.stack([np.sin(t), -0.10 + Z, np.cos(t)], 1), blend=5)
    for k, late, side in (("a", 3.0, -1), ("b", 3.5, 0), ("c", 4.0, 1)):
        curl = 7 + 13 * (1 - w(late)) * 0.5 + 26 * hk.pulse(F, f - 3, 2, 5)                                 # closed on the way up, they open at the top
        a.add(f"finger_{k}_01.L", np.stack([curl * on, Z, Z], 1))
        a.add(f"finger_{k}_02.L", np.stack([1.3 * curl * on, Z, Z], 1))


def _pole(objs):
    pole = objs.get("PRP_pole")
    if pole is None:
        return
    x, y, z = hp.POLE_STAND
    hk.fall_flat(pole, (x, y, z - 0.23), 563, 575, 135, length=0.95, lean=4.0, bounce=5.0)


def _flake(shot, objs, a):
    """It sits on the nose until the sneeze throws it out of the picture."""
    fl = objs.get("PRP_snowflake")
    if fl is None:
        return
    n = hk.nose(a)
    fl.rotation_mode = "XYZ"
    F = np.arange(shot.first - 1, shot.last + 1)
    P = np.array([n(f) for f in F])
    k = F > 560
    t = (F - 560) / 24.0
    P[k] = np.array(n(560)) + np.stack([0.9 * t[k], -9.0 * t[k], 0.6 * t[k]], 1)
    for i in range(3):
        anim.bake(fl, "location", i, int(F[0]), P[:, i])
    anim.show(fl, shot.first, True)
    anim.show(fl, 566, False)
