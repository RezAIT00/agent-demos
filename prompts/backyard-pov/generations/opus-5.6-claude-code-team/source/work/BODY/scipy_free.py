"""tiny sparse helpers for Blender's python (no scipy there)"""
import numpy as np
class Csc: pass
class csr:
    def __init__(s, d, i, p, m, remap=None): s.data, s.indices, s.indptr, s.m = np.asarray(d, np.float32), np.asarray(i if remap is None else remap[i]), np.asarray(p), m; s.rows = np.repeat(np.arange(len(p) - 1), np.diff(p))
    def tocsc(s): o = np.lexsort((s.rows, s.indices)); c = Csc(); c.indices, c.data = s.rows[o], s.data[o]; c.indptr = np.concatenate(([0], np.cumsum(np.bincount(s.indices, minlength=s.m)))); return c
def skin(W, M, T, v):
    o = np.zeros((len(v), 3)); 
    for j in np.unique(W.indices): k = W.indices == j; r = W.rows[k]; np.add.at(o, r, (v[r] @ M[j].T + T[j]) * W.data[k][:, None])
    return o
