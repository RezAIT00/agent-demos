"""Fill kit for is and br: roads with markings, bridges, fences, power lines, ground-cover tiles, steam, moving traffic. Every function makes ONE object unless it says otherwise."""
import math, numpy as np, bpy
from a3geo import *
import a3lib as A, a3land
from a3land import arclen, resample
from wedge import _quads


def road_material(name, kind, cc, dash=(.62, .60, .55), edge=(.62, .60, .55)):
    """attributes s (metres along), w (metres right of the centre), hw (half width), lamp"""
    m, n = A.material(name); co = n("TexCoord").outputs["Object"]; s, w, hw = (n.attr(k).outputs[2] for k in ("s", "w", "hw")); aw = n.m("ABSOLUTE", w)
    if kind == "asphalt":
        c = n.mix(1.0, tex2(n, "asphalt_02", co, 3.2), (.62, .62, .65), "MULTIPLY"); c = n.mix(n.rng(n.noise(co, .30, 5, .65), .40, .70, 0, .5), c, n.mix(1.0, c, (.55, .54, .53), "MULTIPLY"))
        rut = n.m("ABSOLUTE", n.m("SUBTRACT", n.m("ABSOLUTE", n.m("SUBTRACT", aw, n.m("MULTIPLY", hw, .5))), .75)); c = n.mix(n.rng(rut, .45, .05, 0, .35), c, n.mix(1.0, c, (.62, .62, .62), "MULTIPLY"))          # polished wheel tracks
        pt = n.rng(n.noise(co, 2.6, 6, .75), .28, .44); mid = n.m("MULTIPLY", n.rng(aw, .085, .065), n.m("LESS_THAN", n.m("FRACT", n.m("DIVIDE", s, 9.0)), .42)); c = n.mix(n.m("MULTIPLY", mid, pt), c, dash)
        ed = n.m("ABSOLUTE", n.m("SUBTRACT", aw, n.m("SUBTRACT", hw, .38))); c = n.mix(n.m("MULTIPLY", n.rng(ed, .075, .055), pt), c, edge); r, h = .78, lum(n, tex2(n, "asphalt_02", co, 3.2, "disp")); d = .03
    else:
        g = tex2(n, "gravelly_sand", co, 2.4); c = n.mix(1.0, g, (.62, .56, .50) if kind == "dirt" else (.30, .27, .25), "MULTIPLY")
        rut = n.m("ABSOLUTE", n.m("SUBTRACT", aw, .80)); c = n.mix(n.rng(rut, .42, .12, 0, .55), c, n.mix(1.0, c, (.60, .57, .54), "MULTIPLY")); r, h, d = .95, n.m("ADD", lum(n, tex2(n, "gravelly_sand", co, 2.4, "disp")), n.rng(rut, .5, .1, 0, -1.0)), .06
        pd = n.m("MULTIPLY", n.rng(rut, .40, .15), n.rng(n.noise(co, .16, 4, .6), .58, .64)); r = n.mixf(pd, r, .06); c = n.mix(pd, c, n.mix(1.0, c, (.45, .44, .42), "MULTIPLY"))          # puddles in the ruts
    p = n("BsdfPrincipled", Base_Color=c, Roughness=r, Normal=n("Bump", Strength=.8, Distance=d, Height=h).outputs[0]); A.night_glow(n, cc, p, c, n.m("MULTIPLY", n.attr("lamp").outputs[2], 1.3)); A.out(n, p); return m


def side_of(q):
    t = A.nrm(np.gradient(q[:, :2], axis=0)); return np.stack([t[:, 1], -t[:, 0]], 1)


def road_line(L, R_):
    """(k,3) centre line on the finished road"""
    q = L.line(R_, 2.0); return np.c_[q[:, :2], L.roadz(q[:, 0], q[:, 1])]


def roads(cc, L, coll, mat_of, mats, lampf=None, clip=None, dz=0.0, skirt=.5):
    ac = A.Acc(["s", "w", "hw", "lamp"])
    for R_ in L.roads:
        q = road_line(L, R_); nn = side_of(q); s = arclen(q); hw = R_["w"]; ww = np.r_[-hw - .02, np.linspace(-hw, hw, max(3, int(hw * 1.4) + 1)), hw + .02]; P = q[:, None, :2] + nn[:, None] * ww[None, :, None]
        z = np.repeat(q[:, 2:3], len(ww), 1) + dz + .05 - .012 * np.abs(ww)[None]; z[:, [0, -1]] -= skirt; f = _quads(len(q), len(ww), False)
        if clip is not None: k = clip(P[..., 0], P[..., 1]).ravel(); f = f[k[f].all(1)]
        ac.add(np.dstack([P, z]), f, mat_of(R_), smooth=False, s=np.repeat(s, len(ww)), w=np.tile(ww, len(q)), hw=hw, lamp=0 if lampf is None else lampf(P[..., 0], P[..., 1]).ravel())
    return ac.build(cc + "_roads", mats, coll)


