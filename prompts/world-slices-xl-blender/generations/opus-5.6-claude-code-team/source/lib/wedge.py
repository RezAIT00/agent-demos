"""Builds a country's slab: terrain, both cut faces, rim face, underside. numpy only, about 5 s at the default grid.
Owner: orchestrator. Import it, don't edit it.

  parts = build_wedge("jp", height, r=axis(60, 1200, 1.5), u=axis(-1, 1, 1/420), coll=cols["MAIN"], attrs={...})

height(x, y) -> z, vectorised numpy, wedge-local metres. attrs: name -> f(x, y, z) stored per terrain vertex.
Surfaces at the two radial edges must stay within z = -5..+10 unless a river, sea or canyon meets the cut.
hole_in / hole_out(r, z) -> bool mask cuts openings into the entry / exit face; build the chamber behind it.
"""
import math
import numpy as np
import bpy
from wscommon import R, R_IN, HALF


def _hash(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def noise(x, y, seed=0):
    x, y = np.asarray(x, float), np.asarray(y, float)
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - ix, y - iy
    ux, uy = fx**3 * (fx * (fx * 6 - 15) + 10), fy**3 * (fy * (fy * 6 - 15) + 10)
    def g(i, j):
        a = _hash(ix + i, iy + j, seed) * 2 * np.pi
        return np.cos(a) * (fx - i) + np.sin(a) * (fy - j)
    a, b, c, d = g(0, 0), g(1, 0), g(0, 1), g(1, 1)
    return 1.5 * ((a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy)


def fbm(x, y, octaves=6, seed=0, lac=2.03, gain=0.5, ridged=False):
    s, amp, tot = 0.0, 1.0, 0.0
    for i in range(octaves):
        n = noise(x, y, seed + i * 17)
        s = s + amp * ((1 - 2 * np.abs(n)) if ridged else n)
        tot += amp
        amp *= gain
        x, y = x * lac + 13.7, y * lac - 7.3
    return s / tot


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def axis(a, b, step, dense=None):
    """Grid axis from a to b. dense=[(lo, hi, step), ...] refines the hero corridor."""
    pts = [np.linspace(a, b, int(round((b - a) / step)) + 1)]
    for lo, hi, st in dense or []:
        pts.append(np.arange(lo, hi, st))
    p = np.unique(np.round(np.concatenate(pts), 6))
    return p


def depth(r):
    """How far the slab reaches down at radius r. Shared, so closed wedges line up into one floating island."""
    return np.interp(r, [60, 300, 600, 900, 1100, 1200], [440, 425, 350, 240, 165, 120]) + 16 * fbm(np.asarray(r) / 70, np.asarray(r) * 0 + 3.3, 5, 99)


def _mesh(name, co, quads, coll, mat, uv=None, attrs=None, smooth_shade=True):
    me = bpy.data.meshes.new(name)
    co, quads = np.asarray(co, np.float32), np.asarray(quads, np.int32)
    me.vertices.add(len(co))
    me.vertices.foreach_set("co", co.ravel())
    me.loops.add(quads.size)
    me.loops.foreach_set("vertex_index", quads.ravel())
    me.polygons.add(len(quads))
    me.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4, dtype=np.int32))
    me.polygons.foreach_set("use_smooth", np.full(len(quads), smooth_shade))
    if uv is not None:
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(uv, np.float32)[quads.ravel()].ravel())
    for n, v in (attrs or {}).items():
        me.attributes.new(n, "FLOAT", "POINT").data.foreach_set("value", np.asarray(v, np.float32).ravel())
    me.update(calc_edges=True)
    me.validate()
    ob = bpy.data.objects.new(name, me)
    me.materials.append(mat or _stub())
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def _stub():
    m = bpy.data.materials.get("WS_STUB")
    if not m:
        m = bpy.data.materials.new("WS_STUB")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.32, .27, .21, 1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .95
    return m


def _quads(nr, nc, flip=False):
    i = np.arange((nr - 1) * nc).reshape(nr - 1, nc)[:, :-1].ravel()
    q = np.stack([i, i + 1, i + nc + 1, i + nc], 1)
    return q[:, ::-1] if flip else q


