"""08. Put today's camera.py and light.py into an assembled shot, without breaking what other modules hung on the camera.
Effects of 07 (bokeh, falling snow, star glint, wipe) point at the camera OBJECT and add receivers to my lamps: deleting the camera makes them vanish from the picture.
So: a build newer than all my sources is shown exactly as assembled; otherwise the new camera takes over every user of the old one."""
import importlib.util
import json
import os
from pathlib import Path

import bpy

ROOT = Path(os.environ["FILM_ROOT"])
LIBS = ("dp", "dp_light", "flight010", "globe150", "hero_path", "stage")


def current(sid, S):
    b = (ROOT / "build" / "shots" / f"{sid}.blend").stat().st_mtime
    src = [ROOT / "shots" / S.folder / f"{n}.py" for n in ("camera", "light")] + [ROOT / "lib" / f"{n}.py" for n in LIBS]
    return all(p.stat().st_mtime < b for p in src if p.exists())


def apply(sid, S, sc):
    rec = ROOT / "build" / "shots" / f"{sid}.blend.json"
    bad = json.loads(rec.read_text(encoding="utf-8")).get("broken") if rec.exists() else None
    if bad:                                                                      # e.g. somebody saved a syntax error in lib/ for a minute while this was assembled
        print("[film] FAILED", sid, "was assembled with defaults instead of", ", ".join(bad), "- assemble it again before you judge the picture")
    if current(sid, S) and not os.environ.get("FRESH_FORCE"):
        print("[film] fresh:", sid, "is shown as assembled")
        return False
    print("[film] fresh:", sid, "camera and light replaced; receivers that other modules added to my lamps are lost, assemble for a true picture")
    objs = {o.name: o for o in bpy.data.objects if o.name.startswith(("CTRL_", "LGT_", "ATT_"))}
    for o in sorted((o for o in bpy.data.objects if o.get("film_root")), key=lambda o: -len(o.name)):
        objs[o["film_root"]] = o
    old = sc.camera
    for name in ("camera", "light"):
        for o in [o for o in bpy.data.objects if name == "camera" and o.name.startswith((f"CAM_{sid}", f"AIM_{sid}")) or name == "light" and (o.name.startswith("L8_") or o.type == "LIGHT" and o.name.startswith(sid))]:
            if o == old:
                o.name = "OLD_camera"
            else:
                bpy.data.objects.remove(o)
        for c in [c for c in bpy.data.collections if name == "light" and c.name.startswith(("L8_LINK", f"LIGHT_{sid}"))]:
            bpy.data.collections.remove(c)
        sp = importlib.util.spec_from_file_location(f"m_{sid}_{name}", ROOT / "shots" / S.folder / f"{name}.py")
        m = importlib.util.module_from_spec(sp)
        sp.loader.exec_module(m)
        m.apply(S, sc, objs)
        if name == "camera" and old and sc.camera != old:
            new = sc.camera
            old.user_remap(new)
            sc.camera = new
            bpy.data.objects.remove(old)
    return True
