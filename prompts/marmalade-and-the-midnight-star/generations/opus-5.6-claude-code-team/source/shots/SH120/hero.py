"""09. SH120, f2209-2496: "may I have this dance?" The deepest bow of the evening for the smallest guest, then he waltzes with Pip standing on his feet. From f2257 he is on stage.waltz_partner("hero", 0, f).
Bar 48 careful, bar 49 it works, bar 50 eyes shut, bar 51 head back, bar 52 only Pip. 10 hangs Pip on his feet and paws: they stay 0.5 m high in front of him."""
import math

import numpy as np

from core import allow, anim
from lib import hero_kit as hk, hero_path as hp, motion as mo, stage

ASK = {"body": (0.02, 0.0, -0.012), "hips": (-2, 6, 5), "torso": (-4, -4, -7), "head": (0, -2, 6), "arm.R": (20, 30, 0), "elbow.R": 70, "grip.R": 0.1, "arm.L": (-10, -10, 0), "elbow.L": 40, "tail": (24, 12, 6), "ears": (6, 0, 0)}
BOW = {"body": (0, -0.050, -0.040), "hips": (22, 0, 2), "torso": (28, 0, -4), "neck": (-4, 0, 0), "head": (-12, 0, 6), "arm.R": (30, 74, 0), "elbow.R": 20, "wrist.R": (-24, 0, 0), "grip.R": 0.0, "arm.L": (-46, 6, 30), "elbow.L": 70, "tail": (50, 14, 6), "ears": (-10, 10, 0)}
OFFER = {"body": (0, 0.0, -0.030), "hips": (12, 0, 0), "torso": (14, 0, 0), "neck": (0, 0, 0), "head": (-14, 0, 5), "arms": (36, -16, 0), "elbows": 50, "wrists": (-10, 0, 0), "grips": 0.1, "tail": (22, 8, 6), "ears": (8, 0, 0)}


