"""Rich and light version of my villagers side by side, as large as they stand in the film at a given distance.
    python tools/bl.py --gpu assets/04/tools/far.py -- out.png mid[+],proxy[+] ID,ID,... [metres] [lens] [samples] [swap]
Picture 1920 x 804 like the film, one pair after the other: first quality left, second right (swap: the other way round for every second pair, so that nobody can guess). + = my trial builds.
Prints strands and polygons of both."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from core import assets, render

out, qs, ids = sys.argv[1:4]
dist, lens, n = (float(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((4, 10.0), (5, 35.0), (6, 64)))
swap = "swap" in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", samples=int(n))
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1920, 804, 100
w = bpy.data.worlds.new("w")
sc.world = w
bg = next(x for x in w.node_tree.nodes if x.type == "BACKGROUND")
bg.inputs[0].default_value, bg.inputs[1].default_value = (0.05, 0.09, 0.20, 1), 1.0
real, want = assets.pick, None


def pick(aid, quality):
    t = assets.ROOT / "build" / "04_try" / f"{aid}__{quality}.blend"
    return (t, quality) if want.endswith("+") and t.exists() else real(aid, quality)


assets.pick = pick
who, qs = ids.split(","), qs.split(",")
row = [(aid, q) for k, aid in enumerate(who) for q in (qs[::-1] if swap and k % 2 else qs)]
step = 0.86 * dist * 36 / lens / len(row)
step = min(step, 1.5)
for i, (aid, want) in enumerate(row):
    ld = assets.load(aid, want.rstrip("+"), sc.collection)
    ld.root.location.x = (i - (len(row) - 1) / 2) * step
    ld.root.rotation_euler.z = 0.25
    obs = ld.root.children_recursive
    print(f"[film] {aid} {want}: {sum(len(o.data.curves) for o in obs if o.type == 'CURVES'):,} strands, {sum(len(o.data.polygons) for o in obs if o.type == 'MESH'):,} polygons, "
          f"{max([len(o.data.shape_keys.key_blocks) for o in obs if o.type == 'MESH' and o.data.shape_keys] or [0])} shape keys, source {ld.source}")
me = bpy.data.meshes.new("floor")
me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
sc.collection.objects.link(bpy.data.objects.new("floor", me))
cam = bpy.data.objects.new("CAM", bpy.data.cameras.new("CAM"))
sc.collection.objects.link(cam)
sc.camera, cam.data.lens = cam, lens
cam.location = (0, -dist, 1.5)
cam.rotation_euler = (Vector((0, 0, 0.75)) - cam.location).to_track_quat("-Z", "Y").to_euler()
for at, color, watts, size in (((-6, -5, 5), (1.0, 0.66, 0.36), 900, 2.0), ((5, 5, 5), (0.40, 0.58, 1.0), 900, 2.0), ((6, -7, 4), (0.75, 0.5, 1.0), 250, 3.0)):
    d = bpy.data.lights.new("L", "AREA")
    d.color, d.energy, d.size = color, watts, size
    o = bpy.data.objects.new("L", d)
    o.location, o.rotation_euler = at, (Vector((0, 0, 0.8)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)
sc.render.filepath = str(Path(out).resolve())
bpy.ops.render.render(write_still=True)
print("[film] ->", sc.render.filepath, "left to right:", ", ".join(f"{a} {q}" for a, q in row))
