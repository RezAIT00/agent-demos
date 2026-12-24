"""08. SH010, The Snowflake: the opening flight. The path is in lib/flight010.py; this file puts it on a camera and moves the flakes that belong to the lens."""
import numpy as np
from mathutils import Matrix

from core import allow, anim, render
from lib import dp, flight010 as F


def move():
    return F.move()


def key_flake(ob, frames):
    ob.rotation_mode = "QUATERNION"
    P, Q, last = [], [], None
    for f in frames:
        p, R = F.flake(f)
        q = Matrix(R.tolist()).to_quaternion()
        if last is not None and q.dot(last) < 0:
            q.negate()
        last = q
        P.append(p)
        Q.append(tuple(q))
    P, Q = np.array(P), np.array(Q)
    for i in range(3):
        anim.bake(ob, "location", i, frames[0], P[:, i])
    for i in range(4):
        anim.bake(ob, "rotation_quaternion", i, frames[0], Q[:, i])


def apply(shot, scene, objs):
    m = F.move()
    cam = dp.apply(shot, scene, m, clip=(0.004, 3000.0))
    # a shorter exposure where animals stand close to the lens (on the ice at 2 to 3 m nobody has a face at 0.5): 0.15. Full blur for the whoosh through the gate (f272-288),
    # then 0.2 in the street: at the calm speed (about 50 pixels a frame at the edges) signs and faces can be read (00)
    render.key_shutter(scene, [(230, 0.5), (244, 0.15), (262, 0.15), (273, 0.45), (287, 0.45), (300, 0.2), (384, 0.2), (406, 0.5)])
    fl = objs.get("PRP_snowflake")
    if fl:
        key_flake(fl, range(shot.first, shot.last + 1))
        anim.show(fl, 1, True)
        anim.show(fl, 97, False)                              # the camera has gone through it
        anim.show(fl, 380, True)
    allow.add("camera_near", 60, 96, "the lens goes through the hero flake")
