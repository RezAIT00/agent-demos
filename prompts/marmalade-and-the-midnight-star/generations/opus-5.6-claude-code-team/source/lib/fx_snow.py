"""07. Snow with a shape of its own: a cap on a hat, a dab on a nose, a clump in the air. Many balls are melted into one closed body (distance field, openvdb), with a crumbly skin.

    me = solid("name", C, R)                    one mesh from ball centres C and radii R (metres)
    s = Skin(rig, 580); hits = s.front(u, v)    where the front of his head and hat is on that frame, in the axes of the resting head
    clumps()                                    the collection of clump variants that thrown snow is made of (radius 1)
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from lib import mat_lib

A = lambda v: np.array(v, float)


def noise3(X, seed=0):
    """Smooth random numbers 0..1 in space, X (n, 3) in units of one lump."""
    r = np.random.default_rng(900 + seed)
    p, val = r.permutation(256), r.random(256)
    i = np.floor(X).astype(np.int64)
    f = X - i
    f = f * f * (3 - 2 * f)
    out = 0.0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                out = out + w * val[p[(p[(p[(i[:, 0] + a) & 255] + i[:, 1] + b) & 255] + i[:, 2] + c) & 255]]
    return out


def solid(name, C, R, h=0.003, blend=0.012, rough=((0.007, 0.024), (0.004, 0.010)), seed=0, mat=None, about=(0, 0, 0)):
    """One closed mesh around the balls. h: size of a cell; blend: how softly balls melt together; rough: (depth, lump size) of the crumbly skin; about: its origin."""
    import openvdb as vdb
    C, R = A(C).reshape(-1, 3), np.broadcast_to(A(R), (len(C),))
    pad = blend + sum(q[0] for q in rough) + 2 * h
    lo, hi = (C - R[:, None]).min(0) - pad, (C + R[:, None]).max(0) + pad
    n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[k] + h * np.arange(n[k]) for k in range(3)]
    D = np.full(n, 1.0, "f")
    for c, r in zip(C, R):
        s = [slice(max(0, int((c[k] - r - pad - lo[k]) / h)), min(n[k], int((c[k] + r + pad - lo[k]) / h) + 2)) for k in range(3)]
        x, y, z = (ax[k][s[k]] - c[k] for k in range(3))
        d = np.sqrt(x[:, None, None] ** 2 + y[None, :, None] ** 2 + z[None, None, :] ** 2) - r
        o = D[tuple(s)]
        q = np.maximum(blend - np.abs(o - d), 0) / blend
        D[tuple(s)] = np.minimum(o, d) - q * q * blend * 0.25
    near = np.nonzero(np.abs(D) < pad)
    X = np.stack([ax[k][near[k]] for k in range(3)], 1)
    D[near] += sum(dep * 2 * (noise3(X / size, seed + 7 * i) - 0.42) for i, (dep, size) in enumerate(rough)).astype("f")
    g = vdb.FloatGrid(float(pad))
    g.copyFromArray(np.clip(D, -pad, pad))
    P, Q = g.convertToQuads(0.0)
    P = A(P) * h + lo - A(about)
    a, b, c, d = (P[Q[:, i].astype(int)] for i in range(4))
    if np.einsum("ij,ij->i", a, np.cross(b, c)).sum() + np.einsum("ij,ij->i", a, np.cross(c, d)).sum() < 0:
        Q = Q[:, ::-1]
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.tolist(), [], Q.astype(int).tolist())
    me.shade_smooth()
    me.materials.append(mat or lit_snow())
    return me


def crumble(C, R, seed=0, k=7, small=(0.22, 0.46), out=0.86):
    """Every ball grows smaller ones on its skin: snow that has fallen is a pile of grains and lumps, never a smooth or a facetted stone."""
    r = np.random.default_rng(700 + seed)
    d = r.normal(size=(len(C), k, 3))
    d /= np.linalg.norm(d, axis=2, keepdims=True)
    q = R[:, None] * r.uniform(*small, (len(C), k))
    return np.concatenate([C, (C[:, None] + d * (R[:, None] * out)[..., None]).reshape(-1, 3)]), np.concatenate([R, q.ravel()])


CLOSE = dict(glow=0.09, wrap=0.10, cool=0.8, soft=0.75, fires=0.008)                # less light of its own than 02's default: the lumps keep a shadow side, or the cap is a flat cut-out


def lit_snow():
    """02's snow for a few metres from the lens: lit round the edge into the shade, hollows with a cold light of their own. No light under its skin: that cost 17 s per final frame (01, 22 Dec)."""
    return mat_lib.get("snow_close", **CLOSE)


