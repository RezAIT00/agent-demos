"""What my fur costs in a shot, on a card that others use at the same time: short renders with and without it in pairs right after each other.
    python tools/bl.py --gpu assets/04/tools/furtime.py -- SH010 264 [pairs=4] [samples=48]
Others shift a single render by 50 % and more, so look at the middle AND the spread of the pairs: when the spread is wider than the difference, the answer is "not measurable", not a number."""
import re
import sys
import time

import bpy

from core import assets, render

sid, frames = sys.argv[1], [int(f) for f in sys.argv[2].split(",")]
pairs = int(sys.argv[3]) if len(sys.argv) > 3 else 4
n = int(sys.argv[4]) if len(sys.argv) > 4 else 48
bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{sid}.blend"), load_ui=False)
s = bpy.context.scene
render.setup(s, "final")
s.render.use_persistent_data = True
fur = [o for o in bpy.data.objects if o.type == "CURVES" and re.match(r"(CRD_|CHR_(?!marmalade))", o.name)]
print(f"[film] {sid}: {len(fur)} coats of mine, {sum(o.get('film_fur', 0) for o in fur):,} strands")



links = [(o, list(o.users_collection)) for o in fur]


def show(on):
    for o, cols in links:
        for c in cols:
            if on and o.name not in c.objects:
                c.objects.link(o)
            elif not on and o.name in c.objects:
                c.objects.unlink(o)


def go(f, on):
    show(on)
    s.frame_set(f)
    t = time.time()
    bpy.ops.render.render(write_still=False)
    return time.time() - t


film, s.cycles.samples = s.cycles.samples, n
go(frames[0], True)
for f in frames:
    A, B = [], []
    for r in range(pairs):
        if r % 2:
            b, a = go(f, False), go(f, True)
        else:
            a, b = go(f, True), go(f, False)
        A.append(a), B.append(b)
    d = sorted(a - b for a, b in zip(A, B))
    print(f"[film] {sid} f{f}, {n} samples: with fur {min(A):.1f} to {max(A):.1f} s, without {min(B):.1f} to {max(B):.1f} s; pairs " + " ".join(f"{x:+.1f}" for x in d)
          + f" s, middle {(d[(pairs - 1) // 2] + d[pairs // 2]) / 2:+.1f}; fastest against fastest {min(A) - min(B):+.1f} (the film takes {film} samples)", flush=True)
