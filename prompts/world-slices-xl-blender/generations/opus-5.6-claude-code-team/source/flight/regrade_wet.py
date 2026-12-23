"""Grades frames again whose camera is under water, WITHOUT air haze (Blender's mist pass counts the water's absorption as distance). world/grade.py itself is only imported, not changed.
blender -b --factory-startup --python flight/regrade_wet.py -- out=flight/work/wetfix frames=672-704 wet=673-703 part=0/2 [flight=...]"""
import sys, os, json, time, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + "/world"); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:])
import grade as G
sys.path.insert(0, R + "/flight"); import clean_wet as CW
F = json.load(open(A.get("flight", "flight/flight.json"))); F = {e["f"]: e for e in (F["frames"] if isinstance(F, dict) else F)}; a, b = map(int, A["frames"].split("-")); w0, w1 = map(int, A["wet"].split("-")); i, n = map(int, A.get("part", "0/1").split("/")); os.makedirs(A["out"], exist_ok=True); src = A.get("src", "renders/frames")
for f in range(a, b + 1)[i::n]:
    t = time.time(); m, s = G.load(src, f)
    if f in CW.FRAMES and A.get("tame", "1") == "1": m = (CW.tame(m[0], f), *m[1:])                # glow of the water beyond the cut face held down
    if w0 <= f <= w1: m = (m[0], (1 - m[0][..., 3]).reshape(m[1].shape).astype(m[1].dtype), *m[2:])      # distance 0 everywhere: no air between lens and reef
    G.write(f"{A['out']}/film_{f:04d}.png", G.finish(m, s, F[f], dict(G.LOOK))); print("WET", f, f"{time.time() - t:.1f}s", flush=True)