def heap(half, n=60, seed=0):
    """Balls for a heap that lies on something: half axes `half`, flat side down, loose crumbs round its foot."""
    r = np.random.default_rng(seed)
    a, q = r.uniform(0, 2 * math.pi, n), np.sqrt(r.random(n))
    lob = 1 + 0.13 * np.sin(3 * a + seed) + 0.09 * np.sin(5 * a + 2.1 * seed)
    x, y = np.cos(a) * q * lob, np.sin(a) * q * lob
    z = np.sqrt(np.clip(1 - q * q, 0, 1)) * r.uniform(0.25, 0.8, n)
    R = half[2] * (0.30 + 0.45 * (1 - q)) * r.uniform(0.7, 1.3, n)
    m = max(4, n // 6)
    b, e = r.uniform(0, 2 * math.pi, m), r.uniform(1.0, 1.18, m)
    C = np.concatenate([np.stack([x * half[0], y * half[1], z * half[2]], 1), np.stack([np.cos(b) * e * half[0], np.sin(b) * e * half[1], 0 * b + 0.05 * half[2]], 1)])
    return C, np.concatenate([R, half[2] * r.uniform(0.10, 0.24, m)])


def clumps(n=7):
    """Irregular clumps of radius 1 for snow in the air."""
    c = bpy.data.collections.get("FX_clumps")
    if c is None:
        c = bpy.data.collections.new("FX_clumps")                                  # not linked to the scene: only its instances are seen
        for i in range(n):
            r = np.random.default_rng(60 + i)
            k = int(r.integers(4, 9))
            C = r.normal(0, 0.42, (k, 3)) * A((1.0, r.uniform(0.6, 1.0), r.uniform(0.5, 0.9)))
            me = solid(f"FX_clump{i}", C, r.uniform(0.22, 0.52, k), h=0.115, blend=0.16, rough=((0.15, 0.42), (0.07, 0.20)), seed=20 + i, mat=clump_mat())
            c.objects.link(bpy.data.objects.new(me.name, me))
    return c


def clump_mat(name="FX_clump"):
    """White, not see-through, a little light inside, so that a clump is never a black dot against the lamps."""
    from lib.fx_make import _new
    m, s = _new(name)
    if s:
        d = s.mixs(0.22, s.node("BsdfDiffuse", Color="#F4F7FF"), s.node("BsdfTranslucent", Color="#E6EEFF"))
        n = s.new("AddShader")
        s.K.new(d, n.inputs[0])
        s.K.new(s.node("Emission", Color="#B9CCFF", Strength=0.03), n.inputs[1])
        s.out(n.outputs[0])
        m.cycles.emission_sampling = "NONE"
        m.diffuse_color = (0.92, 0.95, 1, 1)
    return m


class Skin:
    """The front of a head with its hat on one frame, in the axes of the resting head (x right in the picture, -y towards the lens, z up). bone: whose axes, for snow on other parts."""

    def __init__(self, rig, frame, parts=("head", "hat"), bone="head"):
        sc = bpy.context.scene
        keep = sc.frame_current
        sc.frame_set(int(frame))
        dg = bpy.context.evaluated_depsgraph_get()
        pb = rig.evaluated_get(dg).pose.bones[bone]
        back = pb.bone.matrix_local @ (rig.evaluated_get(dg).matrix_world @ pb.matrix).inverted()
        V, Fc = [], []
        for o in bpy.data.objects:
            if o.type == "MESH" and o.name.startswith(rig.name.replace("_RIG", "")) and any(o.name.endswith(p) or f"_{p}" in o.name[len("CHR_"):] for p in parts):
                e = o.evaluated_get(dg)
                me = e.to_mesh()
                k = len(V)
                m = back @ e.matrix_world
                V += [m @ v.co for v in me.vertices]
                Fc += [[k + i for i in p.vertices] for p in me.polygons]
                e.to_mesh_clear()
        self.tree = BVHTree.FromPolygons(V, Fc)
        self.rest = rig.data.bones[bone].matrix_local.inverted()
        sc.frame_set(keep)

    def front(self, x, z):
        """(point, normal) of what the lens sees at x, z, or None."""
        p, n, _, _ = self.tree.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))
        if p is None:
            return None
        return A(p), A(n if n.y < 0 else -n)

    def top(self, x, y):
        """(point, normal) of what a falling flake meets at x, y, or None."""
        p, n, _, _ = self.tree.ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))
        if p is None:
            return None
        return A(p), A(n if n.z > 0 else -n)


