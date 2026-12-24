"""Does the mouth move when only the eyes should? python tools/bl.py --label keydiff assets/04/tools/mouthleak.py -- build/assets mid [IDs]
For every animal in that folder: the largest movement (percent of the body height) of any face point under `wide.L` that lies below the eyes and more than 2.2 eye radii from the left one. Sound: under 0.1. On 22 Dec clear_eyes() pulled the lips in and every key opened the mouth."""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

from core import assets, registry

where, q = Path(sys.argv[1]), sys.argv[2]
ids = sys.argv[3].split(",") if len(sys.argv) > 3 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
bad = []
for aid in ids:
    p = assets.ROOT / where / f"{aid}__{q}.blend"
    if not p.exists():
        continue
    with bpy.data.libraries.load(str(p)) as (a, b):
        b.objects = [n for n in a.objects if n.endswith("_face") or n == aid]
    face = next(o for o in b.objects if o.type == "MESH")
    rig = next((o for o in b.objects if o.type == "ARMATURE"), None) or face.parent
    info, kb, n = json.loads(rig["film_layout"]), face.data.shape_keys.key_blocks, len(face.data.vertices)
    get = lambda k: (lambda v: (kb[k].data.foreach_get("co", v), v.reshape(-1, 3))[1])(np.empty(n * 3, "f"))
    B = get("Basis")
    D = np.linalg.norm(get("wide.L" if "wide.L" in kb else "blink.L") - B, axis=1)          # light files have fewer keys
    e = rig.data.bones["eye.L"].head_local
    D[np.linalg.norm(B - np.array(e), axis=1) < 2.2 * info["eye_radius"]] = 0
    D[B[:, 2] > e.z - 0.5 * info["eye_radius"]] = 0                                 # brows and forehead may move with the eyes
    worst = 100 * D.max() / rig["film_height"]
    bad += [aid] * int(worst > 0.1)
    print(f"[film] {aid}: {worst:.2f} %{'   <-- MOUTH MOVES' if worst > 0.1 else ''}")
print(f"[film] {len(bad)} of {len(ids)} bad:", ",".join(bad))
