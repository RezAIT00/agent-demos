"""08. Quick pictures of an assembled shot with the train on 10's timetable and a camera/light straight from shots/ (no assembly needed).
    python tools/bl.py --gpu assets/08/tools/shoot.py --blend build/shots/SH010.blend -- 193-240:4 OUTFOLDER [solid|draft] [scale] [reapply]"""
import os
import sys
from pathlib import Path

import bpy

ROOT = Path(os.environ["FILM_ROOT"])
from core import anim, render, shots                                # noqa: E402
from lib import stage                                              # noqa: E402

spec, out = sys.argv[1], Path(sys.argv[2])
look, scale = (sys.argv[3] if len(sys.argv) > 3 else "draft"), int(sys.argv[4] if len(sys.argv) > 4 else 50)
redo = len(sys.argv) > 5
sc = bpy.context.scene
sid = sc["film_shot"]
S = shots.shot(sid)
F = []
for part in spec.split(","):
    a, _, step = part.partition(":")
    a, _, b = a.partition("-")
    F += range(int(a), int(b or a) + 1, int(step or 1))
c = bpy.data.objects.get("CTRL_PRP_train")
if c and not (ROOT / "shots" / S.folder / "ensemble.py").exists():
    anim.bake(c, '["dist"]', 0, S.first, [stage.train_dist(sid, f) for f in S.frames])
if redo:
    sys.path.insert(0, str(ROOT / "assets" / "08" / "tools"))
    import fresh
    fresh.apply(sid, S, sc)
out.mkdir(parents=True, exist_ok=True)
if look == "solid":
    render.solid(sc, scale)
else:
    render.setup(sc, look, scale=scale)
for f in F:
    sc.frame_set(f)
    sc.render.filepath = str(out / f"f_{f:04d}.jpg" if look != "still" else out / f"f_{f:04d}.png")
    bpy.ops.render.render(write_still=True)
