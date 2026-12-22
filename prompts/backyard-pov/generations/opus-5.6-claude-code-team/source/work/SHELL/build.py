"""Builds publish/SHELL.blend.  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/SHELL/build.py [-- --out work/SHELL/test.blend]"""
import bpy, sys, os, json, math, time, numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, "..", "..", "core")]
import kit, mats, layout as L
from kit import *
T0 = time.time(); av = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; OUT = os.path.join(ROOT, av[av.index("--out") + 1] if "--out" in av else "publish/SHELL.blend")
bpy.ops.wm.read_factory_settings(use_empty=True); mats.make(); top = bpy.data.collections.new("SHELL"); bpy.context.scene.collection.children.link(top)
def sub(n): c = bpy.data.collections.new("SHELL_" + n); top.children.link(c); return c
C_ROOM, C_FLOOR, C_TRIM, C_WIN, C_FIT, C_HALL = (sub(n) for n in ("room", "floor", "trim", "windows", "fittings", "hall"))
R = L.ROOM; X0, X1, Y0, Y1, ZC = R["x0"], R["x1"], R["y0"], R["y1"], R["ceil"]; T, S, V, DP = "SHELL_trim", "SHELL_stool", "SHELL_vinyl", "SHELL_doorpaint"
WL, WK, H = L.WIN_LIVING, L.WIN_KITCHEN, L.HALL; wl = (WL["x"] - WL["w"] / 2, WL["x"] + WL["w"] / 2, WL["z0"], WL["z1"]); wk = (WK["x"] - WK["w"] / 2, WK["x"] + WK["w"] / 2, WK["z0"], WK["z1"]); dh = (-.490, .490, -.2, 2.065); hh = (H["x0"] - .012, H["x1"] + .012, -.2, H["h"] + .012)
G = .014; grow = lambda w: (w[0] - G, w[1] + G, w[2] - G, w[3] + G)
HX0, HX1, HY0, HY1, HZ = -.75, .35, -8.30, -5.78, 2.42

# ---------------------------------------------------------------- walls: thin wavy painted sheet + solid core behind it
def snoise(a, b, seed, n=14, lo=.5, hi=2.6):
    r = np.random.default_rng(seed); o = 0
    for i in range(n): w = r.uniform(lo, hi); t = r.uniform(0, 6.283); k = 6.283 / w; o = o + np.sin(k * (a * math.cos(t) + b * math.sin(t)) + r.uniform(0, 6.283)) * (w / hi)
    return o / n ** .5
def lines(lo, hi, extra, step):
    k = sorted({round(q, 5) for q in [lo, hi] + [e for e in extra if lo < e < hi]}); o = []
    for a, b in zip(k[:-1], k[1:]): m = max(1, int(round((b - a) / step))); o += list(np.linspace(a, b, m + 1)[:-1])
    return np.array(o + [hi])
def sheet(name, col, mat, axis, pos, face, a0, a1, z0, z1, holes=(), seed=1, amp=.0011, ta0=None, ta1=None, tz1=None, step=.055, joints=(1.2195,), horizontal=False):
    """axis = normal axis (0 or 1; 2 = ceiling), face = +1/-1 direction the painted side looks at"""
    A = lines(a0, a1, [q for h in holes for q in h[:2]], step); Z = lines(z0, z1, [q for h in holes for q in h[2:]], step); AA, ZZ = np.meshgrid(A, Z); d = amp * snoise(AA, ZZ, seed) + .0005 * snoise(AA, ZZ, seed + 1, lo=.12, hi=.5)
    for j in joints: d += .0007 * np.exp(-((ZZ - j - .004 * snoise(AA, ZZ * 0, seed + 2)) / .055) ** 2)
    r = np.random.default_rng(seed + 5)
    for j in np.arange(a0 + r.uniform(.8, 1.6), a1, 2.44): d += .0006 * np.exp(-((AA - j) / .07) ** 2) * (np.sin(ZZ * 2.6 + seed) > 0)
    for h in holes: q = np.maximum(np.maximum(h[0] - AA, AA - h[1]), np.maximum(h[2] - ZZ, ZZ - h[3])); d *= np.clip(q / .12, .05, 1)
    n, m = len(A), len(Z); P = np.zeros((m, n, 3))
    if axis == 2: P[..., 0] = AA; P[..., 1] = ZZ; P[..., 2] = pos + face * d
    else: P[..., 1 - axis] = AA; P[..., 2] = ZZ; P[..., axis] = pos + face * d
    F = []; U = []; M2 = []; ta0 = a0 if ta0 is None else ta0; ta1 = a1 if ta1 is None else ta1; tz0 = 0 if axis != 2 else z0; tz1 = z1 if tz1 is None else tz1
    for j in range(m - 1):
        for i in range(n - 1):
            ca, cz = (A[i] + A[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2
            if any(h[0] < ca < h[1] and h[2] < cz < h[3] for h in holes): continue
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]; nrm = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[0]])[axis]; q = q if nrm * face > 0 else q[::-1]
            F.append([a * n + b for a, b in q]); U.append([((A[b] - ta0) / (ta1 - ta0), (Z[a] - tz0) / (tz1 - tz0)) for a, b in q]); M2 += [(A[b], Z[a]) for a, b in q]
    mb = MB(name); mb.add(P.reshape(-1, 3), F, U, mat); o = mb.obj(col, 60); l = o.data.uv_layers.new(name="metres"); l.data.foreach_set("uv", np.array(M2, np.float32).ravel()); return o
def core(mb, axis, p0, p1, a0, a1, z0, z1, holes=()):
    A = sorted({a0, a1} | {q for h in holes for q in h[:2] if a0 < q < a1})
    for a, b in zip(A[:-1], A[1:]):
        hs = [h for h in holes if h[0] <= (a + b) / 2 <= h[1]]; zs = [(z0, z1)] if not hs else [(z0, hs[0][2]), (hs[0][3], z1)]
        for za, zb in zs:
            if zb - za > 1e-4: c = (p0, p1, a, b) if axis == 0 else (a, b, p0, p1); flat(mb, *c, za, zb, "SHELL_subfloor")
