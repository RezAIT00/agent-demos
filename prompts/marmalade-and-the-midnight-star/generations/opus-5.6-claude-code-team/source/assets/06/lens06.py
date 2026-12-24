"""06: where every lens of the film stands, from the move() of all shots/<id>/camera.py. Writes assets/06/lens.npz: per shot rows of
frame, position (3), right (3), up (3), back (3), focal length in mm.
    python tools/bl.py assets/06/lens06.py          (three of the cameras import Blender) after 08 has moved a camera; then rebuild PRP_greattree and ENV_terrain, which are fine only where a lens comes near
"""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import importlib
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).with_name("lens.npz")
STEP = 3


def load(shots=None):
    """(n, 14) for these shots (all of them if None)."""
    D = np.load(OUT)
    return np.concatenate([D[s] for s in (shots or D.files) if s in D.files]).astype(float)


if __name__ == "__main__":
    sys.path[:0] = [str(ROOT), str(ROOT / "assets" / "06")]
    from core import shots
    out = {k: v for k, v in np.load(OUT).items()} if OUT.exists() else {}         # a camera that needs Blender keeps its old rows when this runs without it
    for s in shots.SHOTS:
        if s.id == "SH150B":                                                       # inside the globe, on the windowsill: not in the valley
            continue
        try:
            m = importlib.import_module(f"shots.{s.id}.camera").move()
        except Exception as e:
            print(f"{s.id}: {type(e).__name__}: {e}; old rows kept")
            continue
        i = np.unique(np.r_[np.arange(0, len(m.pos), STEP), len(m.pos) - 1])
        out[s.id] = np.array([[m.first + k, *m.pos[k], *m.basis(k).ravel(), m.lens[k]] for k in i], "f")
        print(f"{s.id}: {len(i)} positions, height {m.pos[:, 2].min():.1f} to {m.pos[:, 2].max():.1f} m, {m.lens.min():.0f} to {m.lens.max():.0f} mm")
    np.savez_compressed(OUT, **out)
