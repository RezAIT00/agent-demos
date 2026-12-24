"""Stress pose for bipeds: python tools/still.py --asset CHR_pip --pose assets/04/tools/pose_reach.py --pose-frame 1 (frames 1 to 5 = five poses)."""
from core import anim, rig_core


def pose(rig, frame):
    h = rig["film_height"]
    f = frame
    P = {1: {"hips": {"loc": (0, -0.05 * h, 0)}, "chest": (12, 14, 0), "head": (-10, -20, 8), "upper_arm.L": (95, 0, 0), "forearm.L": (70, 0, 0), "upper_arm.R": (0, 0, -95), "forearm.R": (25, 0, 0),
             "ear_01.L": (-20, 0, 0), "ear_02.L": (-25, 0, 0), "tail_02": (30, 0, 15), "tail_04": (30, 0, 15), "hat_01": (-20, 0, 0), "hat_02": (-25, 0, 0)},
         2: {"hips": {"loc": (0, -0.30 * h * 0.3, 0)}, "spine_01": (20, 0, 0), "chest": (25, 0, 0), "head": (-25, 0, 0), "upper_arm.L": (50, 0, 0), "upper_arm.R": (50, 0, 0), "forearm.L": (100, 0, 0), "forearm.R": (100, 0, 0)},
         3: {"spine_01": (-14, 0, 0), "chest": (-14, 0, 0), "head": (-20, 0, 0), "upper_arm.L": (0, 0, 110), "upper_arm.R": (0, 0, -110), "forearm.L": (20, 0, 0), "forearm.R": (20, 0, 0)},
         4: {"head": (0, 80, 0), "chest": (0, 25, 0), "jaw": (12, 0, 0), "upper_arm.R": (60, 0, 0), "forearm.R": (120, 0, 0)},
         5: {"head": (30, 0, 12), "neck": (10, 0, 0), "spine_02": (15, 0, 0), "hat_01": (30, 0, 0), "upper_arm.L": (20, 0, -20), "upper_arm.R": (20, 0, 20), "forearm.L": (80, 0, 0), "forearm.R": (80, 0, 0)}}[f]
    curl = {f"finger_{k}_{n}.{s}": (55, 0, 0) for k in "abc" for n in ("01", "02") for s in "LR"} if f in (1, 4) else {}
    anim.pose(rig, frame, {**P, **curl})
    F = {1: dict(smile=1, mouth_open=0.8, brow_up=0.6), 2: dict(brow_down=1, frown=0.8), 3: dict(grin=1, brow_up=0.8), 4: dict(mouth_o=1, wide=1, brow_up=1), 5: dict(brow_sad=1, frown=0.7, blink=0.35, pupil_big=1)}[f]
    anim.face(rig, frame, **F)
