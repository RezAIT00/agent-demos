"""The iris that is also the ground of the round city. Polar grid (theta, q): q = 0 lake shore / pupil edge, q = 1 iris root."""
import numpy as np, os
from ey_util import *
import ey_time as TM

HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, "cache")
R = TM.R_IRIS; QC, QR2 = .30, .65          # collarette (ring boulevard), second ring canal


def radius(q, P): return P + q * (R + .6 - P)


def base_z(q):
    """slope of the ground: shore 0, collarette about 5, falls to the root"""
    return 5.2 * sstep(-.02, .27, q) - 1.1 * sstep(.33, .5, q) - 3.6 * sstep(.55, 1.0, q)


def maps(nt=4096, nq=640, seed=7):
    fn = os.path.join(CACHE, "iris_v7_%d_%d.npz" % (nt, nq))
    if os.path.exists(fn): d = np.load(fn); return d["h"], d["c"], d["m"]
    rg = np.random.default_rng(seed); q = np.linspace(0, 1, nq); th = np.arange(nt) / nt * 2 * np.pi
    # --- crypts: holes between fibre bundles, bigger just outside the collarette
    D = np.zeros((nt, nq), np.float32); hole = np.zeros((nt, nq), np.float32); rim = np.zeros((nt, nq), np.float32)
    cr = [(-.022, .385, .078, .098, True)]                       # the crypt we fly into
    for k in range(460):
        big = k < 46
        c = (rg.uniform(0, 2 * np.pi), rg.normal(.39, .035) if big else rg.choice([rg.uniform(.05, .27), rg.uniform(.42, .86)]))
        a, b = ((rg.uniform(.022, .052), rg.uniform(.04, .095)) if big else (rg.uniform(.005, .013), rg.uniform(.015, .05)))
        if c[1] < .3 and not big: a *= .8; b *= .7
        if all(abs((c[0] - e[0] + np.pi) % (2 * np.pi) - np.pi) > (a + e[2]) * 1.02 or abs(c[1] - e[1]) > (b + e[3]) * .92 for e in cr): cr.append((c[0], c[1], a, b, big))
    for tc, qc, a, b, big in cr:
        i0, i1 = int((tc - 3 * a) / (2 * np.pi) * nt), int((tc + 3 * a) / (2 * np.pi) * nt) + 1; j0, j1 = max(0, int((qc - 1.6 * b) * nq)), min(nq, int((qc + 1.6 * b) * nq) + 1)
        ii = np.arange(i0, i1); x = (ii / nt * 2 * np.pi - tc)[:, None]; y = ((q[j0:j1] - qc) / b)[None]
        w = a * np.sqrt(np.maximum(0, 1 - np.minimum(1, np.abs(y)) ** 1.7)); ax = np.abs(x)      # half width of the hole here
        off = np.where(ax < w, 0, (ax - w) * (3 * a) / np.maximum(3 * a - w, 1e-6)); D[np.ix_(ii % nt, np.arange(j0, j1))] += (np.sign(x) * off - x).astype(np.float32)
        wv = rg.uniform(0, 6, 3); an_ = np.arctan2(y, x / a); d = np.sqrt((x / a) ** 2 + np.abs(y) ** 1.7) * (1 + .13 * np.sin(2 * an_ + wv[0]) + .11 * np.sin(3 * an_ + wv[1]) + .07 * np.sin(5 * an_ + wv[2])); s = np.ix_(ii % nt, np.arange(j0, j1))
        hole[s] = np.maximum(hole[s], (1 - sstep(.62 if a > .07 else .55, 1.12, d)) * (1 if big else .6)); rim[s] = np.maximum(rim[s], np.exp(-((d - 1.2) / .26) ** 2) * (.55 if big else .2))
    D = blur(D, 1.5, (True, False))
    # --- fibres in unwarped space
    wander = noise2((nt, nq), (9, 3), 3, 3, (True, False)) * .035 + noise2((nt, nq), (60, 5), 4, 2, (True, False)) * .006
    T_ = (th[:, None] + D + wander) / (2 * np.pi) * nt
    def warp(a):
        i = np.floor(T_).astype(int); f = (T_ - i).astype(np.float32); j = np.arange(nq)[None]; return a[i % nt, j] * (1 - f) + a[(i + 1) % nt, j] * f
    strands = np.zeros((nt, nq), np.float32); tone = np.zeros((nt, nq), np.float32); x = np.arange(nt)
    def lay(n, wid, hgt, qlo, qhi, amp, s0):
        for k in range(n):
            t0 = rg.uniform(0, nt); a = rg.uniform(*qlo); b = rg.uniform(*qhi); w0 = rg.uniform(*wid) * nt / 4096; h0 = rg.uniform(*hgt); tn = rg.uniform(-1, 1)
            j = np.arange(int(a * nq), max(int(a * nq) + 4, int(b * nq))); j = j[j < nq]; u = (j - j[0]) / max(1, len(j) - 1)
            path = t0 + amp * nt / 4096 * (np.sin(u * rg.uniform(2, 9) + rg.uniform(0, 6)) * rg.uniform(.2, 1) + (u - .5) * rg.normal(0, 1.6)); ww = w0 * (.55 + .45 * np.sin(np.pi * np.clip(u * 1.1, 0, 1)) + .15 * np.sin(u * 23 + k)); hh = h0 * np.minimum(1, np.minimum(u, 1 - u) * 12) * (.85 + .15 * np.sin(u * 31 + k * 3))
            W = int(3 * w0) + 2; o = np.arange(-W, W + 1); ii = (np.floor(path).astype(int)[None] + o[:, None]); v = hh[None] * np.sqrt(np.maximum(0, 1 - ((ii - path[None]) / (1.6 * ww[None])) ** 2)).astype(np.float32); ii %= nt; J = np.broadcast_to(j[None], ii.shape)
            up = v > strands[ii, J]; strands[ii[up], J[up]] = v[up]; tone[ii[up], J[up]] = tn
    lay(1500, (3.5, 8), (.35, .7), (.24, .55), (.7, 1.0), 14, 0)      # deep outer bundles
    lay(1100, (2.2, 4.5), (.4, .8), (0, .06), (.22, .34), 5, 0)          # fine sphincter fibres
    lay(1700, (2.4, 5.5), (.6, 1.0), (.26, .6), (.5, 1.0), 16, 0)       # top fibres
    lay(260, (3.5, 6.5), (.95, 1.25), (.2, .34), (.55, .98), 20, 0)     # thick pale trabeculae
    fine = np.abs(noise2((nt, nq), (700, 5), 11, 2, (True, False))); fine = 1 - np.clip(fine * 3, 0, 1)
    S = warp(strands); Tn = warp(tone); Fi = warp(fine)
    zig = QC + .022 * noise1(nt, 5, 3, base=22)[:, None] + .008 * noise1(nt, 6, 2, base=90)[:, None]
    col = np.exp(-((q[None] - zig) / .028) ** 2)                                   # collarette ridge
    col *= .65 + .35 * noise2((nt, nq), (160, 8), 9, 2, (True, False))
    furrow = np.zeros(nq); 
    fr = np.zeros((nt, nq), np.float32)
    for k, qf in enumerate((.52, .62, .71, .79, .86)): fr += np.exp(-((q[None] - qf - .012 * noise1(nt, 30 + k, 2, base=7)[:, None]) / .011) ** 2) * (.5 + .5 * noise1(nt, 60 + k, 2, base=9)[:, None])
    h = 1.15 * S + .16 * Fi + .95 * col + .35 * rim - 2.1 * hole - .55 * fr
    h *= sstep(-.01, .05, q)[None] * (1 - .5 * sstep(.9, 1, q))[None]
    # --- colour (linear)
    def rampc(t, st):
        ps = [s[0] for s in st]; return np.stack([np.interp(t, ps, [s[1][i] for s in st]) for i in range(3)], -1).astype(np.float32)
    qv = q[None] + .035 * noise2((nt, nq), (26, 5), 12, 3, (True, False)) + .02 * Tn
    deep = rampc(qv, [(0, (.10, .030, .006)), (.2, (.16, .055, .008)), (.33, (.12, .065, .010)), (.45, (.045, .055, .014)), (.7, (.012, .042, .026)), (.92, (.004, .014, .012)), (1, (.001, .003, .003))])
    top = rampc(qv, [(0, (.52, .19, .035)), (.14, (.80, .36, .055)), (.29, (.95, .52, .10)), (.38, (.62, .52, .13)), (.5, (.33, .47, .15)), (.7, (.14, .36, .20)), (.88, (.04, .13, .10)), (.96, (.006, .02, .018)), (1, (.001, .003, .003))])
    k = np.clip(.15 + .85 * S + .15 * (Fi - .5) + .25 * col - .9 * hole + .10 * Tn, 0, 1)[..., None]
    c = deep + (top - deep) * k ** 1.25
    fleck = sstep(.33, .55, noise2((nt, nq), (18, 4), 21, 4, (True, False)))[..., None] * .75; c = c * (1 - fleck) + c * np.array([1.15, .55, .25], np.float32) * fleck
    c *= (1 - .75 * hole)[..., None]; m = np.stack([S, hole, col], -1).astype(np.float32)
    h, c = h.astype(np.float32), np.clip(c, 0, 2).astype(np.float32); os.makedirs(CACHE, exist_ok=True); np.savez(fn, h=h, c=c, m=m, T=(T_ / nt).astype(np.float32), cr=np.array([e[:4] for e in cr if e[4]])); return h, c, m


