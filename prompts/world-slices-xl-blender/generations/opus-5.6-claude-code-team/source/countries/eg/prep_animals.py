"""Camel and donkey walk cycles, skinned by hand from the Rocketbox rigs (MIT). -> assets/animals.npz. blender -b --python"""
import bpy, os, math, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); OUT = {}; NP = 16
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def legs(p, A, front):
    st = .62; s = (p % 1)
    if s < st: return math.radians(-A + 2 * A * s / st), 0., 0.
    q = (s - st) / (1 - st); e = q * q * (3 - 2 * q); k = math.sin(q * math.pi); return math.radians(A - 2 * A * e), math.radians((8 if front else 34) * k), math.radians((62 if front else -30) * k)
for f, key, A, pace in (("rocketbox_camel/Camel_OneHump_01", "camel", 17., .08), ("rocketbox_donkey/Donkey_Grey_01", "donkey", 19., .27)):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f"{H}/downloads/{f}.fbx"); arm = next(o for o in bpy.data.objects if o.type == "ARMATURE"); ob = next(o for o in bpy.data.objects if o.type == "MESH"); me = ob.data; mw = np.array(ob.matrix_world); co = np.array([v.co for v in me.vertices]) @ mw[:3, :3].T + mw[:3, 3]
    B = {b.name.split(" ", 1)[1]: (np.array(arm.matrix_world @ b.head_local), b.parent.name.split(" ", 1)[1] if b.parent else None, b.name) for b in arm.data.bones}; W = np.zeros((len(co), len(B))); ix = {b[2]: i for i, b in enumerate(B.values())}
    for v in me.vertices:
        for g in v.groups:
            n = ob.vertex_groups[g.group].name
            if n in ix: W[v.index, ix[n]] += g.weight
    W[W.sum(1) == 0, 0] = 1; W /= W.sum(1, keepdims=True); polys = [list(p.vertices) for p in me.polygons]; uvl = me.uv_layers.active.data; luv = np.array([d.uv for d in uvl]); lst = np.array([l.vertex_index for l in me.loops]); P = []
    for k in range(NP):
        p = k / NP; R = {n: 0. for n in B}
        for s, o in (("L", 0.), ("R", .5)):
            a, b, c = legs(p + o + pace, A, True); R[f"{s} UpperArm"], R[f"{s} Forearm"], R[f"{s} Hand"] = a, b - .25 * a * 0, c; R[f"{s} Finger0"] = -.55 * a
            a, b, c = legs(p + o, A * .92, False); R[f"{s} Thigh"], R[f"{s} Calf"], R[f"{s} Foot"] = a, b, c; R[f"{s} Toe0"] = -.5 * a
        w = 4 * math.pi * p; R["Neck"] = .05 * math.sin(w); R["Neck1"] = .05 * math.sin(w - .6); R["Head"] = -.08 * math.sin(w - .3); R["Tail"] = .06 * math.sin(w / 2); X = {}
        for n, (h, par, _) in B.items(): M = np.eye(4); r = rx(R[n]); M[:3, :3] = r; M[:3, 3] = h - r @ h; X[n] = (X[par] if par else np.eye(4)) @ M
        T = np.stack([X[n] for n in B]); v = np.einsum("vb,bij,vj->vi", W, T[:, :3, :3], co) + np.einsum("vb,bi->vi", W, T[:, :3, 3]); v[:, 2] -= np.percentile(v[:, 2], .4); P.append(v)
    q = np.array([p for p in polys if len(p) == 4]).reshape(-1, 4); t = np.array([p for p in polys if len(p) == 3]).reshape(-1, 3); of = np.cumsum([0] + [len(p) for p in polys]); iq = [i for i, p in enumerate(polys) if len(p) == 4]; it = [i for i, p in enumerate(polys) if len(p) == 3]
    OUT[key + "_co"] = np.array(P, np.float32); OUT[key + "_q"], OUT[key + "_t"] = q, t; OUT[key + "_uvq"] = np.array([luv[of[i]:of[i] + 4] for i in iq]).reshape(-1, 2); OUT[key + "_uvt"] = np.array([luv[of[i]:of[i] + 3] for i in it]).reshape(-1, 2); print("ANIMAL", key, len(co), len(q), len(t), "height", co[:, 2].max(), "ngons", len(polys) - len(q) - len(t))
np.savez(H + "/assets/animals.npz", **OUT)
