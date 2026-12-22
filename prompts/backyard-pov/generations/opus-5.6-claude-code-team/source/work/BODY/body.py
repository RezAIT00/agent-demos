"""BODY definition shared by every build step (pure numpy). MHR skeleton + male shape -> rest pose in Blender space (metres, Z up, facing +Y, his right = +X), soles of bare feet at z=0.
Pose = dict of MHR parameter names (radians). FULL = all 127 MHR joints; SIMPLE = the bones BODYANIM animates."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, mhr, json
W = np.array([[-1., 0, 0], [0, 0, 1], [0, 1, 0]])          # MHR (x left, y up, z fwd) cm -> Blender
SCALE = 1.034                                              # 172.6 -> 178.5 cm tall
BETA = np.zeros(45); BETA[0] = -.75; BETA[1] = -1.35; BETA[2] = -.4; BETA[40] = 1.2     # ordinary male, slightly heavier hands
SK = dict(scale_uparms=.20, scale_shoulder_width=0.0)      # +2 cm upper arm
_f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_fit.npz")   # real man's hand: size, finger lengths, shape (fit_hand.py)
if os.path.exists(_f):
    _z = np.load(_f); BETA[40:45] = _z["p"][-5:]
    for _n, _v in zip(_z["names"], _z["p"][6:]):
        if _n.startswith("scale_"): _v = float(_v) - (np.log2(SCALE) if _n == "scale_r_hands" else 0); SK[str(_n)] = _v; SK[str(_n).replace("scale_r_", "scale_l_")] = _v
class Body:
    def __init__(s, lod=1):
        m = s.m = mhr.MHR(lod); s.jp0 = m.jparams(SK); R, t, sc = m.fk(s.jp0); v = m.skin(s.jp0, m.rest(BETA)); s.f = m.faces
        z0 = v[:, 1].min(); s.k = SCALE * .01; s.org = np.array([0, z0, t[m.J["r_foot"]][2]*0]);  s.v = (v - s.org) @ W.T * s.k; s.t0 = (t - s.org) @ W.T * s.k; s.R0 = W @ R; s.J, s.names, s.par = m.J, m.names, m.par
        n = len(s.par); s.C = np.empty((n, 3, 3))
        for i in range(n):   # bone axes expressed in joint axes: X = joint z (flexion), Y = along bone, Z = X x Y
            sg = -1. if s.names[i].startswith("r_") else 1.; x = np.array([0, 0, 1.]); y = np.array([sg, 0, 0]); s.C[i] = np.stack((x, y, np.cross(x, y)), 1)
        s.B0 = s.R0 @ s.C      # rest bone axes in world
        s.Lt = np.array([s.t0[i] if s.par[i] < 0 else s.R0[s.par[i]].T @ (s.t0[i] - s.t0[s.par[i]]) for i in range(n)]); s.LR = np.array([s.R0[i] if s.par[i] < 0 else s.R0[s.par[i]].T @ s.R0[i] for i in range(n)])
    def fk(s, E, root=None):   # E: per joint local rotation (joint axes) -> world R,t
        n = len(s.par); R = np.empty((n, 3, 3)); t = np.empty((n, 3))
        for i in range(n):
            p = s.par[i]
            if p < 0: R[i] = s.LR[i] @ E[i]; t[i] = s.Lt[i]
            else: R[i] = R[p] @ s.LR[i] @ E[i]; t[i] = t[p] + R[p] @ s.Lt[i]
            if s.names[i] == "root" and root is not None: t[i] = t[i] + root
        return R, t
    def E(s, pose): return mhr.eul(s.m.jparams(pose)[:, 3:6])
    def corr(s, E):   # pose corrective offsets in rest space, metres
        m = s.m; e = E[2:]; f = np.stack((e[..., 0, 0]-1, e[..., 0, 1], e[..., 0, 2], e[..., 1, 0], e[..., 1, 1]-1, e[..., 1, 2]), -1).ravel(); h = np.zeros(3000); np.add.at(h, m.i0[0], m.w0 * f[m.i0[1]]); k = np.nonzero(h > 1e-6)[0]
        return (np.tensordot(h[k], m.corr[k].astype(np.float32), 1) @ W.T * s.k) if len(k) and m.corr is not None else np.zeros_like(s.v)
    def skin(s, E, v=None, root=None, corr=True, si=None, sw=None):
        v = s.v if v is None else v; v = v + s.corr(E) if corr else v; R, t = s.fk(E, root); si = s.m.si if si is None else si; sw = s.m.sw if sw is None else sw; M = R @ np.transpose(s.R0, (0, 2, 1)); T = t - np.einsum("nij,nj->ni", M, s.t0); o = np.zeros_like(v)
        for k in range(si.shape[1]): j = si[:, k]; o += sw[:, k:k+1] * (np.einsum("nij,nj->ni", M[j], v) + T[j])
        return o
    def mask(s, *rng):
        dom = s.m.si[np.arange(len(s.v)), s.m.sw.argmax(1)]; k = np.zeros(len(s.v), bool)
        for a, b in rng: k |= (dom >= s.J[a]) & (dom <= s.J[b])
        return k
def both(**k): return {f"{x}_{n}": v for n, v in k.items() for x in "rl"}
FING = ("index", "middle", "ring", "pinky")
def curl(side, mcp, pip, dip, thumb=(0, 0, 0, 0, 0), spread=(0, 0, 0, 0)):
    g = lambda q, i: q[i] if hasattr(q, "__len__") else q
    d = {f"{side}_{f}{k}_rz": g(q, i) for i, f in enumerate(FING) for k, q in ((1, mcp), (2, pip), (3, dip))}; d.update({f"{side}_{f}1_ry": spread[i] for i, f in enumerate(FING)})
    d.update({f"{side}_thumb0_ry": thumb[0], f"{side}_thumb0_rz": thumb[1], f"{side}_thumb1_rz": thumb[2], f"{side}_thumb2_rz": thumb[3], f"{side}_thumb3_rz": thumb[4]}); return d
