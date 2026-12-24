"""Inside Blender (GPU, little memory): only my ground, through the lens of a shot, in a plain evening light. For the shape of the snow before a whole shot is worth it.
    python tools/bl.py --gpu --label 06ground assets/06/tools/_ground_look.py -- SH120 2353,2268,2430 build/tmp06_g [percent] [PRP_greattree__mid,PRP_star__mid] [jewel]
The Great Tree stands there with all its lights on when it is named."""
import os
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
import lens06
import numpy as np
from core import render

shot, frames, out = sys.argv[1:4]
scale = int(sys.argv[4]) if len(sys.argv) > 4 else 60
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", 32 if scale > 60 else 24, scale)
f = ROOT / "build" / "06_try" / "ENV_terrain__mid.blend"
f = f if f.exists() else ROOT / "build" / "assets" / f.name
sq = ROOT / "build" / "assets" / "ENV_square__mid.blend"
more = []
for n in (sys.argv[5].split(",") if len(sys.argv) > 5 else []):
    q = ROOT / "build" / "06_try" / f"{n}.blend"
    more.append((q if q.exists() else ROOT / "build" / "assets" / f"{n}.blend", n.split("__")[0]))
for p, name in ((f, "ENV_terrain"), (sq, "ENV_square"), *more):
    with bpy.data.libraries.load(str(p), link=False) as (a, b):
        b.collections = [name]
    sc.collection.children.link(b.collections[0])
for o in sc.objects:
    for k, v in (("wave", 1.0), ("dark", 0.0), ("glow", 1.0), ("jewel", float(sys.argv[6]) if len(sys.argv) > 6 else 0.0)):
        if o.name.startswith("CTRL_") and k in o.keys():
            o[k] = v
            o.update_tag()
w = bpy.data.worlds.new("W")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.10, 0.16, 0.42, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.9


def lamp(at, energy, color, size):
    d = bpy.data.lights.new("L", "AREA")
    d.energy, d.color, d.size = energy, color, size
    o = bpy.data.objects.new("L", d)
    o.location = at
    o.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


tree = bpy.data.lights.new("T", "POINT")
tree.energy, tree.color, tree.shadow_soft_size = 5200, (1.0, 0.80, 0.55), 1.6
o = bpy.data.objects.new("T", tree)
o.location = (0, 0, 7)
sc.collection.objects.link(o)
lamp((-26, 10, 9), 2600, (1.0, 0.45, 0.75), 4)
lamp((-14, -24, 9), 2600, (0.35, 0.85, 1.0), 4)
cam = bpy.data.cameras.new("C")
c = bpy.data.objects.new("C", cam)
sc.collection.objects.link(c)
sc.camera = c
L = lens06.load((shot,))
for fr in frames.split(","):
    q = L[np.argmin(np.abs(L[:, 0] - int(fr)))]
    for k in bpy.data.shape_keys:                                                  # after the landing the drift is broken
        for b in k.key_blocks[1:]:
            b.value = float(shot == "SH110" and int(fr) >= 2163)
    m = Matrix(q[4:13].reshape(3, 3).T.tolist()).to_4x4()
    m.translation = q[1:4]
    c.matrix_world = m
    cam.lens = q[13]
    cam.clip_start = 0.05
    sc.render.filepath = str(ROOT / f"{out}_{shot}_{fr}.png")
    bpy.ops.render.render(write_still=True)
    print("[film] ->", sc.render.filepath)
