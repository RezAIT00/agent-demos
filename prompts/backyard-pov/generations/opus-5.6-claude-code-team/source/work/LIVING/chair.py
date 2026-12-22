"""The armchair. Built in chair-local metres (x = L, y = F), cloth-simmed, shape keys: seat 'dent', arms 'press'. Animation is added by build.py."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
from mathutils.kdtree import KDTree
from mathutils import Matrix
FAST = "--fast" in sys.argv
sc = fresh(); C = coll("LIVING_chair"); tmp = coll("tmp"); A, S, RL, B = plan.ARM, plan.SEAT, plan.RAIL, plan.BACK
W = Matrix.Translation((plan.CH["x"], plan.CH["y"], 0)) @ Matrix.Rotation(math.radians(plan.CH["face_deg"]), 4, "Z")
CLOTH = fabric("chair_cloth", "rough_linen", (.27, .27), (.205, .185, .105), sat=0., pivot=.40, scale=.74, nstr=1.5, rough=.88, sheen=.32, sheen_tint=(.95, .9, .75), worn_tint=(.235, .20, .115), contrast=1.7)
PIPE = fabric("chair_piping", "rough_linen", (.27, .27), (.185, .163, .092), sat=0., pivot=.40, scale=.74, nstr=1.5, rough=.85, sheen=.25, worn_tint=(.33, .29, .19), contrast=1.7)
MATS = [CLOTH, CLOTH, PIPE]; RES = .014 if FAST else .0092
def plane(n, v, f): me = bpy.data.meshes.new(n); me.from_pydata([list(map(float, x)) for x in v], [], f); o = bpy.data.objects.new(n, me); tmp.objects.link(o); return o
def wall(n, a, b, c, d): return plane(n, (a, b, c, d), [(0, 1, 2, 3)])

# ---- arm: profile swept back to front + padded front panel ----
def arm(side):
    m = M(); mid = (A["inner"] + A["outer"]) / 2; hw = (A["outer"] - A["inner"]) / 2; r = A["edge_r"]; z0 = .128
    ns = int(round((.62 - z0) / RES)); nt = int(round(2 * hw / RES)) + 2
    def prof(zt):
        zs = np.linspace(z0, zt - r - A["crown"], ns - 4); a = np.linspace(0, math.pi / 4, 6)[1:]
        L = np.concatenate([np.stack([np.full(len(zs), -hw) + .004 * (1 - ss(z0, zt - .12, zs)), zs], 1), np.stack([-hw + r - r * np.cos(a), zt - r - A["crown"] + r * np.sin(a)], 1)])
        a = np.linspace(math.pi / 4, math.pi / 2, 5)[1:]; e = np.stack([-hw + r - r * np.cos(a), zt - r - A["crown"] + r * np.sin(a)], 1); x = np.linspace(-hw + r, hw - r, nt - 8 + 1)[1:-1]
        top = np.concatenate([L[-1:], e, np.stack([x, np.full(len(x), zt - A["crown"])], 1), (e * [-1, 1])[::-1], L[-1:] * [-1, 1]]); top[:, 1] += A["crown"] * np.clip(1 - (top[:, 0] / hw) ** 2, 0, 1) * ss(0, .02, hw - np.abs(top[:, 0]))
        return L, top
    ys = np.linspace(-.47, A["front"], int(round((A["front"] + .47) / RES)) + 1); rows = []
    for y in ys:
        zt = A["z_back"] + (A["z_front"] - A["z_back"]) * np.clip((y + .42) / .745, 0, 1); L, T = prof(zt); p = np.concatenate([L, T[1:-1], (L * [-1, 1])[::-1]]); rows.append(m.add(np.stack([side * (mid + p[:, 0] * -1), np.full(len(p), y), p[:, 1]], 1)))
    I = np.array(rows); V = np.concatenate(m.v); p = V[I[-1]]; s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); UV = np.stack(np.broadcast_arrays(s[None], ys[:, None]), -1); m.grid(I, UV + side * 2.7, 0, side > 0)
    nL = len(L); nT = len(T); seam = I[-1]; l, t, rr = V[seam[:nL]], V[seam[nL - 1:nL + nT - 1]], V[seam[nL + nT - 2:]][::-1]
    G = coons(l, rr, np.linspace(l[0], rr[0], nT), t); J = np.zeros((nL, nT), int); J[:, 0] = seam[:nL]; J[:, -1] = seam[nL + nT - 2:][::-1]; J[-1, :] = seam[nL - 1:nL + nT - 1]
    J[:-1, 1:-1] = m.add(G[:-1, 1:-1]).reshape(nL - 1, nT - 2); m.grid(J, G[..., [0, 2]] + 5.1, 1, side < 0)
    w = {}
    for i in I[0]: w[i] = 1.
    for i in I[:, 0]: w[i] = 1.
    for i in I[:, -1]: w[i] = 1.
    for i in J[0]: w[i] = 1.
    for i in seam: w[i] = max(w.get(i, 0), .97)
    v = np.concatenate(m.v)
    for i in range(len(v)):
        if v[i, 2] < .30: w[i] = max(w.get(i, 0), .35 * (1 - (v[i, 2] - .13) / .17))
        else: w.setdefault(i, .02)
    m.groups["pin"] = w; o = m.obj(f"LIVING_chair_arm_{'R' if side > 0 else 'L'}", MATS, tmp)
    core = arm_core(side); r_ = cloth(o, 26 if FAST else 46, pressure=2.6, tension=18, shear=4, bend=.25, shrink=-.022, pin="pin", pin_stiff=1.2, quality=7, damp=6)
    # keep the promised height: remove only the slow part of the difference on the top face
    P = r_.copy(); top = (np.abs(np.abs(P[:, 0]) - mid) < hw * .75) & (P[:, 2] > .56); want = np.array([plan.arm_top(x, y) for x, y in P[top][:, :2]]); d = P[top, 2] - want
    kf = [np.polyfit(P[top, 1], d, 3)]; corr = np.polyval(kf[0], P[:, 1]); P[:, 2] -= corr * ss(.35, .57, P[:, 2]); log("arm", side, "height err mean %.1f mm, removed; left %.1f mm rms" % (d.mean() * 1000, (P[top, 2] - want).std() * 1000))
    set_verts(o, P); return o, m, seam, P
def arm_core(side):
    x0, x1 = side * (A["inner"] + .010), side * (A["outer"] - .010); y0, y1 = -.46, A["front"] - .008; z0, z1 = .13, .596
    o = plane("core", [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); b = o.modifiers.new("b", "BEVEL"); b.width = .03; b.segments = 3; collider(o, .002); return o

def finish(o, m, states, seams, attrs, name):
    """adds piping to every state, builds the final object with shape keys, attributes, subsurf. states: dict name -> verts (first = basis)"""
    keys = list(states); base = states[keys[0]]; f = m; mm = M(); mm.f = list(m.f); mm.uv = list(m.uv); mm.m = list(m.m); mm.v = [base]; mm.n = len(base); allv = {k: [states[k]] for k in keys}; pipes = []
    for loop, closed, rad in seams:
        for k in keys:
            t = M(); p = states[k][loop]; q = p.copy()
            for _ in range(2): q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25
            c = states[k].mean(0); out = q - c
            tube(t, q, rad, 7, 2, closed, wob=.10); allv[k].append(np.concatenate(t.v))
        off = mm.n; mm.n += len(t.v[0]); mm.v.append(allv[keys[0]][-1]); mm.f += [[i + off for i in x] for x in t.f]; mm.uv += t.uv; mm.m += t.m; pipes.append((off, mm.n))
    o = mm.obj(name, MATS, C); W_ = np.array(W); tr = lambda v: v @ W_[:3, :3].T + W_[:3, 3]; full = {k: np.concatenate(allv[k]) for k in keys}; set_verts(o, tr(full[keys[0]]))
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", tr(full[k]).astype(np.float32).ravel()); s.slider_min = -1.; s.slider_max = 2.
    v = full[keys[0]]; w, d = attrs(v); ip = np.zeros(len(v), bool)
    for a, b in pipes: ip[a:b] = True
    w = np.where(ip, np.clip(w * 1.3 + .25 * (noise(v, 40, 5) > .15), 0, 1), w); attr(o, "wear", w); attr(o, "dirt", d); s = o.modifiers.new("sub", "SUBSURF"); s.levels = 0; s.render_levels = 1; s.boundary_smooth = "PRESERVE_CORNERS"; return o, full

def arm_attrs(v):
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.565, .607, z); front = ss(-.05, .17, F); n = noise(v, 9, 3) * .5 + .5; n2 = noise(v, 30, 4) * .5 + .5
    w = top * front * (.45 + .75 * n) + ss(.30, .325, F) * ss(.53, .60, z) * .55 * n2; w += .5 * top * np.exp(-((L - A["inner"] - .01) / .02) ** 2) * front
    d = .30 * ss(.30, .13, z) * n + top * front * .35 * n2 + .55 * ss(.45, .40, z) * ss(.35, .28, L) * 0 + .22 * ss(.55, .75, n); return np.clip(w, 0, 1), np.clip(d, 0, 1)
def press_shape(v, side, wall=None):
    """palm at |L| .35, F .10-.20 presses 14 mm, fingers curl over the front edge; padding bulges a little around it"""
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.50, .60, z); a = np.exp(-(((F - .165) / .075) ** 2) ** 1.3 - (((L - .350) / .058) ** 2) ** 1.3); b = .35 * np.exp(-((F - .27) / .06) ** 2 - ((L - .352) / .05) ** 2); ring = np.exp(-((np.hypot((F - .165) / .13, (L - .35) / .09) - 1.) / .28) ** 2)
    o = v.copy(); o[:, 2] -= top * (.0145 * a + .0145 * b - .0022 * ring); o[:, 0] += np.sign(v[:, 0]) * np.sign(L - .3485) * .003 * a * ss(.53, .58, z) * ss(.03, .07, np.abs(L - .3485)); return o

FULL = {}
for side in (-1, 1):
    o, m, seam, P = arm(side); st = {"rest": P, "press": press_shape(P, side)}; n = "LIVING_chair_arm_" + ("R" if side > 0 else "L"); tmpo = o; tmpo.name = "tmp_arm"; q, full = finish(o, m, st, [(seam, False, .0046)], arm_attrs, n); FULL[n] = (q, full, m); bpy.data.objects.remove(tmpo)
for o in list(tmp.objects): bpy.data.objects.remove(o)

# ---- seat cushion ----
hw = S["half_w"]; D = S["front"] - S["back"] + .012; m, (lt, lb), inf = cushion(2 * hw, D, .134, r=.035, res=RES, crown=.020, bulge=.003); yc = S["front"] - D / 2
for a in m.v: a[:, 1] += yc; a[:, 2] += S["bottom"] + .002
v0 = np.concatenate(m.v); g = {int(i): .55 for i in lb}; g.update({int(i): .22 for i in lt}); m.groups["pin"] = {**{i: .0 for i in range(m.n)}, **g}; cu = m.obj("tmp_seat", MATS, tmp)
collider(wall("deck", (-.5, -.6, S["bottom"]), (.5, -.6, S["bottom"]), (.5, .5, S["bottom"]), (-.5, .5, S["bottom"])))
for s_ in (-1, 1): x = s_ * (hw + .009); collider(wall("w", (x, -.6, .2), (x, .5, .2), (x, .5, .6), (x, -.6, .6)))
collider(wall("wb", (-.5, S["back"] - .02, .2), (.5, S["back"] - .02, .2), (.5, S["back"] - .02, .6), (-.5, S["back"] - .02, .6)))
nx, ny = 44, 46; X, Y = np.meshgrid(np.linspace(-.30, .30, nx), np.linspace(-.30, .42, ny)); Z = np.array([[plan.seat_top(x, y, 1.) + (.004 if abs(x) < .24 else .02 * (abs(x) - .24) / .03) + .03 * float(ss(.32, .40, y)) * -1 for x in X[0]] for y in Y[:, 0]])
bt = plane("butt", np.stack([X, Y, Z], -1).reshape(-1, 3), [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]); collider(bt, .002, 20)
f1, f2, f3 = (22, 40, 52) if FAST else (36, 62, 80)
for f, z in ((1, .14), (f1, .10), (f2, .0), (f3, .0)): bt.location.z = z; bt.keyframe_insert("location", frame=f)
_, got = cloth(cu, f3, pressure=3.4, tension=16, shear=3.5, bend=.22, shrink=-.014, pin="pin", pin_stiff=.8, quality=8, damp=6, grab=(f1, f3)); rest, dent = got[f1], got[f3]
topg = inf["top"][3:-3, 3:-3].ravel(); want = np.array([plan.seat_top(x, y, 0.) for x, y in rest[topg][:, :2]]); d = rest[topg, 2] - want; pf = np.linalg.lstsq(np.stack([np.ones(len(d)), rest[topg, 0] ** 2, rest[topg, 1], rest[topg, 1] ** 2], 1), d, rcond=None)[0]
corr = pf[0] + pf[1] * rest[:, 0] ** 2 + pf[2] * rest[:, 1] + pf[3] * rest[:, 1] ** 2; rest[:, 2] -= corr * ss(S["bottom"] + .02, .42, rest[:, 2]); log("seat rest err %.1f mm" % (d.mean() * 1000), "after rms %.1f" % ((rest[topg, 2] - want).std() * 1000))
want = np.array([plan.seat_top(x, y, 1.) for x, y in dent[topg][:, :2]]); log("seat dent err mean %.1f max %.1f mm" % ((dent[topg, 2] - want).mean() * 1000, np.abs(dent[topg, 2] - want).max() * 1000))
def seat_attrs(v):
    L, F, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; top = ss(.38, .43, z); n = noise(v, 8, 6) * .5 + .5; n2 = noise(v, 26, 7) * .5 + .5
    return np.clip(top * (np.exp(-(L / .17) ** 2 - ((F - .05) / .2) ** 2) * (.2 + .6 * n) + ss(.24, .34, F) * .45 * n2), 0, 1), np.clip(.25 * ss(.5, .8, n) + .4 * ss(.24, .27, L) * n2 + .3 * top * ss(.62, .8, n2), 0, 1)
q, full = finish(cu, m, {"rest": rest, "dent": dent}, [(lt, True, .0046), (lb, True, .0046)], seat_attrs, "LIVING_chair_seat"); FULL["LIVING_chair_seat"] = (q, full, m)
for o in list(tmp.objects): bpy.data.objects.remove(o)

# ---- back block and loose back cushion ----
def recl(v, z0, base):  # cushion-local (x, up, thick) -> chair-local, leaning back
    y = v[:, 1]; z = z0 + y; F = base - np.interp(z, [.13, .42, .97], [0, .0, .175]) + v[:, 2]; return np.stack([v[:, 0], F, z], 1)
m, (lt, lb), inf = cushion(.80, .835, .105, r=.055, res=.016 if FAST else .0125, crown=.010, bulge=.0); v = np.concatenate(m.v); v[:, 1] += .835 / 2
v = recl(v, .13, -.485); m.v = [v]; m.groups["pin"] = {**{i: .06 for i in range(m.n)}, **{int(i): .95 for i in np.concatenate([lt, lb])}, **{int(i): 1. for i in np.where(v[:, 2] < .16)[0]}}
bk = m.obj("tmp_back", MATS, tmp); p = cloth(bk, 30, pressure=1.8, tension=18, shear=4, bend=.3, shrink=-.016, pin="pin", quality=6)
def back_attrs(v): n = noise(v, 6, 9) * .5 + .5; n2 = noise(v, 25, 10) * .5 + .5; t = ss(.88, .97, v[:, 2]); return np.clip(t * (.25 + .6 * n), 0, 1), np.clip(.25 * ss(.5, .8, n) + .35 * ss(.3, .13, v[:, 2]) * n2, 0, 1)
FULL["LIVING_chair_back"] = (*finish(bk, m, {"rest": p}, [(lt, True, .0046), (lb, True, .0046)], back_attrs, "LIVING_chair_back"), m)
for o in list(tmp.objects): bpy.data.objects.remove(o)
m, (lt, lb), inf = cushion(.54, .535, .125, r=.05, res=RES * 1.15, crown=.03, bulge=.006); v = np.concatenate(m.v); v[:, 1] += .535 / 2; v = recl(v, .452, -.375); m.v = [v]; m.groups["pin"] = {**{i: .0 for i in range(m.n)}, **{int(i): .30 for i in lb}, **{int(i): .06 for i in lt}}
cb = m.obj("tmp_cb", MATS, tmp); zz = [.40, .42, .97, 1.1]; ff = [-float(np.interp(z, [.13, .42, .97], [0, 0, .175])) - .378 for z in zz]; plate = plane("blk", [(x, f, z) for f, z in zip(ff, zz) for x in (-.5, .5)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(3)]); collider(plate)
st = plane("seat", [(x, y, plan.seat_top(x, y, .3) + .001) for y in np.linspace(-.42, .35, 20) for x in np.linspace(-.29, .29, 20)], [(j * 20 + i, j * 20 + i + 1, (j + 1) * 20 + i + 1, (j + 1) * 20 + i) for j in range(19) for i in range(19)]); collider(st)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1); sp = bpy.context.object; sp.scale = (.21, .12, .30); sp.rotation_euler.x = math.radians(17); collider(sp, .003, 20)
F1, F2, F3 = (16, 28, 40) if FAST else (24, 46, 66)
for f, y in ((1, .16), (F1, .06), (F2, -.170), (F2 + 4, -.170), (F2 + 10, .16)): sp.location = (.012, y, .70); sp.keyframe_insert("location", frame=f)
p = cloth(cb, F3, pressure=2.7, tension=15, shear=3, bend=.2, shrink=-.022, pin="pin", pin_stiff=.7, quality=8, damp=7)
def cb_attrs(v): n = noise(v, 7, 12) * .5 + .5; n2 = noise(v, 25, 13) * .5 + .5; c = np.exp(-(v[:, 0] / .15) ** 2); return np.clip(ss(.80, .95, v[:, 2]) * c * (.3 + .7 * n) + .35 * n2 * c, 0, 1), np.clip(.45 * ss(.82, .95, v[:, 2]) * c * n + .25 * ss(.5, .8, n2), 0, 1)
FULL["LIVING_chair_backcushion"] = (*finish(cb, m, {"rest": p}, [(lt, True, .0046), (lb, True, .0046)], cb_attrs, "LIVING_chair_backcushion"), m)
bpy.data.objects.remove(sp)
for o in list(tmp.objects): bpy.data.objects.remove(o)

# ---- front rail, deck, underside, legs ----
m = M(); nx, nz = 56, 18; X, Z = np.meshgrid(np.linspace(-.274, .274, nx), np.linspace(0, 1, nz)); z = .130 + .158 * Z; bul = .006 * (1 - (2 * Z - 1) ** 4) * (1 - (X / .274) ** 8); pts = np.stack([X, np.full_like(X, RL["front"] - .006) + bul, z], -1).reshape(-1, 3)
pts[:, 1] += .0016 * noise(pts * [1, 1, .35], 22, 20) + .0008 * noise(pts, 60, 21); I = m.add(pts).reshape(nz, nx); m.grid(I, np.stack([X, z], -1) + 12., 0, True); J = m.add(np.stack([X[0], np.full(nx, -.3), np.full(nx, .286)], 1)); e = np.stack([I[-1], J]); m.grid(e, np.zeros((2, nx, 2)), 0, True)
K = m.add(np.stack([X[0], np.full(nx, -.3), np.full(nx, .131)], 1)); m.grid(np.stack([K, I[0]]), np.zeros((2, nx, 2)), 0, True); v = np.concatenate(m.v)
rl = m.obj("tmp_rail", MATS, tmp); FULL["LIVING_chair_rail"] = (*finish(rl, m, {"rest": v}, [(I[0], False, .0046), (I[-1], False, .0044)], lambda v: (np.zeros(len(v)), np.clip(.5 * ss(.22, .13, v[:, 2]) * (noise(v, 20, 3) * .5 + .6), 0, 1)), "LIVING_chair_rail"), m)
bpy.data.objects.remove(rl)
kw = N("chair_leg"); uv = kw.n("Mapping", {0: kw.n("TexCoord").outputs[3], 3: (6, 6, 1.2)}).outputs[0]; g_ = kw.noise(9, 6, .65, uv, dist=1.2); cw = kw.ramp(g_, [(.3, (.075, .034, .016)), (.55, (.15, .07, .032)), (.75, (.21, .105, .05))]); ed = kw.math("MULTIPLY", kw.attr("wear"), kw.rng(kw.noise(140, 3), .4, .6)); cw = kw.mix(ed, cw, (.36, .23, .13))
kw.surf(kw.n("BsdfPrincipled", {"Base Color": cw, "Roughness": kw.rng(g_, .3, .7, .32, .55), "Coat Weight": .15, "Normal": kw.n("Bump", {"Strength": .25, "Distance": .0006, "Height": g_}).outputs[0]}))
for i, (L, F, sx, sy) in enumerate(((-.36, .265, -.012, .012), (.36, .265, .012, .012), (-.35, -.44, -.012, -.05), (.35, -.44, .012, -.05))):
    m = M(); zs = np.linspace(.136, 0., 14); k = 20; th = np.linspace(0, 2 * np.pi, k + 1)[:-1]; rows = []
    for z in zs: t = 1 - z / .136; r = (.024 - .0095 * t + .0012 * math.sin(t * 9)) * (.86 if t > .97 else 1.); sq = (np.abs(np.cos(th)) ** 4 + np.abs(np.sin(th)) ** 4) ** (-.25); rows.append(m.add(np.stack([L + sx * t + r * sq * np.cos(th), F + sy * t + r * sq * np.sin(th), np.full(k, z)], 1)))
    I = np.array(rows); I = np.concatenate([I, I[:, :1]], 1); m.grid(I, np.zeros((*I.shape, 2)), 0, True); c = m.add([[L + sx, F + sy, zs[-1]]])[0]
    for j in range(k): m.f.append([int(I[-1, j + 1]), int(I[-1, j]), int(c)]); m.uv.append([(0, 0)] * 3); m.m.append(0)
    o = m.obj(f"LIVING_chair_leg{i}", [kw.mat], C); v = verts(o); attr(o, "wear", np.clip(ss(.05, .0, v[:, 2]) * .8 + (noise(v, 60, i) > .35) * .7, 0, 1)); W_ = np.array(W); set_verts(o, v @ W_[:3, :3].T + W_[:3, 3])

# ---- fuzz fibres and pills: they ride on the surface, shape keys included ----
def surf_pts(name, dens, mask, seed):
    """random points on faces (excluding piping). returns points, normals per state, in chair-local"""
    q, full, m = FULL[name]; r = np.random.default_rng(seed); keys = list(full); F = np.array([f for f, k in zip(m.f, m.m) if k < 2 and len(f) == 4]); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); V = full[keys[0]]; a = V[T]; c = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); ar = np.linalg.norm(c, axis=1) / 2
    w = ar * mask(a.mean(1), c / (2 * ar[:, None] + 1e-12)); n = int(w.sum() * dens); t = r.choice(len(T), n, p=w / w.sum()); u, s = r.random(n), r.random(n); k = u + s > 1; u[k], s[k] = 1 - u[k], 1 - s[k]; out = {}
    for key in keys:
        a = full[key][T[t]]; nn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-12; out[key] = (a[:, 0] + u[:, None] * (a[:, 1] - a[:, 0]) + s[:, None] * (a[:, 2] - a[:, 0]), nn)
    return out, r
W_ = np.array(W); TR = lambda v: v @ W_[:3, :3].T + W_[:3, 3]
fz = N("chair_fuzz"); fz.surf(fz.n("MixShader", {0: .45, 1: fz.n("BsdfDiffuse", {0: (.34, .30, .19)}), 2: fz.n("BsdfTranslucent", {0: (.42, .37, .24)})}))
def gn_hair(o, rad, mat):
    g = bpy.data.node_groups.get("LIVING_edges_to_hair")
    if not g:
        g = bpy.data.node_groups.new("LIVING_edges_to_hair", "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
        i, o_ = g.nodes.new("NodeGroupInput"), g.nodes.new("NodeGroupOutput"); c = g.nodes.new("GeometryNodeMeshToCurve"); r = g.nodes.new("GeometryNodeSetCurveRadius"); s = g.nodes.new("GeometryNodeSetMaterial")
        g.links.new(i.outputs[0], c.inputs[0]); g.links.new(c.outputs[0], r.inputs[0]); r.inputs["Radius"].default_value = rad; g.links.new(r.outputs[0], s.inputs[0]); s.inputs["Material"].default_value = mat; g.links.new(s.outputs[0], o_.inputs[0])
    md = o.modifiers.new("hair", "NODES"); md.node_group = g
def fuzz(name, dens, mask, length, seed, rad=2.2e-5):
    out, r = surf_pts(name, dens, mask, seed); keys = list(out); n = len(out[keys[0]][0]); L = length * (0.35 + r.gamma(1.6, .45, n)).clip(.3, 3)[:, None]; d1 = r.normal(0, .8, (n, 3)); d2 = r.normal(0, 1.1, (n, 3)); d3 = r.normal(0, 1.2, (n, 3)); lie = r.random(n)[:, None] ** 1.5; V = {}
    for k in keys:
        p, nn = out[k]; a = nn * (.15 + .85 * lie) + d1 * .55; b = nn * (.1 + .5 * lie) + d1 * .4 + d2 * .6 - np.array([0, 0, .25]); c = d2 * .5 + d3 * .6 - np.array([0, 0, .35]) + nn * .1; q0 = p - nn * 3e-4; q1 = q0 + a * L * .4; q2 = q1 + b * L * .33; q3 = q2 + c * L * .27
        V[k] = TR(np.stack([q0, q1, q2, q3], 1).reshape(-1, 3))
    me = bpy.data.meshes.new(name + "_fuzz"); i = np.arange(n) * 4; me.from_pydata(V[keys[0]].tolist(), np.concatenate([np.stack([i + j, i + j + 1], 1) for j in range(3)]).tolist(), []); o = bpy.data.objects.new(name + "_fuzz", me); C.objects.link(o)
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", V[k].astype(np.float32).ravel()); s.slider_min = -1; s.slider_max = 2
    gn_hair(o, rad, fz.mat); log("fuzz", name, n); return o
def pills(name, count, mask, seed):
    out, r = surf_pts(name, 1., mask, seed); out, r = surf_pts(name, 1. * count / max(1, len(out["rest"][0])), mask, seed) if len(out["rest"][0]) else (out, r)
    keys = list(out); n = len(out["rest"][0]); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); b = bpy.context.object; bv = verts(b); bf = [list(p.vertices) for p in b.data.polygons]; bpy.data.objects.remove(b); R = .00035 + .00055 * r.random(n) ** 2; V = {k: [] for k in keys}; f = []
    for i in range(n):
        q = bv * (1 + .35 * noise(bv + i * 3.1, 2.2, i % 50)[:, None]) * [1 + .5 * r.random(), 1 + .3 * r.random(), .75]; f += [[a + i * len(bv) for a in x] for x in bf]
        for k in keys: V[k].append(TR(q * R[i] + out[k][0][i] + out[k][1][i] * R[i] * .5))
    me = bpy.data.meshes.new(name + "_pills"); me.from_pydata(np.concatenate(V[keys[0]]).tolist(), [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); me.materials.append(pm.mat); o = bpy.data.objects.new(name + "_pills", me); C.objects.link(o)
    if len(keys) > 1:
        o.shape_key_add(name="Basis")
        for k in keys[1:]: s = o.shape_key_add(name=k); s.data.foreach_set("co", np.concatenate(V[k]).astype(np.float32).ravel()); s.slider_min = -1; s.slider_max = 2
    return o
pm = N("chair_pill"); pm.surf(pm.n("BsdfPrincipled", {"Base Color": pm.mix(pm.rng(pm.noise(900, 2), .3, .7), (.13, .115, .065), (.27, .24, .15)), "Roughness": 1., "Sheen Weight": .6, "Sheen Roughness": .5, "Normal": pm.n("Bump", {"Strength": .8, "Distance": .0003, "Height": pm.noise(4000, 2)}).outputs[0]}))
k_ = .35 if FAST else 1.
for s_, nm in ((-1, "LIVING_chair_arm_L"), (1, "LIVING_chair_arm_R")):
    fuzz(nm, 330000 * k_, lambda c, n: ss(.40, .56, c[:, 2]) * ss(-.40, -.05, c[:, 1]) * (.35 + .65 * ss(.02, .30, .5 + .5 * noise(c, 25, 3))) * (1 - .75 * arm_attrs(c)[0]), .0021, 30 + s_)
    pills(nm, 420, lambda c, n: ss(.42, .55, c[:, 2]) * ss(-.30, .0, c[:, 1]) * ss(.45, .75, .5 + .5 * noise(c, 18, 8)) * (np.where(c[:, 2] > .59, .5, 1.)), 40 + s_)
fuzz("LIVING_chair_seat", 170000 * k_, lambda c, n: ss(.36, .42, c[:, 2]) * ss(-.12, .12, c[:, 1]) * (.3 + .7 * ss(.3, .7, .5 + .5 * noise(c, 20, 5))), .0023, 50); pills("LIVING_chair_seat", 380, lambda c, n: ss(.38, .42, c[:, 2]) * ss(-.05, .2, c[:, 1]) * ss(.4, .7, .5 + .5 * noise(c, 15, 9)), 51)
fuzz("LIVING_chair_backcushion", 70000 * k_, lambda c, n: ss(.5, .85, c[:, 2]), .0025, 52); fuzz("LIVING_chair_back", 50000 * k_, lambda c, n: ss(.85, .95, c[:, 2]), .0025, 53)
bpy.data.collections.remove(tmp); save("LIVING_chair")
