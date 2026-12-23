"""Caverns 100-200 m wide for the cut faces and rims (CONTRACT 11), on top of deepkit. The hollow and its big things go into MAIN (they must read from 600 m and in the fold),
small things into CUT: d.fine() ... d.fine() around them. Openings live in countries/<cc>/deepmap.py, builders in countries/<cc>/big.py"""
from deepkit import *
from mathutils import Matrix
class Big(Deep):
    def __init__(s, f, mats): super().__init__(f, mats); s.b2 = s.cut = Build()
    def fine(s): s.b, s.b2 = s.b2, s.b; return s
    def hollow(s, ext, nat, depth, seed, built=(), step=1., amp=1.1, mat="rock"):
        """nat = sd function of the natural cavern (depth metres deep, uneven back wall), built = [(sd function, depth)] for passages and rooms"""
        def dep(x, z, q):
            v = nat(x, z); o = np.where(v < .15, depth * np.sqrt(np.clip(-v / 10., 0, 1)) * (1 + .60 * fbm(np.asarray(x) / 26. + seed, np.asarray(z) / 30., 3, seed + 4)), 0.)
            for g, D_ in built: o = np.maximum(o, (D_(x, z) if callable(D_) else D_) * ss(.25, -.5, g(x, z)))
            return np.maximum(o, 1.5)
        return s.cavity(ext, dep, step, mat, amp=amp, flare=.35, seed=seed)
    def pillar(s, x, y, r, mm, n=16, z=None, rough=.10, waist=.62):
        """natural pillar from the real ceiling to the real floor"""
        a, b = (s.ceil(x, y), s.floor(x, y)) if z is None else z
        if a is None or a - b < 3: return
        t = np.linspace(0, 1, 30); s.b.tube(np.c_[x + .25 * r * np.sin(t * 5 + x), 0 * t + y, a + 1.5 - (a - b + 3.) * t], r * (waist + (1.25 - waist) * np.abs(2 * t - 1) ** 2.4) * (1 + rough * np.sin(t * 37 + x) + rough * .6 * np.sin(t * 81 + 2 * x)), n, s.m[mm])
    def prism(s, a, b, r, mm, n=6, tip=.10):
        a, b = np.array(a, float), np.array(b, float); s.b.tube([a, a + (b - a) * .5, a + (b - a) * (1 - tip), b], [r, r * .97, r * .92, .02], n, s.m[mm])
    def bones(s, P, r, mm, n=6): s.b.tube(P, r, n, s.m[mm])
    def skeleton(s, x, y, z, L, mm="bone", d=1, kind="long", rise=.0):
        """dinosaur on its feet, side view, L metres from snout to tail, d = direction. kind long (sauropod) or hunter"""
        k = L / 30.; hip, sh = (.30, .28) if kind == "long" else (.05, .40); u = np.linspace(0, 1, 60)
        if kind == "long": zz = np.interp(u, [0, .05, .30, .42, .55, .75, 1.], [15.5, 15., 7.8, 7.2, 7.6, 3.4, 1.2]) * k
        else: zz = np.interp(u, [0, .06, .22, .34, .50, .75, 1.], [12.6, 12.3, 9.8, 9.2, 9., 9.6, 10.6]) * k
        X = x + d * (u - .42) * L * (.92 if kind == "long" else .84); sp = np.c_[X, y + .35 * k * np.sin(u * 7), z + zz]; s.b.tube(sp, np.interp(u, [0, .1, .35, .55, 1], [.14, .20, .36, .34, .03]) * k * (1 + .34 * np.sin(u * 188)), 7, s.m[mm])
        for i in range(2, 58): h = np.interp(u[i], [0, .3, .5, 1], [.35, 1.0, 1.15, .10]) * k; s.b.box(tuple(sp[i] + (0, 0, h * .5)), (.09 * k, .07 * k, h), s.m[mm], 0)                                   # spines
        for i in range(19, 32):                                                                                          # ribs
            R_ = (2.3 if kind == "long" else 1.8) * k * math.sin((i - 17) / 16 * math.pi) ** .5; a = np.linspace(0, 2.35, 9)
            for q in (-1, 1): s.b.tube(np.c_[np.full(9, sp[i, 0]) - d * .5 * k * (1 - np.cos(a)) * .5, sp[i, 1] + q * R_ * .72 * np.sin(a), sp[i, 2] - R_ * (1 - np.cos(a)) * .95], np.linspace(.12, .05, 9) * k, 5, s.m[mm])
        def leg(i, q, l, bend, r0): p = sp[i]; H = p[2] - z; K_ = [(p[0], p[1] + q * .9 * k, p[2] - .2 * k), (p[0] + d * bend * k, p[1] + q * 1.1 * k, z + H * .52), (p[0] - d * bend * .5 * k, p[1] + q * 1.1 * k, z + H * .10), (p[0] - d * 1.0 * k, p[1] + q * 1.1 * k, z + .12 * k)]; s.b.tube(K_[:2], [r0 * k, r0 * .7 * k], 7, s.m[mm]); s.b.tube(K_[1:3], [r0 * .72 * k, r0 * .5 * k], 7, s.m[mm]); s.b.tube(K_[2:], [r0 * .6 * k, r0 * .4 * k], 7, s.m[mm])
        [leg(32, q, 1., -.7 * q, .42) for q in (-1, 1)]; [leg(19, q, 1., .6 * q, .34) for q in (-1, 1)] if kind == "long" else [s.b.tube([sp[17] + (0, q * .8 * k, -.6 * k), sp[17] + (-d * .9 * k, q * 1. * k, -2. * k), sp[17] + (-d * 1.6 * k, q * 1. * k, -1.7 * k)], [.13 * k, .09 * k, .04 * k], 6, s.m[mm]) for q in (-1, 1)]
        h = sp[0]; S_ = (1.4 if kind == "long" else 3.0) * k; [s.b.tube([h + (0, q * .16 * S_, .1 * S_), h + (-d * .45 * S_, q * .15 * S_, .02 * S_), h + (-d * 1.0 * S_, 0, -.12 * S_)], [.17 * S_, .13 * S_, .05 * S_], 7, s.m[mm]) for q in (-1, 1)]; s.b.tube([h + (0, 0, -.12 * S_), h + (-d * .5 * S_, 0, -.36 * S_), h + (-d * .92 * S_, 0, -.34 * S_)], [.08 * S_, .07 * S_, .03 * S_], 6, s.m[mm])
        [s.b.box(tuple(h + (-d * (.35 + .075 * i) * S_, q * .10 * S_, -.18 * S_)), (.03 * S_, .03 * S_, .15 * S_), s.m[mm], 0) for i in range(9) for q in (-1, 1)] if kind != "long" else None
    def scaffold(s, x0, x1, y, z0, z1, mm="iron", deck="wood", dx=2.4, dz=2.1):
        xs = np.arange(x0, x1 + .1, dx); [s.b.box((x, y + q, (z0 + z1) / 2), (.07, .07, z1 - z0), s.m[mm], 0) for x in xs for q in (0, 1.3)]
        for zz in np.arange(z0 + dz, z1, dz): s.b.box(((x0 + x1) / 2, y + .65, zz), (x1 - x0, 1.25, .07), s.m[deck], 0); [s.b.box(((x0 + x1) / 2, y, zz + q), (x1 - x0, .04, .04), s.m[mm], 0) for q in (.5, 1.)]
    def finish(s, C, name, kind="eg", act=None, seed=5):
        for i, v in enumerate(s.b2.V): s.b2.V[i] = s.warp(v) @ s.M[:3, :3].T + s.M[:3, 3]
        o = s.out(name, C["MAIN"], kind, act, seed)
        if s.b2.V: s.b2.out(name + "_fine", list(s.mats.values()), C["CUT"])
        return o
    def shared(s, C, name, v, t, mm, P, coll="MAIN"):
        """one mesh, many places: P = (x, y, z, scale, turn). returns the objects"""
        b = Build(); b.add(np.asarray(v), tris=t, mat=0, smooth=True); o = b.out(name, [s.mats[mm]], C[coll]); L_ = [o]
        for _ in P[1:]: q = o.copy(); q.name = name; C[coll].objects.link(q); L_.append(q)
        for q, (x, y, z, k, a) in zip(L_, P): x, y, z = s.warp((x, y, z)).ravel(); q.matrix_world = Matrix(s.M.tolist()) @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Scale(k, 4)
        return L_
