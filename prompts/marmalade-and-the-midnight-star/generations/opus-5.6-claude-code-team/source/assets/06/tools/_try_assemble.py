"""Inside Blender: assemble a shot with the assets that lie in build/06_try/ in place of the landed ones, into build/06_try/<shot>.blend. Writes nothing that others read:
no asset set, no cue file. Called by try_shot.py."""
import os
import runpy
import sys
from pathlib import Path

from core import assets, cues

ROOT = Path(os.environ["FILM_ROOT"])
TRY = ROOT / "build" / "06_try"
landed = assets.built_path


def built_path(aid, quality):
    p = TRY / f"{aid}__{quality}.blend"
    if p.exists():
        print(f"[try06] {p.name} from build/06_try")
        return p
    return landed(aid, quality)


assets.built_path = built_path
assets.open_set = lambda *a, **k: None
assets.save_set = lambda *a, **k: None
cues.save = lambda *a, **k: None
out = Path(sys.argv[2]).resolve()
if TRY.resolve() not in out.parents:
    raise SystemExit(f"refused: {out} is not in build/06_try")
runpy.run_path(str(ROOT / "tools" / "_bl_assemble.py"), run_name="__main__")
