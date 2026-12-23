"""Opens the cut faces round finds (agent 2). Finds are listed per country in countries/<cc>/finds.py as F = [dict(side="in"|"out"|"rim", r=, z=, w=, h=, kind=...)], w and h = half size of the opening.
pierce(face object, side, F) refines the mesh round every opening, calms the relief there and removes the faces inside. The builders come from agent 4's shared/a4finds.py (frame: x along the face, y into the ground, z up)."""
from a2lib import *
from a2np import *
import bmesh, a4finds as AF
R_ = 1200.
def coords(co, side):
    """metres along the face, height, depth behind the slicing plane"""
    if side == "rim": a = np.arctan2(co[:, 0], co[:, 1]); return a * R_, co[:, 2], R_ - np.hypot(co[:, 0], co[:, 1])
    s = -1 if side == "in" else 1; return s * co[:, 0] * math.sin(HALF) + co[:, 1] * math.cos(HALF), co[:, 2], -s * co[:, 0] * math.cos(HALF) + co[:, 1] * math.sin(HALF)
def back(r, z, y, side):
    if side == "rim": a = r / R_; return np.stack([(R_ - y) * np.sin(a), (R_ - y) * np.cos(a), z], -1)
    s = -1 if side == "in" else 1; return np.stack([s * (r * math.sin(HALF) - y * math.cos(HALF)), r * math.cos(HALF) + y * math.sin(HALF), z], -1)
def q_of(r, z, L_, grow=1.):
    o = np.full(np.shape(r), 1e9)
    for f in L_:
        if "sd" in f: np.minimum(o, 1 + f["sd"](dict(out=1).get(f["side"], -1) * (r - f["r"]), z - f["z"]) / 2.4, out=o); continue      # big free shape (deepkit.py), 1 = its edge, 2.4 m per unit
        k = 6. if f.get("box") else 2.; np.minimum(o, (np.abs((r - f["r"]) / (f["w"] * grow)) ** k + np.abs((z - f["z"]) / (f["h"] * grow)) ** k) ** (2 / k), out=o)
    return o
def pierce(ob, side, F, cuts=3):
    L_ = [f for f in F if f["side"] == side and f.get("open", True)]
    if not L_: return 0
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); get = lambda: np.array([v.co[:] for v in bm.verts])
    if cuts:
        r, z, _ = coords(get(), side); q = q_of(r, z, L_, 1.); near = [f for f in bm.faces if min(q[v.index] for v in f.verts) < 2.6 and not max(q[v.index] for v in f.verts) < -1.5]
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(q[v.index] for v in f.verts) < -1.5], context="FACES"); bm.verts.index_update()
        if not near:                                                    # opening smaller than one cell: take the cells whose box contains it
            near = [f for f in bm.faces if any(min(r[v.index] for v in f.verts) - 1 < g["r"] < max(r[v.index] for v in f.verts) + 1 and min(z[v.index] for v in f.verts) - 1 < g["z"] < max(z[v.index] for v in f.verts) + 1 for g in L_)]
        bmesh.ops.subdivide_edges(bm, edges=list({e for f in near for e in f.edges}), cuts=cuts, use_grid_fill=True); bm.verts.index_update()
    r, z, y = coords(get(), side); q = q_of(r, z, L_); w = ss(3.4, 1.5, q); tgt = .45 + .22 * fbm(r / 1.3, z / 1.1, 4, 93); y2 = y * (1 - w) + w * tgt; P = back(r, z, y2, side); m = w > 0
    for v in bm.verts:
        if m[v.index]: v.co = P[v.index]
    k = 1 + .30 * fbm(r / 1.7, z / 1.4, 4, 95); bad = [f for f in bm.faces if np.mean([q[v.index] * (1 if any(g.get("box") for g in L_) and q[v.index] > 1e8 else k[v.index]) for v in f.verts]) < 1.]
    if all("sd" in g for g in L_):                                      # big shapes: the rim of the opening follows the real outline, not the cells
        bad = [f for f in bm.faces if np.mean([q[v.index] for v in f.verts]) < 1.]; cut = {v for f in bad for v in f.verts}; bmesh.ops.delete(bm, geom=bad, context="FACES_ONLY"); bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context="EDGES"); bm.verts.index_update(); E = [v for v in bm.verts if v in cut and v.link_faces]
        if E:
            r, z, y = coords(np.array([v.co[:] for v in E]), side); r0, z0 = r.copy(), z.copy(); sd = lambda a, c: (q_of(a, c, L_) - 1) * 2.4
            for _ in range(5): g = sd(r, z) - .22 * fbm(r / 1.9, z / 1.5, 4, 97); gx, gz = (sd(r + .06, z) - sd(r - .06, z)) / .12, (sd(r, z + .06) - sd(r, z - .06)) / .12; n = np.maximum(gx * gx + gz * gz, .2); r = np.clip(r - .8 * g * gx / n, r0 - 1.5, r0 + 1.5); z = np.clip(z - .8 * g * gz / n, z0 - 1.5, z0 + 1.5)
            for v, c in zip(E, back(r, z, y, side)): v.co = c
        bm.to_mesh(me); bm.free(); me.update(); return len(bad)
    bmesh.ops.delete(bm, geom=bad, context="FACES"); bm.to_mesh(me); bm.free(); me.update(); return len(bad)
