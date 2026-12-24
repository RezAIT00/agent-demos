"""Does face skin cut into an iris or pupil? python tools/bl.py --label keydiff assets/04/tools/pupils.py -- build/04_try mid [IDs]
Rays from the front and from 25 degrees to both sides go to every point of iris and pupil, through the clear cornea as the camera does. Skin between 0.70 and 0.98 eye radii from the middle of the eye is a bite (lids lie further out, a muzzle too). Sound: 0."""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import assets, registry

where, q = Path(sys.argv[1]), sys.argv[2]
ids = sys.argv[3].split(",") if len(sys.argv) > 3 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
CLEAR, EYE = ("cornea", "glint"), ("iris", "pupil", "eye_white")
for aid in ids:
    p = assets.ROOT / where / f"{aid}__{q}.blend"
    if not p.exists():
        continue
    with bpy.data.libraries.load(str(p)) as (a, b):
        b.objects = [n for n in a.objects if n.endswith("_face") or n == aid]
    face = next(o for o in b.objects if o.type == "MESH")
    rig = next((o for o in b.objects if o.type == "ARMATURE"), None) or face.parent
    er, me = json.loads(rig["film_layout"])["eye_radius"], face.data
    name = [m.name.lower() for m in me.materials]
    V = [v.co.copy() for v in me.vertices]
    faces = [(tuple(f.vertices), f.material_index) for f in me.polygons if not any(k in name[f.material_index] for k in CLEAR)]
    tree = BVHTree.FromPolygons(V, [f for f, _ in faces])
    aim = sorted({i for f, m in faces if "iris" in name[m] or "pupil" in name[m] for i in f})
    out = []
    for yaw in (0, 25, -25):
        d, bites = Vector((-math.sin(math.radians(yaw)), math.cos(math.radians(yaw)), 0)), 0
        for i in aim:
            hit, _, k, _ = tree.ray_cast(V[i] - d * 1.0, d)
            if hit and not any(x in name[faces[k][1]] for x in EYE):
                r = min((hit - rig.data.bones[f"eye.{s}"].head_local).length for s in "LR") / er
                bites += 0.70 < r < 0.98
        out.append(bites)
    print(f"[film] {aid}: {out} of {len(aid) and len(aim)} rays bitten", "  <-- LOOK" if max(out) else "")
