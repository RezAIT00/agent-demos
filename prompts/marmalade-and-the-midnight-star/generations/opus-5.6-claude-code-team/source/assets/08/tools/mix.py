"""08. Mix the light groups of relight.py, denoise, grade with lib/grade.py, no graphics card.
    python tools/bl.py assets/08/tools/mix.py -- build/08_relight/SH020_0500.exr assets/08/tools/recipes.py OUT [names]
Several pictures in one job: assets/08/tools/mixes.py -- recipes.py OUT A.exr=name,name B.exr=name
recipes.py holds MIX = {name: {group: level or (level, "#colour")}}; a group that is not named keeps what the shot has (1.0); trial groups t_* start at 0. "_exp": stops on everything; "_skylight": level of the group world on surfaces."""
import os
import runpy
import sys
import time
from pathlib import Path

import bpy
import numpy as np
import OpenImageIO as oiio

sys.path.insert(0, os.path.abspath("."))
from core.meshkit import srgb                                      # noqa: E402
from lib import grade                                              # noqa: E402
from lib.mat_nodes import G                                        # noqa: E402

src, rec, out = Path(sys.argv[1]).resolve(), sys.argv[2], Path(sys.argv[3]).resolve()          # Blender puts a relative path at the root of the drive
assert Path(os.environ["FILM_ROOT"]).resolve() in out.parents, out
out.mkdir(parents=True, exist_ok=True)
MIX = runpy.run_path(rec)["MIX"]
names = sys.argv[4].split(",") if len(sys.argv) > 4 else list(MIX)
sid, f = src.stem.split("_")[0], int(src.stem.split("_")[-1])
lay, n = {}, oiio.ImageBuf(str(src)).nsubimages
for i in range(n):                                                 # Blender 5 writes one part per pass
    im = oiio.ImageBuf(str(src), i, 0)
    spec, px = im.spec(), im.get_pixels(oiio.FLOAT)
    for j, c in enumerate(spec.channelnames):
        base, _, k = c.rpartition(".")
        base = (base or spec.getattribute("name") or "").split(".")[-1]
        lay.setdefault(base, {})[k] = px[:, :, j]
H, W = px.shape[:2]
print("[film] layers", {k: "".join(v) for k, v in lay.items()})


def rgb(name):
    d = lay[name]
    return np.stack([d.get("R", d.get("X")), d.get("G", d.get("Y")), d.get("B", d.get("Z"))], 2)


beauty = rgb("Combined")
groups = {n[len("Combined_"):]: rgb(n) for n in lay if n.startswith("Combined_")}
bad = sorted({g for n in names for g, v in MIX[n].items() if g not in groups and not g.startswith(("_", "wall_", "t_soft_")) and v != 0.0})          # which wall washes there are depends on the houses near the lens
assert not bad, f"no such light group in this picture: {bad}; there are {sorted(groups)}"
rest = beauty - sum(groups.values())
al = rgb("Denoising Albedo")
no = rgb("Denoising Normal")
owncol = rgb("own_col")
own = next(iter(lay["own"].values()))[:, :, None]


def image(name, a, alpha=True):
    im = bpy.data.images.get(name) or bpy.data.images.new(name, W, H, float_buffer=True, alpha=True, is_data=True)
    b = np.ones((H, W, 4), "f")
    b[:, :, :a.shape[2]] = a if a.shape[2] == 3 else np.repeat(a, 1, 2)
    if a.shape[2] == 1:
        b[:, :, :3] = a
    im.pixels.foreach_set(b[::-1].ravel())
    im.update()
    return im


bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.camera = bpy.data.objects.new("C", bpy.data.cameras.new("C"))
sc.collection.objects.link(sc.camera)
v = sc.view_settings
v.view_transform, v.look = "AgX", grade.LOOK
r = sc.render
r.engine, r.resolution_x, r.resolution_y, r.resolution_percentage, r.use_compositing, r.compositor_device = "CYCLES", W, H, 100, True, "CPU"
sc.cycles.samples = 1
r.image_settings.file_format, r.image_settings.quality = "JPEG", 94
I = {"al": image("al", al), "no": image("no", no), "col": image("col", owncol), "own": image("own", own)}
add, get = G.add, G.out


class Fake:                                                        # stands in for the render layers node
    def __init__(self, g):
        self.n = {}
        for k in ("mix", "al", "no", "col", "own"):
            n = add(g, "CompositorNodeImage")
            n.image = bpy.data.images[k]
            self.n[k] = n
        d = add(g, "CompositorNodeDenoise")
        for s, k in (("Image", "mix"), ("Albedo", "al"), ("Normal", "no")):
            g.t.links.new(self.n[k].outputs[0], d.inputs[s]) if hasattr(g, "t") else d.id_data.links.new(self.n[k].outputs[0], d.inputs[s])
        self.d = d
        self.outputs = {"own": 1, "own_col": 1, "Image": 1}
        self.scene = None


def f_add(self, kind, **k):
    return Fake(self) if kind == "CompositorNodeRLayers" else add(self, kind, **k)


def f_out(self, n, k=0):
    if isinstance(n, Fake):
        return get(self, n.d if k == "Image" else n.n["col" if k == "own_col" else "own"], 0)
    return get(self, n, k)


lum = lambda c: float(np.dot(c, (0.2126, 0.7152, 0.0722)))
for name in names:
    t = time.time()
    M = MIX[name]
    a = rest * M.get("rest", 1.0)
    for g, p in groups.items():
        w = M.get(g, 0.0 if g.startswith("t_") else 1.0)
        if isinstance(w, tuple):                                   # level and colour: the trial lamps are white
            w = np.array(srgb(w[1])[:3]) * w[0] / (np.array(srgb(w[2])[:3]) if len(w) > 2 else 1.0)          # third: the colour the lamp has now
        if g == "world" and "_skylight" in M:                      # the sky as a light on surfaces only; the sky one sees stays
            w = np.where(np.abs(no).sum(2, keepdims=True) > 0.05, M["_skylight"], 1.0) * w
        a = a + p * w
    a = a * 2.0 ** M.get("_exp", 0.0)
    image("mix", np.maximum(a, 0.0))
    G.add, G.out = f_add, f_out
    tr = grade.tree(f, f + 1, sid, None)
    G.add, G.out = add, get
    sc.compositing_node_group = tr
    sc.frame_set(f)
    r.filepath = str(out / f"{sid}_{f:04d}_{name}.jpg")
    bpy.ops.render.render(write_still=True)
    print(f"[film] {name} {time.time() - t:.1f} s")
for g, p in sorted(groups.items()):
    print(f"[film] group {g:18} mean {p.mean():.4f}")
