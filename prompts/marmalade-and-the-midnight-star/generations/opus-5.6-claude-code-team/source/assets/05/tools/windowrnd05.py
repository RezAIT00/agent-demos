"""Do the windows keep their own number (rnd: room, curtain, ember) when something else is landed?   python tools/bl.py --label 05seen assets/05/tools/windowrnd05.py -- mid ENV_mainstreet,ENV_village dev7
Compares the landed files with a trial folder, window by window at the same place. Writes build/tmp05/windowrnd_<folder>.json: {object: [[x, y, z, rnd landed, rnd trial], ..]} in the asset's own metres.
All parts of an asset draw from ONE generator in the order of their names (inst05.make): one icicle more, and every window behind it in the alphabet gets another number."""
import importlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np

from core import assets

q, names, trial = sys.argv[1], sys.argv[2].split(","), sys.argv[3]
ROOT = Path(assets.ROOT)


def read(objs):
    out = {}
    for o in objs:
        if o and o.type == "MESH" and "_window_" in o.name and "_part_" not in o.name and "rnd" in o.data.attributes:
            P = np.empty(len(o.data.vertices) * 3, "f"); o.data.vertices.foreach_get("co", P)
            R = np.empty(len(o.data.vertices), "f"); o.data.attributes["rnd"].data.foreach_get("value", R)
            out[o.name.split(".")[0]] = (P.reshape(-1, 3), R)
    return out


landed = {}
for a in names:
    with bpy.data.libraries.load(str(ROOT / "build" / "assets" / f"{a}__{q}.blend")) as (src, dst):
        dst.objects = [n for n in src.objects if "_window_" in n]
    landed[a] = read(dst.objects)
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, str(ROOT / "assets" / "05" / trial))
res = {}
for a in names:
    new = read(importlib.import_module(a).build(q).all_objects)
    n = moved = other = 0
    for k, (P, R) in new.items():
        rows = []
        for p, r in zip(P, R):
            old = -1.0
            if k in landed[a]:
                d = np.linalg.norm(landed[a][k][0] - p, axis=1); j = int(d.argmin())
                old = float(landed[a][k][1][j]) if d[j] < 0.02 else -1.0
            rows.append([*[round(float(v), 3) for v in p], old, float(r)])
            n += 1; moved += old < 0; other += old >= 0 and abs(old - r) > 1e-5
        res[k] = rows
    print(f"[film] {a}: {n} windows in {trial}, {other} have another number than landed, {moved} have no landed window at their place; landed kinds {sorted(set(landed[a]) - set(new))} are missing")
(ROOT / "build" / "tmp05" / f"windowrnd_{trial}.json").write_text(json.dumps(res))
