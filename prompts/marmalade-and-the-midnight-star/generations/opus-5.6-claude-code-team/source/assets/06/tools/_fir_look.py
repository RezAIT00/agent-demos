"""Inside Blender, on the processor with 4 threads (no card, 1 GB): the firs of the forest beside each other with their real material, at the size they have in the film.
    python tools/bl.py --label 06firs assets/06/tools/_fir_look.py -- build/tmp06_fir [mid] [plain,old,tier] [pixels=164]
Rows: shapes 0, 1, 4. Writes _far.png (a fir is `pixels` tall in the film 1920 wide, from 90 m, 3 times enlarged by the lens) and prints triangles."""
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
import ENV_forest as EF
import kit06 as K
import land06 as L
from core import render

out, quality, which = sys.argv[1], (sys.argv + ["mid"])[2], (sys.argv + ["", "plain,old,tier"])[3 if len(sys.argv) > 3 else -1].split(",")
px = next((int(a[7:]) for a in sys.argv if a.startswith("pixels=")), 164)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", 24, 100)
sc.cycles.device, sc.cycles.use_denoising = "CPU", False
sc.render.threads_mode, sc.render.threads = "FIXED", 4
col, root = K.start("ENV_forest")
sc.collection.children.link(col) if col.name not in sc.collection.children else None
ctrl = K.control("ENV_forest", col, root)
mat = K.tree_material("LAND_fir", "#15504C", "#469684", "#E4EEFF", land=(K.visitor("ENV_village", col, root), ctrl))
F = dict(plain=EF.fir, old=EF.old_fir, tier=EF.tier_fir)
x = 0.0
for k in (0, 1, 4):
    for w in which:
        me = F[w](quality, k).mesh(f"{w}{k}", [mat])
        o = bpy.data.objects.new(me.name, me)
        o.location, o.rotation_euler = (x, 0, 0), (0, 0, 1.3 * k + 0.7)
        col.objects.link(o)
        print(f"[film] {w} {k}: {sum(len(p.vertices) - 2 for p in me.polygons):,} triangles")
        x += 5.4
    x += 1.6
g = bpy.data.meshes.new("ground")
g.from_pydata([(-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0)], [], [(0, 1, 2, 3)])
go = bpy.data.objects.new("ground", g)
m = bpy.data.materials.new("g")
m.use_nodes = True
next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.75, 0.82, 0.95, 1)
g.materials.append(m)
sc.collection.objects.link(go)
wd = bpy.data.worlds.new("W")
sc.world = wd
wd.use_nodes = True
b = next(n for n in wd.node_tree.nodes if n.type == "BACKGROUND")
b.inputs[0].default_value, b.inputs[1].default_value = (0.05, 0.13, 0.42, 1), 0.9
sun = bpy.data.lights.new("moon", "SUN")
sun.energy, sun.angle, sun.color = 0.9, 0.05, (0.62, 0.76, 1.0)
so = bpy.data.objects.new("moon", sun)
so.rotation_euler = (math.radians(52), 0, math.radians(-50))
sc.collection.objects.link(so)
cam = bpy.data.cameras.new("C")
c = bpy.data.objects.new("C", cam)
sc.collection.objects.link(c)
sc.camera = c
mid, D = Vector(((x - 7.0) / 2, 0, 4.6)), 90.0
c.location = mid + Vector((0, -math.cos(math.radians(24)), math.sin(math.radians(24)))) * D
c.rotation_euler = (mid - c.location).to_track_quat("-Z", "Y").to_euler()
cam.clip_end = 3000
sc.render.resolution_percentage = 100
for name, zoom, W in (("near", 1.0, 1500), ("film", 1.0, int(round(1500 * px / 330)))):
    sc.render.resolution_x, sc.render.resolution_y = W, int(W * 0.30)
    cam.lens = 36 * D / (x + 1.0)
    sc.render.filepath = str(ROOT / f"{out}_{name}.png")
    sc.cycles.samples = 24 if name == "near" else 64
    bpy.ops.render.render(write_still=True)
    print("[film] ->", sc.render.filepath, flush=True)
