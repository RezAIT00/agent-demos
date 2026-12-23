"""Small props for the crowd modules, built into one mesh with a colour per vertex (alpha = roughness) and an anchor per vertex, so a module can follow the ground."""
import math, numpy as np
from cast import h
WOOD, WOOD2, METAL, ROPE, STEEL = h("7a5a3a"), h("5a4230"), h("8f9396"), h("a08a62"), h("b9bcc0")
STRAW, SACK, CLAY, DIRT = h("b3924f"), h("a78a5c"), h("a0542f"), h("6e5136")

class Props:
    def __init__(s, lod, rng): s.lod, s.rng = lod, rng; s.v, s.f, s.c, s.a, s.m, s.sm = [], [], [], [], [], []; s.n = 0; s.o = (0., 0., 0., 0.); s.anc = None
    def at(s, x, y, z=0., deg=0.): s.o = (x, y, z, -math.radians(deg)); s.anc = (x, y); return s
    def add(s, V, F, col, mat=0, smooth=False, rough=.75):
        V = np.asarray(V, float).reshape(-1, 3); x, y, z, r = s.o; c, q = math.cos(r), math.sin(r)
        W = np.stack([V[:, 0] * c - V[:, 1] * q + x, V[:, 0] * q + V[:, 1] * c + y, V[:, 2] + z], 1); s.v.append(W); s.f += [tuple(i + s.n for i in f) for f in F]; s.n += len(V)
        k = np.asarray(col, float); k = np.tile(k[:3], (len(V), 1)) if k.ndim == 1 else k; s.c.append(np.concatenate([k, np.full((len(V), 1), rough)], 1)); s.a.append(np.tile(s.anc or (x, y), (len(V), 1))); s.m += [mat] * len(F); s.sm += [smooth] * len(F)
    def tint(s, c, a=.12): return tuple(np.clip(np.array(c) * (1 + s.rng.uniform(-a, a)), 0, 1))
    def box(s, c, d, col, rz=0., tilt=0., rough=.75, mat=0):
        x, y, z = (np.array(d) / 2); V = np.array([(i * x, j * y, k * z) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        if tilt: ct, st = math.cos(tilt), math.sin(tilt); V = np.stack([V[:, 0], V[:, 1] * ct - V[:, 2] * st, V[:, 1] * st + V[:, 2] * ct], 1)
        cr, sr = math.cos(rz), math.sin(rz); V = np.stack([V[:, 0] * cr - V[:, 1] * sr, V[:, 0] * sr + V[:, 1] * cr, V[:, 2]], 1) + np.array(c)
        s.add(V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], col, mat, rough=rough)
    def tube(s, p, q, r, col, r2=None, n=None, rough=.6, caps=True):
        n = n or (6 if s.lod == 1 else 4); p, q = np.array(p, float), np.array(q, float); d = q - p; d /= max(1e-9, np.linalg.norm(d)); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); r2 = r if r2 is None else r2
        t = np.arange(n) / n * 2 * np.pi; R = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w; V = np.concatenate([p + R * r, q + R * r2])
        s.add(V, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + ([tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] if caps else []), col, smooth=n > 5, rough=rough)
    def ball(s, c, r, col, seg=None, squash=1., rough=.5):
        a, b = seg or ((7, 4) if s.lod == 1 else (4, 2)); V = [(c[0], c[1], c[2] + r * squash)]; F = []
        for j in range(1, b):
            for i in range(a): t, p = i / a * 2 * math.pi, j / b * math.pi; V.append((c[0] + r * math.sin(p) * math.cos(t), c[1] + r * math.sin(p) * math.sin(t), c[2] + r * squash * math.cos(p)))
        V.append((c[0], c[1], c[2] - r * squash)); L = len(V) - 1
        F += [(0, 1 + i, 1 + (i + 1) % a) for i in range(a)]
        for j in range(b - 2): F += [(1 + j * a + i, 1 + (j + 1) * a + i, 1 + (j + 1) * a + (i + 1) % a, 1 + j * a + (i + 1) % a) for i in range(a)]
        F += [(L, 1 + (b - 2) * a + (i + 1) % a, 1 + (b - 2) * a + i) for i in range(a)]; s.add(V, F, col, smooth=True, rough=rough)
    def sheet(s, fn, nu, nv, cols, mat=1, rough=.8):
        """fn(u, v) -> xyz. Colours change along u, one strip each."""
        k = len(cols)
        for c in range(k):
            m = max(1, nu // k); V = [fn((c + i / m) / k, j / nv) for i in range(m + 1) for j in range(nv + 1)]
            s.add(V, [(i * (nv + 1) + j, (i + 1) * (nv + 1) + j, (i + 1) * (nv + 1) + j + 1, i * (nv + 1) + j + 1) for i in range(m) for j in range(nv)], cols[c], mat, smooth=True, rough=rough)
    def heap(s, c, w, d, hgt, col, n=14, r=.05, rough=.5):
        """Fruit, bread or pots piled in a crate: single balls in the full version, one bumpy mound in the light one."""
        R = s.rng; nu, nv = (5, 4) if s.lod == 1 else (3, 2); z = lambda u, v: hgt * (1 - (2 * u - 1) ** 2 * .75) * (1 - (2 * v - 1) ** 2 * .75)
        s.sheet(lambda u, v: (c[0] + (u - .5) * w, c[1] + (v - .5) * d, c[2] + z(u, v) * (1 if s.lod == 2 else .75)), nu, nv, [s.tint(col, .2)], 0, rough)
        if s.lod == 1:
            for _ in range(n): u, v = R.uniform(.08, .92), R.uniform(.1, .9); s.ball((c[0] + (u - .5) * w, c[1] + (v - .5) * d, c[2] + z(u, v) * .8 + r * .4), r * R.uniform(.85, 1.15), s.tint(col, .25), (5, 3), rough=rough)
    def crate(s, c, w, d, hgt, col, goods=None, tilt=0.):
        t = .015; x, y, z = c; wood = s.tint(col)
        if s.lod == 2: s.box((x, y, z + hgt / 2), (w, d, hgt), wood)
        else:
            s.box((x, y, z + t), (w, d, t), wood)
            for q in (-1, 1): s.box((x, y + q * d / 2, z + hgt / 2), (w, t, hgt), s.tint(wood)); s.box((x + q * w / 2, y, z + hgt / 2), (t, d, hgt), s.tint(wood))
        if goods: s.heap((x, y, z + hgt * .8), w * .94, d * .94, .10, goods[0], 16, .05, goods[1])
    def basket(s, x, y, r=.26, hgt=.3, goods=None, col=STRAW):
        s.tube((x, y, 0), (x, y, hgt), r * .72, s.tint(col), r, n=9 if s.lod == 1 else 6, rough=.9, caps=False); s.ball((x, y, hgt * .8), r * .88, goods or s.tint(col, .3), (8, 4) if s.lod == 1 else (5, 2), .45, .8)
    def umbrella(s, x, y, r, hgt, cols, tilt=.12, pole=STEEL):
        n = 8; a = s.rng.uniform(0, 6.28); tx, ty = tilt * math.cos(a), tilt * math.sin(a); top = (x + tx * hgt, y + ty * hgt, hgt); s.tube((x, y, 0), top, .018, pole)
        def rim(i, k): t = a + i / n * 2 * math.pi; return (top[0] + r * k * math.cos(t), top[1] + r * k * math.sin(t), top[2] - r * (.34 * k * k + .04 * k) - r * k * (tx * math.cos(t) + ty * math.sin(t)))
        for i in range(n):
            q = [top, rim(i, .55), rim(i + 1, .55), rim(i, 1), rim(i + 1, 1)]; e = [(p[0], p[1], p[2] - .13) for p in q[3:]]
            s.add(q + e, [(0, 1, 2), (1, 3, 4, 2), (3, 5, 6, 4)] if s.lod == 1 else [(0, 3, 4)], cols[i % len(cols)], 1, rough=.8)
        s.ball((top[0], top[1], top[2] + .03), .03, pole)
    def chair(s, x, y, deg, col=WOOD, seat=.45):
        a = -math.radians(deg); c, q = math.cos(a), math.sin(a); P = lambda u, v, z: (x + u * c - v * q, y + u * q + v * c, z)
        s.box(P(0, 0, seat - .02), (.42, .42, .03), col, a)
        for u in (-1, 1):
            s.tube(P(u * .19, -.19, 0), P(u * .19, -.2, .86), .014, col); s.tube(P(u * .19, .19, 0), P(u * .19, .19, seat), .014, col)
        s.box(P(0, -.2, .72), (.4, .02, .22), col, a)
    def table(s, x, y, r, hgt, col, round_=True):
        if round_: s.tube((x, y, hgt - .025), (x, y, hgt), r, col, n=14 if s.lod == 1 else 8); s.tube((x, y, 0), (x, y, hgt), .03, METAL); s.tube((x, y, 0), (x, y, .025), r * .55, METAL, n=8)
        else: s.box((x, y, hgt), (r * 2, r * 1.4, .03), col)
    def sack(s, x, y, col=SACK, hgt=.7): s.ball((x, y, hgt * .45), .24, s.tint(col), (8, 5) if s.lod == 1 else (5, 3), hgt / .5, .95); s.ball((x + .02, y, hgt * .95), .09, s.tint(col), (5, 3))
    def bag(s, x, y, col, big=False):
        w, d, t = (.42, .24, .62) if big else (.34, .16, .3); a = s.rng.uniform(0, 3.1); s.box((x, y, t / 2 + .03), (w, d, t), col, a, rough=.6)
        if s.lod == 1: s.box((x, y, t + (.16 if big else .08)), (w * .5, .02, .02), WOOD2, a); s.box((x, y, t + (.1 if big else .05)), (.015, .02, .12), WOOD2, a)
    def line(s, p, q, w, col, z=.012, rough=.9):
        p, q = np.array(p, float), np.array(q, float); d = q - p; n = np.array([-d[1], d[0]]) / max(1e-9, np.hypot(*d)) * w / 2; s.add([(*(p - n), z), (*(q - n), z), (*(q + n), z), (*(p + n), z)], [(0, 1, 2, 3)], col, rough=rough)
    def circle(s, x, y, r, w, col, n=36, z=.012, a0=0., a1=360.):
        t = np.radians(np.linspace(a0, a1, n + 1)); V = [(x + k * math.cos(b), y + k * math.sin(b), z) for b in t for k in (r - w / 2, r + w / 2)]; s.add(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], col, rough=.9)
    def goal(s, x, y, deg, w=7.32, hgt=2.44, dep=1.8):
        s.at(x, y, 0, deg); W = h("e4e2dc"); r = .05
        for u in (-1, 1): s.tube((u * w / 2, 0, 0), (u * w / 2, 0, hgt), r, W); s.tube((u * w / 2, 0, hgt), (u * w / 2, -dep, 0), .02, W)
        s.tube((-w / 2, 0, hgt), (w / 2, 0, hgt), r, W); st = .3 if s.lod == 1 else .8; L = lambda p, q: s.tube(p, q, .008 if s.lod == 1 else .012, W, n=3, caps=False)
        for u in np.arange(-w / 2, w / 2 + .01, st): L((u, 0, hgt), (u, -dep, 0))
        for k in np.arange(0, 1.01, st / math.hypot(dep, hgt)):
            L((-w / 2, -dep * k, hgt * (1 - k)), (w / 2, -dep * k, hgt * (1 - k)))
            for u in (-1, 1): L((u * w / 2, -dep * k, hgt * (1 - k)), (u * w / 2, -dep * k, 0))
    def mesh(s, bpy, name, pts, extra):
        """pts: rows of loose points for people. Returns the joined mesh."""
        nv = s.n; V = np.concatenate(s.v + [np.array([p[:3] for p in pts], float).reshape(-1, 3)]) if s.v or pts else np.zeros((0, 3)); me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], s.f)
        if s.f: me.polygons.foreach_set("material_index", s.m); me.polygons.foreach_set("use_smooth", s.sm)
        m = len(pts); C = np.concatenate(s.c + [np.ones((m, 4))]); A = np.concatenate(s.a + [np.array([p[:2] for p in pts], float).reshape(-1, 2)])
        me.attributes.new("crd_col", "FLOAT_COLOR", "POINT").data.foreach_set("color", C.astype(np.float32).ravel()); me.attributes.new("anc", "FLOAT2", "POINT").data.foreach_set("vector", A.astype(np.float32).ravel())
        for n, t, i, d in (("rot", "FLOAT", 3, 0.), ("size", "FLOAT", 4, 1.), ("pick", "INT", 5, 0), ("grp", "INT", 6, 0)):
            me.attributes.new(n, t, "POINT").data.foreach_set("value", np.concatenate([np.full(nv, -1 if n == "grp" else d), [p[i] for p in pts]]).astype(np.int32 if t == "INT" else np.float32))
        if any(k is not None for k in extra):
            K = np.zeros((63, len(V), 3), np.float32)
            for j, k in enumerate(extra): K[:, nv + j] = pts[j][:3] if k is None else k
            for f in range(63): me.attributes.new(f"k_{f}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", K[f].ravel())
        me.update(calc_edges=True); return me
