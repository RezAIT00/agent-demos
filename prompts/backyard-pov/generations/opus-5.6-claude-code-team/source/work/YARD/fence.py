"""three fences + gate + side gaps. Every board is its own mesh. Boards bought together: tone varies a little, a few odd ones."""
from yl import *
MIX = ["old_planks_02", "brown_planks_03", "weathered_planks", "weathered_brown_planks", "wood_planks_grey"]
def run(name, p0, d, n, Ln, rails_in, col, r, special={}, gate=None, silver=.45, h=L.FENCE["h"], zbase=None, sink=()):
    """p0 start (x,y), d unit dir along, n unit normal INTO our yard, rails_in: rails+posts on our side"""
    d, n = np.array([*d, 0.0]), np.array([*n, 0.0]); up = np.array((0, 0, 1.0)); b = Buf(); mats = [wood(s) for s in MIX]
    ps = [0.0]
    while ps[-1] < Ln - 3.1: ps.append(ps[-1] + r.uniform(2.28, 2.52))
    if Ln - ps[-1] > 1.6 and Ln > 2.6: ps.append((ps[-1] + Ln) / 2 + r.uniform(-.1, .1))
    ps = ps + [Ln]
    if gate: ps = [q for q in ps if q < gate[0] - .55 or q > gate[1] + .55] + [gate[0] - .046, gate[1] + .046]   # gate hangs between its own posts
    ps = np.array(sorted(ps)); lean = r.normal(0, .014, len(ps)); lean[r.integers(1, max(2, len(ps) - 1))] += .035 * (1 if r.random() < .7 else -1); along = r.normal(0, .010, len(ps)); htop = r.normal(0, .018, len(ps)); sg = np.zeros(len(ps))
    for q, h_, g_ in sink: k = int(np.argmin(np.abs(ps - q))); htop[k] -= h_; sg[min(k, len(ps) - 2)] = g_          # a post that has gone down, and the panel after it hanging between its posts
    def sag(s): k = int(np.clip(np.searchsorted(ps, s, side='right') - 1, 0, len(ps) - 2)); return sg[k] * math.sin(math.pi * (s - ps[k]) / (ps[k + 1] - ps[k]))
    at = lambda s, z: np.array([*p0, 0.0]) + d * s + n * (np.interp(s, ps, lean) * z) + up * (z + gz(*(np.array(p0) + d[:2] * s)) if zbase is None else z + zbase)
    zr = [.30, .98, 1.56]; rj = r.normal(0, .02, (len(ps), 3))
    railz = lambda s: [zr[k] + np.interp(s, ps, rj[:, k]) for k in range(3)]
    sign = -1 if rails_in else 1   # boards' visible face at offset 0. rails either in front (toward n) or behind
    # posts
    for i, s in enumerate(ps):
        off = n * (.040 + .045 if rails_in else -.018 - .040 - .045); hh = h + .03 + htop[i] + r.uniform(-.05, .06); q = at(s, -.12) + off; ax = up + n * lean[i] + d * along[i]; ax /= np.linalg.norm(ax); X = np.cross(ax, n); X /= np.linalg.norm(X)
        board(b, q + n * .045 * (1), np.stack([X, -n, ax], 1), hh + .12, .092, .09, "wood_planks_grey" if r.random() < .5 else "old_planks_02", r, MIX.index("old_planks_02"), (r.uniform(.8, 1.05), r.uniform(.4, .8), 0, r.random()), twist=r.normal(0, .03), crack=r.choice([0, .2, .35]), nz=8, rag=.003, end_rag=.006)
    # rails, between posts, slightly sagging
    for i in range(len(ps) - 1):
        for k in range(3):
            if gate and gate[0] < (ps[i] + ps[i + 1]) / 2 < gate[1]: continue
            a, e = at(ps[i], zr[k] + rj[i, k]), at(ps[i + 1], zr[k] + rj[i + 1, k]); off = n * (.040 if rails_in else -.018); a, e = a + off, e + off; v = e - a; l = np.linalg.norm(v); v /= l; Z = np.cross(n, v)
            board(b, a + v * -.03, np.stack([Z, -n, v], 1), l + .06, r.uniform(.082, .094), .038, MIX[(k + i) % 2], r, (k + i) % 2, (r.uniform(.82, 1.1), r.uniform(.3, .8), 0, r.random()), bow=0, cup=0, nz=10, rag=.004, side=-sg[i] * (1 if Z[2] > 0 else -1))
    # boards
    s, i = .01, 0; sc = r.choice(5, 400, p=[.46, .26, .10, .10, .08])
    while s < Ln - .05:
        W = r.uniform(.136, .150) if r.random() < .92 else r.choice([.098, .118, .172]); W = min(W, Ln - s); c = s + W / 2; gap = abs(r.normal(.0045, .003)) + .001 + (r.uniform(.006, .014) if r.random() < .10 else 0)
        if gate and gate[0] < c < gate[1]: s += W + gap; i += 1; continue
        sp = special.get(i, ""); k = int(sc[i]); tone = [float(np.clip(r.lognormal(-.03, .19), .58, 1.45)), float(np.clip(r.normal(silver, .2), 0, .95)), float(r.random() < .05) * .12, r.random()]
        ht = h + np.interp(c, ps, htop) + r.normal(0, .010) + (r.normal(0, .028) if r.random() < .15 else 0); z0 = r.uniform(-.03, .03); tilt = r.normal(0, .004) + np.interp(c, ps, along) * .8; lz = railz(c); rails = [q - z0 for q in lz]; dz = -sag(c); push = abs(r.normal(0, .0015))
        if sp == "new": tone[:3] = [1.0, .05, .72]; k = 0; ht += .012
        if sp == "slipped": dz -= .115; tilt = .050; z0 = -.02
        if sp == "short": ht -= .06
        ln = ht - z0
        if sp == "broken": z0 = .34; ln = ht - z0
        lean_ = np.interp(c, ps, lean); ax = up + n * lean_ + d * tilt; ax /= np.linalg.norm(ax); X = np.cross(ax, n); X /= np.linalg.norm(X); Y = -n; o = at(c, z0) + up * dz + n * (push if not rails_in else -push)
        if sp == "slipped": o = o - d * .035
        cr = r.uniform(.10, .5) if r.random() < .22 else 0
        board(b, o, np.stack([X, Y, ax], 1), ln, W, r.uniform(.015, .019), MIX[k], r, k, tuple(tone), None if rails_in else rails, cup=r.normal(0, .0022), twist=r.normal(0, .018), bow=r.normal(0, .004), crack=cr, nz=12, rag=.0035, dogear=0 if r.random() < .06 or sp in ('new', 'broken') and name != 'fence_right' else float(r.uniform(.024, .034)), end_rag=.03 if sp == "broken" else .005, vscale=1.0 if k != 1 else 1.7)
        s += W + gap; i += 1
    if gate:
        g0, g1 = gate[0] + .02, gate[1] - .02; piv = at(g0, 0) + n * .02; sag = -.013; Xg = d * math.cos(sag) + up * math.sin(sag); Zg = -d * math.sin(sag) + up * math.cos(sag); q = g0; w = (g1 - g0) / 7
        for j in range(7):
            board(b, piv + Xg * (w * (j + .5)) + Zg * (.07 + r.normal(0, .004)), np.stack([Xg if np.cross(Xg, -n) @ Zg > 0 else -Xg, -n, Zg], 1), h - .10 + r.normal(0, .006), w - .004, .017, MIX[[0, 0, 1, 0, 0, 1, 0][j]], r, [0, 0, 1, 0, 0, 1, 0][j], (r.uniform(.85, 1.1), r.uniform(.3, .6), 0, r.random()), cup=r.normal(0, .0015), nz=10)
        for zz, ln_ in ((.34, 1), (1.42, 1)):
            board(b, piv + Zg * zz + n * .032, np.stack([np.cross(n, Xg), -n, Xg], 1), g1 - g0, .095, .030, MIX[0], r, 0, (.95, .5, 0, r.random()), nz=8)
        v = Xg * (g1 - g0 - .10) + Zg * 1.0; l = np.linalg.norm(v); v /= l; board(b, piv + Xg * .05 + Zg * .38 + n * .031, np.stack([np.cross(n, v), -n, v], 1), l, .09, .028, MIX[0], r, 0, (.9, .5, 0, r.random()), nz=8)
        m = Buf(); 
        for zz in (.34, 1.42):   # T hinges
            tube(m, [piv + Zg * zz + n * .036 + Xg * t for t in np.linspace(0.0, .34, 6)], np.linspace(.024, .010, 6), 8, sq=np.full(6, .16)); box(m, piv + Zg * zz + n * .026 - Xg * .035, (.045, .012, .15), np.stack([Xg, n, Zg], 1), bev=.002)
        m.obj(name + "_gate_iron", [iron()], col); G_ = piv + Xg * (g1 - g0 - .02) + Zg * 1.12 + n * .045
    return b.obj(name, mats, col), (G_ if gate else None)
