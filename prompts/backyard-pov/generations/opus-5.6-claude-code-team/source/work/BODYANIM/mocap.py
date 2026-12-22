"""CMU mocap (free, mocap.cs.cmu.edu) -> normalised gait + sit-to-stand curves used by solve.py. Pure numpy. Run: python -I work/BODYANIM/mocap.py"""
import os, sys, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = os.path.join(ROOT, "assets", "BODYANIM_cmu")
def rot(ax, a):
    c, s = np.cos(a), np.sin(a); o, z = np.ones_like(a), np.zeros_like(a)
    m = {"X": [[o, z, z], [z, c, -s], [z, s, c]], "Y": [[c, z, s], [z, o, z], [-s, z, c]], "Z": [[c, -s, z], [s, c, z], [z, z, o]]}[ax]
    return np.moveaxis(np.array(m), -1, 0)
def load(fn):
    t = open(os.path.join(D, fn)).read().split("\n"); J, st, i = [], [], 0
    while not t[i].startswith("MOTION"):
        w = t[i].split()
        if w and w[0] in ("ROOT", "JOINT"): J.append(dict(n=w[1], p=st[-1] if st else -1, ch=[])); st.append(len(J) - 1)
        elif w and w[0] == "End": J.append(dict(n=J[st[-1]]["n"] + "_end", p=st[-1], ch=[])); st.append(len(J) - 1)
        elif w and w[0] == "OFFSET": J[st[-1]]["o"] = np.array(w[1:4], float)
        elif w and w[0] == "CHANNELS": J[st[-1]]["ch"] = w[2:]
        elif w and w[0] == "}": st.pop()
        i += 1
    n, dt = int(t[i + 1].split()[1]), float(t[i + 2].split()[2]); M = np.array([l.split() for l in t[i + 3:i + 3 + n]], float)
    P, R, k = {}, {}, 0; W = []
    for j in J:
        r = np.repeat(np.eye(3)[None], n, 0); o = np.repeat(j["o"][None], n, 0)
        for c in j["ch"]:
            if c.endswith("position"): o[:, "XYZ".index(c[0])] = M[:, k] if j["p"] < 0 else M[:, k] + j["o"]["XYZ".index(c[0])]
            else: r = r @ rot(c[0], np.radians(M[:, k]))
            k += 1
        if j["p"] < 0: p, g = o, r
        else: pp, gg = W[j["p"]]; p, g = pp + np.einsum("nij,nj->ni", gg, o), gg @ r
        W.append((p, g)); P[j["n"]], R[j["n"]] = p, g
    return P, R, dt
def seg(a, b): v = b - a; return v / np.linalg.norm(v, axis=1, keepdims=True)
def angles(P):
    """body-frame angles in degrees. forward = horizontal, from the hips. Y is up in BVH."""
    up = np.array([0, 1., 0]); h = P["LeftUpLeg"] - P["RightUpLeg"]; sh = P["LeftArm"] - P["RightArm"]
    def yaw(v): return np.unwrap(np.arctan2(v[:, 0], v[:, 2]))
    from scipy.ndimage import gaussian_filter1d as gf
    root = P["Hips"]; vel = gf(np.gradient(root, axis=0), 20, axis=0); trav = np.unwrap(np.arctan2(vel[:, 0], vel[:, 2]))
    pyaw = yaw(np.cross(h, up)); tyaw = yaw(np.cross(sh, up)); a = {}
    f = np.stack([np.sin(trav), 0 * trav, np.cos(trav)], 1); l = np.cross(up, f)
    a["pelvis_yaw"] = pyaw - trav; a["chest_yaw"] = tyaw - trav; a["pelvis_roll"] = np.arcsin(h[:, 1] / np.linalg.norm(h, axis=1)); a["chest_roll"] = np.arcsin(sh[:, 1] / np.linalg.norm(sh, axis=1))
    tr = seg((P["LeftUpLeg"] + P["RightUpLeg"]) / 2, (P["LeftArm"] + P["RightArm"]) / 2); a["lean"] = np.arctan2((tr * f).sum(1), tr[:, 1]); a["lean_side"] = np.arctan2((tr * l).sum(1), tr[:, 1])
    for s, S in (("L", "Left"), ("R", "Right")):
        for n, (x, y) in dict(thigh=("UpLeg", "Leg"), shin=("Leg", "Foot"), foot=("Foot", "ToeBase"), uarm=("Arm", "ForeArm"), farm=("ForeArm", "Hand")).items():
            v = seg(P[S + x], P[S + y]); a[n + s] = np.arctan2((v * f).sum(1), -v[:, 1]); a[n + "_side" + s] = np.arctan2((v * l).sum(1) * (1 if s == "L" else -1), -v[:, 1])
        a["elbow" + s] = np.arccos(np.clip((seg(P[S + "Arm"], P[S + "ForeArm"]) * seg(P[S + "ForeArm"], P[S + "Hand"])).sum(1), -1, 1))
    return {k: np.degrees(v) for k, v in a.items()}, f, l
if __name__ == "__main__":
    from scipy.signal import find_peaks
    for fn in ("07_04.bvh", "07_05.bvh", "08_04.bvh", "16_15.bvh"):
        P, R, dt = load(fn); a, f, l = angles(P); leg = np.linalg.norm(P["LeftLeg"][0] - P["LeftUpLeg"][0]) + np.linalg.norm(P["LeftFoot"][0] - P["LeftLeg"][0]); sc = .866 / leg
        d = {s: ((P[S + "Foot"] - P["Hips"]) * f).sum(1) * sc for s, S in (("L", "Left"), ("R", "Right"))}   # heel strike ~ foot furthest ahead of the hips
        hs = {s: find_peaks(d[s], distance=int(.7 / dt), prominence=.1)[0] for s in d}; v = np.linalg.norm(np.gradient(P["Hips"], axis=0)[:, [0, 2]], axis=1) / dt * sc
        print(fn, "dt", dt, "speed %.2f" % np.median(v), "HS L", (hs["L"] * dt).round(2), "R", (hs["R"] * dt).round(2), "step len", d["L"].max().round(2))
        c = []
        for i, j in zip(hs["L"][:-1], hs["L"][1:]):
            u = np.linspace(i, j, 41); c.append({k: np.interp(u, np.arange(len(q)), q) for k, q in a.items()})
            c[-1]["head_h"] = np.interp(u, np.arange(len(v)), P["Head"][:, 1] * sc); c[-1]["hip_h"] = np.interp(u, np.arange(len(v)), P["Hips"][:, 1] * sc); 
            c[-1]["head_h"] -= c[-1]["head_h"].mean(); c[-1]["hip_h"] -= c[-1]["hip_h"].mean()
        if not c: continue
        m = {k: np.mean([q[k] for q in c], 0) for k in c[0]}
        for k in m: print("  %-12s" % k, " ".join("%6.1f" % (x * (1000 if k.endswith("_h") else 1)) for x in m[k][::4]))
        np.savez(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gait_" + fn[:5] + ".npz"), **m, period=np.mean(np.diff(hs["L"])) * dt, speed=np.median(v))