def apply(shot, scene, objs):
    hk.hide(shot, objs, "PRP_pole", "PRP_handlantern")
    b = hp.WALTZ_FROM

    def place(i, f):
        if f < b - 3:
            return (*stage.HERO_BOW, math.degrees(hp.BOW_YAW))
        p = stage.waltz_partner("hero", 0, f)
        return float(p.pos[0]), float(p.pos[1]), math.degrees(float(p.yaw))
    a = mo.waltz(hk.rig(objs), None, shot.first, shot.last, None, place=place, downbeat=b, begin=b, moods=("content",), seed=9, solve_only=True, rise=1.15, stride=0.05)[0]
    a.sid = "SH120"
    for c in a.contacts["L"]:                                                   # his longest step, in the wide bar: the foot leaves two frames earlier, before the leg is too short
        if 2414 < c["on"] < 2420:
            c["off"] = min(c["off"], 2422.0)
    for c in a.contacts["R"]:                                                   # since the slow turn (10): this foot stood three frames longer than the leg could follow and slid 3 cm
        if 2366 < c["on"] < 2371:
            c["off"] = min(c["off"], 2385.0)
    F = a.F
    k0 = a.i(b - 3)
    a.yaw[k0:] += 360 * round((a.yaw[k0 - 1] - a.yaw[k0]) / 360)                # no turning at the cut between the two places
    # ------------------------------------------------ the bow, to somebody 0.45 m tall
    r = hp.BOW_YAW
    front = np.array((*stage.HERO_BOW, 0.0)) + 0.62 * np.array((math.sin(r), -math.cos(r), 0))
    pip = lambda f: tuple(front + (0, 0, 0.33)) if f < b - 3 else tuple(np.asarray(stage.waltz_partner("hero", 1, f).pos, float) + (0, 0, 0.36))
    a.look(a.f0, pip, head=0.35)
    a.pose(a.f0, ASK)
    a.mood(a.f0, dict(smile=0.75, brow_up=0.7, wide=0.2, pupil_big=0.4))
    a.pose(2220, BOW, move=8, style="pop")
    a.mood(2220, dict(blink=1.0, smile=0.8, brow_up=0.7), move=6)
    a.tweak(2229, {"hips": (16, 0, 2), "torso": (20, 0, -4), "neck": (-8, 0, 0), "head": (-30, 0, 9)}, move=6, style="pop")       # still down there, but the face comes up: we never look at the top of the hat for long
    a.look(2228, lambda f: tuple(np.asarray(pip(f)) + (0, 0, 0.22)), head=0.3, move=5, blink=False)
    a.mood(2229, {"blink.R": 1.0, "smile": 0.9, "brow_up.L": 1.0, "wide.L": 0.35}, move=4)        # one eye: well?
    a.look(2240, pip, head=0.35, move=6, blink=False)
    a.pose(2243, OFFER, move=8, style="soft")
    a.mood(2241, "delighted", move=6)
    # ------------------------------------------------ the dance
    a.pose(b, {"body": (0, 0, 0), "torso": (6, 0, 0), "head": (6, 0, 0), "arms": (30, -10, 0), "elbows": 60, "tail": (20, 0, 5), "ears": (4, 0, 0)}, move=5, style="soft")
    beat = 0.5 - 0.5 * np.cos(2 * math.pi * (F - b) / 48.0)
    for s, x in (("L", 1), ("R", -1)):
        a.paw(s, 2243, (0.08, 0.80, -0.36), "chest", move=8, style="soft", swivel=14)
    swing = np.sin(2 * math.pi * (F - b) / 96.0)
    on = mo.smooth((F - b) / 10)[:, None]
    big = np.interp(F, [b, b + 48, b + 144, 2500], [0.5, 1.0, 1.7, 1.5])
    a.add("torso", np.stack([-3 * beat, 0 * F, 7 * swing * big], 1) * on)
    a.add("hips", np.stack([0 * F, 0 * F, -5 * swing * big], 1) * on)
    a.add("head", np.stack([0 * F, 0 * F, 8 * np.roll(swing, 5) * big], 1) * on)
    a.add("tail", np.stack([10 * beat, 0 * F, 0 * F], 1) * on)
    a.mood(2264, dict(brow_up=0.7, smile=0.4, wide=0.2, mouth_o=0.12), move=6)            # bar 48: are your feet on mine?
    a.mood(2305, "delighted", move=8)                                                  # bar 49: they are!
    a.mood(2352, dict(blink=1.0, smile=1.0, brow_up=0.6), move=10, style="soft")       # bar 50: he knows this one by heart
    a.tweak(2353, {"torso": (-2, 0, 0), "neck": (-4, 0, 0), "head": (-14, 0, 6)}, move=12, style="soft")
    a.look(2394, (0, 0, 25.5), head=0.4, move=10, blink=False)                          # bar 51: his star, once
    a.mood(2396, dict(smile=0.9, wide=0.35, brow_up=0.8, mouth_open=0.35, pupil_big=0.7), move=8, style="soft")
    # f2396-2496 the slow turn (10: one turn in seven bars). He comes back into the picture small, between dancers (f2401-2437): one big clear pose per beat and the face with us, so that the eye finds him at once
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else pip
    a.look(2402, lens, head=0.9, move=8, blink=False)
    a.mood(2403, dict(smile=1.0, wide=0.5, brow_up=0.95, mouth_open=0.75, pupil_big=0.5), move=6)
    # beat 1, f2401: up on his toes, the far arm flung wide at shoulder height (higher, it goes through his cheek: arms.py). Yes!
    a.tweak(2404, {"body": (0, 0, 0.04), "torso": (-10, 16, 8), "hips": (-4, 6, -6), "head": (-6, 0, 8), "ears": (12, 8, 0), "shoulder.R": (0, -10)}, move=8, style="pop")
    a.paw("R", 2404, (0.95, 0.35, -0.1), "chest", move=9, style="pop", swivel=10)
    a.tweak(2404, {"grip.R": 0.0}, move=5)
    # beat 2, f2417: the arm swings wide and low, he leans out to us over Pip
    a.tweak(2420, {"body": (0, 0, -0.03), "torso": (8, 18, -16), "hips": (4, 6, 8), "head": (-8, 0, 8), "ears": (-10, 14, 0)}, move=10, style="soft")
    a.paw("R", 2420, (0.95, 0.3, -0.45), "chest", move=11, style="soft", swivel=10)
    a.blink(2412)
    # beat 3, f2433: up again, both paws with Pip, chin high: look, we two!
    a.tweak(2436, {"body": (0, 0, 0.02), "torso": (-4, 8, 4), "hips": (0, 0, -4), "head": (-6, 0, 8), "ears": (8, 0, 0), "shoulder.R": (0, 0), "grip.R": 0.3}, move=9, style="pop")
    a.paw("R", 2436, (0.08, 0.80, -0.36), "chest", move=11, style="soft", swivel=14)
    a.look(2448, pip, head=0.35, move=10, blink=True)
    a.tweak(2446, {"torso": (8, 0, 0), "neck": (0, 0, 0), "head": (6, 0, 0)}, move=12, style="soft")
    a.mood(2452, dict(smile=0.85, wide=0.15, brow_up=0.5, brow_sad=0.15, pupil_big=0.8), move=9, style="soft")
    # from f2454: both paws slide down from Pip's head while his face comes up to us, and stay round him: the right one at his side, the left one at his shoulder. Before f2440 nothing changes.
    # Before f2454 the paws must stay up: they cover Pip's head, thrown far back in his turn. The places hang on the point where Pip stands (10: middle of the boots), so they do not bob with the chest.
    feet = {}

    def by_pip(left, ahead, up):
        def at(f):
            if not feet:                                                                # the legs are solved before the arms
                feet.update({s: a.where(f"foot.{s}") for s in "LR"})
            y = math.radians(float(np.interp(f, a.F, a.obj_rot[:, 2])))
            return 0.5 * (feet["L"](f) + feet["R"](f)) + np.array((math.sin(y) * ahead + math.cos(y) * left, -math.cos(y) * ahead + math.sin(y) * left, up))
        return at

    def fingers(left, ahead, up):
        y = np.radians(a.yaw)
        return np.stack([np.sin(y) * ahead + np.cos(y) * left, -np.cos(y) * ahead + np.sin(y) * left, 0 * y + up], 1)
    a.paw("R", 2464, by_pip(-0.155, 0.145, 0.26), "world", move=10, style="soft", swivel=60)       # elbow back: Pip's ear lies free in front of the arm
    a.paw("R", 2484, by_pip(-0.15, 0.165, 0.24), "world", move=16, style="soft", swivel=-60)       # as they turn, the arm comes softly round him
    a.paw("L", 2461, by_pip(0.1, 0.19, 0.28), "world", move=7, style="soft", swivel=45)       # quicker than the right one: the cuff is out of his ear before the ear is seen (f2459)
    a.paw("L", 2490, by_pip(0.115, 0.185, 0.285), "world", move=14, style="soft", swivel=45)
    a.open_palm("R", 2463, a.last + 99, by_pip(0, 0.20, 0.22), up=fingers(0.25, 0.90, -0.35), blend=9)
    a.open_palm("L", 2463, a.last + 99, by_pip(0, 0.20, 0.22), up=fingers(-0.40, 0.83, -0.32), blend=9)
    a.tweak(2466, {"grip.L": 0.5, "grip.R": 0.4}, move=10, style="soft")
    a.keep_blinks = False
    a.finish()
    allow.add("foot_slide", b - 5, b, "between the bow and the dance he changes places, nobody sees him")
    hk.steps(a, "dance_steps", 0.3, first=b)
    hk.cue(2220, "cloth_swish", None, 0.5)
    hk.cue(2232, "purr_question", None, 0.4)
    hk.cue(2310, "chuckle", None, 0.4)
    hk.cue(2356, "cat_hum", None, 0.3, until=2394)
