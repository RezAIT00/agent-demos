"""What do 07's effects cost per final frame?  python tools/bl.py --gpu --bg assets/07/tools/cost.py -- SH020 520,561,580,594 [full|half|quarter] [parts]
With parts, every group of effect objects (by name) is also left out alone, to see which one costs.
One frame per job: two full renders beside other jobs take one to two minutes, and a GPU job may hold its place for three.
Every frame is rendered with the final preset, with everything and without the collection FX_<shot> (lamps and falling snow included), and scaled up to full size."""
import re
import sys
import time

import bpy

from core import render

sid, fr = sys.argv[1], [int(f) for f in sys.argv[2].split(",")]
bpy.ops.wm.open_mainfile(filepath=str(render.__file__).replace("\\", "/").rsplit("/core/", 1)[0] + f"/build/shots/{sid}.blend", load_ui=False)
s = bpy.context.scene
render.setup(s, "final")
s.render.use_persistent_data = True                             # three times faster from render to render (01)
s.render.resolution_percentage = dict(half=50, quarter=25).get(sys.argv[3] if len(sys.argv) > 3 else "", 100)
col = next(c for c in bpy.data.collections if c.name == f"FX_{sid}")


def go(f, on):
    col.hide_render = not on
    s.frame_set(f)
    t = time.time()
    bpy.ops.render.render(write_still=False)
    return time.time() - t


go(fr[0], True)
if "parts" in sys.argv:
    groups = {}
    for o in col.all_objects:
        if o.type != "EMPTY":
            groups.setdefault("_".join(o.name.split("_")[:2]).rstrip("0123456789."), []).append(o)
    links = {g: [(c, o) for o in obs for c in o.users_collection] for g, obs in groups.items()}                 # hide_render is keyed on many of them, so they are unlinked
    few = sorted(links, key=lambda g: -len(links[g]))                                  # each on its own only up to six, the others together: every group is two more pictures
    for g in few[6:]:
        links.setdefault("FX_rest", []).extend(links.pop(g))
    links["nothing"] = []
    for f in fr:
        best = {}
        for _ in range(2):
            for g, l in links.items():
                for c, o in l:
                    c.objects.unlink(o)
                best[g] = min(best.get(g, 1e9), go(f, True))
                for c, o in l:
                    c.objects.link(o)
        print(f"[film] cost {sid} f{f}: {best['nothing']:.1f} s at this size; share of", ", ".join(f"{g[3:]} {100 * (1 - t / best['nothing']):.0f} %" for g, t in sorted(best.items(), key=lambda q: q[1]) if g != "nothing"), flush=True)
    sys.exit(0)
# Two rounds, turn and turn about, and the fastest of each counts (jobs called cost have the card for themselves, so keep this short). One sample shows what the scene costs before the first ray (the same at any size).
final, area, tot = s.cycles.samples, (100 / s.render.resolution_percentage) ** 2, []
for f in fr:
    best = {}
    for _ in range(2):
        for on in (True, False):
            for n in (1, final):
                s.cycles.samples = n
                best[on, n] = min(best.get((on, n), 1e9), go(f, on))
    full = {on: best[on, 1] + max(0.0, best[on, final] - best[on, 1]) * area for on in (True, False)}
    tot.append(full[True] - full[False])
    print(f"[film] cost {sid} f{f}: full size {full[True]:.1f} s, without 07 {full[False]:.1f} s, effects {tot[-1]:+.1f} s (of it before the first ray {best[True, 1] - best[False, 1]:+.1f} s)", flush=True)
print(f"[film] cost {sid} mean of the effects {sum(tot) / len(tot):+.1f} s")
