"""Hollows and finds in the cut faces, for any wedge made with lib/wedge.build_wedge.
F = Face(cc, "in" | "out" | "rim", rows)            rows = the face_rows of build_wedge
k, d = F.pocket(u, z, hw, hh, deep, coll, seed=1, shape="cave" | "vault" | "slab", floor=.55)     opens the face at u (metres along the face: r, or arc on the rim), height z
    the sawn surface is cut out and replaced by a fine patch that dives into the rock; k = a3kit.Kit in the frame of the pocket:
    x = to the right for someone who looks at the face, y = into the rock (0 = plane of the cut), z = up, 0 = floor of the hollow
F.kit(u, z) = the same frame without a hollow (flat relief finds: fossils, pipes, roots). F.top(u) = height of the ground above. F.z(u, depth) = height at a depth.
Everything stays behind the plane of the cut."""
import math, numpy as np, bpy
import wscommon as ws, wedge
from a3geo import fbm, smooth
import a3kit as K
H = math.radians(22.5)


class Face:
    def __init__(s, cc, side, rows):
        s.cc, s.side, s.rows = cc, side, rows; s.ob = bpy.data.objects[f"{cc}_" + (side if side == "rim" else "face_" + side)]; me = s.ob.data; n = len(me.vertices); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); s.co = co.reshape(-1, rows, 3).astype(float)
        d = np.empty(n, np.float32); me.attributes["depth"].data.foreach_get("value", d); s.d = d.reshape(-1, rows).astype(float); s.U = np.arctan2(s.co[:, 0, 0], s.co[:, 0, 1]) * ws.R if side == "rim" else np.hypot(s.co[:, 0, 0], s.co[:, 0, 1]); s.gone = np.zeros((len(s.U) - 1, rows - 1), bool); s.n = 0; s.done = []; s.extra = {}
    def top(s, u): return float(np.interp(u, s.U, s.co[:, 0, 2]))
    def z(s, u, depth): return s.top(u) - depth
    def frame(s, u):
        """origin on the plane of the cut at height 0, angle of local x (right hand side of the viewer)"""
        if s.side == "rim": a = u / ws.R; return (ws.R * math.sin(a), ws.R * math.cos(a)), math.atan2(math.sin(a), -math.cos(a))
        if s.side == "in": return (-u * math.sin(H), u * math.cos(H)), math.atan2(-math.cos(H), math.sin(H))
        return (u * math.sin(H), u * math.cos(H)), math.atan2(math.cos(H), math.sin(H))
    def back(s, u, z, hw=2.0, hh=2.0):
        """how far the rough rock surface lies behind the plane of the cut around (u, z)"""
        i0, i1 = np.searchsorted(s.U, (u - hw, u + hw)); i0 = max(i0 - 1, 0); q = s.co[i0:i1 + 1]; (x, y), an = s.frame(u); m = np.abs(q[..., 2] - z - hh / 2) < hh / 2 + 1.5; ofs = np.hypot(q[..., 0], q[..., 1]); d = (ws.R - ofs) if s.side == "rim" else -(q[..., 0] - x) * math.sin(an) + (q[..., 1] - y) * math.cos(an)
        return float(d[m].mean()) if m.any() else 0.0
    def kit(s, u, z, hw=2.0, hh=2.0): (x, y), an = s.frame(u); b = s.back(u, z, hw, hh); return K.Kit().at((x - math.sin(an) * b, y + math.cos(an) * b, z), an)
    def sgn(s): return 1 if s.side == "out" else -1                                      # does u grow to the viewer's right?
    def pocket(s, u, z, hw, hh, deep, coll, seed=1, shape="cave", floor=.55, sub=None, rough=1.0, mat=None, line=None, cracks=5, m=1.25, twin=True):
        """hollow of half width hw and height hh; z = floor level. line=(material, thickness) = walls lined with concrete or brick, cut through. cracks = fissures that run out of a cave; m = room round it, 1.25 or 1.05 for a shape that stays inside hw, hh"""
        zc = z + hh * .5; i0, i1 = np.searchsorted(s.U, (u - hw * m - 1, u + hw * m + 1)); i0 = max(i0 - 1, 0); i1 = min(i1, len(s.U) - 1); zz = s.co[(i0 + i1) // 2, :, 2]; j0 = int(np.searchsorted(-zz, -(z + hh * (m - .03) + .8))) - 1; j1 = int(np.searchsorted(-zz, -(z - hh * (m - 1.03) - .8))); j0 = max(j0, 0); j1 = min(j1, s.rows - 1)
        if s.gone[i0:i1, j0:j1].any(): raise ValueError(f"pocket at {u:.0f} {z:.0f} overlaps another one")
        s.gone[i0:i1, j0:j1] = True; st = float(np.clip(min(hw, hh) / 30, .10, .34)) if sub is None else sub; nu = int(np.clip((s.U[i1] - s.U[i0]) / st, 12, 900)); nv = int(np.clip((zz[j0] - zz[j1]) / st, 12, 420))
        a, b = np.meshgrid(np.linspace(0, i1 - i0, nu + 1), np.linspace(0, j1 - j0, nv + 1), indexing="ij"); ia, ib = np.minimum(a.astype(int), i1 - i0 - 1), np.minimum(b.astype(int), j1 - j0 - 1); fa, fb = a - ia, b - ib
        def bil(q): q = q[i0:i1 + 1, j0:j1 + 1]; w = lambda t: t[..., None] if q.ndim == 3 else t; return q[ia, ib] * w((1 - fa) * (1 - fb)) + q[ia + 1, ib] * w(fa * (1 - fb)) + q[ia, ib + 1] * w((1 - fa) * fb) + q[ia + 1, ib + 1] * w(fa * fb)
        P, dp = bil(s.co), bil(s.d); (ox, oy), an = s.frame(u); X = (P[..., 0] - ox) * math.cos(an) + (P[..., 1] - oy) * math.sin(an); Z = P[..., 2] - z; n1 = fbm(X / 2.6 + seed * 7, P[..., 2] / 2.6, 5, seed); n2 = fbm(X / .8 + seed * 3, P[..., 2] / .8, 4, seed + 1); m_ = min(hw, hh)
        e = .16 * rough * n1 + .05 * rough * n2; zn = Z / hh
        if callable(shape): q = shape(X, Z) + e * .5
        elif shape == "vault": q = np.where(zn < .5, np.maximum(np.abs(X) / hw, -zn * 2 + .02 + 1), np.hypot(X / hw, (zn - .5) * 2)) + e * .4
        elif shape == "slab": q = np.maximum(np.abs(X) / hw, np.abs(zn - .5) * 2) + e * .5
        else:
            q = np.maximum(np.hypot(X / hw, (zn - floor * .5) / np.where(zn > floor * .5, 1 - floor * .5, floor * .5 + .04)), (.0 - zn) * 14 + 1 - .02) + e                                         # rounded roof, flat floor
            g_ = np.random.default_rng(seed + 77); zq = (zn - .5) * 2; rr, th = np.hypot(X / hw, zq), np.arctan2(zq, X / hw)
            for i in range(cracks): a0, w0, l0 = g_.uniform(-.25, math.pi + .25), g_.uniform(.25, .75), g_.uniform(.10, .21); s_ = np.clip((rr - .9) / (l0 + .1), 0, 1); dd = np.abs((th - a0 - .10 * np.sin(rr * 23 + i) - .25 * (rr - 1) * (1 if i % 2 else -1) + math.pi) % (2 * math.pi) - math.pi) * rr * m_ - w0 * (1 - s_) + np.where((rr < .9) | (s_ >= 1), 9, 0); q = np.minimum(q, 1 + dd / m_ + .5 * e)
        sc = 1.25 if callable(shape) else m_; e_ = (q - 1) * sc                               # metres outside the outline
        for lv in ((0.0,) if line is None else (0.0, line[1])):                              # pull the nearest grid points onto the outline, so that it is a clean curve and no staircase
            f = (q - 1) * sc - lv; fi, fj = np.gradient(f); Xi, Xj = np.gradient(X); Zi, Zj = np.gradient(Z); de = Xi * Zj - Xj * Zi; de = np.where(np.abs(de) < 1e-9, 1e-9, de); gx, gz = (fi * Zj - fj * Zi) / de, (fj * Xi - fi * Xj) / de; g2 = np.maximum(gx * gx + gz * gz, .05); mv = -f / g2; sx, sz = mv * gx, mv * gz; ok = np.hypot(sx, sz) < st * .62; ok[[0, -1]] = False; ok[:, [0, -1]] = False
            P[..., 0] += np.where(ok, sx * math.cos(an), 0); P[..., 1] += np.where(ok, sx * math.sin(an), 0); P[..., 2] += np.where(ok, sz, 0); q = np.where(ok, 1 + lv / sc, q)
        X = (P[..., 0] - ox) * math.cos(an) + (P[..., 1] - oy) * math.sin(an); Z = P[..., 2] - z; e_ = (q - 1) * sc
        if line is not None:                                                                 # the cut edge of the lining: a flat band just proud of the rock
            of = (ws.R - np.hypot(P[..., 0], P[..., 1])) if s.side == "rim" else -(P[..., 0] - ox) * math.sin(an) + (P[..., 1] - oy) * math.cos(an); bd = (e_ > -1e-6) & (e_ < line[1] + 1e-6); sh = np.where(bd, max(s.back(u, z, hw, hh) - .16, .06) - of, 0); P[..., 0] -= math.sin(an) * sh; P[..., 1] += math.cos(an) * sh
        t = np.clip(-e_ / (.55 if line is None else .10), 0, 1); dp_ = deep(X, Z) if callable(deep) else deep; led = np.round(2.2 * fbm(X / 3.4 + seed, P[..., 2] / 1.5, 3, seed + 4)) * .30; D = dp_ * (1 - (1 - t)**3) * (1 + .10 * n1 * rough) + (.22 * n2 + led) * (rough if line is None else 0) * np.clip(t * 1.5 - .5, 0, 1)          # how far in: a broken edge half a metre wide, then a rough wall with small ledges
        D = np.maximum(D, 0); D[[0, -1]] = 0; D[:, [0, -1]] = 0; dr = np.array([-math.sin(an), math.cos(an)]); P[..., 0] += dr[0] * D; P[..., 1] += dr[1] * D
        fl = (shape in ("cave", "vault")) & (t > .0); P[..., 2] = np.where(fl & (Z < .06 * hh), np.minimum(P[..., 2] + 0, z + .05 * n2 * rough) * 1.0, P[..., 2]); s.n += 1; name = f"{s.cc}_pocket_{s.side}_{s.n}"
        uv = np.stack([bil(np.repeat(s.U[:, None], s.rows, 1)), P[..., 2]], -1).reshape(-1, 2); me = wedge._mesh(name, P.reshape(-1, 3), wedge._quads(nu + 1, nv + 1, s.side != "out"), coll, s.ob.data.materials[0], uv, {"depth": dp, "cave": np.clip(D / 4.0, 0, 1), **{k_: bil(v_) for k_, v_ in s.extra.items()}}); s.done.append((u, z, hw, hh))
        if line is not None: me.data.materials.append(line[0]); q_ = wedge._quads(nu + 1, nv + 1, s.side != "out"); v_ = e_.ravel()[q_]; me.data.polygons.foreach_set("material_index", ((v_.max(1) < line[1] + 1e-4)).astype(np.int32))
        elif mat: me.data.materials.append(mat); q_ = wedge._quads(nu + 1, nv + 1, s.side != "out"); me.data.polygons.foreach_set("material_index", (t.ravel()[q_].max(1) > .01).astype(np.int32))
        if twin: s.twin(P, D, dr, dp, uv, nu, nv, e_, line, mat, t, name, {k_: bil(v_) for k_, v_ in s.extra.items()})
        return s.kit(u, z, hw, hh), deep
    def twin(s, P, D, dr, dp, uv, nu, nv, e_, line, mat, t, name, extra={}):
        """the same hollow with few points, in <cc>_MAIN: it closes the sawn square while CUT is not loaded. It leaves the border at once and then lies 0.4 m behind the full one, so the full one hides it."""
        c = bpy.data.collections.get(f"{s.cc}_MAIN")
        if c is None: return
        k = max(1, int(math.ceil(math.sqrt(nu * nv / 1000)))); i, j = np.unique(np.r_[np.arange(0, nu + 1, k), nu]), np.unique(np.r_[np.arange(0, nv + 1, k), nv]); ix = np.ix_(i, j); Q = P[ix].copy(); b = np.full(Q.shape[:2], .4); b[[0, -1]] = 0; b[:, [0, -1]] = 0; b = b + D[ix] * .04; Q[..., 0] += dr[0] * b; Q[..., 1] += dr[1] * b; q = wedge._quads(len(i), len(j), s.side != "out")
        me = wedge._mesh(name.replace("_pocket_", "_hollow_"), Q.reshape(-1, 3), q, c, s.ob.data.materials[0], uv.reshape(nu + 1, nv + 1, 2)[ix].reshape(-1, 2), {"depth": dp[ix], "cave": np.clip(D[ix] / 4.0, 0, 1), **{k_: v_[ix] for k_, v_ in extra.items()}}); m2 = line[0] if line is not None else mat
        if m2: me.data.materials.append(m2); v = (e_ if line is not None else -t)[ix].ravel()[q]; me.data.polygons.foreach_set("material_index", ((v.max(1) < line[1] + 1e-4) if line is not None else (v.min(1) < -.01)).astype(np.int32))
    def strata(s, beds, soft, folds=(), faults=(), bodies=(), calm=(), seed=1, start=12.0, amp=1.0, flows=False):
        """beds that fold, thin out, end and are cut off by faults. Point attributes for the shader: lay = height in the pile (metres), plu = metres inside a body of once molten rock, flt = metres to the next fault. Soft beds stand back.
        beds = [(height in the pile where the bed begins, kind)], soft = {kind: metres it stands back}, folds = (amplitude, wavelength, phase, deepest at z), faults = (u at z=0, lean, offset, z0, z1), bodies = (u, z, ru, rz), calm = rectangles (u, z, hw, hh) without steps, for finds that lie on the wall. flows=True: a pile of lava flows of 3 to 28 m each instead of beds; attribute flow = number of the flow, whole in its middle"""
        u, z = np.repeat(s.U[:, None], s.rows, 1), s.co[..., 2]; S = z + 15 * fbm(u / 175, z / 120, 4, seed) + 19 * fbm(u / 130 + 7, z / 33, 3, seed + 1) + 3.2 * fbm(u / 19, z / 26, 3, seed + 2); fl = np.full(u.shape, 30.0)
        for a, l, p, zd in folds: q = 2 * math.pi * (u / l + p + z / (l * 3.2)); S = S + a * (np.sin(q) + .28 * np.sin(2 * q + .9)) * (.30 + .70 * smooth(-20, zd, z)) * (.75 + .5 * fbm(u / 260, z / 260, 2, seed + 5))
        for u0, ln, of, z0, z1 in faults:
            d = (u - u0 - ln * -z - 7 * fbm(z / 60, 0 * z + u0, 3, seed + 6)) / math.hypot(1, ln); k = smooth(z0 - 25, z0, z) * smooth(z1 + 12, z1, z); S = S + of * k * (d > 0); d = np.where(k > .05, d, 30); fl = np.where(np.abs(d) < np.abs(fl), d, fl)
        pl = np.full(u.shape, -40.0)
        for u0, z0, ru, rz in bodies: r = np.hypot((u - u0) / ru, (z - z0) / rz); q = np.maximum((1 - r) * min(ru, rz), np.where(z < z0, .30 * ru - np.abs(u - u0 + 26 * fbm(z / 70, 0 * z + u0, 3, seed + 12)), -99)); pl = np.maximum(pl, q + .62 * min(ru, rz) * fbm(u / 52 + u0, z / 38, 5, seed + 7) + 7 * fbm(u / 11, z / 11, 3, seed + 8))          # a body with a stem below it
        if flows:
            g = np.random.default_rng(seed + 50); th = 3.0 + 25 * g.random(90)**2.6; hb = 70 - np.r_[0, np.cumsum(th)]; ix = np.interp(-S, -hb, np.arange(len(hb)) - .5); h = g.random(140)[np.clip(np.floor(ix + .5).astype(int), 0, 139)]; t = ix + .5 - np.floor(ix + .5); s.extra["flow"] = ix
            D = np.where(h < .58, h * 1.2, np.where(h < .84, 1.4 + 4 * (h - .58), 3.2 + 6 * (h - .84))) + 1.0 * np.clip((.20 - t) / .06, 0, 1) * (h < .84); beds = [(-9999, 0)]; soft = {}
        hb = np.array([b[0] for b in beds], float); kd = np.array([b[1] for b in beds]); i = np.clip(np.searchsorted(hb, S, side="right") - 1, 0, len(kd) - 1); D = D if flows else np.array([soft.get(k, 0.0) for k in range(64)])[kd[i]]; D = D + 1.0 * np.clip(fbm(u / 70, S / 2.6, 3, seed + 9) * 2, 0, 1) + .9 * np.clip(fbm(u / 26, S / 5.5, 3, seed + 10) * 2, 0, 1)
        D = np.where(pl > 0, .35 + .8 * np.clip(fbm(u / 9, z / 9, 4, seed + 11), 0, 1), D) + 1.5 * np.clip(1 - np.abs(fl) / 2.2, 0, 1); D = D * amp * smooth(start, start + 9, s.d)
        for u0, z0, hw, hh in calm: k = smooth(1.0, 1.25, np.maximum(np.abs(u - u0) / hw, np.abs(z - z0) / hh)); D = D * k + .8 * (1 - k)
        s.extra.update(lay=S, plu=pl, flt=fl); [s.ob.data.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", v.astype(np.float32).ravel()) for k, v in s.extra.items()]; s.push(D)
    def push(s, D):
        """move the wall into the rock by D metres"""
        u = np.repeat(s.U[:, None], s.rows, 1)
        if s.side == "rim": D = D * np.clip((np.abs(s.U).max() - np.abs(u)) / 8, 0, 1); a = u / ws.R; dx, dy = -np.sin(a), -np.cos(a)
        else: an = s.frame(100.0)[1]; dx, dy = -math.sin(an), math.cos(an); D = D * np.clip((ws.R - u) / 8, 0, 1) * np.clip((u - ws.R_IN) / 8, 0, 1)
        s.co[..., 0] += dx * D; s.co[..., 1] += dy * D; s.ob.data.vertices.foreach_set("co", s.co.astype(np.float32).ravel()); s.ob.data.update()
    def carve(s, amp=1.8, cell=(13.0, 7.5), step=9.5, seed=1, start=5.0):
        """real relief on the sawn wall before anything is cut into it: joint blocks that have dropped out, ledges along the sheet joints. Only inwards."""
        u, z, t = np.repeat(s.U[:, None], s.rows, 1), s.co[..., 2], s.d; w = lambda k, a: a * fbm(u / k, z / k, 4, seed + int(k)); D = 0
        for f, a in ((1.0, .62), (.45, .30)):
            X, Y = (u + w(23, 7)) / (cell[0] * f), (z + w(19, 5)) / (cell[1] * f); i, j = np.floor(X), np.floor(Y); best = np.full(u.shape, 9.0); sec = best.copy(); val = np.zeros(u.shape); h = lambda a_, b_, c_: np.modf(np.abs(np.sin(a_ * 127.1 + b_ * 311.7 + c_ * 74.7 + seed * 13.3) * 43758.5453))[0]
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1): a_, b_ = i + di, j + dj; d = np.maximum(np.abs(a_ + .5 + .62 * (h(a_, b_, 1) - .5) - X), np.abs(b_ + .5 + .62 * (h(a_, b_, 2) - .5) - Y)); n_ = d < best; sec = np.where(n_, best, np.minimum(sec, d)); val = np.where(n_, h(a_, b_, 3), val); best = np.where(n_, d, best)
            D = D + amp * a * np.clip((val - .48) / .52, 0, 1) * np.clip((sec - best) / .10, 0, 1)
        q = np.modf((t + 11 * fbm(u / 25, z / 25, 5, seed + 3) + 400) / step)[0]; D = D + amp * .30 * np.clip(1 - q * 3.0, 0, 1) * np.clip(fbm(u / 31, z / 31, 3, seed + 4) * 3 + .3, 0, 1); D = D * smooth(start, start + 7, t); s.push(D)
    def close(s):
        """take the sawn squares behind the patches out of the face"""
        if not s.gone.any(): return
        import bmesh
        bm = bmesh.new(); bm.from_mesh(s.ob.data); bm.faces.ensure_lookup_table(); nr = s.rows; dead = []
        for f in bm.faces:
            i = min(v.index for v in f.verts); a, b = divmod(i, nr)
            if a < s.gone.shape[0] and b < nr - 1 and s.gone[a, b]: dead.append(f)
        bmesh.ops.delete(bm, geom=dead, context="FACES_ONLY"); bm.to_mesh(s.ob.data); bm.free(); s.ob.data.update()


def clamp(ob):
    """no point of a find may stand in front of the plane of the cut"""
    me = ob.data; n = len(me.vertices); q = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", q); q = q.reshape(-1, 3); mw = np.array(ob.matrix_world); w = q @ mw[:3, :3].T + mw[:3, 3]; c, s = math.cos(H), math.sin(H); hit = 0
    for nx, ny in ((-c, -s), (c, -s)): d = w[:, 0] * nx + w[:, 1] * ny + .01; k = d > 0; hit += int(k.sum()); w[k, 0] -= nx * d[k]; w[k, 1] -= ny * d[k]
    r = np.hypot(w[:, 0], w[:, 1]); k = r > ws.R - .01; hit += int(k.sum()); w[k, :2] *= ((ws.R - .01) / r[k])[:, None]
    if hit and not me.library: me.vertices.foreach_set("co", ((w - mw[:3, 3]) @ np.linalg.inv(mw[:3, :3]).T).astype(np.float32).ravel()); me.update()
    return hit


def light_finds(cc, cut, far, per=1700, skip=()):
    """what lies in the hollows, thinned out to a few hundred triangles each, for <cc>_FAR: seen from 150 m to 3 km"""
    dg = bpy.context.evaluated_depsgraph_get(); n = tot = 0
    for o in [q for q in cut.objects if q.type == "MESH" and q.name.startswith(f"{cc}_find_") and not q.modifiers and not any(k in q.name for k in skip)]:
        t = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if t <= per: far.objects.link(o) if o.name not in far.objects else None; tot += t; n += 1; continue
        m = o.modifiers.new("thin", "DECIMATE"); m.ratio = per / t; dg.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o.modifiers.remove(m); me.name = o.name + "_far"; e = bpy.data.objects.new(me.name, me); e.matrix_world = o.matrix_world; far.objects.link(e); tot += len(me.polygons); n += 1
    hit = sum(clamp(o) for o in {*cut.objects, *far.objects} if o.type == "MESH" and o.name.startswith(f"{cc}_find_") and not o.modifiers and len(o.data.polygons)); print(f"[{cc}] light finds {n}, about {tot} triangles, {hit} points pulled back behind the cut", flush=True)


def flat(shape):
    """the same outline with a level floor at z = 0"""
    return lambda X, Z: np.maximum(shape(X, Z), 1 - Z * .8)


def holes(*parts):
    """shape for pocket(): ("o", x, z, rx, rz) chambers ("b", x0, x1, z0, z1) rooms and ("l", x0, z0, x1, z1, r) tunnels, in the frame of the pocket"""
    def q(X, Z):
        d = np.full(np.shape(X), 9.0)
        for p in parts:
            if p[0] == "o": _, x, z, a, b = p; d = np.minimum(d, (np.hypot((X - x) / a, (Z - z) / b) - 1) * min(a, b))
            elif p[0] == "b": _, x0, x1, z0, z1 = p; d = np.minimum(d, np.maximum(np.maximum(x0 - X, X - x1), np.maximum(z0 - Z, Z - z1)))
            else: _, x0, z0, x1, z1, r = p; e = np.array((x1 - x0, z1 - z0)); t = np.clip(((X - x0) * e[0] + (Z - z0) * e[1]) / max(e @ e, 1e-6), 0, 1); d = np.minimum(d, np.hypot(X - x0 - t * e[0], Z - z0 - t * e[1]) - r)
        return 1 + d * .8
    return q
