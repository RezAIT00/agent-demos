"""Does the dev folder build? No graphics card.   python tools/bl.py --label 05try assets/05/tools/trybuild05.py -- mid SET_windowsill,ENV_mainstreet
Says triangles per module, broken drivers, and where the moving things of Main Street are on some frames."""
import importlib
import sys
import time
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "assets" / "05" / "dev"), str(ROOT)]
q, mods = sys.argv[-2], sys.argv[-1].split(",")
bpy.ops.wm.read_factory_settings(use_empty=True)
for m in mods:
    t = time.time()
    col = importlib.import_module(m).build(q)
    n = sum(len(o.data.loops) - 2 * len(o.data.polygons) for o in col.all_objects if o.type == "MESH")
    print(f"[film] {m} {q}: {n:,} triangles without instances, {len(col.all_objects)} objects, {time.time() - t:.1f} s")
bpy.context.view_layer.update()
for o in bpy.data.objects:
    for d in (o.animation_data.drivers if o.animation_data else ()):
        if not d.is_valid or not d.driver.is_valid:
            print("[film] BROKEN driver", o.name, d.data_path, d.driver.expression)
move = [o for o in bpy.data.objects if o.name.endswith(("toytrain", "dancer"))]
for f in (689, 700, 712, 724, 736, 760, 780):
    bpy.context.scene.frame_set(f)
    print(f"[film] f{f}", *[f"{o.name.split('_')[-1]} {tuple(round(v, 2) for v in o.matrix_world.translation)} turn {round(o.matrix_world.to_euler().z * 57.3)}" for o in move])
