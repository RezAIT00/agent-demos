"""10. How near everybody comes to the lens, from the last track (build/10/track_SH###.json, written by every assembly): near.py SH120 [SH010 ...]
Writes assets/10/near.json: {shot: {name: metres}}, the smallest distance while in the picture (999: never in it). Whoever has 10 or more gets the light version (lib/slim.py, core/shots.py).
Run it when a camera or a place has changed, then assemble again."""
import json, sys, types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.modules.setdefault("bpy", types.ModuleType("bpy"))
from lib import slim

# 10, 23 Dec: light although a hair nearer than 10 m, for the triangle limit of the shot. SH080 CRD_15: 9.9 m on f1456 and f1457 only, 190 pixels high
LIGHT = {"SH080": {"CRD_15": 9.7}}

T = json.loads(slim.TABLE.read_text()) if slim.TABLE.exists() else {}
for shot in sys.argv[1:]:
    f = ROOT / "build" / "10" / f"track_{shot}.json"
    if not f.exists():
        print(shot, "has no track yet: assemble it")
        continue
    d = slim.nearest(json.loads(f.read_text()))
    d.update({k: slim.FAR for k, least in LIGHT.get(shot, {}).items() if least <= d.get(k, 0) < slim.FAR})
    T[shot] = {k: v for k, v in sorted(d.items()) if k.startswith("CRD_")}
    far = [k for k, v in d.items() if slim.FAR <= v < 999]
    print(f"{shot}: {len(d)} people, {len(far)} never nearer than {slim.FAR:.0f} m, {sum(v == 999 for v in d.values())} never in the picture. Far: {' '.join(far)}"[:400])
slim.TABLE.write_text(json.dumps(T, indent=0, sort_keys=True))
