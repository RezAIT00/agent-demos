"""Broken rock pieces for the slice (system Python) -> cache/chunks.npz: 14 shapes, radius about 1."""
import os, numpy as np
from under_gen import carve, sphere, CACHE
d, f = sphere(9); V = []
for i in range(14):
    v = carve(d, .1, 200. + i); v -= v.mean(0); v *= np.random.default_rng(i).uniform(.7, 1.25, 3); V.append(v / np.linalg.norm(v, axis=1).max())
np.savez(os.path.join(CACHE, "chunks.npz"), v=np.array(V, np.float32), f=f.astype(np.int32)); print("chunks", np.array(V).shape, len(f))
