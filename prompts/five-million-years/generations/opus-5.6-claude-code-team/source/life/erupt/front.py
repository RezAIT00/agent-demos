"""where the lightning may run: the near face of the ash for every flash, read from the saved smoke -> vdb/front.npz"""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); L = os.path.dirname(H); sys.path[:0] = [L, os.path.join(L, "../shared"), os.path.join(L, "../land")]
from vdbmod import openvdb as vdb
import numpy as np, choreo as C
O = np.array((-440., -520, -40)); out = {}; dx = None
for i, f in enumerate(C.FLASH):
    fr = max(0, int(round((f[0] + .02) * 60)) // 2 * 2); p = os.path.join(L, "vdb", f"main_{fr:04d}.vdb"); g = [vdb.read(p, n) for n in ("ash", "steam")]; dx = float(g[0].transform.voxelSize()[2]); N = [int(round(q / dx / 32) * 32) for q in (1320, 960, 1280)]
    a = [np.zeros(N, "f4") for _ in g]
    for q, w in zip(a, g): w.copyToArray(q, ijk=(0, 0, 0))
    tau = np.cumsum((a[0][:, ::-1] * .10 + a[1][:, ::-1] * .055) * dx, 1); hit = tau > .9; j = hit.argmax(1); y = np.where(hit.any(1), O[1] + dx * (N[1] - 1 - j), np.nan); out[f"f{i}"] = y.astype("f2"); print(i, f[0], fr, "covered", round(float(hit.any(1).mean()), 2), flush=True)
np.savez_compressed(os.path.join(L, "vdb", "front.npz"), o=O, dx=dx, **out)
