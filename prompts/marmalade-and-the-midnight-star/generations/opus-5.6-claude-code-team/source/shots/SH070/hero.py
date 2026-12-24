"""09. SH070, f1297-1440: the idea. Do less. He hears a sniff, sees Pip's face, sees his own flame. Eyes: Pip, flame, star, flame. Then one ear, then the other. The hat goes down."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, hero_path as hp, motion as mo

LOW = {"body": (0.010, -0.010, -0.046), "hips": (3, 0, 4), "torso": (10, -4, -5), "neck": (6, 0, 0), "head": (6, -10, 7), "shoulders": (14, -16, 0), "arm.L": (4, -12, 0), "elbow.L": 14, "wrist.L": (2, 0, 0), "grip.L": 0.1, "tail": (-34, 8, -8), "ears": (-34, 42, 0)}
WAIT = {"body": (0.010, -0.010, -0.038), "hips": (1, 0, 4), "torso": (3, -2, -5), "neck": (-3, 0, 0), "head": (0, -4, 5), "shoulders": (11, -14, 0), "arm.L": (4, -12, 0), "elbow.L": 16, "wrist.L": (2, 0, 0), "grip.L": 0.1, "tail": (-34, 8, -8), "ears": (-28, 38, 0)}
PIP = {"body": (-0.014, 0.004, -0.040), "hips": (4, -6, -4), "torso": (5, -7, 5), "neck": (0, -2, 0), "head": (-2, -2, -9), "shoulders": (10, -12, 0), "arm.L": (2, -8, 0), "elbow.L": 20, "wrist.L": (2, 0, 0), "grip.L": 0.1, "tail": (-32, -4, -6), "ears": (-26, 34, 0)}
FLAME = {"body": (-0.008, 0.006, -0.034), "hips": (4, -5, -3), "torso": (6, -5, 3), "neck": (0, 0, 0), "head": (-2, 0, -5), "shoulders": (8, -8, 0), "arm.L": (4, -8, 0), "elbow.L": 28, "wrist.L": (4, 0, 0), "grip.L": 0.2, "tail": (-28, -2, -4), "ears": (-24, 32, 0)}
IDEA = {"body": (0.0, 0.008, -0.010), "hips": (0, -3, 0), "torso": (-2, -5, 0), "neck": (0, 0, 0), "head": (0, -3, -2), "shoulders": (0, 4, 0), "arm.L": (4, 2, 0), "elbow.L": 34, "grip.L": 0.4, "tail": (0, 0, 2)}
HAT = {"body": (0.0, 0.012, -0.004), "hips": (-2, 0, 3), "torso": (-6, 0, -4), "neck": (4, 0, 0), "head": (8, 0, 4), "arm.L": (30, 20, 0), "elbow.L": 110, "tail": (16, 0, 4), "shoulders": (0, 0, 0)}
RESOLVE = {"body": (0.0, 0.018, 0.004), "hips": (-4, 0, 3), "torso": (-13, 0, -4), "neck": (0, 0, 0), "head": (-2, 0, 3), "arm.L": (-8, -20, 0), "elbow.L": 40, "wrist.L": (10, 0, 0), "grip.L": 1.0, "tail": (30, 0, 5), "shoulders": (-4, 2, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    hk.hide(shot, objs, "PRP_pole")
    star = tuple(W.STAR)
    face = lambda f: (0.62, -14.42, 0.33)                                      # Pip's eyes, on his right
    light = (0.33, -14.13, 0.44)                                               # the flame while he holds the lantern at his chest
    a.pose(a.f0, LOW)
    a.mood(a.f0, "heartbroken")
    a.look(a.f0, (1.42, -14.57, -0.94), head=0.02)                                # his little light: it helps nobody. (The point lies behind the lantern on the same line: so near, the eyes would cross)
    a.pose(1312, WAIT, move=14, style="soft")
    a.look(1303, star, head=0.4, move=8, blink=False)                           # the dark star. Come back
    # f1317-1325 the mouth trembles, once. f1328 he presses it shut
    for f, x, o in ((1317, 0.60, 0.03), (1319, 1.0, 0.0), (1321, 0.60, 0.03), (1323, 1.0, 0.0), (1325, 0.70, 0.02)):
        a.face(f, frown=x, mouth_open=o, move=2)
    a.face(1329, frown=0.75, mouth_open=0.0, cheek_puff=0.22, move=4, style="soft")
    a.look(1335, (1.58, -13.31, -1.93), head=0.2, move=7, blink=False)            # and down again
    # f1349 (the sniff is Pip's, f1353 at its loudest): the right ear hears it before he does
    a.tweak(1353, {"ear.R": (-6, 58, 0)}, move=3, style="snap", overlap=0)
    a.look(1355, face, head=0.42, move=8, blink=True)
    a.pose(1366, PIP, move=11, style="soft")
    a.mood(1366, "heartbroken", move=9, style="soft")
    # he sees the tear run (f1370-1384) and does nothing. Nobody knows what to do with a tear
    a.face(1378, frown=1.0, move=6, style="soft")
    # f1386 the light on Pip's cheek comes from something in his own paw
    hk.lantern_paw(a, objs)
    # f1347-1390 only his paw is with Pip, so the paw does the acting: it starts at the sniff, wants to comfort, does not dare, sinks, and then holds the little light down to him
    a.paw("R", 1354, (0.38, 0.50, -0.45), "chest", move=3, style="snap", swivel=12)
    a.paw("R", 1364, (0.50, 0.62, -0.36), "chest", move=8, style="soft", swivel=16)
    a.paw("R", 1373, (0.42, 0.56, -0.46), "chest", move=6, style="soft", swivel=14)
    a.paw("R", 1385, (0.46, 0.72, -0.74), "chest", move=11, style="float", swivel=12)
    a.tweak(1354, {"grip.R": 1.0}, move=2, style="snap")
    a.tweak(1364, {"grip.R": 0.80, "index.R": 0.35}, move=6, style="soft")                       # one finger is already with him
    a.tweak(1374, {"grip.R": 0.95, "index.R": 0.0}, move=5, style="soft")
    a.paw("R", 1394, (0.22, 0.72, -0.18), "chest", move=11, style="soft", swivel=12)
    a.look(1389, light, head=0.28, move=7, blink=False)
    a.pose(1396, FLAME, move=9, style="soft")
    a.mood(1394, dict(brow_sad=0.7, brow_up=0.45, pupil_big=0.9, wide=0.4), move=6, style="soft")
    a.look(1394, star, head=0.32, move=4, blink=False)                          # so far
    a.face(1397, brow_up=0.75, brow_sad=0.9, wide=0.8, move=4)
    a.face(1403, brow_up=0.55, brow_sad=0.7, wide=0.3, move=5, style="soft")
    past = lambda f: tuple(np.asarray(hp.eyes(1409, "SH070"), float) + 6.0 * (np.asarray(light) - np.asarray(hp.eyes(1409, "SH070"), float)))      # the same way, but far behind the flame: so near under his chin the eyes would cross
    a.look(1398, past, head=0.05, move=7, blink=False)          # but it burns. The head has settled by f1407 and stays quite still to f1412: only the ears and the lids have the idea
    # f1409 left ear. f1412 right ear
    a.tweak(1409, {"ear.L": (14, -8, 0)}, move=3, style=dict(mo.STYLES["snap"], over=0.35), overlap=0)
    a.tweak(1413, {"ear.R": (12, -6, 0)}, move=3, style=dict(mo.STYLES["snap"], over=0.35), overlap=0)
    a.pose(1419, IDEA, move=6, style="soft", keep=("ear.L", "ear.R"))
    a.mood(1411, dict(wide=0.55, brow_up=0.85, brow_sad=0.2, pupil_big=0.7), move=4)
    a.face(1417, frown=0.0, smile=0.05, move=6)                                 # the mouth believes it last, and only just: it stays shut, open it shows a fang and looks sly
    # f1419 looks up the whole tree, once. Swallows
    a.look(1418, star, head=0.42, move=5, blink=False)
    a.mood(1421, "gulp", move=3)
    a.add("neck", lambda f: (9 * float(hk.pulse(np.array(f), 1421, 3, 5)), 0, 0))
    a.add("head", lambda f: (-7 * float(hk.pulse(np.array(f), 1421, 3, 5)), 0, 0))
    # f1428 decided
    a.pose(1428, HAT, move=5, style="snap", keep=("ear.L", "ear.R"))
    a.paw("L", 1423, (0.85, 0.60, 0.10), "head", move=5, swivel=18)
    a.paw("L", 1426, (0.70, 0.80, 0.72), "head", move=4, swivel=18)
    a.paw("L", 1428, (0.72, 0.84, 0.74), "head", move=3, style="snap", swivel=18)
    a.paw("L", 1433, (1.30, 0.55, 0.30), "head", move=4, style="soft", swivel=18)                # off to the side, never across the eye
    a.tweak(1428, {"hat": (16, 0, 0), "ears": (-6, 12, 0)}, move=3, style="snap", overlap=0)
    a.mood(1428, dict(blink=1.0, brow_down=0.6), move=2)
    a.look(1430, star, head=0.45, move=4, blink=False)
    a.paw("L", 1438, (0, 0, 0), "free", move=5)
    a.pose(1436, RESOLVE, move=6, style="pop", keep=("ear.L", "ear.R", "hat"))
    a.tweak(1434, {"ears": (4, -2, 0)}, move=4, overlap=0)
    a.mood(1431, "resolute", move=3)                                             # open again at once: half shut lids look sly
    T = hk.TAIL                                                                 # outside the picture from f1418 on, but never a stick: it sinks with the swallow and stands up with the courage
    hk.tail_shape(a, [(1416, T["low"], 0.5, 1), (1424, T["low_curl"], 0.5, 9), (1430, T["question"], 0.4, 7)], f0=1416, f1=a.f1 + 10, blend=11, lag=1.0, extra=hk.tail_wave(a.F, 36, 0.8))
    a.breathe([(a.f0, 12, 1.0), (1352, 10, 0.5), (1386, 9, 0.4), (1408, 9, 0.15), (1414, 14, 1.6), (1422, 14, 0.4), (1430, 16, 1.8)])
    a.alive(energy=0.30, blinks=False, shift=0.3)
    for f in (1302, 1333, 1387, 1420):                                          # f1420 with the turn of the eyes: half shut lids that still look down looked sly
        a.blink(f)
    # the paw stays closed round the ring of the lantern: every new pose opened it again
    g = a._value("grip.R")[:, 0]
    a.add("grip.R", np.maximum(0.0, 0.85 - g))
    a.finish()
    # the ring lies in the hollow of the paw, not in the middle of its flesh: so one sees it
    lan = objs.get("PRP_handlantern")
    if lan is not None:
        c = next(c for c in lan.constraints if c.type == "COPY_LOCATION" and c.subtarget == "hand.R")
        c.use_offset = True
        M = a.W["hand.R"][:, :3, :3]
        z, y = (M[:, :, i] / np.linalg.norm(M[:, :, i], axis=1)[:, None] for i in (2, 1))
        o = a.B["hand.R"]["len"] * (0.5 * z + 0.18 * y)
        for i in range(3):
            anim.bake(lan, "location", i, a.first, o[a.i(a.first):, i])
    anim.ctrl("CHR_marmalade", "glint2", [(shot.first, 0.0), (shot.last, 0.0)], "LINEAR")      # one light in each eye here, and it is the lantern (02, 08)
    ob = objs.get("PRP_handlantern")
    if ob is not None:                                                         # the flame is almost a character: towards his face, towards the star, up straight at the idea
        try:
            anim.ctrl("PRP_handlantern", "lean_x", [(1297, 0.0), (1384, 0.0), (1392, -0.35), (1404, -0.2), (1409, 0.0), (1440, 0.0)])
            anim.ctrl("PRP_handlantern", "lean_y", [(1297, 0.0), (1384, 0.0), (1392, 0.55), (1400, -0.35), (1406, 0.5), (1410, 0.0), (1440, 0.0)])
        except Exception as e:
            print(f"[hero] flame does not lean yet: {e}")
    hk.cue(1392, "lantern_creak", None, 0.2)
    hk.cue(1409, "ear_flick", None, 0.35, side="L")
    hk.cue(1413, "ear_flick", None, 0.35, side="R")
    hk.cue(1421, "gulp", None, 0.45)
    hk.cue(1428, "hat_pull", None, 0.45)
    hk.cue(1433, "breath_in_brave", None, 0.4)
    hk.breath(a, (1316, 1346, 1380, 1438), 0.35)
