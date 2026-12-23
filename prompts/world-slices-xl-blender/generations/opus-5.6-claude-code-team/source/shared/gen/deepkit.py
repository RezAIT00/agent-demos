"""Big, deep features in the cut faces (agent 2). A feature is dict(side, r, z, sd): sd(x, z) = metres to the edge of the opening, negative inside, in the frame of the find
(x along the face as seen from outside, y into the rock, z up). facefinds.pierce cuts the opening, Deep.cavity lines the hollow with the face's own painted rock, so there is never a gap.
Layouts live in countries/<cc>/deepmap.py (numpy only, read by terrain.py), builders in countries/<cc>/deep.py."""
from a2lib import *
from a2np import *
import facefinds as ff, facebuild
SG = dict(out=1, rim=-1); SG["in"] = -1
class Deep:
    def __init__(s, f, mats):
        s.f, s.b, s.mats, s.lamps, s.men = f, Build(), mats, [], []; s.M = ff.frame(f); s.m = {k: i for i, k in enumerate(mats)}
    def warp(s, v):                                                                        # (n,3) or one point
        v = np.atleast_2d(np.array(v, float))
        if s.f["side"] == "rim": v[:, 1] += v[:, 0] ** 2 / 2400.                                  # the rim is curved
        return v
    def cavity(s, ext, D, step=.5, mat="rock", y0=.62, flare=0., amp=.5, seed=1, collar=4.5, top=None):
        """hollow as a height field: D(x, z, inside metres) = depth behind the face. flare widens the hollow towards the back"""
        f = s.f; x, z = np.arange(ext[0] - 5, ext[1] + 5 + step, step), np.arange(ext[2] - 5, ext[3] + 5 + step, step); X, Z = np.meshgrid(x, z, indexing="ij"); q = f["sd"](X, Z); dep = np.where(q < 0, D(X, Z, -q), 0.)
        Y = y0 + dep + .12 * fbm(X / 2.1 + seed, Z / 1.7, 4, seed + 60) + np.minimum(dep, 6.) / 6 * amp * (1.6 * fbm(X / 6.5 + seed, Z / 3.2, 5, seed) + .5 * fbm(X / 1.4, Z / .8 + seed, 3, seed + 5)); Y = np.maximum(Y, .5) + 3.6 * ss(.5, 4.6, q)                      # the collar dives behind the face
        s.X, s.Z, s.Y = x, z, np.where(q < 0, Y, 0.); gx, gz = np.gradient(gaussian_like(q), step); k = flare * np.clip((dep - .5) / max(dep.max(), 1.), 0, 1); PX, PZ = X + gx * k, Z + gz * k
        n = q.shape; i = np.arange(q.size).reshape(n); Q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); Q = Q[(q.ravel()[Q] < collar).all(1)]; Q = Q if top is None else Q[(Z.ravel()[Q] < top(X.ravel()[Q])).all(1)]; us = np.unique(Q); mp = np.zeros(q.size, int); mp[us] = np.arange(len(us))
        P = np.stack([PX, Y, PZ], -1).reshape(-1, 3)[us]; r = f["r"] + SG[f["side"]] * P[:, 0]; s.b.add(P, quads=mp[Q], mat=s.m[mat], uv=np.c_[r + P[:, 1] * .8, f["z"] + P[:, 2] + P[:, 1] * .12], smooth=False); return s
    def at(s, x, z): i, j = np.clip(np.searchsorted(s.X, x), 0, len(s.X) - 1), np.clip(np.searchsorted(s.Z, z), 0, len(s.Z) - 1); return s.Y[i, j]
    def ceil(s, x, y): c = s.Y[min(np.searchsorted(s.X, x), len(s.X) - 1)]; k = np.flatnonzero(c > y); return s.Z[k[-1]] if len(k) else None
    def floor(s, x, y): c = s.Y[min(np.searchsorted(s.X, x), len(s.X) - 1)]; k = np.flatnonzero(c > y); return s.Z[k[0]] if len(k) else None
    def box(s, c, d, mm, rz=0, bev=0., **k): s.b.box(c, d, s.m[mm], rz, bev, **k); return s
    def cyl(s, a, b, r0, r1=None, mm="stone", n=10, **k): s.b.cyl(a, b, r0, r1, n, s.m[mm], **k); return s
    def tube(s, p, r, mm, n=6, **k): s.b.tube(p, r, n, s.m[mm], **k); return s
    def wall(s, P0, U, V, mm, rep=(1, 1), n=(2, 2), flip=False):
        """flat panel from corner P0 along U and V"""
        u, v = np.meshgrid(np.linspace(0, 1, n[0]), np.linspace(0, 1, n[1]), indexing="ij"); s.b.grid(np.array(P0, float) + u[..., None] * np.array(U, float) + v[..., None] * np.array(V, float), s.m[mm], np.stack([u * rep[0], v * rep[1]], -1), smooth=False, flip=flip); return s
    def drips(s, n, rng, x, y, mm, L=(.8, 5.), up=.5, wet=None):
        """stalactites from the real ceiling, stalagmites on the real floor"""
        nest = [(rng.uniform(*x), rng.uniform(*y)) for _ in range(max(4, n // 9))]
        for i in range(int(n * 2.6)):                                      # in clusters: many thin straws, few thick ones, here and there a column
            c = nest[i % len(nest)]; a, b = (rng.uniform(*x), rng.uniform(*y)) if i % 4 == 0 else (np.clip(c[0] + rng.normal(0, 1.9), *x), np.clip(c[1] + rng.normal(0, 1.1), *y)); zc, zf = s.ceil(a, b), s.floor(a, b)
            if zc is None or zc - zf < 2.5: continue
            H = zc - zf; l = min(L[0] * .5 + (L[1] - L[0] * .5) * rng.random() ** 2.6, H * .62); thick = rng.random() < .22; R = (.05 + .075 * l) * (1. if thick else .42); ph = rng.random() * 6; t = np.linspace(0, 1, 11 if thick else 6); wob = 1 + .16 * np.sin(t * 9 + ph) + .10 * np.sin(t * 23 + 2 * ph)
            if thick and H < 13 and rng.random() < .16 and (wet is None or zf > wet): t = np.linspace(0, 1, 16); s.b.tube(np.c_[a + .12 * np.sin(t * 6 + ph), 0 * t + b, zc + .5 - (H + 1.) * t], (.16 + .032 * H) * (.55 + 1.5 * (2 * t - 1) ** 4) * (1 + .13 * np.sin(t * 31 + ph)), 9, s.m[mm]); continue
            s.b.tube(np.c_[a + .02 * l * np.sin(t * 4 + ph), 0 * t + b, zc + .6 - (l + .6) * t], np.maximum(R * (.30 + .70 * (1 - t) ** 1.6) * wob * (1 - t ** 9), .010), 8 if thick else 5, s.m[mm])
            if rng.random() < up * .5 and (wet is None or zf > wet): q = l * rng.uniform(.2, .55); t = np.linspace(0, 1, 7); s.b.tube(np.c_[0 * t + a, 0 * t + b, zf - .3 + (q + .3) * t], np.maximum(R * 1.9 * (.35 + .65 * (1 - t) ** 1.3) * (1 + .12 * np.sin(t * 19 + ph)) * (1 - t ** 7), .02), 7, s.m[mm])
        return s
    def rocks(s, n, rng, x, y, mm, size=(.3, 1.6), z=None):
        for _ in range(n):
            a, b = rng.uniform(*x), rng.uniform(*y); zf = s.floor(a, b) if z is None else z
            if zf is not None: q = rng.lognormal(0, .45) * rng.uniform(*size) * .6; s.b.box((a, b, zf + q * .25), (q * rng.uniform(.8, 1.7), q * rng.uniform(.8, 1.4), q * rng.uniform(.5, 1.)), s.m[mm], rng.random() * 3, bev=.13 * q)
        return s
    def water(s, z, mm, y=(.55, 30.), step=1.):
        """level surface wherever the hollow is deeper than y at that height"""
        xs = np.arange(s.X[0], s.X[-1], step); y1 = np.array([s.at(q, z + .3) for q in xs]); ok = y1 > y[0] + .3; ys = np.linspace(0, 1, 12); P = np.stack([np.repeat(xs[:, None], 12, 1), y[0] + ys[None] * (np.maximum(np.minimum(y1 + .8, y[1]), y[0] + .01) - y[0])[:, None], np.full((len(xs), 12), z)], -1); i = np.arange(P.shape[0] * 12).reshape(-1, 12); Q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[ok[:-1] & ok[1:]].reshape(-1, 4)
        if len(Q): s.b.add(P.reshape(-1, 3), quads=Q, mat=s.m[mm], uv=P.reshape(-1, 3)[:, :2], smooth=False)
        return s
    def lamp(s, p, e, col=(1., .70, .38), soft=.5, day=None): s.lamps.append((p, e, col, soft, e if day is None else day)); return s
    def man(s, x, y, z, a=None): s.men.append((x, y, z, np.random.default_rng(len(s.men) + 3).uniform(0, 360) if a is None else a)); return s
    def world(s, p): return (s.M @ np.append(s.warp(np.array([p], float))[0], 1.))[:3]
    def out(s, name, coll, kind="eg", act=None, seed=5):
        import people as pp; from stagekit import lamp
        for i, v in enumerate(s.b.V): s.b.V[i] = s.warp(v) @ s.M[:3, :3].T + s.M[:3, 3]
        o = s.b.out(name, list(s.mats.values()), coll)
        for i, (p, e, c, so, d) in enumerate(s.lamps): lamp(f"{name}_l{i}", coll, tuple(s.world(p)), e, c, soft=so, day=d)
        if s.men: hd = math.degrees(math.atan2(s.M[1, 0], s.M[0, 0])); pp.crowd([tuple(s.world(q[:3])) for q in s.men], [q[3] + hd for q in s.men], kind=kind, seed=seed, action=act or {"stand": 3, "talk": 2}, lod=2, coll=coll, name=name + "_men")
        me = o.data; me.calc_loop_triangles(); print(f"[deep] {name}: {len(me.loop_triangles)} tris, {len(s.lamps)} lamps, {len(s.men)} people", flush=True); return o
def gaussian_like(q):
    """light smoothing without scipy"""
    a = q.copy()
    for _ in range(6): p = np.pad(a, 1, mode="edge"); a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4
    return a
