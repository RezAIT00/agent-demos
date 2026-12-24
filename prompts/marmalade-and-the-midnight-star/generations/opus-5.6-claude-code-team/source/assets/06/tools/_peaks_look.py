"""Inside Blender, on the processor: only peaks, ground and forest through the film's own cameras, to look for faces in the mountains and for their shape. Seconds per picture, no graphics card.
    python tools/bl.py --label 06peaks assets/06/tools/_peaks_look.py -- build/tmp06_pk SH100:1826,1832 SH130:2497-2688:24 [percent=50] [landed]
Takes ENV_mountains and ENV_forest from build/06_try when they lie there; `landed` = those in build/assets. threads=4 samples=24 by choice."""
import importlib
import os
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
from core import render

out, jobs = sys.argv[1], [a for a in sys.argv[2:] if ":" in a]
rest = [a for a in sys.argv[2:] if ":" not in a]
percent = next((int(a) for a in rest if a.isdigit()), 50)
opt = dict(a.split("=") for a in rest if "=" in a)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
render.base(sc)
render.setup(sc, "still", int(opt.get("samples", 8)), percent)
sc.cycles.device = "CPU"
sc.cycles.use_denoising = False
sc.render.threads_mode, sc.render.threads = "FIXED", int(opt.get("threads", 4))
for name in ("ENV_mountains", "ENV_terrain", "ENV_forest"):
    f = ROOT / "build" / "06_try" / f"{name}__mid.blend"
    f = f if f.exists() and not ("landed" in rest and name != "ENV_terrain") else ROOT / "build" / "assets" / f.name
    print("[film]", f)
    with bpy.data.libraries.load(str(f), link=False) as (a, b):
        b.collections = [name]
    sc.collection.children.link(b.collections[0])
w = bpy.data.worlds.new("W")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.09, 0.38, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 0.55
cam = bpy.data.cameras.new("C")
c = bpy.data.objects.new("C", cam)
sc.collection.objects.link(c)
sc.camera = c
cam.clip_start, cam.clip_end = 0.05, 3000
for job in jobs:
    shot, fr = job.split(":", 1)
    if "-" in fr:
        r, s = (fr.split(":") + ["12"])[:2]
        a, b = (int(q) for q in r.split("-"))
        frames = list(range(a, b + 1, int(s)))
    else:
        frames = [int(q) for q in fr.split(",")]
    m = importlib.import_module(f"shots.{shot}.camera").move()
    for f in frames:
        k = f - m.first
        M = Matrix(m.basis(k).reshape(3, 3).T.tolist()).to_4x4()
        M.translation = m.pos[k]
        c.matrix_world, cam.lens = M, float(m.lens[k])
        sc.render.filepath = str(ROOT / f"{out}_{shot}_{f:04d}.png")
        bpy.ops.render.render(write_still=True)
        print("[film] ->", sc.render.filepath, flush=True)
