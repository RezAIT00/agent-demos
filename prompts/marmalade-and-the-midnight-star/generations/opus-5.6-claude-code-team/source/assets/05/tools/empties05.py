"""The agreed places (ATT_, LGT_) of my built assets: write them down, or compare with what was written down. Everything others stage on must stay where it was.

    python tools/bl.py assets/05/tools/empties05.py -- save            -> assets/05/tools/frozen.json
    python tools/bl.py assets/05/tools/empties05.py -- compare [mm]    lists every empty that is gone, new or moved by more than 5 mm / 0.5 degrees"""
import json
import math
import sys
from pathlib import Path

import bpy

from core import assets

F = Path(assets.ROOT) / "assets" / "05" / "tools" / "frozen.json"
now = {}
for a in "ENV_village ENV_mainstreet ENV_square ENV_bakery ENV_clocktower ENV_gate SET_windowsill".split():
    f = Path(assets.ROOT) / "build" / "assets" / f"{a}__mid.blend"
    with bpy.data.libraries.load(str(f)) as (src, dst):
        dst.objects = list(src.objects)
    for o in dst.objects:
        bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    for o in dst.objects:
        if o.type == "EMPTY" and o.name.startswith(("ATT_", "LGT_")):
            m = o.matrix_world
            now[f"{a}/{o.name}"] = [round(v, 5) for v in m.translation] + [round(math.degrees(m.to_euler().z), 3)]
    for o in dst.objects:
        bpy.data.objects.remove(o)
if sys.argv[1] == "save":
    F.write_text(json.dumps(now, indent=0), "utf-8")
    print(f"[film] {len(now)} places written")
else:
    old, bad = json.loads(F.read_text("utf-8")), 0
    for k in sorted(set(old) | set(now)):
        if k not in now or k not in old:
            print("[film]", "GONE" if k not in now else "new ", k)
            bad += k not in now
            continue
        d, t = math.dist(old[k][:3], now[k][:3]), abs((old[k][3] - now[k][3] + 180) % 360 - 180)
        if d > 0.005 or t > 0.5:
            bad += 1
            print(f"[film] MOVED {k}: {d * 1000:.0f} mm, {t:.1f} degrees")
    print(f"[film] {'PASS' if not bad else 'FAIL'}: {len(now)} places, {bad} gone or moved")
