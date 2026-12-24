"""Real sizes in rest, lowest point, and a check that every face key moves something. python tools/bl.py assets/04/tools/measure.py -- [quality, mid+ = trial builds] [ids]"""
import sys

import bpy
import numpy as np

from core import assets, registry, rig_core

q = sys.argv[1] if len(sys.argv) > 1 else "mid"
ids = sys.argv[2].split(",") if len(sys.argv) > 2 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
if q.endswith("+"):                                                            # my trial builds (trybuild.py) instead of the real ones, those that exist
    q, real, TRY = q.rstrip("+"), assets.pick, assets.ROOT / "build" / "04_try"
    ids = [i for i in ids if (TRY / f"{i}__{q}.blend").exists()]
    assets.pick = lambda i, quality: (TRY / f"{i}__{quality}.blend", quality)
sc = bpy.context.scene
for i in ids:
    ld = assets.load(i, q, sc.collection)
    bpy.context.view_layer.update()
    lo, hi, weak, tris = np.full(3, 9.0), np.full(3, -9.0), [], 0
    for o in ld.root.children_recursive:
        if o.type != "MESH":
            continue
        n = len(o.data.vertices)
        V = np.empty(n * 3, "f")
        o.data.vertices.foreach_get("co", V)
        V = V.reshape(-1, 3)
        lo, hi = np.minimum(lo, V.min(0)), np.maximum(hi, V.max(0))
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
        if o.data.shape_keys and "blink.L" in o.data.shape_keys.key_blocks:           # not the body, which may carry extras like hat_down
            for k in rig_core.FACE_KEYS:
                b = o.data.shape_keys.key_blocks.get(k)
                if b is None:
                    weak.append(k + "!")
                    continue
                D = np.empty(n * 3, "f")
                b.data.foreach_get("co", D)
                m = np.abs(D.reshape(-1, 3) - V).max() / ld.root["film_height"]
                if m < 0.0015:
                    weak.append(f"{k}:{m:.4f}")
    print(f"[film] {i:14s} {ld.source:10s} top {hi[2]:.2f}  wide {hi[0] - lo[0]:.2f}  y {lo[1]:.2f}..{hi[1]:.2f}  lowest {lo[2] * 1000:+.1f} mm  {tris // 1000}k tris  bones missing {rig_core.missing_bones(ld.root) or 'none'}  dead keys {weak or 'none'}")