def bridges(cc, L, coll, mats, wet, rail=1.0, steel=False):
    """a deck with girders, piers and rails wherever a road crosses water; wet(x, y) True over water. Returns the spans"""
    ac = A.Acc(["rnd", "u"]); out = []
    for R_ in L.roads:
        q = road_line(L, R_); w = wet(q[:, 0], q[:, 1]); w = np.convolve(w, np.ones(5), "same") > 0; e = np.flatnonzero(np.diff(np.r_[0, w.astype(int), 0])); hw = R_["w"]
        for a, b in zip(e[::2], e[1::2]):
            a, b = max(a - 1, 0), min(b + 1, len(q) - 1); out.append((R_["n"], q[a], q[b]))
            for i in range(a, b):
                p0, p1 = q[i], q[i + 1]; c = (p0 + p1) / 2; d = p1 - p0; an = math.atan2(d[1], d[0]); ln = np.hypot(*d[:2]) + .06
                def bx(off, zc, sx, sy, sz, m): v, f = A.box((c[0] - math.sin(an) * off, c[1] + math.cos(an) * off, c[2] + zc), (sx, sy, sz), an); ac.add(v, f, m, smooth=False, rnd=.5, u=v[:, 0])
                bx(0, -.35, ln, hw * 2 + .7, .55, 0)
                for sd in (-1, 1):
                    bx(sd * (hw * .6), -1.0, ln, .35, .9, 1); bx(sd * (hw + .22), rail, ln, .10, .10, 1); bx(sd * (hw + .22), rail * .55, ln, .06, .07, 1); bx(sd * (hw + .22), rail * .5, .10, .10, rail, 1)
                    if steel: bx(sd * (hw + .25), 3.4, ln, .22, .26, 1); bx(sd * (hw + .25), 1.8, .16, .16, 3.4, 1)
                if (i - a) % 6 == 3:
                    for sd in (-1, 1): bx(sd * hw * .6, -5.4, .8, .8, 8.6, 0)
    if ac.v: ac.build(cc + "_bridges", mats, coll)
    return out


def fence(ac, line, hz, h=1.1, st=3.0, mat=0, wires=3, post=.09, rails=False):
    """posts and wires (or rails) along a polyline, on the ground"""
    p = resample(np.asarray(line, float)[:, :2], st); z = hz(p[:, 0], p[:, 1])
    for i in range(len(p)): v, f = A.box((*p[i], z[i] + h / 2 - .2), (post, post, h + .4)); ac.add(v, f, mat, smooth=False, rnd=(i * .37) % 1)
    for i in range(len(p) - 1):
        d = p[i + 1] - p[i]; an = math.atan2(d[1], d[0]); ln = math.hypot(*d)
        for k in range(wires):
            zz = (.35 + .65 * k / max(1, wires - 1)) * h; t = .07 if rails else .022; a, b = np.r_[p[i], z[i] + zz], np.r_[p[i + 1], z[i + 1] + zz]; o = np.array([-math.sin(an), math.cos(an), 0]) * .02
            ac.add(np.array([a - o - [0, 0, t], b - o - [0, 0, t], b - o + [0, 0, t], a - o + [0, 0, t], a + o - [0, 0, t], b + o - [0, 0, t], b + o + [0, 0, t], a + o + [0, 0, t]]), [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7], [1, 0, 4, 5]], mat, smooth=False, rnd=.5)


def powerline(ac, line, hz, st=38.0, h=9.0, mat=0, arms=1.1, wmat=1, sag=.9, tower=False):
    p = resample(np.asarray(line, float)[:, :2], st); z = hz(p[:, 0], p[:, 1]); t = A.nrm(np.gradient(p, axis=0)); n = np.stack([-t[:, 1], t[:, 0]], 1); offs = (-arms, 0, arms); lift = (0, .55, 0)
    for i in range(len(p)):
        an = math.atan2(n[i, 1], n[i, 0])
        if tower:                                                         # lattice pylon: four legs, braces
            b = h * .11
            for sx in (-1, 1):
                for sy in (-1, 1): v, f, *_ = A.tube([(p[i, 0] + sx * b, p[i, 1] + sy * b, z[i] - .5), (p[i, 0] + sx * b * .35, p[i, 1] + sy * b * .35, z[i] + h * .72), (p[i, 0], p[i, 1], z[i] + h)], .07, 4); ac.add(v, f, mat, rnd=.5)
            for k in range(6):
                zz, zz2 = h * .12 * k, h * .12 * (k + 1); r1, r2 = b * (1 - .65 * zz / (h * .72)), b * (1 - .65 * zz2 / (h * .72))
                for (a1, b1), (a2, b2) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): v, f, *_ = A.tube([(p[i, 0] + a1 * r1, p[i, 1] + b1 * r1, z[i] + zz), (p[i, 0] + a2 * r2, p[i, 1] + b2 * r2, z[i] + zz2)], .035, 3); ac.add(v, f, mat, rnd=.5)
        else: v, f, *_ = A.tube([(*p[i], z[i] - .5), (*p[i], z[i] + h)], [.17, .11], 6); ac.add(v, f, mat, rnd=(i * .31) % 1)
        v, f = A.box((*p[i], z[i] + h - .5), (arms * 2 + .3, .12, .14), an); ac.add(v, f, mat, smooth=False, rnd=.4)
        for o, l in zip(offs, lift): v, f = A.box((p[i, 0] + n[i, 0] * o, p[i, 1] + n[i, 1] * o, z[i] + h - .30 + l * .6), (.10, .10, .28)); ac.add(v, f, wmat, smooth=False, rnd=.1)
    u = np.linspace(0, 1, 11)
    for i in range(len(p) - 1):
        for o, l in zip(offs, lift):
            a, b = np.r_[p[i] + n[i] * o, z[i] + h - .1 + l * .6], np.r_[p[i + 1] + n[i + 1] * o, z[i + 1] + h - .1 + l * .6]; q = a + (b - a) * u[:, None]; q[:, 2] -= sag * 4 * u * (1 - u); v, f, *_ = A.tube(q, .022, 3); ac.add(v, f, wmat, rnd=.05)
    return np.c_[p, z]