sheet("wall_back", C_ROOM, "SHELL_wall_back", 1, Y1, -1, X0 - .01, X1 + .01, -.01, ZC + .01, [grow(wl), dh, grow(wk)], 101, ta0=X0, ta1=X1, tz1=ZC)
sheet("wall_far", C_ROOM, "SHELL_wall_far", 1, Y0, 1, X0 - .01, X1 + .01, -.01, ZC + .01, [hh], 102, ta0=X0, ta1=X1, tz1=ZC)
sheet("wall_left", C_ROOM, "SHELL_wall_left", 0, X0, 1, Y0 - .01, Y1 + .01, -.01, ZC + .01, (), 103, ta0=Y0, ta1=Y1, tz1=ZC)
sheet("wall_right", C_ROOM, "SHELL_wall_right", 0, X1, -1, Y0 - .01, Y1 + .01, -.01, ZC + .01, (), 104, ta0=Y0, ta1=Y1, tz1=ZC)
sheet("ceiling", C_ROOM, "SHELL_ceil", 2, ZC, -1, X0 - .01, X1 + .01, Y0 - .01, Y1 + .01, (), 105, amp=.0016, joints=(-1.38, -2.60, -3.82, -5.04), step=.09)
mb = MB("core"); core(mb, 1, -.148, -.114, X0 - .15, X1 + .15, -.12, ZC + .15, [grow(wl), dh, grow(wk)]); core(mb, 1, -.114, -.040, X0 - .15, X1 + .15, -.12, ZC + .15, [wl, dh, wk])
core(mb, 1, Y0 - .11, Y0 - .012, X0 - .15, X1 + .15, -.12, ZC + .15, [hh]); core(mb, 0, X0 - .15, X0 - .012, Y0 - .12, -.04, -.12, ZC + .15); core(mb, 0, X1 + .012, X1 + .15, Y0 - .12, -.04, -.12, ZC + .15)
flat(mb, X0 - .15, X1 + .15, Y0 - .12, -.04, ZC + .012, ZC + .15, "SHELL_subfloor"); flat(mb, X0 - .15, X1 + .15, Y0 - .12, -.148, -.12, -.0095, "SHELL_gap"); flat(mb, HX0 - .1, HX1 + .1, HY0 - .1, Y0 - .1, -.12, -.0095, "SHELL_gap"); mb.obj(C_ROOM)

# ---------------------------------------------------------------- floor: every board is its own piece of real oak
B = json.load(open(os.path.join(TEX, "boards.json"))); ST = B["strips"]; r = np.random.default_rng(2024); PITCH = .0830; fb = MB("floor"); TI = []; ED = []; x = X0 - .035; prev = []; nb = 0
und = lambda a, b: .0005 * snoise(np.asarray(a), np.asarray(b), 900, lo=1.1, hi=2.8)
while x < X1 + .01:
    gap = float(np.clip(r.normal(.00042, .00022), .00012, .0013)); w = PITCH - gap; xa = x + gap / 2; mid = x + PITCH / 2; yend = HY0 - .02 if HX0 - .03 < mid < HX1 + .03 else Y0 - .008; y = -.150; joints = []; first = True
    while y > yend + .001:
        for _ in range(40):
            ln = float(np.clip(r.gamma(4.2, .205), .28, 1.62)); ln = ln * r.uniform(.3, 1) if first else ln; e = y - ln
            if all(abs(e - q) > .10 for q in prev) : break
        if e < yend + .22: e = yend
        if y - e > 1.66: e = y - 1.3
        ln = y - e; first = False; joints.append(e); cand = [q for q in ST if q["len"] > ln + .015]; q = cand[int(r.integers(len(cand)))]; g2 = float(np.clip(r.normal(.0003, .0002), .0001, .001))
        s = [0, .0009] + list(np.linspace(.02, ln - g2 - .02, max(2, int(ln / .2) + 1))) + [ln - g2 - .0009, ln - g2]; be = float(np.clip(r.normal(.00085, .0002), .0004, .0014))
        a = np.array([0, 0, be, .012, w * .3, w * .5, w * .7, w - .012, w - be, w, w]); dz = np.array([-.007, -be * .8, 0, 0, 0, 0, 0, 0, 0, -be * .8, -.007]); c = (a / w * 2 - 1)
        cup = float(r.normal(.00004, .00007)); tilt = float(r.normal(0, .0011)); lip = float(np.clip(r.normal(0, .00012), -.0003, .0003)); ph = r.uniform(0, 6.28, 2); lam = r.uniform(.35, .9)
        lum = float(np.exp(np.clip(r.normal(0, .135), -.42, .30))); lum *= .80 if r.random() < .07 else 1; hue = float(r.normal(0, 1)); tint = (lum * (1 + .024 * hue), lum, lum * (1 - .062 * hue), float(np.clip(r.normal(.5, .22), 0, 1)))
        fu, fv = r.random() < .5, r.random() < .5; us = B["m_per_uv"]; u0 = q["u"] + (q["w"] - w / us) * .5; v0 = q["v"] + r.uniform(.002, max(.0021, q["h"] - ln / us - .002)); VV = []; UU = []; o = len(fb.v)
        for si in s:
            end = -be * .8 if si in (s[0], s[-1]) else 0; X = xa + a; Yv = y - g2 / 2 - si; Z = np.minimum(dz, end if end else 9) if end else dz.copy(); Z = np.where(dz <= -.006, -.007, np.minimum(dz, end) + lip + tilt * (a - w / 2) + cup * c * c + .00007 * np.sin(6.283 * si / lam + ph[0]) + und(X, Yv + 0 * X))
            VV += [(X[k], Yv, Z[k]) for k in range(11)]; t = si / us; UU += [(u0 + (w - a[k] if fu else a[k]) / us, v0 + (ln / us - t if fv else t)) for k in range(11)]
            ED += [(1., 0, 0, 1) if (dz[k] < 0 or end) else ((.10, 0, 0, 1) if k in (2, 8) else (0, 0, 0, 1)) for k in range(11)]
        ns = len(s); F = [(i * 11 + k, (i + 1) * 11 + k, (i + 1) * 11 + k + 1, i * 11 + k + 1) for i in range(ns - 1) for k in range(10)]; F.append(tuple(range(11))); F.append(tuple(range((ns - 1) * 11 + 10, (ns - 1) * 11 - 1, -1)))
        fb.add(VV, F, [[UU[z] for z in f] for f in F], "SHELL_floor"); TI += [tint] * len(VV); nb += 1; y = e
    prev = joints; x += PITCH
