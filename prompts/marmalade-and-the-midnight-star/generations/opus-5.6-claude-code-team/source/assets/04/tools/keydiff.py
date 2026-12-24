"""What moved between the landed build of an animal and my trial build? python tools/bl.py --label keydiff assets/04/tools/keydiff.py -- CHR_pip mid
Per mesh: how far the rest shape and every shape key differ (largest difference in body heights, at which point), and the values the keys are saved with."""
import sys

import bpy
import numpy as np

from core import assets

aid, q = sys.argv[1:3]


def read(path):
    with bpy.data.libraries.load(str(path)) as (a, b):
        b.objects = [o for o in a.objects]
    out = {}
    for o in b.objects:
        if o and o.type == "MESH":
            k = o.data.shape_keys
            get = lambda c: np.array([v.co[:] for v in c])
            out[o.name.split(".")[0]] = (get(o.data.vertices), {x.name: (get(x.data), x.value) for x in k.key_blocks} if k else {})
    return out


old, new = read(assets.ROOT / "build/assets" / f"{aid}__{q}.blend"), read(assets.ROOT / "build/04_try" / f"{aid}__{q}.blend")
for n in new:
    if n not in old:
        print("[film] only new:", n)
        continue
    (A, ka), (B, kb) = old[n], new[n]
    print(f"[film] {n}: {len(A)} / {len(B)} points", "keys only on one side: " + str(set(ka) ^ set(kb)) if set(ka) ^ set(kb) else "")
    if len(A) != len(B):
        continue
    for k in [None] + [k for k in kb if k in ka]:
        a, b = (A, B) if k is None else (ka[k][0] - A, kb[k][0] - B)
        d = np.linalg.norm(a - b, axis=1)
        if d.max() > 1e-5 or k and (ka[k][1] or kb[k][1]):
            i = d.argmax()
            print(f"[film]   {k or 'REST'}: {d.max():.4f} m at {np.round(A[i], 3)}, {int((d > 1e-4).sum())} points", "" if k is None else f"values {ka[k][1]:.2f} / {kb[k][1]:.2f}")