def frame(f): return AF.frame(f["side"], f["r"], f["z"])
# ---- builders used by more than one country. b = Build, M = frame, m = dict of material indices, r = random generator
def flatm(n, c, ro=.8, **k): return flat(n, c, ro, **k)
def roots(b, M, ztop, m, r, n=16, L=(3., 9.), spread=4.2):
    """roots of the trees above, hanging out of the cut"""
    for i in range(n):
        l = r.uniform(*L) * (1. if i % 4 else .55); t = np.linspace(0, 1, 15); x0 = r.normal(0, 1.3); s = r.normal(0, spread) * .8; k = int(r.integers(0, 999)); x = x0 + s * t ** 1.3 + .5 * fbm(t * 4 + k, t * 0, 4, 3) * t; z = ztop - .3 - l * t ** .85 + .35 * fbm(t * 5 + k, t * 0 + 9, 3, 5); y = .32 + .26 * fbm(t * 3 + k, t * 0 + 4, 3, 7); R = r.uniform(.10, .26) * (1 - t) ** .7 + .018; b.tube(np.c_[x, y, z], R, 6, m["root"], M=M, rnd=r.random())
        for j in range(5): q = int(r.integers(4, 13)); u = np.linspace(0, 1, 7); e = r.uniform(.5, 1.9); b.tube(np.c_[x[q] + np.sign(r.normal()) * e * u, y[q] + .06 * np.sin(u * 5), z[q] - e * .8 * u ** 1.4], .045 * (1 - u) + .008, 4, m["root"], M=M)
def well(b, M, f, m, r):
    zt, d = f["h"], 2 * f["h"] - .4; AF.ringwell(b, M, 0., zt, d, 1.15, m["stone"], m["dark"], m["water"], -f["h"] + 2.2); b.tube([(0, .9, zt), (.02, .9, 0.), (0, .9, -f["h"] + 3.4)], .022, 4, m["wood"], M=M); AF.D4.lathe(b, [(.05, 0), (.27, .03), (.33, .5), (.29, .5)], m["wood"], 10, M=M @ T_(0, .9, -f["h"] + 2.9))