fo = fb.obj(C_FLOOR, 30, attr="edge"); fo.data.attributes["edge"].data.foreach_set("color", np.array(ED, np.float32).ravel()); a = fo.data.attributes.new("tint", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.array(TI, np.float32).ravel())
print("boards", nb, "faces", len(fo.data.polygons), "z", min(v[2] for v in fb.v), max(v[2] for v in fb.v), f"{time.time() - T0:.1f}s", flush=True)

# ---------------------------------------------------------------- mouldings
CAS = [(0, 0), (0, .0078), (.0008, .0090), (.0024, .0096), (.0062, .0098), (.0090, .0092), (.0104, .0080), (.0118, .0080), (.0150, .0098), (.0210, .0122), (.0290, .0138), (.0380, .0146), (.0470, .0150), (.0500, .0158), (.0530, .0161), (.0590, .0161), (.0622, .0155), (.0636, .0140), (.0640, .0118), (.0640, 0)]
CG = [0, .15, 0, 0, .2, .7, 1, .9, .3, 0, 0, 0, .15, .1, 0, 0, 0, 0, .3, .9]; CW = .064
BAS = [(0, 0), (0, .0140), (.056, .0142), (.0600, .0138), (.0622, .0124), (.0640, .0122), (.0690, .0112), (.0760, .0088), (.0830, .0072), (.0868, .0068), (.0888, .0058), (.0900, .0040), (.0902, 0)]; BG = [1, .8, 0, .1, .8, .9, .2, 0, 0, 0, 0, .1, .6]
SHO = [(0, .0135), (0, .0268), (.0030, .0276), (.0075, .0268), (.0118, .0240), (.0152, .0200), (.0172, .0160), (.0178, .0135)]; SG = [1, 1, .55, .1, 0, 0, .3, 1]
up = (0, 0, 1)
def caulk(mb, p0, p1, A, B, seed, w=.0022, breaks=.12, n=None):
    """thin uneven bead in an inside corner; A, B = the two directions it lies on"""
    r = np.random.default_rng(seed); p0, p1, A, B = (np.array(q, float) for q in (p0, p1, A, B)); L_ = np.linalg.norm(p1 - p0); n = max(4, int(L_ / .012)); s = np.linspace(0, 1, n); k = np.convolve(r.normal(0, 1, n + 8), np.ones(5) / 5, "same")[4:-4] * .9; q = np.clip(w * (1 + k * .8), .0003, .0042); br = np.convolve(r.random(n) < breaks * .25, np.ones(4), "same") > 0; q = np.where(br, .0002, q)
    V = []; F = []; U = []
    for i in range(n): b = p0 + (p1 - p0) * s[i]; V += [b + A * q[i] * 1.25 + B * .0001, b + A * q[i] * .42 + B * q[i] * .42, b + B * q[i] * 1.1 + A * .0001]
    fl = np.dot(np.cross(p1 - p0, B - A), A + B) < 0
    for i in range(n - 1):
        for j in range(2): f = (i * 3 + j, (i + 1) * 3 + j, (i + 1) * 3 + j + 1, i * 3 + j + 1); F.append(f if not fl else f[::-1]); U.append([(0, 0)] * 4)
    mb.add(V, F, U, "SHELL_caulk")
def casing(mb, x0, x1, z0, z1, y, out, mat=T, legs_to=0., bottom=False, seed=1, axis=1, ck=True):
    """x0,x1,z1 = inner edges; out = +-1 direction it stands proud of the wall. axis = wall normal axis"""
    P = (lambda a, z: (a, y, z)) if axis == 1 else (lambda a, z: (y, a, z)); AX = (lambda s: (s, 0, 0)) if axis == 1 else (lambda s: (0, s, 0)); Bv = (0, out, 0) if axis == 1 else (out, 0, 0); g = .00018
    sweep(mb, CAS, P(x0, legs_to), P(x0, z1), AX(-1), Bv, mat, 0, 1, gap=g, groove=CG); sweep(mb, CAS, P(x1, legs_to), P(x1, z1), AX(1), Bv, mat, 0, 1, gap=g, groove=CG); sweep(mb, CAS, P(x0, z1), P(x1, z1), up, Bv, mat, -1, 1, gap=g, groove=CG)
    if ck: a, b, t = x0 - CW, x1 + CW, z1 + CW; caulk(mb, P(a, legs_to), P(a, t), AX(-1), Bv, seed); caulk(mb, P(b, legs_to), P(b, t), AX(1), Bv, seed + 1); caulk(mb, P(a, t), P(b, t), up, Bv, seed + 2)
def base(mb, axis, pos, out, a0, a1, m0=0., m1=0., ck=True, seed=5):
    P = (lambda a: (a, pos, 0)) if axis == 1 else (lambda a: (pos, a, 0)); Bv = (0, out, 0) if axis == 1 else (out, 0, 0); r = np.random.default_rng(seed); q = [a0]
    while a1 - q[-1] > 4.6: q.append(q[-1] + r.uniform(2.6, 3.7))
    q.append(a1)
    for i in range(len(q) - 1): sweep(mb, BAS, P(q[i]), P(q[i + 1] - (.0004 if i < len(q) - 2 else 0)), up, Bv, T, groove=BG, wob=.0005)
    q = [a0, *(sorted(r.uniform(a0 + .5, a1 - .5, 1)) if a1 - a0 > 2 else []), a1]
    for i in range(len(q) - 1): sweep(mb, SHO, P(q[i]), P(q[i + 1] - (.0005 if i < len(q) - 2 else 0)), up, Bv, T, groove=SG, wob=.0006)
    if ck: z = np.array(up) * .0902; caulk(mb, np.array(P(a0)) + z, np.array(P(a1)) + z, up, Bv, seed + 9, .0014, .5)
tm = MB("trim"); casing(tm, -.463, .463, 0, 2.038, Y1, -1, seed=11)                                          # back door
D0, D1 = -.463 - CW, .463 + CW; HL, HR = H["x0"] - .005, H["x1"] + .005
base(tm, 1, Y1, -1, X0, D0, seed=1); base(tm, 1, Y1, -1, D1, L.KITCHEN["back_run_x"][0] + .02, seed=2); base(tm, 0, X0, 1, Y0, Y1, seed=3); base(tm, 1, Y0, 1, X0, HL - CW, seed=4); base(tm, 1, Y0, 1, HR + CW, X1, seed=6); base(tm, 0, X1, -1, Y0, L.KITCHEN["right_run_y"][0] + .0, seed=7)
casing(tm, HL, HR, 0, H["h"] + .005, Y0, 1, seed=21); casing(tm, HL, HR, 0, H["h"] + .005, HY1, -1, seed=24)      # cased opening, both sides
box(tm, H["x0"] - .012, H["x0"], HY1, Y0, 0, H["h"] + .012, T, .0015, dirt=.1); box(tm, H["x1"], H["x1"] + .012, HY1, Y0, 0, H["h"] + .012, T, .0015, dirt=.1); box(tm, H["x0"] - .011, H["x1"] + .011, HY1, Y0, H["h"], H["h"] + .012, T, .0015)

