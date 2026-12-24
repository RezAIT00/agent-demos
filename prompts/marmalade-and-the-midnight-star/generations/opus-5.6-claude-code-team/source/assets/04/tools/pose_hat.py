"""Pip's hat slides over the eyes: python tools/still.py --asset CHR_pip --pose assets/04/tools/pose_hat.py --pose-frame 1 --views face,side
The shape key hat_down does the work: anim.face(rig, frame, hat_down=1). Let hat_01 nod a few degrees with it and hat_02/03 (the bobble) follow late."""
from core import anim

WAYS = {1: 0.5, 2: 1.0, 3: 1.0, 4: 1.0}


def pose(rig, frame):
    anim.face(rig, frame, hat_down=WAYS[frame], **({"brow_sad": 1, "mouth_o": 0.6} if frame == 3 else {"brow_up": 1, "smile": 1} if frame == 4 else {}))
    anim.pose(rig, frame, {"hat_02": (14, 0, 0), "hat_03": (18, 0, 0)} if frame > 1 else {})
