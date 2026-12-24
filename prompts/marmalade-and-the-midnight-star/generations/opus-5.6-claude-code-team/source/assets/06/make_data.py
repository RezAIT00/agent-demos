"""06: writes the data core.world serves to everybody: ground.npz, perches.json, garland.json. Plain Python: python assets/06/make_data.py [--look]"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent.parent)]
import shape06 as S

X0, X1, Y0, Y1, STEP = -420, 420, -620, 420, 1.0


def write_if_new(path, data):
    if path.exists() and path.read_bytes() == data:
        return False
    path.write_bytes(data)
    return True


def ground():
    x, y = np.arange(X0, X1 + 1, STEP), np.arange(Y0, Y1 + 1, STEP)
    z = np.empty((len(y), len(x)), "f")
    for a in range(0, len(y), 128):
        X, Y = np.meshgrid(x, y[a:a + 128])
        z[a:a + 128] = S.ground(X, Y)
    return np.round(z * 512) / 512                            # 2 mm steps pack to a third of the size


def main():
    z = ground()
    p = HERE / "ground.npz"
    old = np.load(p)["z"] if p.exists() else None
    if old is None or old.shape != z.shape or not np.array_equal(old, z):
        np.savez_compressed(p, x0=float(X0), y0=float(Y0), step=float(STEP), z=z.astype("f"))
    print(f"ground {z.shape}, {z.min():.1f} to {z.max():.1f} m, {p.stat().st_size / 1e6:.1f} MB")
    G = S.garland()
    r3 = lambda v: [round(float(q), 4) for q in v]
    write_if_new(HERE / "garland.json", json.dumps({"points": [r3(q) for q in G[::2]] + ([r3(G[-1])] if len(G) % 2 == 0 else []), "half_width": S.G_HALF}).encode())
    P, A = S.perches()
    out = []
    for i, (q, a) in enumerate(zip(P, A)):
        out.append({"pos": r3(q), "normal": [0.0, 0.0, 1.0], "kind": S.P_KIND[i], "out": r3((math.sin(a), -math.cos(a), 0)), "angle_deg": round(math.degrees(a), 1)})
    cane = S.cane()
    d = {"perches": out, "nest": r3(S.NEST), "candy_cane": r3(cane["grip"]), "snowdrift": r3(S.snowdrift(G)),
         "cane": {k: (r3(v) if np.ndim(v) else v) for k, v in cane.items()}, "recover": r3(S.recover())}
    write_if_new(HERE / "perches.json", json.dumps(d, indent=1).encode())
    print("perches, garland written; drift", d["snowdrift"], "cane", d["candy_cane"], "recover", d["recover"])


if __name__ == "__main__":
    main()
