"""10. SH070, The Last Flame (f1297-1440): Pip and one tear. Less than you think. Behind them, out of focus, everybody else stands as in SH060 and breathes."""
import math

import numpy as np

from core import anim, world as W
from lib import ensemble as en, motion as mo, stage

A = en.A
STAR = tuple(W.STAR)
SPILL, HANG, GO, LAND = 1370, 1376, 1384, 1389


def apply(shot, scene, objs):
    C = en.Cast(shot, scene, objs)
    pip(C)
    bramble(C)
    others(C)
    C.finish()


def pip(C):
    x, y = stage.SQUARE_SPOTS["CHR_pip"]
    a = C.actor("CHR_pip", (x, y), 180, energy=0.35, detail=1)
    him = lambda f: (0.0, -14.42, 1.02)                        # Marmalade's eyes
    lantern = (0.33, -14.13, 0.44)                             # the same point as in 09's hero.py
    # hope: it always comes back
    a.pose(a.f0, {"body": (0, -0.012, -0.018), "hips": (-3, 0, 2), "torso": (-9, 0, -3), "neck": (-8, 0, 0), "head": (-10, 0, 4), "arm.L": (30, -30, 0), "elbow.L": 74, "arm.R": (26, -33, 0), "elbow.R": 80, "grips": 0.5,
                  "ears": (4, 2, 0), "tail": (-6, 8, 4), "hat": (10, 0, 4)})
    a.look(a.f0, STAR, head=0.62)
    a.mood(a.f0, dict(brow_up=0.55, brow_sad=0.35, wide=0.25, mouth_open=0.12, pupil_big=0.8))
    a.blink(1309)
    # it is not coming back: down the tree in three small steps, the ears sink with it
    for f, z, r in ((1325, 16.0, 2.5), (1331, 8.0, 5.0), (1338, 2.2, 7.5)):
        a.look(f, (0.0, -r, z), head=0.55, move=6, blink=False)
    a.look(1345, (0.32, -12.9, 0.05), head=0.42, move=9, blink=False)
    a.tweak(1331, {"ears": (-14, 18, 0)}, 12, "soft")
    a.tweak(1346, {"ears": (-32, 40, 0), "body": (0, -0.010, -0.040), "hips": (3, 0, 2), "torso": (8, 0, -3), "neck": (4, 0, 0), "head": (4, 0, 5), "shoulders": (8, 4, 0), "tail": (-22, 6, 6)}, 16, "soft")
    a.mood(1326, dict(brow_up=0.35, brow_sad=0.6, mouth_open=0.05, pupil_big=0.85), move=10, style="soft")
    # do not cry. The mittens find each other
    a.mood(1349, dict(brow_sad=0.9, brow_up=0.35, wide=0.35, frown=0.5, pupil_big=0.9), move=6)
    a.tweak(1348, {"arm.L": (40, -36, 0), "elbow.L": 84, "arm.R": (36, -38, 0), "elbow.R": 90, "grips": 0.95}, 9, "soft")
    # sniff: up in 2, down in 8
    a.tweak(1355, {"shoulders": (4, 20, 0), "head": (-3, 0, 5), "body": (0, -0.010, -0.030)}, 2, "snap", overlap=0)
    a.tweak(1363, {"shoulders": (8, 4, 0), "head": (5, 0, 5), "body": (0, -0.010, -0.042)}, 8, "soft", overlap=0)
    a.face(1355, nose_scrunch=0.45, move=2)
    a.face(1363, nose_scrunch=0.0, move=7, style="soft")
    # three uneven wobbles of the lip, eyes wide open so that nothing spills
    for f, fr, o in ((1359, 0.95, 0.10), (1362, 0.55, 0.02), (1364.5, 1.0, 0.14), (1366, 0.60, 0.03), (1369, 1.0, 0.16), (1373, 0.75, 0.02)):
        a.face(f, frown=fr, mouth_o=o, move=2.4, style="soft")
    a.face(1358, brow_sad=1.0, wide=0.5, move=8, style="soft")
    a.blink(SPILL, hold=1, down=2, up=5, depth=0.62)
    a.face(1378, wide=0.35, mouth_o=0.0, move=5, style="soft")
    # he is looking at me
    a.look(LAND, him, head=0.36, move=9, lead=5, blink=False)
    a.mood(LAND + 3, dict(brow_sad=0.9, brow_up=0.45, frown=0.45, wide=0.35, pupil_big=0.9), move=7, style="soft")
    a.blink(1395)
    a.look(1398, lantern, head=0.40, move=8, blink=False)
    a.look(1412, him, head=0.45, move=8, blink=False)
    # his ears go up on f1409 and f1413; the small ones follow, one after the other
    a.tweak(1415, {"ear.L": (12, -6, 0)}, 4, dict(mo.STYLES["snap"], over=0.3), overlap=0)
    a.tweak(1420, {"ear.R": (10, -4, 0)}, 4, dict(mo.STYLES["snap"], over=0.3), overlap=0)
    a.tweak(1419, {"body": (0, 0.004, -0.014), "hips": (-2, 0, 2), "torso": (-6, 0, -3), "neck": (-2, 0, 0), "head": (-3, 0, 4), "shoulders": 0, "tail": (4, 8, 4)}, 9, "soft")
    a.mood(1417, dict(brow_up=0.75, brow_sad=0.35, wide=0.4, mouth_open=0.16, pupil_big=0.85), move=6)
    a.breathe([(a.f0, 14, 0.9), (1350, 9, 0.35), (1357, 30, 1.0), (1372, 12, 0.5), (1408, 10, 0.3), (1415, 15, 1.7), (1428, 16, 0.8)])
    a.alive(energy=0.25, blinks=False, shift=0.3)
    C.bake(a)
    tear(C, a)
    for f, n, s in ((1353, "sniff_small", 0.5), (1360, "breath_shaky", 0.3), (LAND, "tear_drop", 0.12), (1415, "breath_in_small", 0.35)):
        C.cue(f, n, (x, y, 0.35), s, who="CHR_pip")