_m = {}
def iron(name="iron", base=(.018, .017, .016), rust=.55):
    if name in _m: return _m[name]
    g = G(name); p = g.geo(); n = g.noise(p, 45, 8, .7); k = g.mul(g.step(n, .45, .62), rust); g.done(g.mix(base, g.mix((.16, .055, .018), (.05, .022, .012), g.noise(p, 160, 3)), k), g.add(.42, g.mul(k, .45)), g.bump(n, .001, .6), Metallic=g.sub(.5, g.mul(k, .5))); _m[name] = g.m; return g.m
def build(col):
    F = L.FENCE; c = bpy.data.collections.new("YARD_fence"); col.children.link(c)
    run("fence_left", (F["left_x"], -.1), (0, 1), (1, 0), 17.1, False, c, R(11), {30: "short"}, silver=.7)
    run("fence_rear", (F["left_x"], F["rear_y"]), (1, 0), (0, -1), 16.0, False, c, R(27), {58: "new", 71: "slipped", 33: "broken", 90: "short"}, silver=.72, sink=((4.9, .035, .030), (11.8, .025, .020)))
    _, latch = run("fence_right", (F["right_x"], -.1), (0, 1), (-1, 0), 17.1, True, c, R(34), {47: "new", 48: "new", 63: "slipped", 82: "short"}, gate=(.75, 1.72), silver=.85, sink=((4.6, .045, .036), (9.3, .030, .024), (13.8, .0, .018)))
    E = L.HOUSE_EXT; run("gap_right", (E["x1"], -.1), (1, 0), (0, 1), F["right_x"] - E["x1"] - .01, False, c, R(5), silver=.4)
    run("gap_left", (F["left_x"], -.1), (1, 0), (0, 1), E["x0"] - F["left_x"], False, c, R(8), silver=.4)
    lt = place(weather(ph_model("gate_latch_01", "1k", c), "latch"), *latch[:2], latch[2], yaw=90, name="gate_latch"); print("latch dims", tuple(lt.dimensions))
