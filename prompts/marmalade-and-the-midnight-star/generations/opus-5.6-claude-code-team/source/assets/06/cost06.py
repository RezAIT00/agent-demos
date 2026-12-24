"""06: what does each asset cost in an assembled shot?  python tools/bl.py --gpu assets/06/cost06.py -- SH010 66,86,110 [ENV_clouds,PRP_snowflake,...] [--scale 50] [--preset final]
Renders the frames as they are, then once more without each of the assets, and prints the seconds. The first picture of a run also pays for loading: give the first frame twice."""
import argparse
import sys
import time
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from core import render as R                                          # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("shot")
ap.add_argument("frames")
ap.add_argument("without", nargs="?", default="")
ap.add_argument("--scale", type=int, default=50)
ap.add_argument("--preset", default="draft")
ap.add_argument("--set", default="", help="cycles settings, e.g. volume_biased=1")
a = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "build" / "shots" / f"{a.shot}.blend"), load_ui=False)
sc = bpy.context.scene
R.setup(sc, a.preset, scale=a.scale)
for kv in filter(None, a.set.split(",")):
    k, v = kv.split("=")
    setattr(sc.cycles, k, type(getattr(sc.cycles, k))(float(v)))
out = ROOT / "renders" / "stills" / "06" / "cost.jpg"
for name in ["", *filter(None, a.without.split(","))]:
    obs = [o for o in sc.objects if name and o.name.startswith(name)]
    old = [o.hide_render for o in obs]
    for o in obs:
        o.hide_render = True
    row = []
    for f in (int(v) for v in a.frames.split(",")):
        sc.frame_set(f)
        sc.render.filepath = str(out)
        t = time.time()
        bpy.ops.render.render(write_still=True)
        row.append(f"f{f} {time.time() - t:5.1f} s")
    print(f"[film] {('without ' + name + f' ({len(obs)} objects)') if name else 'everything':42s}", "  ".join(row), flush=True)
    for o, h in zip(obs, old):
        o.hide_render = h