def tear(C, a):
    """On the skin of the evaluated face: swells on the lower lid, runs, hangs at the edge of the fur, runs on, falls."""
    ob, rig = C.prop("PRP_tear"), a.rig
    lid = next((o for o in rig.children_recursive if o.name.startswith("ATT_tear.L")), None)
    if ob is None:
        return
    B = rig.data.bones
    eye = np.array(B["eye.L"].head_local)
    if lid is not None:                                        # 04's mark on the lower lid, in the space of the rest pose
        rest = np.array(B["head"].matrix_local @ B["head"].matrix_local.inverted() @ (B[lid.parent_bone].matrix_local.to_4x4() if lid.parent_bone else rig.matrix_world))
        rest[:3, 3] = np.array(B[lid.parent_bone].tail_local) if lid.parent_bone else 0
        start = (rest @ np.append(np.array(lid.matrix_parent_inverse @ lid.matrix_basis).dot((0, 0, 0, 1))[:3], 1))[:3]
    if lid is None or np.linalg.norm(start - eye) > 0.09:
        start = eye + (0.004, -0.030, -0.030)
    long = 0.056                                               # from the lid to where the cheek turns under
    u = en.moves([(1300, 0.0), (HANG - 1, 0.60, 5, "soft"), (GO, 0.68, 7, "soft"), (GO + 2, 1.0, 2, "soft")])

    def path(f, head):
        k = float(u(f))
        p = start + A(0.007 * math.sin(math.pi * min(1, k)), 0, -long * k)
        d = A(p[0] * 0.9, p[1], 0)
        return head(p), head(d / np.linalg.norm(d), 0.0)
    F = np.arange(1354, LAND + 2)
    skin = en.on_skin(rig, path, [f for f in F if f <= GO + 2])
    p0, n0 = skin[GO + 2]
    M, S = [], []
    for f in F:
        if f <= GO + 2:
            p, n = skin[f]
        else:                                                  # free fall
            t = (f - GO - 2) / 24
            p, n = p0 + A(0, 0, -0.35 * t - 4.9 * t * t) + 0.02 * t * n0, n0
        z = A(0, 0, 1) - n * n[2]
        z /= np.linalg.norm(z)
        m = np.eye(4)
        m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = np.cross(-n, z), -n, z, p
        M.append(m)
        run = float(en.bump(f, SPILL + 3, 3, 5) + en.bump(f, GO + 2, 2, 4))
        g = 0.12 + 0.95 * float(mo.smooth((f - 1356) / 14)) if f < SPILL else 1.07
        S.append((g * (1 - 0.12 * run), g, g * (1 + 0.45 * run)))
    C.matrices(ob, F[0], np.array(M))
    for i in range(3):
        anim.bake(ob, "scale", i, F[0], np.array(S)[:, i])
    C.show(ob, F[0], LAND)
    C.used.add("PRP_tear")


def bramble(C):
    a = en.on_the_square(C, "CHR_bramble", energy=0.5)
    a.pose(a.f0, "hat_in_hands")
    a.look(a.f0, STAR, head=0.4)
    a.mood(a.f0, "heartbroken")
    a.look(1340, (0, -13.5, 0.4), head=0.5, move=12)
    for f in (1378, 1383, 1389):                               # the shoulders shake, once
        a.tweak(f, {"shoulders": (2, 16, 0), "torso": (13, 0, 0)}, 3, "soft", overlap=0)
        a.tweak(f + 3, {"shoulders": (4, 2, 0), "torso": (10, 0, 0)}, 3, "soft", overlap=0)


def others(C):
    """Soft shapes far down the street, the same families in the same places as at the end of SH060 (nobody else is ever in this picture)."""
    for i, who in enumerate(k for k in ("CRD_05", "CRD_14", "CRD_18", "CRD_11", "CRD_06", "CRD_22", "CRD_20", "CRD_16", "CRD_09", "CRD_24") if k in C.o):
        a = en.on_the_square(C, who, energy=0.6, at=stage.DARK_SPOTS[who])
        v = a.v
        a.pose(a.f0, ("sad", "hug_self", "clasp", "hat_in_hands", "hands_back", "shy")[(i * 5) % 6])
        a.mood(a.f0, ("worried", "heartbroken", "worried")[i % 3])
        a.look(a.f0, STAR if i % 3 else (0, -4, 6), head=0.5)
        f = C.first + 14 + (i * 31) % 110                      # one slow movement each, never two at a time
        a.look(f, ((0, -9, 2), (0.0, -14.5, 1.0), (a.base[0, 0] * 0.7, -14.0, 0.5))[i % 3], head=0.55, move=13)
        if i % 4 == 0:
            a.step(v.side, f + 10, (0.02 * a.h, 0.03 * a.h), move=9, lift=0.02 * a.h)
        a.tweak(f + 8, {"torso": (13, 0, 4 if v.side == "L" else -4), "shoulders": (8, -6, 0)}, 14, "soft")
