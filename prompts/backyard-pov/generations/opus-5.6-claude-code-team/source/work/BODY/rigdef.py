"""Shared bone mapping between BODYANIM's FK skeleton (SIMPLE) and the 127 MHR joints. Pure numpy. SOLE = shoe sole thickness: armature z=0 is the ground under the shoes."""
import numpy as np
from body import Body, W
SOLE = .025
SIDE = {"L": "l_", "R": "r_"}
# bone -> (mhr joint, parent bone, joint/point at the tail)
S = [("pelvis", "root", "root", None), ("spine_01", "c_spine0", "pelvis", "c_spine1"), ("spine_02", "c_spine1", "spine_01", "c_spine2"), ("spine_03", "c_spine3", "spine_02", "c_neck"), ("neck", "c_neck", "spine_03", "c_head"), ("head", "c_head", "neck", "c_head_null")]
LIMB = [("clavicle", "clavicle", "spine_03", "uparm"), ("upper_arm", "uparm", "clavicle", "lowarm"), ("forearm", "lowarm", "upper_arm", "wrist"), ("hand", "wrist", "forearm", "middle1"),
        ("thumb_00", "thumb0", "hand", "thumb1"), ("thumb_01", "thumb1", "thumb_00", "thumb2"), ("thumb_02", "thumb2", "thumb_01", "thumb3"), ("thumb_03", "thumb3", "thumb_02", "thumb_null")]
for f in ("index", "middle", "ring", "pinky"):
    if f == "pinky": LIMB.append(("pinky_00", "pinky0", "hand", "pinky1"))
    LIMB += [(f"{f}_01", f"{f}1", "pinky_00" if f == "pinky" else "hand", f"{f}2"), (f"{f}_02", f"{f}2", f"{f}_01", f"{f}3"), (f"{f}_03", f"{f}3", f"{f}_02", f"{f}_null")]
LIMB += [("thigh", "upleg", "pelvis", "lowleg"), ("shin", "lowleg", "thigh", "foot"), ("foot", "foot", "shin", "ball"), ("toe", "ball", "foot", None)]
def orth(y, x):
    y = y / np.linalg.norm(y); x = x - y * (x @ y); x /= np.linalg.norm(x); return np.stack((x, y, np.cross(x, y)), 1)
def bones(b):
    """list of dict(name,parent,joint,head,tail,B) in armature space. B columns = bone X (flexion axis), Y (along), Z."""
    up = np.array([0, 0, SOLE]); J, t, R = b.J, b.t0 + up, b.R0; o = [dict(name="root", parent=None, joint=None, head=np.zeros(3), tail=np.array([0, 0, .15]), B=np.array([[-1., 0, 0], [0, 0, 1], [0, 1, 0]]))]
    for n, j, p, c in S:
        h = t[J[j]]; T = t[J[c]] if c else h + np.array([0, 0, .1]); T = T if np.linalg.norm(T - h) > .02 else h + np.array([0, 0, .1]); o.append(dict(name=n, parent=p, joint=j, head=h, tail=T, B=orth(T - h, np.array([-1., 0, 0]))))
    for s, m in SIDE.items():
        for n, j, p, c in LIMB:
            jj = m + j; h = t[J[jj]]; T = t[J[m + c]] if c else h + np.array([0, .075, -.005]); x = R[J[jj]][:, 2]
            if n in ("foot", "toe"): x = np.array([-1., 0, 0])
            pn = p if p in ("spine_03", "pelvis") else f"{p}.{s}"; o.append(dict(name=f"{n}.{s}", parent=pn, joint=jj, head=h, tail=T, B=orth(T - h, x)))
            if n == "forearm": o.append(dict(name=f"forearm_twist.{s}", parent=f"forearm.{s}", joint=None, head=(h + T) / 2, tail=T, B=orth(T - h, x)))
    return o
def simple_weights(b):
    """MHR joint -> [(simple bone, factor)] for the early skin"""
    M = {}
    for i, n in enumerate(b.names):
        s = {"l_": "L", "r_": "R"}.get(n[:2]); q = n[2:]
        if n in ("body_world", "root"): M[i] = [("pelvis", 1)]
        elif n == "c_spine0": M[i] = [("spine_01", 1)]
        elif n == "c_spine1": M[i] = [("spine_02", 1)]
        elif n == "c_spine2": M[i] = [("spine_02", .5), ("spine_03", .5)]
        elif n == "c_spine3": M[i] = [("spine_03", 1)]
        elif n.startswith("c_neck"): M[i] = [("neck", 1)]
        elif s is None or "eye" in q: M[i] = [("head", 1)]
        elif q.startswith("lowarm_twist"): f = int(q[12]) * .2; a = min(1, f / .5); M[i] = [(f"forearm.{s}", 1 - a), (f"forearm_twist.{s}", a)]
        elif q in ("wrist_twist",): M[i] = [(f"forearm_twist.{s}", 1)]
        elif q.startswith("uparm_twist"): M[i] = [(f"upper_arm.{s}", 1)]
        elif q.startswith("upleg_twist"): M[i] = [(f"thigh.{s}", 1)]
        elif q.startswith("lowleg_twist"): M[i] = [(f"shin.{s}", 1)]
        elif q in ("talocrural", "subtalar", "transversetarsal"): M[i] = [(f"foot.{s}", 1)]
        else:
            k = [x for x in LIMB if x[1] == q]; q2 = q.replace("_null", "3"); k = k or [x for x in LIMB if x[1] == q2]; M[i] = [(f"{k[0][0]}.{s}", 1)]
    return M
def basis_from_pose(b, bl, pose):
    """MHR parameter dict -> {bone: 3x3 basis in bone axes} (wrist = pronation then flexion)"""
    E = b.E(pose); o = {}
    for q in bl:
        if q["joint"] is None: continue
        i = b.J[q["joint"]]; e = E[i]
        if q["joint"].endswith("_wrist"): e = E[b.J[q["joint"] + "_twist"]] @ e
        C = b.R0[i].T @ q["B"]
        if np.abs(e - np.eye(3)).max() > 1e-6: o[q["name"]] = C.T @ e @ C
    return o
