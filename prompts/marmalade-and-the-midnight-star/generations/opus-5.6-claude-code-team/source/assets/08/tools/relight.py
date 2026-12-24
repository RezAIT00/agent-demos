"""08. Render a frame once with every lamp in a light group of its own; mix.py then changes levels and colours without the graphics card.
    python tools/bl.py --gpu assets/08/tools/relight.py --blend build/shots/SH020.blend -- 500,612 OUT [scale=50] [samples=96] [trial=assets/08/tools/trial_sh020.py] [off=key_marmalade,rim_marmalade]
A trial file has lamps(r, P, F, off): it adds lamps called t_<name> with level 1.0 in white; they cost nothing in the picture until mix.py gives them a level."""
import importlib.util
import os
import re
import sys
import time
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(os.environ["FILM_ROOT"])
from core import render, shots                                      # noqa: E402
from lib import dp_light as L, grade, hero_path as hp              # noqa: E402

kv = dict(a.split("=", 1) for a in sys.argv[3:] if "=" in a)
out = Path(sys.argv[2]).resolve()
assert Path(os.environ["FILM_ROOT"]).resolve() in out.parents, out
out.mkdir(parents=True, exist_ok=True)
sc = bpy.context.scene
sid = sc["film_shot"]
S = shots.shot(sid)
objs = {o.name: o for o in bpy.data.objects if o.name.startswith(("CTRL_", "LGT_", "ATT_"))}
for o in sorted((o for o in bpy.data.objects if o.get("film_root")), key=lambda o: -len(o.name)):
    objs[o["film_root"]] = o
if "trial" in kv:
    sp = importlib.util.spec_from_file_location("trial", ROOT / kv["trial"])
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    r = L.Rig(S, sc, objs)
    m.lamps(r, hp.track("head", S.first, S.last, 5), np.arange(S.first, S.last + 1))
render.setup(sc, "still", samples=int(kv.get("samples", 96)), scale=int(kv.get("scale", 50)), mb=False)
render.no_viewport_copies()
vl = sc.view_layers[0]
names = set()


def group(ob):
    n = re.sub(r"\.\d+$", "", ob.name)
    if n.startswith("LGT_FX"):
        return "fx"
    n = n.replace("L8_", "")
    if re.match(r"tree\d", n):
        return "tree"
    if re.match(r"lamp\d", n):
        return "lamps"
    if re.match(r"(floor|ring)[_\d]", n):
        return re.sub(r"(_ahead|\d+)$", "", n)
    if re.match(r"(strings|square|stall)_", n):                     # 05's soft places: the gold wash of street and square
        return n.split("_")[0]
    if n.startswith(("t_", "key_", "rim_", "eye_", "moon", "star", "land_", "flake_", "fill_", "top_", "crowd", "cool_", "bounce_", "train_", "street_", "skate_", "dawn", "sky_", "pool_", "wall_", "behind_", "edge_", "ridge_", "treekey_", "ring", "houses")):
        return n
    if ob.name.startswith("L8_") and not n.startswith("window"):
        print(f"[film] {ob.name} goes into the group windows")
    return "windows"


for ob in sc.objects:
    if ob.type == "LIGHT" and not ob.hide_render:
        g = group(ob)
        if g not in names:
            vl.lightgroups.add(name=g)
            names.add(g)
        ob.lightgroup = g
for ob in sc.objects:                                              # glow cards of mine
    if ob.type == "MESH" and ob.name.startswith("L8_t_"):
        vl.lightgroups.add(name=ob.name[3:])
        ob.lightgroup = ob.name[3:]
        names.add(ob.name[3:])
if sc.world:
    vl.lightgroups.add(name="world")
    sc.world.lightgroup = "world"
print("[film] groups", sorted(names))
vl.cycles.denoising_store_passes = True
grade.passes(sc)
sc.render.use_compositing = False
sc.cycles.use_denoising = False
im = sc.render.image_settings
if hasattr(im, "media_type"):
    im.media_type = "MULTI_LAYER_IMAGE"
im.file_format, im.color_depth, im.exr_codec = "OPEN_EXR_MULTILAYER", "16", "ZIP"
if "box" in kv:                                                    # box=x0,x1,y0,y1 (0..1, y from below): only this part, at the same scale
    r = sc.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (float(x) for x in kv["box"].split(":"))
for f in [int(x) for x in sys.argv[1].split(",")]:
    sc.frame_set(f)
    sc.render.filepath = str(out / f"{sid}_{f:04d}.exr")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[film] {sid} {f} {time.time() - t:.1f} s")
