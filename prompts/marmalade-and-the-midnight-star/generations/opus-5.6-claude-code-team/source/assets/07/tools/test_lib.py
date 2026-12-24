"""07's test of the Blender half of lib/fx_lib.py: props on characters, seats, skates, harness, breath. Renders one picture.
    python tools/bl.py --gpu assets/07/tools/test_lib.py -- build/07/lib.png"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from core import anim, assets, render
from lib import fx_lib as L

ROOT = Path(__file__).resolve().parents[3]
out = str((ROOT / sys.argv[1]).resolve())
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=32)
sc.render.resolution_x, sc.render.resolution_y = 1400, 560
sc.frame_start, sc.frame_end = 1, 40
objs = {}


def get(aid, at, yaw=0.0):
    ld = assets.load(aid, "mid", sc.collection)
    ld.root.location, ld.root.rotation_euler = at, (0, 0, math.radians(yaw))
    objs[aid] = ld.root
    for o in ld.collection.all_objects:
        objs.setdefault(o.name, o)
    print(f"[film] {aid}: {ld.source}")
    return ld.root


ld = assets.load("SET_lookdev", "mid", sc.collection)
ld.root.scale = (4, 4, 4)
for o in ld.collection.all_objects:
    if o.type == "LIGHT":
        o.data.energy *= 16
get("CHR_bramble", (-3.2, 0, 0)), get("CHR_fergus", (-1.7, 0, 0)), get("CHR_hazel", (-0.5, 0, 0)), get("CHR_hoot", (0.5, 0, 0)), get("CHR_penguin_A", (1.3, 0, 0)), get("CHR_marmalade", (0, 0, 0))
get("CHR_juniper", (2.6, 0.2, 0), 35)
for p in ("PRP_tuba", "PRP_violin", "PRP_bow", "PRP_tray", "PRP_gingerstar", "PRP_baton", "PRP_skates"):
    get(p, (0, 3, 0))
s = get("PRP_sleigh", (2.6 + 3.05 * math.sin(math.radians(-35)), 0.2 + 3.05 * math.cos(math.radians(35)), 0), 35)
for p, w in (("PRP_tuba", "CHR_bramble"), ("PRP_violin", "CHR_fergus"), ("PRP_bow", "CHR_fergus"), ("PRP_tray", "CHR_hazel"), ("PRP_gingerstar", "CHR_hazel"), ("PRP_baton", "CHR_hoot")):
    L.equip(objs, p, w, 1)
h = L.wear_skates(objs, "CHR_penguin_A", 1)
objs["CHR_penguin_A"].location.z = h
L.sit(objs, "CHR_marmalade", "ATT_PRP_sleigh_seat_L", 1, at=(0, 0, -0.30))
print("[film] skate height", round(h, 4), "traces", [o.name for o in L.harness(objs, 1)])
b = L.breath(objs["CHR_bramble"], [2, 4], 1.0)
print("[film] breath", b.name if b else None)
sc.frame_set(12)
bpy.context.view_layer.update()
bad = 0
from mathutils.kdtree import KDTree
DG = bpy.context.evaluated_depsgraph_get()


def skin(root):
    """All surface points in the world of an object, its children and every mesh its rig moves."""
    fam = {root, *root.children_recursive}
    pts = []
    for o in sc.objects:
        if o.type == "MESH" and (o in fam or any(m.type == "ARMATURE" and m.object in fam for m in o.modifiers)):
            e = o.evaluated_get(DG)
            me = e.to_mesh()
            pts += [o.matrix_world @ v.co for v in me.vertices]
            e.to_mesh_clear()
    return pts


KD = {}
worn = [o for o in sc.objects if o.name.startswith("PRP_skates_CHR_penguin_A") and not o.hide_render]     # wear_skates hides the pair it copies from
assert len(worn) == 2, worn
for p, w, lim in (("PRP_tuba", "CHR_bramble", 0.10), ("PRP_violin", "CHR_fergus", 0.05), ("PRP_bow", "CHR_fergus", 0.05), ("PRP_tray", "CHR_hazel", 0.05), ("PRP_baton", "CHR_hoot", 0.05), ("CHR_marmalade", "PRP_sleigh", 0.05), ("PRP_skates", "CHR_penguin_A", 0.05)):
    if w not in KD:
        q = skin(objs[w])
        KD[w] = KDTree(len(q))
        for i, c in enumerate(q):
            KD[w].insert(c, i)
        KD[w].balance()
    mine = [c for o in worn for c in skin(o)] if p == "PRP_skates" else skin(objs[p])
    d = min(KD[w].find(c)[2] for c in mine[::max(1, len(mine) // 6000)])
    bad += d > lim
    print(f"[film] {p}: gap to {w} {d * 100:.1f} cm" + ("  NOT TOUCHING" if d > lim else ""))
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera = cam
cam.data.lens = 34
cam.location = (0, -7.6, 1.9)
cam.rotation_euler = (Vector((0.1, 0, 0.72)) - cam.location).to_track_quat("-Z", "Y").to_euler()
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
if bad:
    raise SystemExit("some props are not on their characters")
