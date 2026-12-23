"""Numpy skinning and loop making. Used by build_people.py."""
import os, numpy as np
H = os.path.dirname(os.path.abspath(__file__))
_c = {}

def load(n):
    if n not in _c:
        z = np.load(os.path.join(H, "npz", n + ".npz")); _c[n] = {k: z[k] for k in z.files}
        _c[n]["names"] = ["Bip01 " + str(x).split(" ", 1)[-1] for x in _c[n]["names"]]
    return _c[n]

def pose_mats(av, clip, frames, mod=None):
    """Skinning matrices (F, bones, 4, 4) of clip played on avatar av. mod(name->index, P) can edit world rotations."""
    A, C = load(av), load("clip_" + clip)
    rest, par, nm = A["rest"], A["par"], A["names"]
    ci = {n: i for i, n in enumerate(C["names"])}
    P = C["P"]
    ref = load("clip_" + ("f" if clip.startswith("f_") else "m") + "_idle_neutral_01")["P"][:, 0, 2, 3].mean()
    k = rest[0, 2, 3] / ref
    f = np.asarray(frames, float); i0 = np.clip(np.floor(f).astype(int), 0, len(P) - 1); i1 = np.minimum(i0 + 1, len(P) - 1); t = (f - i0)[:, None, None, None]
    Q = P[i0] * (1 - t) + P[i1] * t
    out = np.zeros((len(f), len(nm), 4, 4)); out[..., 3, 3] = 1
    loc = np.array([np.linalg.inv(rest[p]) @ rest[b] if p >= 0 else rest[b] for b, p in enumerate(par)])
    for b, n in enumerate(nm):
        p = par[b]
        if p < 0:
            out[:, b, :3, 3] = Q[:, ci[n], :3, 3] * k
        else:
            out[:, b, :3, 3] = np.einsum("fij,j->fi", out[:, p, :3, :3], loc[b, :3, 3]) + out[:, p, :3, 3]
        if n in ci:
            r = Q[:, ci[n], :3, :3]
            r = r / np.linalg.norm(r, axis=1, keepdims=True)
            out[:, b, :3, :3] = r
        else:
            out[:, b, :3, :3] = np.einsum("fij,jk->fik", out[:, p, :3, :3], loc[b, :3, :3])
    if mod: out = mod({n.replace("Bip01 ", ""): i for i, n in enumerate(nm)}, out, par)
    return out @ np.linalg.inv(rest)[None]

def rotate_branch(M, par, root, R, pivot, skip=()):
    """Rotate bone `root` and all children by R (F,3,3) about pivot (F,3)."""
    kids = {root}
    for b, p in enumerate(par):
        if p in kids and b not in skip: kids.add(b)
    for b in kids:
        M[:, b, :3, 3] = np.einsum("fij,fj->fi", R, M[:, b, :3, 3] - pivot) + pivot
        M[:, b, :3, :3] = R @ M[:, b, :3, :3]
    return M

def rot(axis, a):
    a = np.atleast_1d(a); c, s, o, z = np.cos(a), np.sin(a), np.ones_like(a), np.zeros_like(a)
    m = dict(x=[[o, z, z], [z, c, -s], [z, s, c]], y=[[c, z, s], [z, o, z], [-s, z, c]], z=[[c, -s, z], [s, c, z], [z, z, o]])[axis]
    return np.moveaxis(np.array(m), -1, 0)

def deform(co, w, S):
    """(F,V,3)"""
    k = 4; idx = np.argsort(-w, 1)[:, :k]; ww = np.take_along_axis(w, idx, 1); ww = ww / ww.sum(1, keepdims=True)
    h = np.concatenate([co, np.ones((len(co), 1))], 1)
    out = np.zeros((len(S), len(co), 3))
    for j in range(k):
        out += ww[None, :, j, None] * np.einsum("fvij,vj->fvi", S[:, idx[:, j], :3, :], h)
    return out

def best_window(clip, L, lo=24, cond=None):
    """Start frame a so that pose(a) is close to pose(a+L) in place and speed; lo frames of lead-in for the crossfade."""
    P = load("clip_" + clip)["P"]; X = P[:, :, :3, 3] - P[:, :1, :3, 3]; n = len(X)
    best = (1e9, lo)
    for a in range(min(lo, max(0, n - L - 2)), n - L - 1):
        if cond is not None and not cond(P[a:a + L]): continue
        d = np.abs(X[a] - X[a + L]).mean() + 3 * np.abs((X[a + 1] - X[a]) - (X[a + L + 1] - X[a + L])).mean()
        if d < best[0]: best = (d, a)
    return best
