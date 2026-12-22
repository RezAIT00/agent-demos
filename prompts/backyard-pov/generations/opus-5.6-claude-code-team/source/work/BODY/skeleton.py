"""BODYANIM frames -> world transform of every MHR joint for all frames, twist spread over the helper joints. Pure numpy.
joints.npz: M (frames, 127, 3,3) world rotation from rest, T (frames,127,3): x' = M x + T, x in armature rest space (z=0 = ground under the shoes); h_r, h_l corrective activations (left = mirrored onto the right side)
usage: skeleton.py [anim.npz]"""
import sys, os, numpy as np, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from body import Body; import rigdef
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); t0 = time.time()
b = Body(1); J = b.J; up = np.array([0, 0, rigdef.SOLE]); rest = b.t0 + up; bl = {q["name"]: q for q in rigdef.bones(b)}
Z = np.load(sys.argv[1] if len(sys.argv) > 1 else ROOT + "/work/BODYANIM/anim.npz"); names = [str(x) for x in Z["names"]]; N = Z["F"].shape[1]; D = {}
for k, n in enumerate(names):
    R = np.einsum("nij,kj->nik", Z["F"][k].astype(float), Z["S"][k]); u, _, v = np.linalg.svd(R); R = u @ v; D[n] = (R, Z["P"][k].astype(float) - np.einsum("nij,j->ni", R, bl[n]["head"]), bl[n]["head"])
def aa(a, th):   # rotation about unit axis a by th[n]
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3)[None] + np.sin(th)[:, None, None] * K + (1 - np.cos(th))[:, None, None] * (K @ K)
def twist(Q, a):   # signed twist of Q about a, unwrapped
    w = np.sqrt(np.maximum(0, 1 + Q[:, 0, 0] + Q[:, 1, 1] + Q[:, 2, 2])) / 2; v = np.stack((Q[:, 2, 1] - Q[:, 1, 2], Q[:, 0, 2] - Q[:, 2, 0], Q[:, 1, 0] - Q[:, 0, 1]), 1) / 4; return np.unwrap(2 * np.arctan2(v @ a, w * w * 1.0 + 0) if 0 else 2 * np.arctan2(v @ a, w * w))
def put(j, R, pivot_rest, pos): M[:, j] = R; T[:, j] = pos - np.einsum("nij,j->ni", R, pivot_rest)
M = np.tile(np.eye(3), (N, 127, 1, 1)); T = np.zeros((N, 127, 3)); done = np.zeros(127, bool); sw = rigdef.simple_weights(b)
for i in range(127):   # everything rigid to one bone
    n, w = sw[i][0]; 
    if "twist" in b.names[i]: continue
    M[:, i], T[:, i] = D[n][0], D[n][1]; done[i] = 1
i, a_, c_ = J["c_spine2"], J["c_spine1"], J["c_spine3"]
from scipy.spatial.transform import Rotation as Ro, Slerp
def half(A, B, f): r = Ro.from_matrix(np.swapaxes(A, 1, 2) @ B).as_rotvec(); return A @ Ro.from_rotvec(r * f).as_matrix()
pt = lambda j, x: np.einsum("nij,j->ni", M[:, j], x) + T[:, j]
put(i, half(M[:, a_], M[:, c_], .5), rest[i], pt(a_, rest[i]))
def chain(pj, cj, aj, end, helpers, spread_from_parent):
    """helpers: list of (joint, fraction of the child's roll). pj = segment joint, cj = joint whose roll is spread"""
    ax = rest[end] - rest[aj]; ax /= np.linalg.norm(ax); Q = np.swapaxes(M[:, pj], 1, 2) @ M[:, cj]; th = twist(Q, ax); return ax, th