EYES = A(((0.124, -0.137, 0.921), (-0.124, -0.137, 0.921)))


def clear_of_eyes(p, r, k=1.10, eye=0.108):
    return (np.linalg.norm(EYES - A(p), axis=1) > eye * k + r).all()


def dusting(skin, box, n=70, size=(0.004, 0.014), steep=0.35, fluff=0.004, patch=16.0, bare=0.42, low=-9.0, seed=0):
    """Fresh snow that has settled where it could: loose patches on whatever looks up inside box = (x0, x1, y0, y1), nothing on steep places. Balls (centres, radii).
    patch: patches per metre; bare: share of the area that stays free; fluff: height of the cloth's pile; low: nothing under this height."""
    r = np.random.default_rng(300 + seed)
    C, R = [], []
    for _ in range(n * 30):
        if len(C) >= n:
            break
        x, y = r.uniform(box[0], box[1]), r.uniform(box[2], box[3])
        k = float(noise3(A([[x * patch + 40, y * patch + 40, 0.5]]), seed)[0])
        q = skin.top(x, y)
        if k < bare or q is None or q[1][2] < steep or q[0][2] < low:
            continue
        rad = (size[0] + (size[1] - size[0]) * r.random() ** 1.6) * min(1.0, 0.45 + 2.2 * (k - bare)) * min(1.0, 0.4 + q[1][2])
        C.append(q[0] + A((0, 0, 1)) * (rad * 0.35 + fluff)), R.append(rad)
    return A(C).reshape(-1, 3), A(R)


def crumbs(skin, spots, seed=0, size=(0.003, 0.009), fluff=0.010):
    """Crumbs that cling to a face: spots = ((x, z, spread x, spread z, how many), ...), seen from the front. The eyes stay free."""
    r = np.random.default_rng(400 + seed)
    C, R = [], []
    for x, z, sx, sz, n in spots:
        for _ in range(n):
            u, w = x + r.normal(0, sx), z + r.normal(0, sz)
            q, rad = skin.front(u, w), size[0] + (size[1] - size[0]) * r.random() ** 2.2
            if q is not None and q[1][1] < -0.12 and clear_of_eyes(q[0], rad * 1.4, 1.10):
                for _ in range(int(r.integers(1, 4))):
                    C.append(q[0] + q[1] * (rad * 0.4 + fluff) + r.normal(0, rad * 0.5, 3)), R.append(rad * r.uniform(0.6, 1.0))
    return A(C).reshape(-1, 3), A(R)


