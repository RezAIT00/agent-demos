"""Pip on Bramble's head: python tools/still.py --asset CHR_bramble --pose assets/04/tools/pose_ride.py --views 34,side,face"""
import bpy
from mathutils import Matrix

from core import anim, assets

SIT = 0.040                                                                    # metres from the surface to Pip's hips


def pose(rig, frame):
    pip = assets.load("CHR_pip", "mid", bpy.context.scene.collection).root
    e = next(o for o in rig.children_recursive if o.name.startswith("ATT_pip_ride"))
    hip = pip.data.bones["hips"].head_local.z
    pip.parent, pip.matrix_parent_inverse = e, Matrix.Identity(4)
    pip.matrix_basis = Matrix.Translation((0, 0, SIT - hip))
    for s in "LR":
        anim.ik(pip, f"foot.{s}", 1, 0)
    k = 1
    anim.pose(pip, 1, {"thigh.L": (78, 0, -12), "thigh.R": (78, 0, 12), "shin.L": (-55, 0, 0), "shin.R": (-55, 0, 0), "upper_arm.L": (35, 0, 10), "upper_arm.R": (0, 0, -100), "forearm.R": (30, 0, 0), "chest": (6, 0, 0)})
    anim.face(pip, 1, smile=1, mouth_open=0.7, brow_up=0.6)
    anim.pose(rig, 1, {"head": (4, 0, 0)})