# ---------------------------------------------------------------- windows
wn = MB("windows"); gm = MB("panes"); sm = MB("screens")
def frame4(mb, x0, x1, z0, z1, y, prof, wl_, wr, wb, wt, mat, seed=0):
    """mitred frame, prof = closed [(a 0..1, depth from y towards +Y)], a scaled by each side's width"""
    g = [0.35 if 0 < a < 1 else 0 for a, _ in prof]
    for p0, p1, A, w, m0, m1 in (((x0, y, z0), (x0, y, z1), (1, 0, 0), wl_, wb, wt), ((x1, y, z0), (x1, y, z1), (-1, 0, 0), wr, wb, wt), ((x0, y, z0), (x1, y, z0), (0, 0, 1), wb, wl_, wr), ((x0, y, z1), (x1, y, z1), (0, 0, -1), wt, wl_, wr)):
        sweep(mb, [(a * w, b) for a, b in prof], p0, p1, A, (0, 1, 0), mat, m0 / w, -m1 / w, closed=True, wob=.0002, gap=.00005, groove=g, step=.15)
SASH = [(0, .002), (.05, 0), (.70, 0), (.75, .0012), (.97, .0085), (1, .0095), (1, .0185), (.97, .0195), (.75, .0268), (.70, .028), (.05, .028), (0, .026)]
def FR(d1, d2, dm): return [(0, 0), (.95, 0), (1, .002), (1, d1), (.70, d1 + .001), (.70, dm - .0015), (.94, dm - .001), (.94, dm + .001), (.70, dm + .0015), (.70, d2), (1, d2 + .001), (1, .098), (.95, .100), (0, .100)]
def sash(x0, x1, z0, z1, y, wl_, wr, wb, wt, two=True):
    frame4(wn, x0, x1, z0, z1, y, SASH, wl_, wr, wb, wt, V); k = .006
    for d in ((.0095, .0185) if two else (.014,)): pane(gm, x0 + wl_ - k, x1 - wr + k, z0 + wb - k, z1 - wt + k, y + d, "SHELL_glass")
def mesh(x0, x1, z0, z1, y):
    frame4(wn, x0, x1, z0, z1, y - .004, [(0, 0), (1, 0), (1, .008), (0, .008)], .016, .016, .016, .016, "SHELL_ventpaint"); pane(sm, x0 + .014, x1 - .014, z0 + .014, z1 - .014, y, "SHELL_screen", bulge=.003, tilt=.0005)
FY = -.115                                                                                                  # window frame room side
def lock(x, z, y):
    box(wn, x - .029, x + .029, y + .003, y + .024, z, z + .006, V, .0016); lathe(wn, [(0, .013), (.007, .013), (.009, .0115), (.0095, .006), (.0095, 0)], (x, y + .0135, z + .005), V, 20)
    M = Matrix.Translation((x, y + .0135, z + .0135)) @ Matrix.Rotation(math.radians(168), 4, "Z"); box(wn, -.005, .036, -.005, .005, -.004, .003, V, .002, M=M); box(wn, x - .020, x + .020, y + .030, y + .040, z - .002, z + .008, V, .0015)
f = FR(.026, .0905, .0585)
for a, b in ((wl[0], WL["x"] - .035), (WL["x"] + .035, wl[1])):
    frame4(wn, a, b, wl[2], wl[3], FY, f, .035, .035, .030, .030, V); i0, i1 = a + .0275, b - .0275
    sash(i0, i1, wl[2] + .024, 1.356, FY + .0275, .046, .046, .062, .038); sash(i0, i1, 1.320, wl[3] - .024, FY + .0610, .046, .046, .038, .050); lock((a + b) / 2 + .004, 1.356, FY + .0275)
    for q in (i0 + .035, i1 - .035): box(wn, q - .022, q + .022, FY + .034, FY + .048, 1.355, 1.360, V, .0012)       # tilt latches
    for q in (a + .22, b - .22): box(wn, q - .05, q + .05, FY + .0205, FY + .029, wl[2] + .060, wl[2] + .068, V, .002)     # finger lifts
    mesh(a + .024, b - .024, wl[2] + .012, 1.345, FY + .095)
box(wn, WL["x"] - .0355, WL["x"] + .0355, FY, FY + .100, wl[2], wl[3], V, .001)
f2 = FR(.026, .0905, .0585); frame4(wn, *wk, FY, f2, .035, .035, .032, .030, V); xm = WK["x"]
sash(xm - .021, wk[1] - .0275, wk[2] + .024, wk[3] - .024, FY + .0275, .040, .044, .046, .046); sash(wk[0] + .0275, xm + .021, wk[2] + .024, wk[3] - .024, FY + .0610, .044, .040, .046, .046); mesh(xm - .005, wk[1] - .024, wk[2] + .012, wk[3] - .012, FY + .095)
box(wn, xm - .017, xm + .012, FY + .0185, FY + .0295, 1.50, 1.565, V, .002); box(wn, xm - .008, xm + .003, FY + .010, FY + .021, 1.515, 1.545, V, .0025)
box(wn, wk[1] - .062, wk[1] - .055, FY + .0195, FY + .029, 1.42, 1.64, V, .002)
# inside: liners, mullion cover, stool, apron, casing
def inside(w, nose, horn, zs, ap, seed):
    x0, x1, z0, z1 = w; y0, y1 = Y1, FY + .001
    for a, b in ((x0 - G, x0), (x1, x1 + G)): box(tm, a, b, y0, y1, zs - .01, z1 + G, T, .001, dirt=.15)
    box(tm, x0 - G, x1 + G, y0, y1, z1, z1 + G, T, .001, dirt=.1); poly = [(x0 - horn, nose), (x1 + horn, nose), (x1 + horn, y0 - .0003), (x1, y0 - .0003), (x1, FY + .0005), (x0, FY + .0005), (x0, y0 - .0003), (x0 - horn, y0 - .0003)]; solid(tm, poly, zs - .0205, zs, 2, S, .0032, 3)
    casing(tm, x0 - .005, x1 + .005, zs, z1 + .005, Y1, -1, legs_to=zs, seed=seed); sweep(tm, CAS, (x0 - .062, Y1, zs - .0205), (x1 + .062, Y1, zs - .0205), (0, 0, -1), (0, -1, 0), T, groove=CG); caulk(tm, (x0 - .06, Y1, zs - .0205 - CW), (x1 + .06, Y1, zs - .0205 - CW), (0, 0, -1), (0, -1, 0), seed + 7)
    caulk(tm, (x0, FY, zs), (x1, FY, zs), (0, 0, 1), (0, -1, 0), seed + 8, .0025, .2); caulk(tm, (x0, FY, zs), (x0, FY, z1), (1, 0, 0), (0, -1, 0), seed + 9, .0018, .2); caulk(tm, (x1, FY, zs), (x1, FY, z1), (-1, 0, 0), (0, -1, 0), seed + 10, .0018, .2)