def positions(P, h, nt, nq, canal_cut=True):
    th = (np.arange(nt) / nt * 2 * np.pi)[:, None]; q = np.linspace(0, 1, nq)[None]; r = radius(q, P); z = base_z(q) + h * .85
    return np.stack([r * np.cos(th), r * np.sin(th), np.broadcast_to(z, r.shape if r.shape[0] == nt else (nt, nq))] if False else np.broadcast_arrays(r * np.cos(th), r * np.sin(th), z), -1).reshape(-1, 3)


def build(col, mat, nt=4096, nq=640):
    h, c, m = maps(nt, nq); th = np.arange(nt) / nt * 2 * np.pi; q = np.linspace(0, 1, nq)
    # canal beds: 12 grooves, 1 unit wide while the lake is 20 wide
    d = np.abs((th * 6 / np.pi + .5) % 1 - .5) * np.pi / 6; dist = d[:, None] * radius(q, 20)[None]; cut = 1 - sstep(.45, .85, dist); av = np.abs((th * 6 / np.pi) % 1 - .5) * np.pi / 6; adist = av[:, None] * radius(q, 20)[None]
    h2 = h * (1 - .8 * cut) - .55 * cut; h2 = h2 * (1 - .6 * (1 - sstep(.3, .8, adist)))
    cr = np.load(os.path.join(CACHE, "iris_v7_4096_640.npz"))["cr"]; road = np.full((nt, nq), 9., np.float32)
    for tc, qc, a, b in cr:
        dq = np.abs(q - qc) < b * 1.1; dx = ((th - tc + np.pi) % (2 * np.pi) - np.pi)[:, None] * radius(q, 9.4)[None]; hit = (np.abs(dx) < 3.5) & dq[None]; road = np.where(hit & (np.abs(dx) < np.abs(road)), dx, road)
    fl = sstep(.35, .75, m[..., 1]); h2 = h2 * (1 - fl) + (-1.55 / .85) * fl                     # flat floors in the crypts
    ob = mesh_np("iris", positions(20., h2, nt, nq), grid_faces(nt, nq, True), mat=mat, col=col, attrs={"iris_c": np.concatenate([c, np.ones((nt, nq, 1), np.float32)], -1).reshape(-1, 4), "iris_m": m.reshape(-1, 3), "road": road.ravel()})
    ks = shape_keys(ob, [("small", positions(5., h2, nt, nq))]); kf(ks, 'key_blocks["small"].value', TM.FR, (20 - TM.pupil) / 15.)
    return ob, h2


