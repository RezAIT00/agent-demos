"""06: reads the real cameras (and his head and ears) out of the assembled shots into assets/06/cams.json, so that look06.py can stand where the film stands: view "SH080@1540".
    python tools/bl.py assets/06/cams06.py -- SH010:392-480:4 SH020:481-624:12"""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "06" / "cams.json"
av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
data = json.loads(OUT.read_text()) if OUT.exists() else {}
for a in av:
    sid, r, *st = a.split(":")
    lo, hi = (int(v) for v in r.split("-"))
    files = [p for p in (ROOT / "build" / "shots" / f"{sid}{q}.blend" for q in ("", "_q-hero")) if p.exists()]
    bpy.ops.wm.open_mainfile(filepath=str(max(files, key=lambda p: p.stat().st_mtime)), load_ui=False)             # the newest assembly
    sc = bpy.context.scene
    arm = [o for o in sc.objects if o.type == "ARMATURE" and "marmalade" in o.name.lower()]
    if a == av[0]:
        print("[film] rigs", [o.name for o in arm][:3], [b.name for b in arm[0].pose.bones if "ear" in b.name.lower() or "head" in b.name.lower()][:16] if arm else "")
    d = {}
    for f in range(lo, hi + 1, int(st[0]) if st else 1):
        sc.frame_set(f)
        dep = bpy.context.evaluated_depsgraph_get()
        c = sc.camera.evaluated_get(dep)
        k = c.data
        e = dict(m=[round(v, 5) for row in c.matrix_world for v in row], lens=round(k.lens, 3), dof=k.dof.use_dof, fstop=round(k.dof.aperture_fstop, 3),
                 focus=round((c.matrix_world.translation - k.dof.focus_object.matrix_world.translation).length if k.dof.focus_object else k.dof.focus_distance, 3))
        if arm:
            o = arm[0].evaluated_get(dep)
            e["bones"] = {b.name: [round(v, 3) for p in (b.head, b.tail) for v in (o.matrix_world @ p)] for b in o.pose.bones if "ear" in b.name.lower() or b.name.lower() == "head"}
        d[str(f)] = e
    data[sid] = d
OUT.write_text(json.dumps(data, separators=(",", ":")))
print("[film] cams", {k: len(v) for k, v in data.items()})