inside(wl, -.205, .100, .642, None, 31); inside(wk, -.195, .100, 1.102, None, 51)
sweep(tm, [(-.040, 0), (-.040, .0100), (-.0375, .0125), (.0375, .0125), (.040, .0100), (.040, 0)], (WL["x"], Y1 - .0005, .642), (WL["x"], Y1 - .0005, wl[3] + .004), (1, 0, 0), (0, -1, 0), T, groove=[.6, .1, 0, 0, .1, .6])
for q in (-1, 1): box(tm, WL["x"] + q * .035 - .0065, WL["x"] + q * .035 + .0065, Y1, FY + .001, .632, wl[3], T, .001)
tm.obj(C_TRIM); wn.obj(C_WIN); g_ = gm.obj(C_WIN, 80); g_.name = "SHELL_panes"; sm.obj(C_WIN, 80)

# ---------------------------------------------------------------- electrics and fittings
ft = MB("fittings"); IV, WP, ST_, VO = "SHELL_ivory", "SHELL_whiteplastic", "SHELL_steel", "SHELL_void"
def onwall(axis, pos, out, a, z, roll=0.):
    """local x = right when facing the wall, y = up, z = out of the wall"""
    o = Vector((0, out, 0)) if axis == 1 else Vector((out, 0, 0)); u = Vector((0, 0, 1)); x = u.cross(o); M = Matrix((x, u, o)).transposed().to_4x4(); M.translation = (a, pos, z) if axis == 1 else (pos, a, z); return M @ Matrix.Rotation(math.radians(roll), 4, "Z")
def plate(M, w, h, mat, t=.0056): solid(ft, rrect(w, h, .0035, 3), .0002, t, 2, mat, .0022, 3, M, dirt=.35, longu=0)
def screw(M, x, y, z, mat): r_ = float(rng.uniform(0, 180)); lathe_M(ft, [(0, .00105), (.0023, .00100), (.0032, .0005), (.0034, 0)], M @ Matrix.Translation((x, y, z)), mat); lathe_M(ft, [(0, .00006), (.0037, .00006), (.0037, -.0005)], M @ Matrix.Translation((x, y, z)), VO); solid(ft, [(-.0022, -.0004), (.0022, -.0004), (.0022, .0004), (-.0022, .0004)], .0004, .00108, 2, VO, 0, 1, M @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(r_), 4, "Z"))
def lathe_M(mb, prof, M, mat, n=20, dirt=0.):
    k = MB("t"); lathe(k, prof, (0, 0, 0), mat, n, 2, 1, dirt); u = 0; UL = []
    for f_ in k.f: UL.append(k.uv[u:u + len(f_)]); u += len(f_)
    mb.add([M @ Vector(v) for v in k.v], k.f, UL, mat, k.c)
def outlet(axis, pos, out, a, z, mat=IV, proud=0., gfci=False, roll=None):
    M = onwall(axis, pos, out, a, z, float(rng.normal(0, .8)) if roll is None else roll) @ Matrix.Translation((0, 0, proud)); plate(M, .070, .114, mat)
    if gfci:
        solid(ft, rrect(.0335, .067, .002, 2), .004, .0072, 2, mat, .0008, 2, M, .3)
        for q, c in ((.0055, "SHELL_ink"), (-.0055, "SHELL_brass")): solid(ft, rrect(.013, .0075, .001, 2, 0, q), .006, .0084, 2, mat, .0006, 1, M, .4)
    for s in (-1, 1):
        cy = s * (.0205 if gfci else .0194)
        if not gfci: th = np.linspace(math.asin(.0143 / .0172), math.pi - math.asin(.0143 / .0172), 9); p = [(.0172 * math.cos(t), .0143 * 1.0 if abs(.0172 * math.sin(t)) > .0143 else .0172 * math.sin(t)) for t in []]; oc = [(.0172 * math.cos(t), max(-.0143, min(.0143, .0172 * math.sin(t)))) for t in np.linspace(0, 2 * math.pi, 37)[:-1]]; oc = [oc[i] for i in range(36) if oc[i] != oc[i - 1]]; solid(ft, [(px_, py_ + cy) for px_, py_ in oc], .004, .0069, 2, mat, .0006, 1, M, .3)
        zt = .0069 if not gfci else .0072
        for sx, hh_ in ((-.0064, .0082), (.0064, .0066)): solid(ft, [(sx - .0009, cy + .0035 - hh_ / 2), (sx + .0009, cy + .0035 - hh_ / 2), (sx + .0009, cy + .0035 + hh_ / 2), (sx - .0009, cy + .0035 + hh_ / 2)], zt - .001, zt + .00006, 2, VO, 0, 1, M)
        solid(ft, [(.0024 * math.cos(t), cy - .0068 + .0024 * max(-.4, math.sin(t))) for t in np.linspace(0, 6.283, 13)[:-1]], zt - .001, zt + .00006, 2, VO, 0, 1, M)
    if not gfci: screw(M, 0, 0, .0056, mat)
    else: screw(M, 0, .0485, .0056, mat); screw(M, 0, -.0485, .0056, mat)
