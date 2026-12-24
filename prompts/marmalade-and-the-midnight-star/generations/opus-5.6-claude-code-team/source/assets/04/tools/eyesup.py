"""Does face skin cover the upper half of an iris when the face is POSED? python tools/bl.py --label keydiff assets/04/tools/eyesup.py -- build/04_try mid [IDs]
pupils.py looks at the resting face; this one sets shape keys, turns the eyes up and takes the mesh as Blender deforms it. 10's lids.py: brow_down never below -0.50, eyes up to 30 degrees up.
Rays go from the front, 25 degrees to both sides and 12 from below to every iris and pupil point above the middle of the eye. A bite is a hit closer than 1.05 eye radii that is no part of the eye (lids lie at 1.085). Sound: 0."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from core import assets, registry

where, q = Path(sys.argv[1]), sys.argv[2]
ids = sys.argv[3].split(",") if len(sys.argv) > 3 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
POSES = {"sorrow, 30 up": (30, dict(brow_sad=0.76, brow_up=0.35, wide=1, brow_down=-0.5, pupil_big=0.8)),
         "joy, 25 up": (25, dict(smile=0.8, brow_up=0.6, brow_sad=0.3, brow_down=-0.5, wide=0.3)),
         "calm, 30 up": (30, dict(wide=0.4))}
sc = bpy.context.scene
bad = []
for aid in ids:
    p = assets.ROOT / where / f"{aid}__{q}.blend"
    if not p.exists():
        continue
    with bpy.data.libraries.load(str(p)) as (a, b):
        b.objects = [n for n in a.objects if n.endswith("_face") or n == aid]
    for o in b.objects:
        sc.collection.objects.link(o)
    face = next(o for o in b.objects if o.type == "MESH")
    rig = next((o for o in b.objects if o.type == "ARMATURE"), None) or face.parent
    er, kb = json.loads(rig["film_layout"])["eye_radius"], face.data.shape_keys.key_blocks
    name = [m.name.lower() for m in face.data.materials]
    heads = [rig.data.bones[f"eye.{s}"].head_local.copy() for s in "LR"]
    line = []
    for what, (up, keys) in POSES.items():
        for k in kb[1:]:
            if not k.name.startswith("lid_"):
                k.value = 0
        for k, v in keys.items():
            for n in (k, k + ".L", k + ".R"):
                if n in kb:
                    for m in (n, "lid_" + n) if v < 0 else ():
                        if m in kb:
                            kb[m].slider_min = -1
                    kb[n].value = v
        for s in "LR":
            pb = rig.pose.bones[f"eye.{s}"]
            for con in pb.constraints:
                con.mute = True
            B, R = pb.bone.matrix_local.to_3x3(), Matrix.Rotation(math.radians(-up), 3, "X")
            pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = (B.inverted() @ R @ B).to_quaternion()
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        me = face.evaluated_get(dg).to_mesh()
        V = [v.co.copy() for v in me.vertices]
        faces = [(tuple(f.vertices), f.material_index) for f in me.polygons if not any(k in name[f.material_index] for k in ("cornea", "glint"))]
        eye = lambda m: any(x in name[m] for x in ("iris", "pupil", "eye_white"))
        tree = BVHTree.FromPolygons(V, [f for f, _ in faces])
        near = lambda v: min(heads, key=lambda h: (v - h).length)
        aim = [i for i in {i for f, m in faces if "iris" in name[m] or "pupil" in name[m] for i in f} if V[i].z > near(V[i]).z]
        n = 0
        for yaw, below in ((0, 0), (25, 0), (-25, 0), (0, 12)):
            y, e = math.radians(yaw), math.radians(below)
            d = Vector((-math.sin(y) * math.cos(e), math.cos(y) * math.cos(e), math.sin(e)))
            for i in aim:
                hit, _, k, _ = tree.ray_cast(V[i] - d * 1.0, d)
                if hit and not eye(faces[k][1]) and "lash" not in name[faces[k][1]] and hit.z > near(hit).z:
                    n += (hit - near(hit)).length / er < 1.05
        line.append(f"{what}: {n}/{4 * len(aim)}")
        if n:
            bad.append(aid)
        face.evaluated_get(dg).to_mesh_clear()
    print(f"[film] {aid}: " + ", ".join(line))
    for o in list(b.objects):
        bpy.data.objects.remove(o)
print(f"[film] {len(set(bad))} of {len(ids)} bitten: {' '.join(sorted(set(bad)))}")
