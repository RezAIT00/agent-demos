"""06: lens and head of SH080 straight from 08's camera.py and 09's track file into cams.json and lens.npz, in seconds and without Blender (cams06.py reads them out of the assembled shot instead).
    python assets/06/path06.py          after a change of path or lens in SH080; then build PRP_greattree
The head leans as in the last reading by cams06.py; only its place is new."""
import importlib
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(ROOT), str(HERE)]
CLOSE = [(1536, 1546), (1664, 1680)]                                       # every second frame here (08: something stood before his face), every fourth elsewhere

C = json.loads((HERE / "cams.json").read_text())
T = json.loads((ROOT / "assets" / "09" / "track" / "SH080.json").read_text())
m = importlib.import_module("shots.SH080.camera").move()
old = {int(k): e for k, e in C["SH080"].items()}
frames = sorted(set(range(1441, 1681, 4)) | {f for a, b in CLOSE for f in range(a, b + 1, 2)})
new = {}
for f in frames:
    e = json.loads(json.dumps(old[min(old, key=lambda k: abs(k - f))]))
    M, i = np.eye(4), f - m.first
    M[:3, :3], M[:3, 3] = m.basis(i).reshape(3, 3).T, m.pos[i]
    d = np.array(T["head"][f - T["first"]]) - np.array(e["bones"]["head"]).reshape(2, 3).mean(0)        # the track holds the middle of the head
    e["m"], e["lens"] = [round(float(v), 5) for v in M.ravel()], round(float(m.lens[i]), 3)
    e["bones"] = {n: [round(float(v), 3) for v in (np.array(b).reshape(2, 3) + d).ravel()] for n, b in e["bones"].items()}
    new[str(f)] = e
C["SH080"] = new
(HERE / "cams.json").write_text(json.dumps(C, separators=(",", ":")))
L = dict(np.load(HERE / "lens.npz"))
i = np.unique(np.r_[np.arange(0, len(m.pos), 3), len(m.pos) - 1])
L["SH080"] = np.array([[m.first + k, *m.pos[k], *m.basis(k).ravel(), m.lens[k]] for k in i], "f")
np.savez_compressed(HERE / "lens.npz", **L)
print(f"SH080: {len(new)} frames of lens and head, {len(i)} places of the lens")