def switch(axis, pos, out, a, z, ups, mat=IV, roll=.5):
    n = len(ups); M = onwall(axis, pos, out, a, z, roll); plate(M, .070 + .046 * (n - 1), .114, mat)
    for i, u_ in enumerate(ups):
        cx = (i - (n - 1) / 2) * .046; solid(ft, rrect(.0110, .0250, .0010, 2, cx, 0), .003, .00568, 2, VO, 0, 1, M); solid(ft, rrect(.0101, .0241, .0009, 2, cx, 0), .003, .0062, 2, mat, .0006, 2, M, .35)
        t = M @ Matrix.Translation((cx, 0, -.0035)) @ Matrix.Rotation(math.radians(-20 if u_ else 20), 4, "X"); solid(ft, rrect(.0082, .0098, .0018, 2), .004, .0225, 2, mat, .0016, 2, t, .25); screw(M, cx, .0302, .0056, mat); screw(M, cx, -.0302, .0056, mat)
outlet(1, Y1, -1, -1.25, .32); outlet(0, X0, 1, -1.05, .32); outlet(0, X0, 1, -4.30, .325); outlet(1, Y0, 1, -2.60, .32, roll=-1.4); outlet(1, Y0, 1, 1.70, .315); outlet(1, Y1, -1, 2.10, 1.15, WP, .009, True); outlet(1, Y1, -1, 4.05, 1.15, WP, .009, roll=.6); outlet(0, X1, -1, -1.75, 1.15, WP, .009); outlet(0, X1, -1, -3.05, 1.15, WP, .009)
switch(1, Y1, -1, -.615, 1.18, (True, False), roll=.7); switch(1, Y0, 1, .460, 1.18, (False,), roll=-.5)
M = onwall(1, Y0, 1, .500, 1.52, -.4); solid(ft, rrect(.124, .084, .008, 4), .0002, .006, 2, WP, .002, 2, M, .4); solid(ft, rrect(.118, .078, .010, 5), .005, .027, 2, WP, .004, 3, M, .1); solid(ft, rrect(.056, .034, .002, 2, -.018, .008), .02, .0271, 2, "SHELL_ink", 0, 1, M); solid(ft, rrect(.052, .030, .001, 2, -.018, .008), .02, .0272, 2, "SHELL_lcd", 0, 1, M)
for i, q in enumerate(((.033, .016), (.033, -.002), (-.032, -.024), (-.012, -.024), (.008, -.024))): solid(ft, rrect(.013, .007, .0025, 3, *q), .025, .0285, 2, WP, .0008, 2, M, .5)
for i, sx in enumerate((0, .0085, .017)):                                                                      # LCD digits
    for (dx, dy, w, h) in (((0, .005, .005, .0012), (.0025, .0025, .0012, .0045), (.0025, -.0025, .0012, .0045), (0, -.005, .005, .0012), (-.0025, -.0025 if i else .0025, .0012, .0045))): solid(ft, rrect(w, h, .0004, 1, -.034 + sx + dx, .008 + dy), .0265, .02725, 2, "SHELL_ink", 0, 1, M)
lathe(ft, [(.0, .0360), (.018, .0358), (.030, .0345), (.044, .0305), (.052, .0262), (.0535, .0240), (.0535, .0215), (.0500, .0205), (.0500, .0150), (.0585, .0140), (.0640, .0115), (.0655, .0080), (.0655, 0)], (-.15, -4.75, ZC), WP, 64, 2, -1, dirt=.35)
for i in range(30):
    a = 2 * math.pi * i / 30; M = Matrix.Translation((-.15, -4.75, ZC - .0178)) @ Matrix.Rotation(a, 4, "Z"); box(ft, .0495, .0528, -.0011, .0011, -.0032, .0032, WP, 0, M=M)
lathe(ft, [(0, .0008), (.0018, .0006), (.0022, 0)], (-.118, -4.75, ZC - .0344), "SHELL_ink", 10, 2, -1)
def register(cx, cy, w, h):
    z = ZC; prof = [(0, 0), (.0015, .0040), (.020, .0085), (.024, .0085), (.026, .0060), (.026, 0)]
    for p0, p1, A in (((cx - w / 2, cy - h / 2, z), (cx - w / 2, cy + h / 2, z), (1, 0, 0)), ((cx + w / 2, cy - h / 2, z), (cx + w / 2, cy + h / 2, z), (-1, 0, 0)), ((cx - w / 2, cy - h / 2, z), (cx + w / 2, cy - h / 2, z), (0, 1, 0)), ((cx - w / 2, cy + h / 2, z), (cx + w / 2, cy + h / 2, z), (0, -1, 0))): sweep(ft, prof, p0, p1, A, (0, 0, -1), "SHELL_ventpaint", 1, -1, groove=[1, .2, 0, 0, .6, 1])
    flat(ft, cx - w / 2 + .01, cx + w / 2 - .01, cy - h / 2 + .01, cy + h / 2 - .01, z - .0012, z + .004, VO); n = 11
    for i in range(n): y = cy - h / 2 + .030 + (h - .060) * i / (n - 1); M = Matrix.Translation((cx, y, z - .0052)) @ Matrix.Rotation(math.radians((-38 if i < n / 2 else 38) + float(rng.normal(0, 2))), 4, "X"); box(ft, -w / 2 + .024, w / 2 - .024, -.0052, .0052, -.0005, .0005, "SHELL_ventpaint", .0003, 1, M, .7)
    box(ft, cx - .004, cx + .004, cy - h / 2 + .024, cy + h / 2 - .024, z - .009, z - .003, "SHELL_ventpaint", .0008, 1, dirt=.4)
    for q in (-1, 1): lathe(ft, [(0, .0105), (.003, .0102), (.0042, .0088), (.0042, .008)], (cx + q * (w / 2 - .012), cy, z), "SHELL_steel", 14, 2, -1)
register(-2.30, -.62, .36, .16)
def dome(cx, cy, r_, zc=ZC):
    k = r_ / .17; lathe(ft, [(r_ * .60, 0), (r_ * 1.02, 0), (r_ * 1.035, .004), (r_ * 1.035, .020), (r_ * 1.01, .026), (r_ * .97, .027), (r_ * .97, .022)], (cx, cy, zc), "SHELL_brass", 72, 2, -1)
    lathe(ft, [(r_ * .965, .022), (r_ * .955, .034), (r_ * .90, .054), (r_ * .78, .074), (r_ * .60, .089), (r_ * .38, .098), (r_ * .16, .1022), (.004, .103)], (cx, cy, zc), "SHELL_frost", 72, 2, -1); lathe(ft, [(.016, .100), (.0165, .104), (.012, .1065), (.0085, .108), (.0105, .113), (.0095, .119), (.005, .1235), (0, .1245)], (cx, cy, zc), "SHELL_brass", 28, 2, -1)
