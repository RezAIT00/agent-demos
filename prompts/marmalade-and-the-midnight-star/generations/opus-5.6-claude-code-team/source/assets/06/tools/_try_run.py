"""Inside Blender: run one of my checks on the builds in build/06_try/ in place of the landed ones.   python tools/bl.py assets/06/tools/_try_run.py -- assets/06/check06.py --quality mid"""
import os
import runpy
import sys
from pathlib import Path

ROOT = Path(os.environ["FILM_ROOT"])
sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
from core import assets

landed = assets.built_path
assets.built_path = lambda aid, q: p if (p := ROOT / "build" / "06_try" / f"{aid}__{q}.blend").exists() else landed(aid, q)
script = sys.argv[1]
sys.argv = [script, *sys.argv[2:]]
runpy.run_path(str(ROOT / script), run_name="__main__")
