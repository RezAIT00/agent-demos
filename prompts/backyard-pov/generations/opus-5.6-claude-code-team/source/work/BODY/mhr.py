"""numpy re-implementation of the MHR body model (Meta, Apache-2.0 assets): shape -> FK -> pose correctives -> linear blend skinning.  Units cm, Y up, faces +Z."""
import numpy as np, os
D = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "assets", "other", "mhr")
def qmul(a, b):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0)
    return np.stack((w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2), -1)
def q2m(q):
    q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack((np.stack((1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)), -1), np.stack((2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)), -1), np.stack((2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)), -1)), -2)
def eul(r):   # R = Rz Ry Rx
    cx, cy, cz = np.cos(np.moveaxis(r, -1, 0)); sx, sy, sz = np.sin(np.moveaxis(r, -1, 0)); m = np.empty(r.shape[:-1] + (3, 3))
    m[..., 0, 0] = cy*cz; m[..., 0, 1] = -cx*sz+sx*sy*cz; m[..., 0, 2] = sx*sz+cx*sy*cz
    m[..., 1, 0] = cy*sz; m[..., 1, 1] = cx*cz+sx*sy*sz; m[..., 1, 2] = -sx*cz+cx*sy*sz
    m[..., 2, 0] = -sy; m[..., 2, 1] = sx*cy; m[..., 2, 2] = cx*cy
    return m
class MHR:
    def __init__(s, lod=1):
        r = np.load(os.path.join(D, "rig.npz"), allow_pickle=False); a = np.load(os.path.join(D, f"mhr_lod{lod}_compact.npz"), allow_pickle=False)
        s.names = [str(x) for x in r["joint_names"]]; s.J = {n: i for i, n in enumerate(s.names)}; s.par = r["joint_parents"]; s.off = r["joint_offsets"].astype(float); s.pre = q2m(r["joint_prerotations"].astype(float))
        s.params = [str(x) for x in r["parameter_names"]]; s.P = {n: i for i, n in enumerate(s.params)}; s.T = r["parameter_transform"].astype(float)
        ib = r["inverse_bind_pose"].astype(float); s.ibR = q2m(ib[:, 3:7]) * ib[:, 7:, None]; s.ibt = ib[:, :3]
        s.v0, s.faces, s.si, s.sw, s.uvf, s.uv, s.sv = (a[k] for k in ("base_shape", "faces", "skin_indices", "skin_weights", "texcoord_faces", "texcoords", "shape_vectors"))
        s.corr = a["corrective_blendshapes"] if "corrective_blendshapes" in a.files else None; s.i0, s.w0 = r["0.sparse_indices"], r["0.sparse_weight"]
        s.order = [i for i in range(len(s.par))]   # parents always precede children in this rig
        assert all(s.par[i] < i for i in s.order)
    def rest(s, beta=None): return s.v0.astype(float) + (np.tensordot(beta, s.sv[:len(beta)], 1) if beta is not None else 0)
    def jparams(s, pose):   # dict of model parameter name -> value
        x = np.zeros(len(s.params))
        for k, v in pose.items(): x[s.P[k]] = v
        return (s.T @ x).reshape(-1, 7)
    def fk(s, jp):
        n = len(s.par); R = np.empty((n, 3, 3)); t = np.empty((n, 3)); sc = np.empty(n); L = s.pre @ eul(jp[:, 3:6]); lt = jp[:, :3] + s.off; ls = np.exp2(jp[:, 6])
        for i in s.order:
            p = s.par[i]
            if p < 0: R[i], t[i], sc[i] = L[i], lt[i], ls[i]
            else: R[i] = R[p] @ L[i]; t[i] = t[p] + sc[p] * (R[p] @ lt[i]); sc[i] = sc[p] * ls[i]
        return R, t, sc
    def activ(s, jp):
        m = eul(jp[2:, 3:6]); f = np.stack((m[..., 0, 0]-1, m[..., 0, 1], m[..., 0, 2], m[..., 1, 0], m[..., 1, 1]-1, m[..., 1, 2]), -1).ravel()
        h = np.zeros(3000); np.add.at(h, s.i0[0], s.w0 * f[s.i0[1]]); return np.maximum(h, 0)
    def correct(s, jp):
        h = s.activ(jp); k = np.nonzero(h > 1e-6)[0]; return np.tensordot(h[k], s.corr[k].astype(np.float32), 1) if len(k) else np.zeros_like(s.v0)
    def mats(s, jp):
        R, t, sc = s.fk(jp); A = R * sc[:, None, None]; M = A @ s.ibR; T = np.einsum("nij,nj->ni", A, s.ibt) + t; return M, T
    def skin(s, jp, v):
        M, T = s.mats(jp); out = np.zeros_like(v)
        for k in range(8):
            j = s.si[:, k]; w = s.sw[:, k:k+1]; out += w * (np.einsum("nij,nj->ni", M[j], v) + T[j])
        return out
if __name__ == "__main__":
    import time; t = time.time(); m = MHR(1); jp = m.jparams({}); R, tt, sc = m.fk(jp); v = m.skin(jp, m.rest())
    print("load+fk", round(time.time()-t, 2), "bind check: max |skinned - rest| cm =", np.abs(v - m.v0).max(), "corr at rest", np.abs(m.correct(jp)).max())
    for n in ("r_uparm", "r_lowarm", "r_wrist", "r_middle1", "r_middle_null", "r_upleg", "r_lowleg", "r_foot", "r_ball", "c_neck", "c_head", "r_eye"): print(n, tt[m.J[n]].round(1))
    w = m.J["r_wrist"]; hand = {i for i in range(len(m.par)) if i == w or (i > w and i <= m.J["r_thumb_null"])}
    for lod in (1, 0):
        q = m if lod == 1 else MHR(0); dom = q.si[np.arange(len(q.v0)), q.sw.argmax(1)]; print("lod", lod, "verts", len(q.v0), "right hand verts", np.isin(dom, list(hand)).sum())