def T_(x=0., y=0., z=0., a=0.): return rotz(a, (x, y, z))
def mine(b, M, f, m, r):
    w, h = 2 * f["w"], 2 * f["h"]; AF.room(b, M, w * 1.04, h * 1.04, 15., m["earth"], int(r.integers(1, 99)), .16, 3.); AF.timbers(b, M, w * .82, h * .80, 14., m["wood"], m["lamp"]); AF.rails(b, M, 0., -h * .42, 14., m["wood"], m["iron"]); b.box((0, 3.2, -h * .42 + .85), (1.15, 1.8, .85), m["iron"], M=M); [b.cyl((s * .55, 3.2 + o, -h * .42 + .28), (s * .66, 3.2 + o, -h * .42 + .28), .24, .24, 10, m["iron"], M=M) for s in (-1, 1) for o in (-.55, .55)]
    for _ in range(22): AF.D4.rock(b, r.uniform(-.4, .4), 3.2 + r.uniform(-.6, .6), 0., .16, r, m["gold"] if r.random() < .5 else m["stone"]) if False else b.box((r.uniform(-.42, .42), 3.2 + r.uniform(-.7, .7), -h * .42 + 1.32 + r.uniform(0, .18)), (.3, .28, .24), m["gold"] if r.random() < .45 else m["stone"], r.random() * 3, M=M)
def tube_cave(b, M, f, m, r, ice=False):
    w, h = 2 * f["w"], 2 * f["h"]; AF.room(b, M, w * 1.05, h * 1.05, 14., m["lava"], int(r.integers(1, 99)), .22, 2.3, .16); AF.drips(b, M, w * .95, h * .95, 12., m["ice"] if ice else m["lava"], 34, r, True); [b.box((r.uniform(-w * .3, w * .3), r.uniform(2, 9), -h * .36), (r.uniform(.5, 1.4), r.uniform(.5, 1.2), r.uniform(.3, .8)), m["lava"], r.random() * 3, bev=.12, M=M) for _ in range(12)]
def geode(b, M, f, m, r): w, h = 2 * f["w"], 2 * f["h"]; AF.room(b, M, w * 1.05, h * 1.05, 6., m["stone"], 5, .0, 2., .2); AF.crystals(b, M, 130, w * .98, h * .98, 5.4, m["crystal"], r, (.5, 1.9))
def skeleton(b, M, f, m, r, L_=15., n=26, horn=None):
    """marine reptile or whale on a slab: spine, ribs, skull, paddles"""
    AF.plate(b, M, 2 * f["w"], 2 * f["h"], m["slab"], .40, .14, 7); AF.ribs(b, M, L_ * .62, f["h"] * .85, n, m["bone"], r, -L_ * .08, .5, .22, .085); t = np.linspace(0, 1, 16); b.tube(np.c_[L_ * .23 + L_ * .24 * t, 0 * t + .24, .5 + 1.5 * np.sin(t * 2.2) * f["h"] / 3.6], np.linspace(.15, .09, 16), 7, m["bone"], M=M); AF.skull(b, M, L_ * .47, .5 + 1.5 * math.sin(2.2) * f["h"] / 3.6, 1.15, m["bone"], .26, 1); b.tube(np.c_[-L_ * .39 - L_ * .13 * t, 0 * t + .26, .5 - .9 * t ** 1.4], np.linspace(.13, .03, 16), 6, m["bone"], M=M)
    for x, s in ((L_ * .15, 1), (-L_ * .27, .85)):
        for k in range(4): q = np.linspace(0, 1, 7); b.tube(np.c_[x - (.5 + .32 * k) * q * 1.6 * s, 0 * q + .25, -.4 - (1.9 - .22 * k) * q * s], np.linspace(.10, .035, 7), 6, m["bone"], M=M)
def spirals(b, M, f, m, r, n=17): AF.plate(b, M, 2 * f["w"], 2 * f["h"], m["slab"], .40, .14, 3); [AF.spiral(b, M, r.uniform(-.66, .66) * f["w"], r.uniform(-.62, .62) * f["h"], r.uniform(.22, .95), m["bone"] if r.random() < .5 else m["gold"], .26, 2.8, r.random() * 6, r.random()) for _ in range(n)]
def light(name, coll, M, p, e, col=(1., .66, .34), soft=.4): from stagekit import lamp; return lamp(name, coll, tuple((M @ np.array([*p, 1.]))[:3]), e, col, soft=soft, day=e)