rep = {}
for s in "rl":
    e, w = J[f"{s}_lowarm"], J[f"{s}_wrist"]; ax, th = chain(e, w, e, w, None, 0); rep[s + " forearm roll"] = np.degrees([th.min(), th.max()])
    for k in (1, 2, 3, 4): j = J[f"{s}_lowarm_twist{k}_proc"]; put(j, M[:, e] @ aa(ax, th * .2 * k), rest[j], pt(e, rest[j]))
    put(J[f"{s}_wrist_twist"], M[:, e] @ aa(ax, th), rest[w], pt(e, rest[w]))
    for seg, par, end in (("uparm", "clavicle", "lowarm"), ("upleg", None, "lowleg")):
        u = J[f"{s}_{seg}"]; p = J[f"{s}_{par}"] if par else J["root"]; ax, th = chain(p, u, u, J[f"{s}_{end}"], None, 0); rep[f"{s} {seg} roll"] = np.degrees([th.min(), th.max()])
        for k in range(5): j = J[f"{s}_{seg}_twist{k}_proc"]; put(j, M[:, u] @ aa(ax, -th * (1 - .25 * k)), rest[j], pt(u, rest[j]))
    u, f = J[f"{s}_lowleg"], J[f"{s}_foot"]; ax, th = chain(u, f, u, f, None, 0); rep[s + " shin roll"] = np.degrees([th.min(), th.max()])
    for k in (1, 2, 3, 4): j = J[f"{s}_lowleg_twist{k}_proc"]; put(j, M[:, u] @ aa(ax, th * .2 * k), rest[j], pt(u, rest[j]))
nk = J["c_neck"]
for n in ("c_neck_twist0_proc", "c_neck_twist1_proc"): M[:, J[n]], T[:, J[n]] = M[:, nk], T[:, nk]
for k, v in rep.items(): print(k, v.round(0))
# corrective activations, right side from the real pose, left side from the mirrored pose
X = np.diag([-1., 1, 1]); par = b.par; m = b.m
def act(Mw):
    E = np.empty((N, 127, 3, 3)); 
    for i in range(127):
        p = par[i]; Rl = Mw[:, i] if p < 0 else np.swapaxes(Mw[:, p], 1, 2) @ Mw[:, i]; E[:, i] = b.R0[i].T @ Rl @ b.R0[i]
    e = E[:, 2:]; f = np.stack((e[..., 0, 0]-1, e[..., 0, 1], e[..., 0, 2], e[..., 1, 0], e[..., 1, 1]-1, e[..., 1, 2]), -1).reshape(N, -1); import scipy.sparse as sp
    A = sp.csr_matrix((m.w0, (m.i0[0], m.i0[1])), shape=(3000, f.shape[1])); return np.maximum((A @ f.T).T, 0).astype(np.float32)
mir = np.array([J[("l_" + n[2:]) if n[:2] == "r_" else ("r_" + n[2:]) if n[:2] == "l_" else n] for n in b.names]); print("left/right rest joints differ by max mm", np.abs(rest[mir] @ X - rest).max() * 1000)
Mm = X @ M[:, mir] @ X; hr, hl = act(M), act(Mm); np.savez_compressed(HERE + "/joints.npz", M=M.astype(np.float32), T=T.astype(np.float32), h_r=hr, h_l=hl, rest=rest, **{k: Z[k].astype(np.float32) for k in Z.files if k.startswith("skin")})
# check: joint positions must agree with BODYANIM
e = [np.abs(np.einsum("nij,j->ni", M[:, J[bl[n]["joint"]]], bl[n]["head"]) + T[:, J[bl[n]["joint"]]] - Z["P"][k]).max() for k, n in enumerate(names) if bl[n]["joint"]]; g = [np.linalg.norm(pt(par[j], rest[j]) - pt(j, rest[j]), axis=1).max() for j in range(2, 127)]
print("frames", N, "head error mm", max(e) * 1000, "| largest gap between joints mm", max(g) * 1000, b.names[2 + int(np.argmax(g))], "| active correctives", (hr > 1e-5).any(0).sum(), round(time.time() - t0, 1), "s")
