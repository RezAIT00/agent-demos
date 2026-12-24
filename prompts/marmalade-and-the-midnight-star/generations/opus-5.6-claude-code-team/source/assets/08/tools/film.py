"""08. Many shots in one GPU job: frames of several assembled shots, as assembled, or with today's camera.py and light.py if those are newer (fresh.py).
    python tools/bl.py --gpu assets/08/tools/film.py -- "SH020:481,540;SH030:625,700" OUTFOLDER [solid|draft|still] [scale]"""
import os
import sys
import traceback
from pathlib import Path

import bpy

ROOT = Path(os.environ["FILM_ROOT"])
from core import anim, render, shots                                # noqa: E402
from lib import stage                                              # noqa: E402
sys.path.insert(0, str(ROOT / "assets" / "08" / "tools"))
import fresh                                                       # noqa: E402

spec, out = sys.argv[1], Path(sys.argv[2])
look, scale = (sys.argv[3] if len(sys.argv) > 3 else "draft"), int(sys.argv[4] if len(sys.argv) > 4 else 40)
out.mkdir(parents=True, exist_ok=True)


def frames(t):
    F = []
    for part in t.split(","):
        a, _, step = part.partition("/")
        a, _, b = a.partition("-")
        F += range(int(a), int(b or a) + 1, int(step or 1))
    return F


def marks(sid, S):
    """Whoever has no module yet stands where stage.py and hero_path.py say, instead of where the plain defaults put them."""
    from lib import hero_path as hp
    have = lambda n: (ROOT / "shots" / S.folder / f"{n}.py").exists()
    root = lambda i: next((o for o in bpy.data.objects if o.get("film_root") == i), None)

    def put(i, pos, yaw, pitch=None, roll=None):
        o = root(i)
        if o is None:
            return
        o.rotation_mode = "XYZ"
        n = S.length
        for k in range(3):
            anim.bake(o, "location", k, S.first, [float(p[k]) for p in pos])
        for k, v in ((0, pitch), (1, roll), (2, yaw)):
            anim.bake(o, "rotation_euler", k, S.first, [0.0] * n if v is None else [float(q) for q in v])
    F = list(S.frames)
    if not have("hero") and sid != "SH160":
        h = [hp.at(f, sid) for f in F]
        sit = 0.26 if sid in ("SH130", "SH140", "SH150") else 0.0                # they stand in for sitting: sunk by the length of the legs
        put("CHR_marmalade", [q.pos - (0, 0, sit) for q in h], [q.yaw for q in h])
    if not have("ensemble"):
        if sid == "SH130":
            for i, fn in (("PRP_sleigh", stage.sleigh), ("CHR_juniper", stage.juniper)):
                q = [fn(f) for f in F]
                put(i, [a.pos for a in q], [a.yaw for a in q], [-a.pitch for a in q], [a.roll for a in q])
            put("CHR_pip", [stage.in_sleigh((-0.23, 0.42, 0.56), f) for f in F], [stage.sleigh(f).yaw for f in F])
        if sid in ("SH140", "SH150"):
            _, p, y = stage.ridge()
            put("CHR_pip", [p] * len(F), [y] * len(F))


for part in spec.split(";"):
    sid, _, t = part.partition(":")
    S = shots.shot(sid)
    try:
        bpy.ops.wm.open_mainfile(filepath=str(ROOT / "build" / "shots" / f"{sid}.blend"))
        sc = bpy.context.scene
        fresh.apply(sid, S, sc)
        c = bpy.data.objects.get("CTRL_PRP_train")
        if c and not (ROOT / "shots" / S.folder / "ensemble.py").exists():
            anim.bake(c, '["dist"]', 0, S.first, [stage.train_dist(sid, f) for f in S.frames])
        marks(sid, S)
        render.solid(sc, scale) if look == "solid" else render.setup(sc, look, scale=scale)
        for f in frames(t):
            sc.frame_set(f)
            sc.render.filepath = str(out / f"{sid}_{f:04d}.jpg")
            bpy.ops.render.render(write_still=True)
    except Exception:
        print("FAILED", sid)
        traceback.print_exc()
