"""Does the snow bank lie in its new place in the SAVED file of SH060?   python tools/bl.py --label 05bankcheck assets/05/tools/bankcheck05.py -- SH060
Reads the saved shot, takes the untouched bank out of the asset file beside it, works out where every point has to be (the function in shots/SH060/fx.py, on the untouched points) and compares. Saves nothing."""
import ast
import json
import sys
import time
import types

import bpy
import numpy as np

from core import assets

R, shot = assets.ROOT, sys.argv[1]
f = R / "build" / "shots" / f"{shot}.blend"
t = f.stat().st_mtime
print("[film] file saved", time.strftime("%H:%M:%S", time.localtime(t)), "| fx.py changed", time.strftime("%H:%M:%S", time.localtime((R / "shots" / shot / "fx.py").stat().st_mtime)))
bpy.ops.wm.open_mainfile(filepath=str(f), load_ui=False)
ob = bpy.data.objects["ENV_mainstreet_banks"]


def points(me):
    v = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


saved = points(ob.data).copy()
print(f"[film] in the shot: object library {ob.library}, mesh {ob.data.name}, library {ob.data.library}, override {ob.data.override_library}, users {ob.data.users}, scenes {[s.name for s in ob.users_scene]}, hidden in render {ob.hide_render}, modifiers {[m.type for m in ob.modifiers]}, shape keys {ob.data.shape_keys}")
info = json.loads((R / "build" / "shots" / f"{shot}.blend.json").read_text("utf-8"))
q = info["assets"]["ENV_mainstreet"]["source"].split(":")[-1]
src = R / "build" / "assets" / f"ENV_mainstreet__{q}.blend"
with bpy.data.libraries.load(str(src), link=False) as (a, b):
    b.objects = [n for n in a.objects if n == "ENV_mainstreet_banks"]
raw = b.objects[0]
before = points(raw.data).copy()
print(f"[film] asset {src.name}: {len(before)} points, shot {len(saved)} points")
code = ast.parse((R / "shots" / shot / "fx.py").read_text("utf-8"))
fn = next(n for n in code.body if isinstance(n, ast.FunctionDef) and n.name == "slope_banks")
env = {"np": np, "bpy": bpy}
exec(compile(ast.Module([fn], []), "fx.py", "exec"), env)
fake = types.SimpleNamespace(data=types.SimpleNamespace(objects={"ENV_mainstreet_banks": raw}))      # the function works on the untouched copy
n = env["slope_banks"](fake)
want = points(raw.data).copy()
moved = np.abs(want - before).max(1) > 1e-4
off = np.abs(saved - want).max(1)
print(f"[film] points that have to move {int(moved.sum())} (function says {n}); of them in the new place in the saved file {int((moved & (off < 1e-4)).sum())}, still in the old place {int((moved & (np.abs(saved - before).max(1) < 1e-4)).sum())}")
print(f"[film] points that must not move {int((~moved).sum())}; of them unchanged in the saved file {int((~moved & (np.abs(saved - before).max(1) < 1e-4)).sum())}; largest distance to the wanted place {off.max():.6f} m")
print("[film]", "PASS" if len(saved) == len(before) and off.max() < 1e-4 and moved.sum() == n else "FAIL")