def build_wedge(cc, height, r=None, u=None, coll=None, attrs=None, mats=None, seed=0,
                hole_in=None, hole_out=None, face_rows=120, face_amp=1.2):
    r = axis(R_IN, R, 1.5) if r is None else r
    u = axis(-1, 1, 1 / 420) if u is None else u
    mats = mats or {}
    rr, uu = np.meshgrid(r, u, indexing="ij")
    a = uu * HALF
    x, y = rr * np.sin(a), rr * np.cos(a)
    z = np.asarray(height(x, y), float)
    co = np.stack([x, y, z], -1).reshape(-1, 3)
    at = {n: f(x, y, z) for n, f in (attrs or {}).items()}
    parts = {"terrain": _mesh(cc + "_terrain", co, _quads(len(r), len(u), True), coll, mats.get("terrain"),
                              co[:, :2], at)}
    # radial cut faces: UV = (metres along the face, z); attribute "depth" = metres below the surface
    s = np.linspace(0, 1, face_rows) ** 1.6
    bot = depth(r)
    for side, sg, col, hole in (("face_in", -1, 0, hole_in), ("face_out", 1, -1, hole_out)):
        top = z[:, col]
        t = s[None, :] * (top + bot + 2)[:, None]
        fz = top[:, None] - t
        fr = np.repeat(r[:, None], face_rows, 1)
        cut = -face_amp * (0.5 + 0.5 * fbm(fr / 9, fz / 5, 6, seed + 5 + col)) * np.clip(t / 3, 0, 1)
        n = np.array([sg * math.cos(HALF), -math.sin(HALF)])
        fx = fr * sg * math.sin(HALF) + n[0] * cut
        fy = fr * math.cos(HALF) + n[1] * cut
        q = _quads(len(r), face_rows, sg < 0)
        if hole is not None:
            q = q[~hole(fr.ravel()[q].mean(1), fz.ravel()[q].mean(1))]
        parts[side] = _mesh(f"{cc}_{side}", np.stack([fx, fy, fz], -1).reshape(-1, 3), q, coll, mats.get(side),
                            np.stack([fr, fz], -1).reshape(-1, 2), {"depth": t})
    # curved rim
    top = z[-1]
    t = s[None, :] * (top + bot[-1] + 2)[:, None]
    fz = top[:, None] - t
    arc = np.repeat((u * HALF * R)[:, None], face_rows, 1)
    rad = R - 5 * (0.5 + 0.5 * fbm(arc / 30, fz / 14, 6, seed + 9)) * np.clip(t / 5, 0, 1) * np.clip((1 - np.abs(u)) * 25, 0, 1)[:, None]
    ang = np.repeat((u * HALF)[:, None], face_rows, 1)
    parts["rim"] = _mesh(cc + "_rim", np.stack([rad * np.sin(ang), rad * np.cos(ang), fz], -1).reshape(-1, 3),
                         _quads(len(u), face_rows, True), coll, mats.get("rim"), np.stack([arc, fz], -1).reshape(-1, 2), {"depth": t})
    # underside, torn rock. Material WS_UNDERSIDE is replaced by the World agent at assembly.
    r2, u2 = np.unique(np.append(r[::3], r[-1])), np.unique(np.append(u[::3], u[-1]))
    rr, uu = np.meshgrid(r2, u2, indexing="ij")
    a = uu * HALF
    x, y = rr * np.sin(a), rr * np.cos(a)
    win = np.clip((1 - np.abs(uu)) * 4, 0, 1) * np.clip((R - rr) / 90, 0, 1)
    dz = depth(rr[:, 0])[:, None] + win * (70 * fbm(x / 160, y / 160, 7, seed + 21, ridged=True) + 45 * (1 - np.abs(uu)))
    m = bpy.data.materials.get("WS_UNDERSIDE") or _stub().copy()
    m.name = "WS_UNDERSIDE"
    parts["underside"] = _mesh(cc + "_underside", np.stack([x, y, -dz], -1).reshape(-1, 3), _quads(len(r2), len(u2)), coll, m,
                               np.stack([x, y], -1).reshape(-1, 2))
    # tip wall facing the core
    t = np.linspace(0, 1, 60)[None, :] * (z[0] + bot[0] + 2)[:, None]
    ang = np.repeat((u * HALF)[:, None], 60, 1)
    parts["tip"] = _mesh(cc + "_tip", np.stack([R_IN * np.sin(ang), R_IN * np.cos(ang), z[0][:, None] - t], -1).reshape(-1, 3),
                         _quads(len(u), 60), coll, m, np.stack([ang * R_IN, -t], -1).reshape(-1, 2), {"depth": t})
    return parts
