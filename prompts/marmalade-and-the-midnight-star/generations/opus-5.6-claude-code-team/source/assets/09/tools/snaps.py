"""09. Does his head turn too far in one frame? From the baked tracks, no Blender, one second: python assets/09/tools/snaps.py SH080 [SH120 ...]   (no shot = all; first run track.py after a change)
Prints every frame on which the face turns by more than 30 degrees. A cause is needed for each: a pirouette, the sneeze, the bough that breaks."""
import json
import sys
from pathlib import Path

import numpy as np

D = Path(__file__).resolve().parents[1] / "track"
for s in sys.argv[1:] or sorted(p.stem for p in D.glob("SH*.json")):
    t = json.loads((D / f"{s}.json").read_text("utf-8"))
    d = np.array(t["nose"]) - np.array(t["head"])
    d /= np.linalg.norm(d, axis=1)[:, None]
    a = np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1)))
    print(s, " ".join(f"f{t['first'] + i + 1}:{x:.0f}" for i, x in enumerate(a) if x > 30) or "ok")
