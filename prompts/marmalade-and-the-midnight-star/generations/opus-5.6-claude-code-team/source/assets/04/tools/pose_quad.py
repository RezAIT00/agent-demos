"""Stress poses for Juniper: trot, gallop reach, graze, look round, rear."""
from core import anim


def pose(rig, frame):
    h = 1.6
    P = {1: {"hips": {"loc": (0, 0, 0.03)}, "ik_hoof_f.L": {"loc": (0, -0.28, 0.30), "rot": (55, 0, 0)}, "ik_hoof_b.R": {"loc": (0, -0.25, 0.18), "rot": (35, 0, 0)}, "ik_hoof_f.R": {"loc": (0, 0.22, 0)}, "ik_hoof_b.L": {"loc": (0, 0.22, 0.02)},
             "neck_01": (8, 0, 0), "head": (6, 0, 0), "ear_01.L": (-20, 0, 0), "tail_01": (25, 0, 0)},
         2: {"hips": {"loc": (0, 0, 0.25)}, "chest": (8, 0, 0), "ik_hoof_f.L": {"loc": (0, -0.55, 0.45), "rot": (10, 0, 0)}, "ik_hoof_f.R": {"loc": (0, -0.40, 0.55), "rot": (30, 0, 0)},
             "ik_hoof_b.L": {"loc": (0, 0.55, 0.35), "rot": (50, 0, 0)}, "ik_hoof_b.R": {"loc": (0, 0.45, 0.30), "rot": (50, 0, 0)}, "neck_01": (18, 0, 0), "head": (12, 0, 0), "ear_01.L": (-35, 0, 0), "ear_01.R": (-35, 0, 0)},
         3: {"neck_01": (45, 0, 0), "neck_02": (25, 0, 0), "head": (-20, 0, 0), "jaw": (10, 0, 0)},
         4: {"neck_01": (0, 0, 25), "neck_02": (0, 0, 25), "head": (0, 25, 20), "ear_01.L": (20, 0, 0), "antler.L": (3, 0, 0)},
         5: {"neck_01": (-15, 0, 0), "head": (15, 0, 0), "chest": (-10, 0, 0), "ik_hoof_f.L": {"loc": (0, -0.1, 0.35), "rot": (70, 0, 0)}}}[frame]
    anim.pose(rig, frame, P)
    F = {1: dict(smile=1, mouth_open=0.4), 2: dict(brow_down=0.7, grin=0.6), 3: dict(blink=1, mouth_open=0.4), 4: dict(brow_up=1, squint=0.4, smile=0.6), 5: dict(wide=1, mouth_o=1, brow_up=1)}[frame]
    anim.face(rig, frame, **F)
