"""Per-frame collision body and skinned garment targets for the cloth sims (PC2 files in work/BODY/tmp/). Frames -PRE+1..0 = pre-roll from the rest pose into frame 1. Memory kept under ~1.5 GB."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import numpy as np, scipy.sparse as sp, struct, time; from body import Body, W as WM; import rigdef; from scipy.spatial.transform import Rotation as Ro
HERE = os.path.dirname(os.path.abspath(__file__)); TMP = HERE + "/tmp"; os.makedirs(TMP, exist_ok=True); t0 = time.time(); ONLY = sys.argv[1:] or ['jeans', 'torso', 'sleeves']; PRE = 90; HOLD = 24
b = Body(1); J = b.J; S = np.array([0, 0, rigdef.SOLE]); BV = (b.v + S).astype(np.float32); z = np.load(HERE + "/joints.npz"); M, T, h = z["M"], z["T"], z["h_r"]; rest = z["rest"]; par = b.par; N = len(M)
# pre-roll by scaling every joint's rotation relative to its parent
M1, T1 = M[0].astype(float), T[0].astype(float); q = np.zeros((127, 3)); gap = np.zeros((127, 3))
for j in range(127):
    p = par[j]; Q = M1[j] if p < 0 else M1[p].T @ M1[j]; q[j] = Ro.from_matrix(Q).as_rotvec(); pos = M1[j] @ rest[j] + T1[j]; gap[j] = pos - rest[j] if p < 0 else M1[p].T @ (pos - T1[p]) - rest[j]
Mp, Tp = np.zeros((PRE, 127, 3, 3), np.float32), np.zeros((PRE, 127, 3), np.float32)
for f in range(PRE):
    s = np.clip(f / (PRE - 1 - HOLD), 0, 1); s = s * s * (3 - 2 * s)
    for j in range(127):
        p = par[j]; Q = Ro.from_rotvec(q[j] * s).as_matrix(); R = Q if p < 0 else Mp[f, p] @ Q; pos = rest[j] + gap[j] * s if p < 0 else Mp[f, p] @ (rest[j] + gap[j] * s) + Tp[f, p]; Mp[f, j] = R; Tp[f, j] = pos - R @ rest[j]
print("pre-roll end error mm", np.abs(Tp[-1] - T1).max() * 1000)
E_ = np.empty((PRE, 127, 3, 3))
for i in range(127): p = par[i]; E_[:, i] = b.R0[i].T @ (Mp[:, i] if p < 0 else np.swapaxes(Mp[:, p], 1, 2) @ Mp[:, i]) @ b.R0[i]
e = E_[:, 2:]; ft = np.stack((e[..., 0, 0]-1, e[..., 0, 1], e[..., 0, 2], e[..., 1, 0], e[..., 1, 1]-1, e[..., 1, 2]), -1).reshape(PRE, -1); A = sp.csr_matrix((b.m.w0, (b.m.i0[0], b.m.i0[1])), shape=(3000, ft.shape[1])); hp = np.maximum((A @ ft.T).T, 0).astype(np.float32)
M, T, h = np.concatenate((Mp, M)), np.concatenate((Tp, T)), np.concatenate((hp, h)); NF = len(M); np.savez(HERE + "/sim_pose.npz", M=M, T=T, PRE=PRE)
def pc2(name, get, n):
    with open(f"{TMP}/{name}.pc2", "wb") as fo:
        fo.write(b"POINTCACHE2\0" + struct.pack("<iiffi", 1, n, 0., 1., NF)); 
        for c in range(0, NF, 200): fo.write(get(c, min(c + 200, NF)).astype("<f4").tobytes())
def skinner(v, W, corr=None):
    js = np.nonzero(np.abs(W).max(0) > 1e-4)[0]; Wj = W[:, js].astype(np.float32); Wj /= Wj.sum(1, keepdims=True)
    def g(a, c):
        x = np.repeat(v[None], c - a, 0) if corr is None else v[None] + (h[a:c] @ corr).reshape(c - a, -1, 3); o = np.zeros_like(x)
        for k, j in enumerate(js): i = np.nonzero(Wj[:, k] > 0)[0]; o[:, i] += Wj[i, k][None, :, None] * (np.einsum("fij,fnj->fni", M[a:c, j], x[:, i]) + T[a:c, j][:, None])
        return o
    return g
si, sw = b.m.si, b.m.sw; BW = np.zeros((len(BV), 127), np.float32); np.add.at(BW, (np.repeat(np.arange(len(BV)), si.shape[1]), si.ravel()), sw.ravel())
def part(name, pred, th=.5, extra=None, inflate=None):
    js = [i for i, n in enumerate(b.names) if pred(n)]; k = BW[:, js].sum(1) > th; f = b.f[k[b.f].all(1)]; u, i = np.unique(f, return_inverse=True); f = i.reshape(-1, 3); v = BV[u]; c = np.asarray(b.m.corr[:, u], np.float32).reshape(3000, -1, 3) @ WM.T.astype(np.float32) * np.float32(b.k); nn = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for q_ in range(3): np.add.at(nn, f[:, q_], a)
    nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12; v = v + (nn * inflate(v)[:, None] if inflate else 0); W = BW[u]; n = len(v)
    if extra is None: pc2(name, skinner(v.astype(np.float32), W, c.reshape(3000, -1)), n); F = f; V = v
    else: ev, ef, eW = extra; g1, g2 = skinner(v.astype(np.float32), W, c.reshape(3000, -1)), skinner(ev, eW); pc2(name, lambda a, c_: np.concatenate((g1(a, c_), g2(a, c_)), 1), n + len(ev)); V, F = np.concatenate((v, ev)), np.concatenate((f, ef + n))
    np.savez(f"{TMP}/{name}.npz", v=V, f=F); print(name, len(V), "verts", round(time.time() - t0, 1), "s", flush=True)
# convex hull of the shoe as a cheap collider
from scipy.spatial import ConvexHull; s_ = np.load(HERE + "/shoes_final.npz"); v = s_["v"]; ev, ef, eW = [], [], []; o = 0
for sd in (0, 1):
    for sel in (v[:, 1] < .045, v[:, 1] > .02):
        P = v[sel]; P = P[np.unique(np.round(P / .008).astype(int), axis=0, return_index=True)[1]]; H = ConvexHull(P); u, i = np.unique(H.simplices, return_inverse=True); f = i.reshape(-1, 3); Q = P[u].copy(); c = Q.mean(0); a = np.cross(Q[f[:, 1]] - Q[f[:, 0]], Q[f[:, 2]] - Q[f[:, 0]]); fl = np.einsum("ij,ij->i", a, Q[f].mean(1) - c) < 0; f[fl] = f[fl][:, ::-1]; w = np.clip((Q[:, 1] - .056) / .044, 0, 1); Ws = np.zeros((len(Q), 127), np.float32); Ws[:, J["l_ball" if sd == 0 else "r_ball"]] = w; Ws[:, J["l_foot" if sd == 0 else "r_foot"]] = 1 - w
        if sd: Q = Q * np.array([-1, 1, 1], np.float32); f = f[:, ::-1]
        ev.append(Q); ef.append(f + o); eW.append(Ws); o += len(Q)
leg = lambda n: n[2:].startswith(("upleg", "lowleg")) or n in ("root", "body_world", "c_spine0", "c_spine1"); trunk = lambda n: n in ("root", "body_world") or n.startswith(("c_spine", "c_neck")) or n[2:].startswith(("clavicle", "upleg", "uparm_twist0")); arms = lambda n: n[2:].startswith(("uparm", "lowarm", "wrist", "clavicle"))
if "jeans" in ONLY: part("body_legs", leg, extra=(np.concatenate(ev).astype(np.float32), np.concatenate(ef), np.concatenate(eW)))
if "torso" in ONLY: part("body_trunk", trunk, inflate=lambda v: np.interp(v[:, 2], [.95, 1.08], [.010, .0]))
if "sleeves" in ONLY: part("body_arms", arms)
p = np.load(HERE + "/patterns.npz"); mir = np.array([J[("l_" + n[2:]) if n[:2] == "r_" else ("r_" + n[2:]) if n[:2] == "l_" else n] for n in b.names]); X = np.array([-1., 1, 1])
g = {"jeans": (p["jeans_v"], p["jeans_q"], p["jeans_W"]), "torso": (p["torso_v"], p["torso_q"], p["torso_W"]), "sleeves": (np.concatenate((p["sleeve_v"], p["sleeve_v"] * X)), np.concatenate((p["sleeve_q"], p["sleeve_q"][:, ::-1] + len(p["sleeve_v"]))), np.concatenate((p["sleeve_W"], p["sleeve_W"][:, mir])))}
for n, (v, q_, W) in ((a_, g[a_]) for a_ in ONLY): pc2(n, skinner(v.astype(np.float32), W), len(v)); np.savez(f"{TMP}/{n}.npz", v=v, f=q_); print(n, len(v), round(time.time() - t0, 1), "s", flush=True)
print("total MB", sum(os.path.getsize(f"{TMP}/{x}") for x in os.listdir(TMP)) >> 20)