dome(-1.45, -2.70, .165); dome(-.20, -6.75, .13, HZ); ft.obj(C_FIT, 40)

# ---------------------------------------------------------------- hallway, closed doors, the bright room round the corner
sd = (-7.40, -6.64); ho = MB("hall_core"); HM = "SHELL_wall_hall"
sheet("hall_left", C_HALL, HM, 0, HX0, 1, HY0 - .01, HY1 + .01, -.01, HZ + .01, [(-7.52, -6.76, -.2, 2.045)], 201, tz1=2.55); sheet("hall_right", C_HALL, HM, 0, HX1, -1, HY0 - .01, HY1 + .01, -.01, HZ + .01, [(sd[0] - .02, sd[1] + .02, -.2, 2.055)], 202, tz1=2.55)
sheet("hall_end", C_HALL, HM, 1, HY0, 1, HX0 - .01, HX1 + .01, -.01, HZ + .01, [(-.20 - .395, -.20 + .395, -.2, 2.045)], 203, tz1=2.55); sheet("hall_near", C_HALL, HM, 1, HY1, -1, HX0 - .01, HX1 + .01, -.01, HZ + .01, [hh], 204, tz1=2.55); sheet("hall_ceil", C_HALL, "SHELL_ceil", 2, HZ, -1, HX0 - .01, HX1 + .01, HY0 - .01, HY1 + .01, (), 205, joints=())
core(ho, 0, HX0 - .12, HX0 - .012, HY0 - .12, HY1, -.12, HZ + .1, [(-7.52, -6.76, -.2, 2.045)]); core(ho, 0, HX1 + .012, HX1 + .09, HY0 - .12, HY1, -.12, HZ + .1, [(sd[0] - .02, sd[1] + .02, -.2, 2.055)]); core(ho, 1, HY0 - .12, HY0 - .012, HX0 - .1, HX1 + .1, -.12, HZ + .1, [(-.595, .195, -.2, 2.045)]); flat(ho, HX0 - .1, HX1 + .1, HY0 - .1, HY1, HZ + .012, HZ + .1, "SHELL_subfloor"); flat(ho, -.62, .22, HY0 - .2, HY0 - .12, -.12, 2.2, VO); flat(ho, HX0 - .22, HX0 - .12, -7.6, -6.7, -.12, 2.2, VO); flat(ho, X0, X1, HY1, HY1 + .0095, HZ, ZC + .1, "SHELL_subfloor")
ht = MB("hall_trim")
def leaf(mb, M, w, h, mat, t=.035, flush=False):
    """moulded six-panel door leaf, local x 0..w, z 0..h, room face at y=0 (faces -y), thickness to +y"""
    mg, st_, cm = .105, .10, .10; px_ = [(mg, w / 2 - cm / 2), (w / 2 + cm / 2, w - mg)]; pz = [(.20, .80), (.96, 1.52), (1.63, h - .11)]; off = [0, .004, .010, .013, .020, .034]
    xs = sorted({0, w} | {a + s * o for a, b in px_ for a, s in ((a, 1), (b, -1)) for o in off}); zs = sorted({0, h} | {a + s * o for a, b in pz for a, s in ((a, 1), (b, -1)) for o in off}); hp = lambda d: float(np.interp(d, off, [0, .0025, .0085, .0088, .0070, .0022]))
    for side in (0, 1):
        Vv = []; Cc = []
        for z in zs:
            for x in xs:
                d = 0
                for a, b in px_:
                    for c, e in pz:
                        if a <= x <= b and c <= z <= e: d = min(x - a, b - x, z - c, e - z)
                q = hp(min(d, .034)); Vv.append(M @ Vector((x, q if side == 0 else t - q, z))); Cc.append((min(1, q / .0088) ** 2 * .7, 0, 0, 1))
        n = len(xs); F = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n - 1)]; F = F if side == 0 else [f_[::-1] for f_ in F]; mb.add(Vv, F, [[(zs[q // n], xs[q % n]) for q in f_] for f_ in F], mat, Cc)
    for (a, b, c, e) in ((0, 0, 0, t), (w, w, 0, t)): p = [M @ Vector(q) for q in ((a, 0, 0), (a, t, 0), (a, t, h), (a, 0, h))]; mb.add(p if a == 0 else p[::-1], [(0, 1, 2, 3)][::1], [[(0, 0), (.035, 0), (.035, 2), (0, 2)]], mat)
def knob(mb, M, x, z, side=-1, mat="SHELL_brass"):
    lathe_M(mb, [(.0325, 0), (.0325, .004), (.028, .007), (.014, .009), (.0105, .013), (.0105, .026), (.016, .031), (.0245, .038), (.0275, .047), (.0265, .055), (.020, .0615), (.010, .064), (0, .0645)], M @ Matrix.Translation((x, 0 if side < 0 else .035, z)) @ Matrix.Rotation(math.radians(90 if side < 0 else -90), 4, "X"), mat, 32)
Me = Matrix.Translation((-.20 + .3785, HY0 - .010, .010)) @ Matrix.Rotation(math.pi, 4, "Z"); leaf(ht, Me, .757, 2.02, DP); knob(ht, Me, .067, .95); casing(ht, -.20 - .390, -.20 + .390, 0, 2.040, HY0, 1, seed=71); 
for a, b in ((-.5945, -.5805), (.1805, .1945)): box(ht, a, b, HY0 - .11, HY0 + .0005, 0, 2.044, DP, .001)
box(ht, -.594, .194, HY0 - .11, HY0 + .0005, 2.032, 2.0445, DP, .001)
Ml = Matrix.Translation((HX0 - .010, -7.14 - .3645, .010)) @ Matrix.Rotation(math.pi / 2, 4, "Z"); leaf(ht, Ml, .729, 2.02, DP); knob(ht, Ml, .66, .95); casing(ht, -7.14 - .375, -7.14 + .375, 0, 2.040, HX0, 1, axis=0, seed=81)
for a, b in ((-7.5195, -7.5065), (-6.7735, -6.7605)): box(ht, HX0 - .11, HX0 + .0005, a, b, 0, 2.044, DP, .001)
box(ht, HX0 - .11, HX0 + .0005, -7.519, -6.761, 2.032, 2.0445, DP, .001)
casing(ht, sd[0] - .005, sd[1] + .005, 0, 2.045, HX1, -1, axis=0, seed=91)
for a, b in ((sd[0] - .0195, sd[0]), (sd[1], sd[1] + .0195)): box(ht, HX1 - .0005, HX1 + .100, a, b, 0, 2.054, DP, .001)
box(ht, HX1 - .0005, HX1 + .100, sd[0] - .019, sd[1] + .019, 2.040, 2.0545, DP, .001)
Ms = Matrix.Translation((HX1 + .098, sd[0] + .003, .012)) @ Matrix.Rotation(math.radians(38), 4, "Z"); leaf(ht, Ms, .752, 2.02, DP); knob(ht, Ms, .685, .95, -1); knob(ht, Ms, .685, .95, 1)     # half open, hinge at the far side
for z in (.25, 1.05, 1.82): lathe(ht, [(0, 0), (.0055, 0), (.0055, .089), (0, .089)], (HX1 + .102, sd[0] - .001, z), "SHELL_brass", 12)
base(ht, 0, HX0, 1, HY0, -7.14 - .375 - CW, ck=False, seed=61); base(ht, 0, HX0, 1, -7.14 + .375 + CW, HY1, ck=False, seed=62); base(ht, 0, HX1, -1, HY0, sd[0] - .005 - CW, ck=False, seed=63); base(ht, 0, HX1, -1, sd[1] + .005 + CW, HY1, ck=False, seed=64)
bx0, bx1, by0, by1 = HX1 + .09, 3.0, -8.9, HY1 - .02; flat(ho, bx0, bx1, by0, by1, -.12, -.004, "SHELL_carpet"); flat(ho, bx0, bx1, by0, by1, HZ + .0, HZ + .1, "SHELL_frost"); flat(ho, bx1, bx1 + .1, by0, by1, -.12, HZ + .1, "SHELL_lint")
bw = MB("bed_walls"); flat(bw, bx0 - .02, bx1, by0 - .1, by0, -.12, HZ + .1, "SHELL_bedwall"); flat(bw, bx0 - .02, bx1, by1, by1 + .018, -.12, HZ + .1, "SHELL_bedwall"); flat(bw, bx0 - .1, bx0, by0, HY0 - .11, -.12, HZ + .1, "SHELL_bedwall"); mats.simple("bedwall", (.60, .60, .565), .7); bw.obj(C_HALL); ho.obj(C_HALL); ht.obj(C_HALL)
gl = MB("hall_glow"); gl.add([(bx1 - .02, -7.9, .9), (bx1 - .02, -6.5, .9), (bx1 - .02, -6.5, 2.1), (bx1 - .02, -7.9, 2.1)], [(0, 3, 2, 1)], [[(0, 0)] * 4], "SHELL_glow"); gl.obj(C_HALL)

# ---------------------------------------------------------------- crumbs, grit, dust fluff on the floor
cr = MB("crumbs"); r = np.random.default_rng(8); ico = bmesh.new(); bmesh.ops.create_icosphere(ico, subdivisions=1, radius=1); IV_ = np.array([v.co for v in ico.verts]); ico.verts.index_update(); IF = [[v.index for v in f.verts] for f in ico.faces]
def crumb(x, y, s, mat): V_ = IV_ * r.uniform(.45, 1.1, (len(IV_), 3)) * s * r.uniform(.5, 1.2, 3); V_ -= [0, 0, V_[:, 2].min()]; cr.add(V_ + [x, y, float(und(x, y)) - .0001], IF, [[(0, 0)] * 3] * len(IF), mat, smooth=False)
for i in range(1500):
    k = r.random()
    if k < .30: x, y = r.normal(0, .55), -.19 - abs(r.normal(0, .45))
    elif k < .55: x, y = r.uniform(X0 + .03, 1.7), Y1 - .031 - abs(r.normal(0, .05))
    elif k < .70: x, y = X0 + .031 + abs(r.normal(0, .05)), r.uniform(Y0, Y1)
    elif k < .80: x, y = r.uniform(X0, X1), Y0 + .031 + abs(r.normal(0, .05))
    elif k < .87: x, y = r.normal(2.0, .6), r.normal(-3.2, .5)
    elif k < .96: x, y = r.uniform(-2.8, 1.6), r.uniform(-2.5, -.3)
    else: x, y = r.uniform(X0 + .1, X1 - .1), r.uniform(Y0 + .1, Y1 - .1)
    if not (X0 + .03 < x < X1 - .03 and Y0 + .03 < y < Y1 - .03) or (abs(x) < .4 and y > -.86): continue
    crumb(x, y, float(np.clip(r.gamma(2, .00045), .0004, .0026)), "SHELL_crumb" if r.random() < .75 else "SHELL_lint")
for i in range(70):                                                                       # hair and lint standing off the floor, thin enough to need the sun
    x, y = (r.uniform(-2.8, 1.6), r.uniform(-2.6, -.25)) if r.random() < .6 else (r.uniform(X0 + .05, X1 - .7), r.choice([Y1 - .05, Y0 + .05]) + r.normal(0, .02)); y = float(np.clip(y, Y0 + .04, Y1 - .04))
    if abs(x) < .4 and y > -.86: continue
    a = r.uniform(0, 6.28); c_ = r.normal(0, .25); w = r.uniform(.00012, .00028); n = int(r.integers(8, 26)); P_ = []; h0 = r.uniform(.0002, .003); z = float(und(x, y))
    for j in range(n): c_ += r.normal(0, .12); a += c_ * .5; x += .0035 * math.cos(a); y += .0035 * math.sin(a); s_ = j / (n - 1); P_ += [(x - w * math.sin(a), y + w * math.cos(a), z + .0002 + h0 * math.sin(3.1416 * s_)), (x + w * math.sin(a), y - w * math.cos(a), z + .0002 + h0 * math.sin(3.1416 * s_))]
    cr.add(P_, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(n - 1)], [[(0, 0)] * 4] * (n - 1), "SHELL_lint" if r.random() < .6 else "SHELL_ink")
cr.obj(C_FLOOR)

bpy.context.scene.render.fps = 30; tmp = OUT + ".tmp"; bpy.ops.wm.save_as_mainfile(filepath=OUT.replace(".blend", ".tmp.blend"), compress=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); os.replace(OUT.replace(".blend", ".tmp.blend"), OUT)
for q in (OUT.replace(".blend", ".tmp.blend1"), OUT + "1"):
    if os.path.exists(q): os.remove(q)
print("SAVED", OUT, {o.name: len(o.data.polygons) for o in top.all_objects}, f"{time.time() - T0:.1f}s")