def sink(ob):
    """the ropes dive under the ground where the city is back"""
    from ey_mats import relit
    ng = bpy.data.node_groups.new(P + "sink_gn", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = T(ng); N = ng.nodes
    a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = "FLOAT"; a.inputs["Name"].default_value = "q"; gi, go, sp = N.new("NodeGroupInput"), N.new("NodeGroupOutput"), N.new("GeometryNodeSetPosition")
    ng.links.new(gi.outputs[0], sp.inputs["Geometry"]); ng.links.new(t.vec(0., 0., relit(t, E(t, a.outputs["Attribute"])) * -3.4).s, sp.inputs["Offset"]); ng.links.new(sp.outputs[0], go.inputs[0]); md = ob.modifiers.new("sink", "NODES"); md.node_group = ng
    on = ((TM.FR >= 1692) & (TM.FR <= 1734)).astype(float); kf(ob, 'modifiers["sink"].show_render', TM.FR, on); kf(ob, 'modifiers["sink"].show_viewport', TM.FR, on)


def strands(col, mat, seed=21, seg=64, sides=8, n_out=2700, n_in=1700):
    """the fibres as real ropes that run round the crypts; they follow the pupil like the ground does"""
    nt, nq = 4096, 640; h, c, m = maps(nt, nq); d = np.load(os.path.join(CACHE, "iris_v7_%d_%d.npz" % (nt, nq))); Tm = d["T"]; r = np.random.default_rng(seed); t = np.linspace(0, 1, seg); n = n_out + n_in; out = np.arange(n) < n_out
    q0 = np.where(out, r.uniform(.245, .56, n) ** 1.0, r.uniform(-.004, .03, n)); q0 = np.where(out & (r.random(n) < .62), r.uniform(.245, .33, n), q0); q1 = np.where(out, r.uniform(.62, 1.0, n), r.uniform(.25, .345, n)); Q = q0[:, None] + (q1 - q0)[:, None] * t[None]
    ph = r.uniform(0, 1, n)[:, None] + (.0022 * np.sin(Q * r.uniform(6, 26, n)[:, None] + r.uniform(0, 6, n)[:, None]) + .0009 * np.sin(Q * r.uniform(40, 90, n)[:, None] + r.uniform(0, 6, n)[:, None]) + r.normal(0, .0035, n)[:, None] * (t - .5)) * np.where(out, 1., .45)[:, None]
    th = np.zeros_like(Q); base = np.arange(nt) / nt
    J = np.clip(Q, 0, 1) * (nq - 1)
    for k in range(seg):                                   # invert the warp column by column
        j = np.clip(J[:, k].astype(int), 0, nq - 1)
        for jj in np.unique(j):
            i = np.where(j == jj)[0]; col_ = Tm[:, jj].astype(float); x = np.concatenate([col_ - 1, col_, col_ + 1]); x = np.maximum.accumulate(x + np.arange(3 * nt) * 1e-9); y = np.concatenate([base - 1, base, base + 1]); th[i, k] = np.interp(ph[i, k] % 1.0, x, y) + np.floor(ph[i, k])
    # ropes that would hide a crypt go away
    hx = m[(th * nt).astype(int) % nt, np.clip(J.astype(int), 0, nq - 1), 1].max(1); keep = (hx < .30) | (r.random(n) < .05); Q, th, J, out, q0, q1 = [a_[keep] for a_ in (Q, th, J, out, q0, q1)]; n = len(out)
    # smooth sideways steps
    for _ in range(14): th[:, 1:-1] = .25 * th[:, :-2] + .5 * th[:, 1:-1] + .25 * th[:, 2:]
    ii = (th * nt).astype(int) % nt; jj = J.astype(int); hl = h[ii, jj] * .85; hl = np.maximum(hl, -.2)
    for _ in range(10): hl[:, 1:-1] = .25 * hl[:, :-2] + .5 * hl[:, 1:-1] + .25 * hl[:, 2:]
    lift = np.where(out, r.uniform(0, .85, n), r.uniform(-.1, .35, n))[:, None] * np.sin(np.pi * np.clip(t * 1.02, 0, 1))[None] ** .7
    dive = -.9 * (1 - sstep(0, .09, t)) - .9 * sstep(.90, 1, t); R0 = np.where(out, r.uniform(.09, .29, n), r.uniform(.085, .17, n)); thick = out & (r.random(n) < .07); R0[thick] *= 1.55; Z = base_z(Q) + .55 * hl + .25 + lift + dive[None]
    wid = (.55 + .45 * np.sin(np.pi * np.clip(t, .06, .94)))[None] * (1 + .12 * np.sin(Q * 70 + r.uniform(0, 6, n)[:, None]))
    def verts(P_):
        rr = radius(Q, P_); C = np.stack([rr * np.cos(th * 2 * np.pi), rr * np.sin(th * 2 * np.pi), Z], -1); T_ = np.gradient(C, axis=1); T_ /= np.linalg.norm(T_, axis=-1, keepdims=True); A = np.cross(T_, [0, 0, 1.0]); A /= np.linalg.norm(A, axis=-1, keepdims=True); B = np.cross(A, T_); a = np.arange(sides) / sides * 2 * np.pi
        sq = np.clip(rr / radius(Q, 20.), .55, 1)[..., None, None]; return (C[:, :, None] + (R0[:, None] * wid)[..., None, None] * (sq * np.cos(a)[None, None, :, None] * A[:, :, None] + np.sin(a)[None, None, :, None] * B[:, :, None])).reshape(-1, 3)
    i = np.arange(n)[:, None, None] * seg * sides; s_ = np.arange(seg - 1)[None, :, None] * sides; k = np.arange(sides)[None, None]; k2 = (k + 1) % sides; F = np.stack(np.broadcast_arrays(i + s_ + k, i + s_ + sides + k, i + s_ + sides + k2, i + s_ + k2), -1).reshape(-1, 4)
    tn = r.normal(0, 1, n)[:, None]; qv = Q + .045 * tn + .04 * (noise1(4096, 77, 3, base=14)[ii]); st = [(0, (.50, .17, .03)), (.13, (.80, .33, .05)), (.27, (1.0, .56, .11)), (.36, (.80, .60, .15)), (.46, (.42, .52, .15)), (.62, (.17, .42, .19)), (.80, (.07, .26, .17)), (.93, (.015, .07, .06)), (1.05, (.002, .008, .008))]
    ps = [a_[0] for a_ in st]; cc = np.stack([np.interp(qv, ps, [a_[1][k_] for a_ in st]) for k_ in range(3)], -1) * np.exp(.34 * r.normal(0, 1, n))[:, None, None]; pale = (r.random(n) < .16)[:, None, None]; cc = np.where(pale, cc * 1.05 + cc.mean(-1, keepdims=True) * np.array([.42, .40, .16]), cc)
    att = {"c": np.repeat(np.concatenate([cc, np.ones(cc.shape[:2] + (1,))], -1).reshape(-1, 4), sides, 0), "uvw": np.stack(np.broadcast_arrays((t[None] * (q1 - q0)[:, None] * 40)[..., None], np.arange(sides)[None, None] / sides, r.uniform(0, 100, n)[:, None, None]), -1).reshape(-1, 3), "q": np.repeat(Q.ravel(), sides)}
    ob = mesh_np("strands", verts(20.), F, mat=mat, col=col, attrs=att); ks = shape_keys(ob, [("small", verts(5.))]); kf(ks, 'key_blocks["small"].value', TM.FR, (20 - TM.pupil) / 15.); sink(ob); return ob


def crypt_town(names, libcol, col, h2, seed=9):
    """lit houses on the floor of the big crypts, along a golden street. names = list of (index, width in metres)"""
    import ey_city as CT; cr = np.load(os.path.join(CACHE, "iris_v7_4096_640.npz"))["cr"]; r = np.random.default_rng(seed); L = []; P0 = 9.4
    for k, (tc, qc, a, b) in enumerate(cr):
        rad = P0 + qc * 51.2; W, Ln = a * rad, b * 51.2; s0 = .060 if k == 0 else .050                     # units per metre
        for side in (-1, 1):
            for row in range(4 if k == 0 else 2):
                y = -Ln * .86
                while y < Ln * .86:
                    i, w = names[r.integers(len(names))]; w *= s0; x = side * (.20 + .28 + row * .52) * (1 if k == 0 else .9); y += w * .5
                    if (abs(x) / (W * .97)) ** 2 + (abs(y) / Ln) ** 2 < .80: L.append((tc + x / rad, qc + y / 51.2, side * np.pi / 2 + r.normal(0, .05), 0, s0 * r.uniform(.9, 1.15), 1., i))
                    y += w * .5 + .02 + (r.uniform(.1, .3) if r.random() < .12 else 0)
    print("crypt town:", len(L), "houses"); return CT.scatter("crypt_town", np.array(L), h2, libcol, col, tall=False, floor=-1.60)


def crypt_street(col, mat, water, seed=4, count=14):
    """what lies between the houses of a crypt: a golden canal with quays, lamps, strings of lanterns, market stalls, bridges and boats"""
    cr = np.load(os.path.join(CACHE, "iris_v7_4096_640.npz"))["cr"][:count]; r = np.random.default_rng(seed); P0 = 9.4; V, F, C_, E_, D_ = [], [], [], [], []; WV, WF = [], []
    cloth = [(.75, .06, .05), (.05, .42, .40), (.80, .36, .04), (.45, .05, .42), (.06, .16, .60), (.75, .70, .60)]; lan = [(1, .48, .12), (1, .20, .06), (.15, .85, .70), (1, .62, .22), (.90, .22, .60)]
    for k, (tc, qc, a, b) in enumerate(cr):
        rad = P0 + qc * 51.2; W, Ln = a * rad * .97, b * 51.2; ok = lambda x, y: (x / W) ** 2 + (abs(y) / Ln) ** 2 < .82
        def put(pts, c, e=0., dr=0.):
            i = len(V); V.extend([(tc + x / rad, qc + y / 51.2, z) for x, y, z in pts]); C_.extend([c] * len(pts)); E_.extend([e] * len(pts)); D_.extend([dr] * len(pts)); F.extend([(i, i + j, i + j + 1) for j in range(1, len(pts) - 1)])
        def box(x0, x1, y0, y1, z0, z1, c, e=0., dr=0.):
            for q in (((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), ((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)), ((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)), ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)), ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))): put(q, c, e, dr)
        def ball(x, y, z, R_, c, e, dr=0., n=8, m=5):
            t = np.linspace(0, np.pi, m + 1); f = np.arange(n + 1) / n * 2 * np.pi; Pt = lambda i, j: (x + R_ * np.sin(t[i]) * np.cos(f[j]), y + R_ * np.sin(t[i]) * np.sin(f[j]), z + R_ * 1.25 * np.cos(t[i]))
            for i in range(m):
                for j in range(n): put((Pt(i, j), Pt(i + 1, j), Pt(i + 1, j + 1), Pt(i, j + 1)), c, e, dr)
        ye = Ln * .84; ys = np.linspace(-ye, ye, 90); i0 = len(WV); WV.extend([(tc + x / rad, qc + y / 51.2, .025) for y in ys for x in np.linspace(-.118, .118, 7)]); WF.extend([(i0 + u * 7 + v, i0 + u * 7 + v + 1, i0 + u * 7 + v + 8, i0 + u * 7 + v + 7) for u in range(89) for v in range(6)])
        st = (.20, .155, .11)
        for u in range(89):
            for sg in (-1, 1): box(min(sg * .115, sg * .138), max(sg * .115, sg * .138), ys[u], ys[u + 1], -.02, .062, st if u % 2 else (.15, .115, .085)); put([(sg * .138, ys[u], .045), (sg * .27, ys[u], .035), (sg * .27, ys[u + 1], .035), (sg * .138, ys[u + 1], .045)], tuple(np.array(st) * r.uniform(.5, 1.0)))
        for y in np.arange(-ye, ye, .23):                                   # lamp posts
            for sg in (-1, 1):
                if ok(.2, y): x = sg * .155; box(x - .0035, x + .0035, y - .0035, y + .0035, .03, .19, (.03, .025, .02)); ball(x, y, .205, .0135, (1, .52, .16), 26.)
        for y in np.arange(-ye + .1, ye, .37):                               # strings of lanterns over the water
            if not ok(.25, y): continue
            yy = y + r.uniform(-.05, .05); y2 = yy + r.uniform(-.12, .12); n = 9; X = np.linspace(-.29, .29, n); Z = .40 - .13 * (1 - (X / .29) ** 2) + r.uniform(-.03, .05); Y = np.linspace(yy, y2, n)
            for i in range(n - 1): put([(X[i], Y[i], Z[i]), (X[i + 1], Y[i + 1], Z[i + 1]), (X[i + 1], Y[i + 1], Z[i + 1] + .004), (X[i], Y[i], Z[i] + .004)], (.02, .02, .02))
            c = lan[r.integers(len(lan))]
            for i in range(1, n - 1): ball(X[i], Y[i], Z[i] - .017, .0125, c if i % 2 else lan[0], 15.)
        for y in np.arange(-ye + .06, ye, .155):                              # market stalls
            for sg in (-1, 1):
                if r.random() < .22 or not ok(.27, y): continue
                c = cloth[r.integers(len(cloth))]; x0, x1 = sg * .178, sg * .245; w = r.uniform(.045, .06); z0, z1 = .115, .15
                for j in range(6): u0, u1 = y - w + j * w / 3, y - w + (j + 1) * w / 3; cc = c if j % 2 else (.72, .66, .55); put([(x0, u0, z0), (x0, u1, z0), (x1, u1, z1), (x1, u0, z1)], cc, .16); put([(x0, u0, z0), (x0, u1, z0), (x0, u1, z0 - .014), (x0, u0, z0 - .014)], cc, .16)
                for v in (-w, w): box(x0 - .002, x0 + .002, y + v - .002, y + v + .002, .03, z0, (.05, .03, .02))
                box(min(x0 + sg * .012, x1), max(x0 + sg * .012, x1), y - w * .9, y + w * .9, .03, .068, (.12, .06, .03)); ball(x0 + sg * .03, y, .105, .008, (1, .55, .2), 22., n=6, m=4)
                for j in range(9): gx, gy = x0 + sg * r.uniform(.016, .05), y + r.uniform(-.8, .8) * w; box(gx - .005, gx + .005, gy - .005, gy + .005, .068, .068 + r.uniform(.006, .014), cloth[r.integers(len(cloth))], .3)
        for y in np.arange(-ye + .7, ye - .3, 1.15):                          # bridges
            t = np.linspace(-1, 1, 13); X = t * .165; Z = .05 + .085 * (1 - t ** 2)
            for i in range(12):
                put([(X[i], y - .035, Z[i]), (X[i + 1], y - .035, Z[i + 1]), (X[i + 1], y + .035, Z[i + 1]), (X[i], y + .035, Z[i])], (.24, .185, .13))
                for v in (-.035, .035): put([(X[i], y + v, Z[i] - .03), (X[i + 1], y + v, Z[i + 1] - .03), (X[i + 1], y + v, Z[i + 1] + .022), (X[i], y + v, Z[i] + .022)], (.20, .15, .10))
            for x in (-.16, 0, .16):
                for v in (-.035, .035): ball(x, y + v, .05 + .085 * (1 - (x / .165) ** 2) + .035, .009, (1, .50, .14), 24., n=6, m=4)
        for y in np.arange(-ye + .2, ye - .4, .42):                            # boats that drift along
            x = r.choice([-.05, .05]) + r.uniform(-.01, .01); dr = -np.sign(x) * r.uniform(.5, .9); y += r.uniform(-.1, .1); t = np.linspace(-1, 1, 9); hw = .020 * np.sqrt(np.maximum(0, 1 - np.abs(t) ** 2.4)); yy = y + t * .062; zz = .052 + .016 * t ** 4; c = cloth[r.integers(len(cloth))]
            for i in range(8):
                for sg in (-1, 1): put([(x, yy[i], .02), (x, yy[i + 1], .02), (x + sg * hw[i + 1], yy[i + 1], zz[i + 1]), (x + sg * hw[i], yy[i], zz[i])], (.13, .055, .025), 0., dr)
                put([(x - hw[i] * .9, yy[i], .042), (x - hw[i + 1] * .9, yy[i + 1], .042), (x + hw[i + 1] * .9, yy[i + 1], .042), (x + hw[i] * .9, yy[i], .042)], (.09, .045, .02), .1, dr)
            put([(x - .018, y - .028, .062), (x, y - .028, .080), (x, y + .02, .080), (x - .018, y + .02, .062)], c, .25, dr); put([(x + .018, y - .028, .062), (x, y - .028, .080), (x, y + .02, .080), (x + .018, y + .02, .062)], c, .25, dr); ball(x, y + .05, .088, .010, (1, .52, .16), 26., dr, n=6, m=4)
    V, WV, D_ = np.array(V), np.array(WV), np.array(D_); floor = -1.55
    def pos(A, P_, d=0.): q = A[:, 1] + d / 51.2; rr = radius(q, P_); return np.stack([rr * np.cos(A[:, 0]), rr * np.sin(A[:, 0]), base_z(A[:, 1]) + floor + A[:, 2]], 1)
    ob = mesh_np("street", pos(V, 20.), tris=np.array(F), smooth=False, mat=mat, col=col, attrs={"sc": np.concatenate([np.array(C_), np.ones((len(C_), 1))], 1), "se": np.array(E_, float)})
    ks = shape_keys(ob, [("small", pos(V, 5.)), ("drift", pos(V, 20., D_))]); kf(ks, 'key_blocks["small"].value', TM.FR, (20 - TM.pupil) / 15.); kf(ks, 'key_blocks["drift"].value', TM.FR, np.clip((TM.FR - 1575) / 26., -1, 2))
    wo = mesh_np("street_water", pos(WV, 20.), np.array(WF), mat=water, col=col); ks = shape_keys(wo, [("small", pos(WV, 5.))]); kf(ks, 'key_blocks["small"].value', TM.FR, (20 - TM.pupil) / 15.); print("crypt streets: %d k tris" % (len(F) // 1000)); return ob, wo


if __name__ == "__main__":
    import time; t = time.time(); h, c, m = maps(); print("iris maps", h.shape, h.min(), h.max(), "%.0fs" % (time.time() - t))