def tile(name, coll, mats, size, seed, layers):
    """ground-cover tile, one mesh with frayed edges. layers: list of dict(n, kind='leaf'|'blade'|'dome'|'stone', h=(a,b), r, mat, up, tone=(a,b), clump)"""
    g = np.random.default_rng(seed); ac = A.Acc(["rnd", "age"])
    for L_ in layers:
        n = L_["n"]; c = g.uniform(-.5, .5, (max(3, n // L_.get("clump", 14)), 2)); p = (c[g.integers(0, len(c), n)] + g.normal(0, L_.get("spread", .05), (n, 2))) * size; p = p[np.hypot(p[:, 0], p[:, 1]) < size * (.56 + .08 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5 + seed))]; n = len(p)
        if not n: continue
        h = g.uniform(*L_["h"], n); tn = g.uniform(*L_.get("tone", (0, 1)), n); k = L_.get("k", 8)
        if L_["kind"] in ("leaf", "blade"):
            a = g.uniform(0, 6.28, (n, k)); up = L_.get("up", .9); r = L_["r"]; bl = L_["kind"] == "blade"; q = np.repeat(p, k, 0); hh = np.repeat(h, k) * g.uniform(.55, 1.1, n * k); a = a.ravel(); rr = g.random(n * k) * r * (.3 if bl else 1)
            pos = np.stack([q[:, 0] + np.cos(a) * rr, q[:, 1] + np.sin(a) * rr, np.zeros(n * k) if bl else hh * g.uniform(.1, .9, n * k)], 1); sp = g.uniform(.15, .9, n * k) * (1.4 - up); d = np.stack([np.cos(a) * sp, np.sin(a) * sp, np.full(n * k, up)], 1); nr = np.stack([-np.cos(a) * up, -np.sin(a) * up, sp], 1) + g.normal(0, .3, (n * k, 3))
            ln = hh if bl else np.full(n * k, L_.get("leaf", .12)) * g.uniform(.7, 1.3, n * k); v, f = A.leaves(pos, d, nr, ln, ln * .075, droop=.25) if bl else A.leaves6(pos, d, nr, ln, ln * L_.get("wide", .55), droop=.12); ac.add(v, f, L_["mat"], rnd=np.repeat(np.clip(np.repeat(tn, k) + g.normal(0, .06, n * k), 0, 1), 4 if bl else 6), age=0)
        elif L_["kind"] == "dome":
            q, w = np.meshgrid(np.array([0, .22, .42, .60, .76, .90, 1.0, 1.08]), np.linspace(0, 6.2832, 19), indexing="ij"); f0 = _quads(8, 19, True)          # a cushion: some heads grown together, ragged outline, the skirt goes into the ground. attribute age = height 0..1
            for i in range(n):
                r = L_["r"] * g.uniform(.6, 1.4); s_ = float(g.uniform(0, 90)); ro = q * r * (1 + .26 * fbm(np.cos(w) * 1.3 + s_, np.sin(w) * 1.3, 3, seed)); X, Y = ro * np.cos(w), ro * np.sin(w) * g.uniform(.7, 1.1); m_ = 5; a = g.uniform(0, 6.28, m_); d = r * np.r_[0, g.uniform(.35, .75, m_ - 1)]; hh = np.r_[1, g.uniform(.45, .95, m_ - 1)]
                Z = np.max([hh[j] * np.sqrt(np.maximum(1 - (np.hypot(X - d[j] * np.cos(a[j]), Y - d[j] * np.sin(a[j])) / (r * [.80, .5][j > 0]))**2, 0)) for j in range(m_)], 0) * h[i]; Z = Z * (1 - q**6) + h[i] * .30 * fbm(X / .11 + s_, Y / .11, 3, seed + 3) * (1 - q**3) - .16 * np.clip(q - .86, 0, 1) * 4 * h[i] - .05 * (q > .95)
                ac.add(np.stack([X + p[i, 0], Y + p[i, 1], Z], -1).reshape(-1, 3), f0, L_["mat"], rnd=np.clip(tn[i] + .5 * fbm(X / .3 + s_, Y / .3, 3, seed + 4), 0, 1).ravel(), age=np.clip(Z / max(h[i], .01), 0, 1).ravel())
        elif L_["kind"] == "skin":                                                                # one lumpy skin of cushions that sinks into the ground at its frayed edge
            m_ = int(size * 1.16 / L_.get("res", .13)); q = np.linspace(-.58, .58, m_ + 1) * size; X, Y = np.meshgrid(q, q, indexing="ij"); X = X + g.normal(0, .02, X.shape); Y = Y + g.normal(0, .02, X.shape); k = int(L_["n"]); c = g.uniform(-.62, .62, (k, 2)) * size; R = L_["r"] * g.uniform(.55, 1.35, k); Z = np.full(X.shape, -9.0)
            for (a, b), r, hh in zip(c, R, h): e = np.hypot(X - a, Y - b) / r; Z = np.maximum(Z, np.where(e < 1, hh * np.sqrt(np.maximum(1 - e**2.2, 0)) + .06 * (1 - e), -9.0))
            fr = np.hypot(X, Y) / size + .10 * fbm(X / 2.1 + seed, Y / 2.1, 4, seed); hole = fbm(X / 1.7, Y / 1.7 + seed, 4, seed + 5); Z = np.maximum(Z, .015) + .035 * fbm(X / .3, Y / .3, 3, seed + 9); top = np.clip(Z / max(L_["h"][1], .01), 0, 1); Z = Z - np.clip((fr - .47) * 5, 0, 1) * .5 - np.clip((hole - L_.get("hole", .16)) * 6, 0, 1) * .45; f = _quads(m_ + 1, m_ + 1, True); f = f[(Z.ravel()[f] > -.05).any(1)]; u_, iv = np.unique(f, return_inverse=True)
            ac.add(np.stack([X, Y, Z], -1).reshape(-1, 3)[u_], iv.reshape(-1, 4), L_["mat"], rnd=np.clip(.5 + .8 * fbm(X / 1.3 + 3, Y / 1.3, 3, seed + 2), 0, 1).ravel()[u_], age=top.ravel()[u_])
        else:
            v0, f0 = A.sphere(9, 6); v0 = v0 / np.linalg.norm(v0, axis=1, keepdims=True)
            for i in range(n):                                                                     # a ball cut by random planes: broken rock with flat faces and sharp edges
                r = L_["r"] * g.lognormal(0, .5); w = v0.copy()
                for _ in range(8): nn = A.nrm(g.normal(0, 1, 3)); o_ = g.uniform(.45, .85); t = w @ nn; w = w - np.maximum(t - o_, 0)[:, None] * nn
                ac.add(w * [r, r * g.uniform(.65, 1), r * g.uniform(.5, .9)] + [*p[i], r * .12], f0, L_["mat"], smooth=False, rnd=tn[i])
    return ac.build(name, mats, coll)


def joined(name, src, nvar, per, size, sc, seed, objs=None):
    """collection of patches, each `per` random members of src joined to one mesh; for meadows and forests with a low object count"""
    g = np.random.default_rng(seed); out = bpy.data.collections.new(name); out.use_fake_user = True; sn = bpy.context.scene.collection; S = [o for o in (objs or src.all_objects) if o.type == "MESH"]
    for i in range(nvar):
        L_ = []
        for j in range(per):
            o = S[int(g.integers(len(S)))]; q = o.copy(); q.data = o.data.copy(); r = size * math.sqrt((j + g.random()) / per) * .5; a = j * 2.39996 + g.uniform(-.4, .4); s = g.uniform(*sc); q.location = (r * math.cos(a), r * math.sin(a), 0); q.rotation_euler = (0, 0, g.uniform(0, 6.28)); q.scale = (s, s, s); sn.objects.link(q); L_.append(q)
        bpy.context.view_layer.update()
        with bpy.context.temp_override(active_object=L_[0], object=L_[0], selected_objects=L_, selected_editable_objects=L_): bpy.ops.object.join()
        q = L_[0]; q.data.transform(q.matrix_basis); q.matrix_basis.identity(); q.name = q.data.name = f"{name}_{i}"; sn.objects.unlink(q); out.objects.link(q)
    bpy.data.orphans_purge(do_local_ids=True, do_linked_ids=False) if False else None
    for me in [m for m in bpy.data.meshes if m.users == 0 and m.library is None]: bpy.data.meshes.remove(me)
    return out


_steam = {}
def steam(name, coll, P, w, h, seed=0, dens=.55, col=(.90, .92, .95), speed=.12, scale=1.0, lean=.35, cross=2):
    """soft animated steam cards; P (n,3) base points"""
    import sys, os
    if os.path.join(ROOT, "shared/gen") not in sys.path: sys.path.append(os.path.join(ROOT, "shared/gen"))
    import wisps
    k = (dens, speed, scale)
    if k not in _steam: _steam[k] = wisps.material(name + "_m", col, dens, speed, scale, True)
    P = np.repeat(np.asarray(P, float), cross, 0); g = np.random.default_rng(seed); n = len(P); yaw = np.tile(np.arange(cross) * math.pi / cross, n // cross) + g.uniform(-.3, .3, n); w = np.broadcast_to(np.repeat(np.broadcast_to(w, (n // cross,)), cross), (n,)); h = np.broadcast_to(np.repeat(np.broadcast_to(h, (n // cross,)), cross), (n,))
    return wisps.cards(name, coll, P, w * g.uniform(.85, 1.2, n), h * g.uniform(.85, 1.2, n), yaw, _steam[k], g, lean=lean)


def plume(name, coll, base, H, w0, w1, lean=.4, dens=1.0, seed=0, col=(.96, .96, .97), speed=3.0, glow=0.0):
    """a tall billowing column of steam or smoke: one small closed volume, H high, w0 wide at the foot and w1 at the top, that leans to +X with height. Moves with the frame."""
    n_ = 10; z = np.linspace(0, 1, n_); ax = lean * H * z**1.4; r = (w0 + (w1 - w0) * z**.75) * 1.45 + .8; t = np.linspace(0, 2 * math.pi, 17)[:-1]; V = [np.stack([ax[i] + np.cos(t) * r[i], np.sin(t) * r[i], 0 * t + H * z[i]], 1) for i in range(n_)] + [np.array([[0, 0, -.1], [ax[-1], 0, H + .1]])]; V = np.concatenate(V); F = [[i * 16 + j, i * 16 + (j + 1) % 16, (i + 1) * 16 + (j + 1) % 16, (i + 1) * 16 + j] for i in range(n_ - 1) for j in range(16)]; c0 = n_ * 16
    ac = A.Acc(); ac.add(V, np.array(F)); ac.f.append((np.array([[(j + 1) % 16, j, c0] for j in range(16)] + [[c0 - 16 + j, c0 - 16 + (j + 1) % 16, c0 + 1] for j in range(16)]), 0, True)); m, n = A.material(name + "_vol"); s = n("SeparateXYZ", Vector=n("TexCoord").outputs["Object"]); co = n("TexCoord").outputs["Object"]; tm = n.m("DIVIDE", frame_value(n), 30.0)
    h = n.m("DIVIDE", n.m("MAXIMUM", s.outputs[2], 0.0), H, clamp=True); X = n.m("SUBTRACT", s.outputs[0], n.m("MULTIPLY", n.m("POWER", h, 1.4), lean * H)); rr = n("VectorMath", {"operation": "LENGTH"}, i0=n("CombineXYZ", X=X, Y=s.outputs[1], Z=0.0).outputs[0]).outputs[1]; wd = n.m("ADD", w0, n.m("MULTIPLY", n.m("POWER", h, .75), w1 - w0))
    mv = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("ADD", n.m("MULTIPLY", tm, -speed * lean), seed * 37.0), Y=seed * 11.0, Z=n.m("MULTIPLY", tm, -speed)).outputs[0]).outputs[0]; b1, b2 = n.noise(mv, 1.35 / (w1 * .55 + w0 * .45), 3, .5).outputs[0], n.noise(mv, 5.5 / w1, 5, .62).outputs[0]
    q = n.m("ADD", n.m("DIVIDE", rr, wd), n.m("ADD", n.m("MULTIPLY", n.m("SUBTRACT", b1, .5), n.m("ADD", .9, n.m("MULTIPLY", h, 1.6))), n.m("MULTIPLY", n.m("SUBTRACT", b2, .5), 1.0))); d = n.m("MULTIPLY", n.m("MULTIPLY", n.rng(q, .92, .55), n.rng(h, 0, .03)), n.m("MULTIPLY", n.rng(h, 1.0, .45), n.m("DIVIDE", 2.4 * dens, wd)))
    sc = n("VolumeScatter", Color=(*col, 1), Density=d, Anisotropy=.25)
    if glow: sc = n("AddShader", i0=sc, i1=n("Emission", Color=(1, .085, .004, 1), Strength=n.m("MULTIPLY", n.m("MULTIPLY", d, n.m("POWER", n.rng(h, .34, 0), 2.0)), glow)))
    out = n("OutputMaterial", Volume=sc); o = ac.build(name, [m], coll); o.location = base; o.visible_shadow = True; return o


def mist(name, coll, c, rx, ry, h, dens=.05, seed=0, col=(.93, .95, .97), speed=.35, cut=.46):
    """a thin sheet of steam lying on water: one flat closed volume, thick in drifting patches, gone at the edge. c = centre on the water"""
    t = np.linspace(0, 2 * math.pi, 33)[:-1]; V = np.concatenate([np.stack([np.cos(t) * rx * s, np.sin(t) * ry * s, 0 * t + z], 1) for z, s in ((.04, 1), (h * .6, 1), (h, .9))]); ac = A.Acc(); ac.add(V, np.array([[i * 32 + j, i * 32 + (j + 1) % 32, (i + 1) * 32 + (j + 1) % 32, (i + 1) * 32 + j] for i in range(2) for j in range(32)])); ac.f.append((np.array([[0, j + 1, j] for j in range(1, 31)] + [[64, 64 + j, 65 + j] for j in range(1, 31)]), 0, True))
    m, n = A.material(name + "_vol"); co = n("TexCoord").outputs["Object"]; s = n("SeparateXYZ", Vector=co); tm = n.m("DIVIDE", frame_value(n), 30.0); e = n("VectorMath", {"operation": "LENGTH"}, i0=n("CombineXYZ", X=n.m("DIVIDE", s.outputs[0], rx), Y=n.m("DIVIDE", s.outputs[1], ry), Z=0.0).outputs[0]).outputs[1]
    p = n("VectorMath", {"operation": "ADD"}, i0=co, i1=n("CombineXYZ", X=n.m("MULTIPLY", tm, -speed), Y=seed * 13.0, Z=n.m("MULTIPLY", tm, -speed * .4)).outputs[0]).outputs[0]; b = n.m("ADD", n.m("MULTIPLY", n.noise(p, .055, 3, .55).outputs[0], .55), n.m("MULTIPLY", n.noise(n("Mapping", Vector=p, Scale=(1, 1, 1.8)).outputs[0], .28, 5, .62).outputs[0], .45))
    d = n.m("MULTIPLY", n.m("MULTIPLY", n.rng(n.m("SUBTRACT", b, n.m("MULTIPLY", n.m("DIVIDE", s.outputs[2], h), .16)), cut, cut + .16), n.rng(e, 1.0, .72)), n.m("MULTIPLY", n.rng(s.outputs[2], h, h * .25), dens)); n("OutputMaterial", Volume=n("VolumeScatter", Color=(*col, 1), Density=d, Anisotropy=.3)); o = ac.build(name, [m], coll); o.location = c; return o


def poisson(x, y, d, ok=None, limit=None, taken=()):
    """indices of points at least d apart (d scalar or per point), in the given order"""
    C = {}; out = []; d = np.broadcast_to(d, np.shape(x)); D = float(np.max(d)) if len(np.atleast_1d(d)) else 1
    for a, b, r in taken: C.setdefault((int(a // D), int(b // D)), []).append((a, b, r))
    for i in range(len(x)):
        if ok is not None and not ok[i]: continue
        c = (int(x[i] // D), int(y[i] // D))
        if any(math.hypot(x[i] - a, y[i] - b) < max(d[i], r) for u in (-1, 0, 1) for v in (-1, 0, 1) for a, b, r in C.get((c[0] + u, c[1] + v), ())): continue
        C.setdefault(c, []).append((x[i], y[i], d[i])); out.append(i)
        if limit and len(out) >= limit: break
    return np.array(out, int)


def empties(name, coll, src, items):
    """one collection instance per (x, y, z, yaw[, scale])"""
    for i, q in enumerate(items):
        e = bpy.data.objects.new(f"{name}_{i}", None); e.instance_type = "COLLECTION"; e.instance_collection = src; coll.objects.link(e); e.location = q[:3]; e.rotation_euler = (0, 0, q[3]); e.scale = (q[4] if len(q) > 4 else 1,) * 3


def lamp_posts(ac, P, h, mat, glass, arm=1.3):
    """street lamps at (x, y, z, heading of the arm)"""
    for x, y, z, a in P:
        q = lambda d, zz: (x + d * math.cos(a), y + d * math.sin(a), z + zz); v, f, *_ = A.tube([q(0, -.4), q(0, h * .9), q(arm * .3, h), q(arm, h + .05)], [.09, .06, .05, .045], 6); ac.add(v, f, mat, rnd=.5)
        v, f = A.box(q(arm, h), (.62, .24, .10), a); ac.add(v, f, mat, smooth=False, rnd=.5); v, f = A.box(q(arm, h - .07), (.50, .18, .05), a); ac.add(v, f, glass, smooth=False, rnd=.5)


def keyed_loop(e, pts, frames=1801, z=None):
    """slow closed drift through pts (x, y[, z]), whole loop over the film, nose along the way"""
    p = np.asarray(pts, float); p = p if p.shape[1] == 3 else np.c_[p, np.zeros(len(p))]; q = chaikin(p[:, :2], 3, True); q = resample(np.r_[q, q[:1]], arclen(np.r_[q, q[:1]])[-1] / 24); hd = np.unwrap(np.arctan2(*np.gradient(np.r_[q[-2:-1], q, q[1:2]], axis=0)[1:-1].T[::-1])) - math.pi / 2
    for i in range(len(q)): f = 1 + (frames - 1) * i / (len(q) - 1); e.location = (*q[i], e.location[2]); e.rotation_euler = (0, 0, hd[i]); e.keyframe_insert("location", frame=f); e.keyframe_insert("rotation_euler", frame=f)
    for fc in e.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
        for k in fc.keyframe_points: k.interpolation = "LINEAR"


# ------------------------------------------------------------------ builder in local frames: many boxes, lathes and arches in one mesh
_BV = np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)], float); _BF = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


class Kit:
    """k = Kit(); k.at((x, y, z), angle); k.box(x0, x1, y0, y1, z0, z1, mat, tone, rnd); k.lathe(...); k.build(name, mats, coll)"""
    def __init__(s, attrs=("tone", "rnd", "u")): s.a, s.r, s.o, s.c, s.s = A.Acc(list(attrs)), [], (0, 0, 0), 1., 0.
    def at(s, o=(0, 0, 0), an=0.0): s.o, s.c, s.s = tuple(o), math.cos(an), math.sin(an); return s
    def w(s, p): p = np.asarray(p, float); return np.stack([s.o[0] + p[..., 0] * s.c - p[..., 1] * s.s, s.o[1] + p[..., 0] * s.s + p[..., 1] * s.c, s.o[2] + p[..., 2]], -1)
    def box(s, x0, x1, y0, y1, z0, z1, mat, tone=0.0, rnd=.5): s.r.append((x0, x1, y0, y1, z0, z1, mat, tone, rnd, *s.o, s.c, s.s))
    def add(s, v, f, mat, smooth=False, tone=0.0, rnd=.5, u=0.0): s.a.add(s.w(v).reshape(-1, 3), f, mat, smooth=smooth, tone=tone, rnd=rnd, u=u); return s
    def tube(s, pts, r, mat, seg=6, rnd=.5, tone=0.0): v, f, *_ = A.tube(np.array(pts, float), r, seg); return s.add(v, f, mat, True, tone, rnd)
    def lathe(s, prof, mat, c=(0, 0), seg=24, a0=0.0, a1=2 * math.pi, smooth=False, tone=0.0, rnd=.5, sx=1.0, sy=1.0):
        """prof (r, z) from the bottom outside to the top; normals point outwards"""
        t = np.linspace(a0, a1, seg + 1); P = np.stack([np.stack([c[0] + np.cos(t) * r * sx, c[1] + np.sin(t) * r * sy, 0 * t + z], 1) for r, z in prof]); return s.add(P, _quads(len(prof), seg + 1), mat, smooth, tone, rnd)
    def gable(s, x0, x1, y0, y1, z0, h, wall, roof, over=.35, tone=0.0, rnd=.5, rrnd=.5):
        """gable ends, ridge along y"""
        xm = (x0 + x1) / 2; v = [(x0, y0, z0), (x1, y0, z0), (xm, y0, z0 + h), (x0, y1, z0), (x1, y1, z0), (xm, y1, z0 + h)]; s.add(v, [[0, 1, 2], [4, 3, 5]], wall, tone=tone, rnd=rnd); k = over * h / (xm - x0); t = .14
        for sd, xe in ((-1, x0 - over), (1, x1 + over)):
            q = [(xe, y0 - over, z0 - k), (xm, y0 - over, z0 + h), (xm, y1 + over, z0 + h), (xe, y1 + over, z0 - k)]; q = q if sd < 0 else q[::-1]; v = np.r_[np.array(q) + [0, 0, t], np.array(q)]; s.add(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], roof, tone=tone, rnd=rrnd, u=np.tile([0., 3., 3., 0.], 2))
    def arcade(s, x0, x1, y0, y1, z0, z1, n, spring, mat, pier=.24, tone=0.0, rnd=.5, seg=9):
        """wall from x0 to x1, depth y0..y1, with n round arches; pier = share of a bay; spring = height where the arch starts"""
        bw = (x1 - x0) / n; hw = bw * (1 - pier) / 2; t = np.linspace(math.pi, 0, seg)
        for i in range(n):
            xc = x0 + (i + .5) * bw; cu = np.r_[[(xc - hw, z0)], np.stack([xc + hw * np.cos(t), spring + hw * np.sin(t)], 1), [(xc + hw, z0)]]; top = np.stack([np.r_[x0 + i * bw, np.linspace(x0 + i * bw, x0 + (i + 1) * bw, seg), x0 + (i + 1) * bw], np.r_[z0, np.full(seg, z1), z0]], 1); m = len(cu); q = np.arange(m - 1)
            for y, fl in ((y0, 0), (y1, 1)):
                v = np.r_[np.c_[cu[:, 0], np.full(m, y), cu[:, 1]], np.c_[top[:, 0], np.full(m, y), top[:, 1]]]; f = np.stack([q, q + m, q + m + 1, q + 1], 1); s.add(v, f[:, ::-1] if fl else f, mat, tone=tone, rnd=rnd)
            v = np.r_[np.c_[cu[:, 0], np.full(m, y0), cu[:, 1]], np.c_[cu[:, 0], np.full(m, y1), cu[:, 1]]]; s.add(v, np.stack([q, q + 1, q + 1 + m, q + m], 1), mat, tone=tone, rnd=rnd)
        s.box(x0, x1, y0, y1, z1 - .02, z1 + .05, mat, tone, rnd)
    def build(s, name, mats, coll):
        if s.r:
            r = np.array(s.r, float); p = r[:, None, [0, 2, 4]] + _BV[None] * (r[:, None, [1, 3, 5]] - r[:, None, [0, 2, 4]]); c, q = r[:, 12][:, None], r[:, 13][:, None]; V = np.stack([r[:, 9][:, None] + p[..., 0] * c - p[..., 1] * q, r[:, 10][:, None] + p[..., 0] * q + p[..., 1] * c, r[:, 11][:, None] + p[..., 2]], -1)
            for m in np.unique(r[:, 6]): k = np.flatnonzero(r[:, 6] == m); s.a.add(V[k].reshape(-1, 3), (np.arange(len(k))[:, None, None] * 8 + _BF[None]).reshape(-1, 4), int(m), smooth=False, tone=np.repeat(r[k, 7], 8), rnd=np.repeat(r[k, 8], 8), u=(_BV[None, :, 0] * (r[k, 1] - r[k, 0])[:, None]).ravel())
            s.r = []
        return s.a.build(name, mats, coll)


def fits(x, y, a, W, D, taken, ok, n=5):
    """does the W x D plot at (x, y), turned by a, stand on allowed ground and clear of the plots in `taken`?"""
    c, s = math.cos(a), math.sin(a)
    for X, Y, B_, W_, D_ in taken:
        if math.hypot(x - X, y - Y) > (math.hypot(W, D) + math.hypot(W_, D_)) / 2: continue
        sep = False; d = np.array([X - x, Y - y])
        for ax in ((c, s), (-s, c), (math.cos(B_), math.sin(B_)), (-math.sin(B_), math.cos(B_))):
            r = abs(W / 2 * (c * ax[0] + s * ax[1])) + abs(D / 2 * (-s * ax[0] + c * ax[1])) + abs(W_ / 2 * (math.cos(B_) * ax[0] + math.sin(B_) * ax[1])) + abs(D_ / 2 * (-math.sin(B_) * ax[0] + math.cos(B_) * ax[1]))
            if abs(d @ np.array(ax)) > r: sep = True; break
        if not sep: return False
    u, v = np.meshgrid(np.linspace(-W / 2, W / 2, n), np.linspace(-D / 2, D / 2, n)); return bool(np.all(ok(x + u * c - v * s, y + u * s + v * c)))


def river_ribbon(name, L, R, coll, mat, edge, dz=.42):
    """water surface of one river of Land (steps are left open for a fall)"""
    import wedge
    p = np.array(R["p"], float); q = chaikin(p[:, :2], 2); q = resample(q, 1.0)[:, :2]; q = q[edge(q[:, 0], q[:, 1]) > .3]; s = arclen(q); sp = [s[np.argmin(np.hypot(q[:, 0] - a, q[:, 1] - b))] for a, b, _ in p]; zb = np.minimum.accumulate(np.interp(s, sp, p[:, 2])); nn = side_of(q); a = np.linspace(-1, 1, 11); w = R["w"] + 1.6
    P = q[:, None] + nn[:, None] * a[None, :, None] * w * (1 + .16 * fbm(s / 7, 0 * s, 3, 5))[:, None, None]; sl = np.abs(np.gradient(zb, s)); foam = np.clip(.02 + sl * 2.0 + .30 * np.clip(fbm(s / 3, 0 * s + 3, 4, 7), 0, 1), 0, 1)[:, None] + .12 * np.clip(fbm(P[..., 0] / 1.7, P[..., 1] / 1.7, 5, 801) * 2, 0, 1); f = _quads(len(q), 11, False); st = sl > 1.2; keep = ~(st[:, None] * np.ones(11, bool)).ravel()[f].any(1)
    return wedge._mesh(name, np.dstack([P, np.repeat(zb[:, None], 11, 1) + dz]).reshape(-1, 3), f[keep], coll, mat, attrs={"foam": np.clip(foam, 0, 1), "depth": 0 * foam + .7}, uv=np.stack([np.repeat(s[:, None], 11, 1), np.repeat(a[None] * w, len(s), 0)], -1).reshape(-1, 2))


def fall(name, coll, mat, a, b, z1, z0, wd, sd, layers=6, mist=10):
    """falling water from a towards b (xy), from z1 to z0; mat = countries/is/mats.falling_water()"""
    rng = np.random.default_rng(sd); ac = A.Acc(["across", "tau", "layer", "edge"]); d = np.array(b, float) - a; d /= np.linalg.norm(d); t_ = np.array([-d[1], d[0]]); tm = math.sqrt(2 * (z1 - z0) / 9.81)
    for ly in range(layers):
        aa, ta = np.meshgrid(np.linspace(-1, 1, 40), np.linspace(-.35, tm, 60), indexing="ij"); tp = np.maximum(ta, 0); o_ = 2.2 * ta * (ta < 0) * 2.6 + (1.5 + .33 * ly) * tp + .35 * fbm(aa * 3 + ly * 5, ta * 1.4, 4, 700 + ly + sd) * (1 + tp); z = z1 + .1 * ly - .5 * 9.81 * tp**2 + np.where(ta < 0, -ta * .2, 0); w = wd * (1 + .06 * tp**1.5 + .04 * ly)
        ac.add(np.stack([a[0] + d[0] * o_ + t_[0] * aa * w, a[1] + d[1] * o_ + t_[1] * aa * w, z], -1).reshape(-1, 3), _quads(40, 60), 0, across=(aa * w).ravel(), tau=ta.ravel(), layer=ly * 1.37 + 1, edge=aa.ravel())
    ac.build(name, [mat], coll); e = np.array(a, float) + d * (1.9 * tm); P = np.stack([e[0] + rng.normal(0, wd * .6, mist), e[1] + rng.normal(0, wd * .6, mist), np.full(mist, z0 - .3)], 1); steam(name + "_mist", coll, P, wd * 2.0, (z1 - z0) * .55, sd, .5, speed=.2, lean=.2)
