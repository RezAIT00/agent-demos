"""Polygons, strands and shape keys of builds, per material. python tools/bl.py assets/04/tools/weigh.py -- quality[+] ID,ID"""
import sys

import bpy
import numpy as np

from core import assets

q, ids = sys.argv[1], sys.argv[2].split(",")
for aid in ids:
    t = assets.ROOT / "build" / "04_try" / f"{aid}__{q.rstrip('+')}.blend"
    p = t if q.endswith("+") and t.exists() else assets.built_path(aid, q)
    with bpy.data.libraries.load(str(p)) as (a, b):
        b.objects = a.objects
    ms = [o for o in b.objects if o and o.type == "MESH"]
    by = {}
    for o in ms:
        s = np.empty(len(o.data.polygons), "i")
        o.data.polygons.foreach_get("material_index", s)
        for i, k in enumerate(np.bincount(s, minlength=len(o.data.materials))):
            n = o.data.materials[i].name if i < len(o.data.materials) and o.data.materials[i] else "?"
            by[f"{o.name.split('_')[-1]}:{n}"] = by.get(f"{o.name.split('_')[-1]}:{n}", 0) + int(k)
    print(f"[film] {aid} {q}: {sum(by.values()):,} polygons, {sum(len(o.data.curves) for o in b.objects if o and o.type == 'CURVES'):,} strands, keys {[len(o.data.shape_keys.key_blocks) for o in ms if o.data.shape_keys]}; "
          + ", ".join(f"{k} {v}" for k, v in sorted(by.items(), key=lambda x: -x[1])[:12]))
    bpy.data.batch_remove([o for o in b.objects if o])