def face_snow(skin, seed=3):
    """What a hat drops on a face: {piece: (centres, radii)}. One lopsided cap from the hat down to the brow, in three pieces that touch, with a tongue between the eyes; a dab on the nose;
    crumbs on the cheeks. The eyes and the ears stay free."""
    r = np.random.default_rng(seed)
    out = {k: ([], []) for k in ("cap_l", "cap_m", "cap_r", "nose", "cheek_l", "cheek_r")}
    step = 0.0135
    n1 = lambda x, k, s: float(noise3(A([[x * k + 50, 0.5, 0.5]]), s)[0]) - 0.5
    fur = dict(cap=0.007, nose=0.003, cheek=0.013)                                 # snow lies on the tips of 03's coat, not on the skin under it
    part = lambda u, w: "cap_l" if u < -0.075 + 0.02 * math.sin(40 * w) else "cap_r" if u > 0.080 + 0.02 * math.sin(37 * w) else "cap_m"
    low = lambda x: 1.062 + 0.075 * n1(x, 13, 1) + 0.030 * n1(x, 37, 2) - 0.060 * math.exp(-((x + 0.008) / 0.036) ** 2) - 0.10 * max(0, abs(x) - 0.15)
    top = lambda x: 1.205 + 0.110 * n1(x, 9, 3) + 0.040 * n1(x, 30, 4) - 0.95 * max(0, abs(x - 0.02) - 0.115)
    for x in np.arange(-0.24, 0.271, step):
        for z in np.arange(0.95, 1.29, step):
            u, w = x + r.normal(0, step * 0.35), z + r.normal(0, step * 0.35)
            e = min(w - low(u), top(u) - w, 0.250 - u + 0.05 * n1(w, 22, 6), u + 0.205 + 0.05 * n1(w, 22, 7))
            if e < 0:
                continue
            q = skin.front(u, w)
            if q is None or q[1][1] > -0.15:
                continue
            if e < 0.012 and r.random() < 0.5:                                     # the edge crumbles
                continue
            t = min(1.0, e / 0.050)
            T = (0.006 + 0.034 * t * (2 - t)) * (0.55 + 1.0 * float(noise3(A([[u * 14 + 9, w * 14, 0.3]]), 5)[0]))
            rad = T * r.uniform(0.60, 1.05)
            p = q[0] + q[1] * (T * r.uniform(0.2, 0.7) + fur["cap"])
            if clear_of_eyes(p, rad * 1.2):
                k = part(u, w)
                out[k][0].append(p), out[k][1].append(rad)
        for _ in range(2):                                                          # loose crumbs under the edge
            w = low(x) - r.uniform(0.008, 0.040)
            q, rad = skin.front(x, w), 0.003 + 0.007 * r.random() ** 2
            if q is not None and r.random() < 0.5 and clear_of_eyes(q[0], rad, 1.02):
                k = part(x, w)
                out[k][0].append(q[0] + q[1] * (rad * 0.4 + fur["cap"])), out[k][1].append(rad)
    # the dab on the nose: a small heap on its bridge, the pink tip looks out under it
    for _ in range(34):
        a, s = r.uniform(0, 2 * math.pi), math.sqrt(r.random())
        q = skin.front(0.040 * s * math.cos(a), 0.900 + 0.030 * s * math.sin(a))
        if q is not None:
            rad = 0.019 * (1 - 0.6 * s) * r.uniform(0.8, 1.2) + 0.002
            out["nose"][0].append(q[0] + q[1] * (rad * 0.8 + fur["nose"]) + A((0, 0, 0.007 * (1 - s)))), out["nose"][1].append(rad)
    for side, k in ((-1, "cheek_l"), (1, "cheek_r")):
        for _ in range(17):
            u, w = side * r.uniform(0.09, 0.225), 0.790 + r.normal(0, 0.022) + r.uniform(-0.01, 0.02)
            q, rad = skin.front(u, w), 0.004 + 0.017 * r.random() ** 2.4
            if q is not None and clear_of_eyes(q[0], rad * 1.6, 1.16):
                for _ in range(int(r.integers(2, 5))):
                    out[k][0].append(q[0] + q[1] * (rad * 0.35 + fur["cheek"]) + r.normal(0, rad * 0.45, 3)), out[k][1].append(rad * r.uniform(0.55, 0.9))
    return {k: (A(c), A(q)) for k, (c, q) in out.items() if len(c)}
