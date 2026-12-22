"""Decides where every tuft, weed, leaf and crumb stands. Run with the venv python (scipy). Writes work/LAWN/scatter.npz for build.py."""
import json, math, os, sys, time, numpy as np
from scipy.ndimage import map_coordinates
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import maps as M; from maps import R, L, ground, noise, ss; import protos
t0 = time.time(); rng = np.random.default_rng(77); lib = protos.library(); IDX = {}
for i, (n, c, l, b, p) in enumerate(lib): IDX.setdefault((c, l), []).append(i)
EX = [("mleaf", f"TREES_fallen_{i:02d}") for i in range(14)] + [("bleaf", f"TREES_fallen_birch_{i:02d}") for i in range(6)] + [("ttwig", f"TREES_fallen_twig_{i:02d}") for i in range(6)]   # TREES' own leaves
for i, (c, n) in enumerate(EX): IDX.setdefault((c, 0), []).append(len(lib) + i)
BUCK = np.array([b for *_, b, p in lib] + [-1] * len(EX)); NEAR, MID = 3.6, 7.5
lz = np.load(R + "/work/LAWN/lod.npz")
def eye_dist(x, y):
    b = np.minimum(lz["best"], 14.); return map_coordinates(b, [np.clip((y - lz["y"][0]) / .25, 0, len(lz["y"]) - 1), (x - lz["x"][0]) / .25], order=1, mode="nearest")
def micro(x, y, wear):
    """small lumps of the soil surface itself, metres. More broken where it is bare"""
    return .0045 * noise(x, y, .16, 81) + .0028 * noise(x, y, .045, 82, 2) * (.5 + wear)
WYAW = math.atan2(-.34, .94); PTS = []
def spots(per_m2, box=(-8.05, 8.05, -7.88, 17.05)):
    s = per_m2 ** -.5; nx, ny = int((box[1] - box[0]) / s), int((box[3] - box[2]) / s); i, j = np.meshgrid(np.arange(nx), np.arange(ny)); x = box[0] + (i.ravel() + .5 + (j.ravel() % 2) * .5 + rng.uniform(-.48, .48, i.size)) * s; y = box[2] + (j.ravel() + .5 + rng.uniform(-.48, .48, i.size)) * s
    k = ~((x > -5.55) & (x < 7.35) & (y < 0) | (np.abs(x) < 3.98) & (y > 0) & (y < 3.58)); x, y = x[k], y[k]; q = rng.permutation(len(x)); return x[q], y[q]
def qmul(a, b): w, x, y, z = a.T; W, X, Y, Z = b.T; return np.stack([w*W-x*X-y*Y-z*Z, w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W], 1)
def euler(q): w, x, y, z = q.T; return np.stack([np.arctan2(2*(w*x+y*z), 1-2*(x*x+y*y)), np.arcsin(np.clip(2*(w*y-z*x), -1, 1)), np.arctan2(2*(w*z+x*y), 1-2*(y*y+z*z))], 1)
def put(cls, lod, x, y, m, sc=1., sz=1., lean=None, leandir=None, dz=0., tone=1., dry=None, jit=4., wild=False):
    n = len(x)
    if not n: return
    ids = np.array(IDX[(cls, lod)]); a = x * .94 - y * .34 + 4; b = np.clip(np.floor((a + 9.3) / 20.8 * 5 + rng.uniform(-.55, .55, n)), 0, 4).astype(int); idx = ids[rng.integers(0, len(ids), n)]
    if BUCK[ids[0]] >= 0:   # animated: use the variants whose phase belongs to this strip of the wind front
        g = [ids[BUCK[ids] == k] for k in range(5)]; g = [q if len(q) else ids for q in g]; idx = np.array([g[k][int(r * len(g[k]))] for k, r in zip(b, rng.random(n))])
        yaw = WYAW + rng.uniform(-.75, .75, n)
    else: yaw = rng.uniform(0, 6.283, n)
    ld = rng.uniform(0, 6.283, n) if leandir is None else leandir; la = np.abs(rng.normal(0, math.radians(jit), n)) if lean is None else lean; lx, ly = np.cos(ld) * la + rng.normal(0, math.radians(jit), n), np.sin(ld) * la + rng.normal(0, math.radians(jit), n); an = np.hypot(lx, ly) + 1e-9
    qt = np.stack([np.cos(an / 2), -ly / an * np.sin(an / 2), lx / an * np.sin(an / 2), 0 * an], 1); qy = np.stack([np.cos(yaw / 2), 0 * an, 0 * an, np.sin(yaw / 2)], 1); e = euler(qmul(qt, qy))
    s = np.broadcast_to(sc, n) * rng.uniform(.88, 1.13, n); S = np.stack([s, s, s * np.broadcast_to(sz, n)], 1); z = ground.z(x, y) + micro(x, y, m["wear"]) - .0015 + dz
    d = m["dry"] if dry is None else dry; PTS.append(dict(p=np.stack([x, y, z], 1), i=idx, r=e, s=S, t=np.stack([np.clip(d + rng.normal(0, .07, n), 0, 1), tone * np.exp(rng.normal(0, .07, n) + .10 * noise(x, y, .5, 91) + .07 * noise(x, y, .1, 92, 2)), m["shade"]], 1), c=np.array([cls] * n)))
def cut(m, k): return {a: (v[k] if isinstance(v, np.ndarray) else v) for a, v in m.items()}
WEED = []
# single weeds: random over the yard, more in thin turf, plus a few where he looks down
def weeds(cls, n, hand, sc=(.75, 1.15), like=lambda m: .3 + m["wear"], **kw):
    x, y = rng.uniform(-7.9, 7.9, 40 * n), rng.uniform(-6, 16.9, 40 * n); m = M.maps(x, y); k = np.flatnonzero((m["free"] > .03) & (rng.random(len(x)) < like(m) * .5))[:n]; x, y = np.append(x[k], [h[0] for h in hand]), np.append(y[k], [h[1] for h in hand]); WEED.extend(zip(x, y)); put(cls, 0, x, y, M.maps(x, y), sc=rng.uniform(*sc, len(x)), jit=4, **kw)
weeds("dand", 34, [(.10, 4.92), (-1.42, 5.22), (-.62, 7.05), (-1.95, 6.35), (-1.12, 4.52)]); weeds("dandf", 9, [(-.02, 6.02), (.95, 6.9)]); weeds("dandc", 4, [(-2.05, 7.75), (.9, 7.2)]); weeds("plan", 46, [(-.72, 3.92), (.22, 3.95), (-.31, 5.22), (-1.16, 5.98), (-1.75, 7.0), (-1.62, 4.78), (-.98, 5.42)], like=lambda m: .1 + 1.2 * m["wear"] + .4 * (m["patio"] < .4))
WEED = np.array(WEED)
def shoulder(x, y):   # rosettes push the grass aside: chance that a tuft survives at this distance from the nearest weed
    d = np.full(len(x), 9.)
    for wx, wy in WEED: q = np.flatnonzero((np.abs(x - wx) < .12) & (np.abs(y - wy) < .12)); d[q] = np.minimum(d[q], np.hypot(x[q] - wx, y[q] - wy))
    return .10 + .90 * ss(.022, .085, d)
# clumps of coarse fescue: a few dozen darker tufts scattered in the lawn
tc = np.stack([rng.uniform(-7.5, 7.7, 75), rng.uniform(.5, 16.5, 75), rng.uniform(.04, .15, 75)], 1); tc = np.concatenate([tc, [(-.02, 5.55, .10), (-1.78, 5.85, .11), (-1.18, 5.12, .06), (.55, 6.4, .13), (-2.4, 7.3, .12), (1.25, 4.6, .10)]])
def lod_of(d, x, y): j = d * np.exp(rng.normal(0, .10, len(d))); return np.where(j < NEAR, 0, np.where(j < MID, 1, 2))
for lod, dens in ((0, 400), (1, 78), (2, 34)):
    x, y = spots(dens); k = lod_of(eye_dist(x, y), x, y) == lod; x, y = x[k], y[k]; m = M.maps(x, y); k = (m["free"] > 0) & (rng.random(len(x)) < shoulder(x, y) * m["den"] * (1 - .42 * m["clover"]) * (.93 + .12 * noise(x, y, .09, 93, 2))); x, y, m = x[k], y[k], cut(m, k); n = len(x)
    u = rng.random(n); lean = math.radians(16) * np.abs(m["stripe"]); ld = np.where(m["stripe"] > 0, m["mow_yaw"], m["mow_yaw"] + math.pi) * np.ones(n); hg = m["hgt"] - m["fringe"]; tuft = (np.hypot(x[:, None] - tc[:, 0], y[:, None] - tc[:, 1]) < tc[:, 2] * (1 + .5 * noise(x, y, .1, 94))[:, None]).any(1)
    used = np.zeros(n, bool)
    def take(cls, k, l=lod, **kw):
        k = k & ~used; used[k] = True; a = dict(sc=hg[k] ** .4, sz=hg[k] ** .6, lean=lean[k], leandir=ld[k]); a.update({q: (v[k] if isinstance(v, np.ndarray) else v) for q, v in kw.items()}); put(cls, l, x[k], y[k], cut(m, k), **a); return k.sum()
    used |= tuft & (u < .55); c = dict(dead=take("dead", rng.random(n) < .035 + .55 * np.clip(m["dry"] - .42, 0, 1) + .22 * m["wear"]), fine=take("fine", rng.random(n) < .62 * m["fine"]),
             annua=take("annua", rng.random(n) < .42 * m["annua"], min(lod, 1)) if lod < 2 else 0, crab=take("crab", rng.random(n) < .45 * m["crab"], min(lod, 1)) if lod < 2 else 0, turf=take("turf", np.ones(n, bool)))
    print("lod", lod, n, {a: int(b) for a, b in c.items()})
# the ragged strip the mower misses, and the coarse clumps: their own dense scatter at every distance
x, y = spots(340); m = M.maps(x, y); k = (m["free"] > -.012) & (m["fringe"] > rng.uniform(.16, .95, len(x))) & (rng.random(len(x)) < .9 - .5 * ss(-1, -3, y)); x, y, m = x[k], y[k], cut(m, k); e = lod_of(eye_dist(x, y), x, y); pat = m["patio"] < .075; pdir = np.where(np.abs(x) > 4, np.where(x > 0, math.pi, 0.), -math.pi / 2) + rng.normal(0, .5, len(x))   # along the slab the blades flop over the concrete
for l in (0, 1): q = np.minimum(e, 1) == l; put("edge", l, x[q], y[q], cut(m, q), sc=.55 + .40 * np.clip(m["fringe"][q], 0, 1.7), sz=rng.uniform(.7, 1.15, q.sum()), jit=11, tone=.95, lean=np.where(pat[q], rng.uniform(.05, .62, q.sum()), .1), leandir=np.where(pat[q], pdir[q], rng.uniform(0, 6.283, q.sum())))
x, y = spots(300); k = (np.hypot(x[:, None] - tc[:, 0], y[:, None] - tc[:, 1]) < tc[:, 2] * (1 + .5 * noise(x, y, .1, 94))[:, None]).any(1); x, y = x[k], y[k]; m = M.maps(x, y); k = m["free"] > 0; x, y, m = x[k], y[k], cut(m, k); e = lod_of(eye_dist(x, y), x, y)
for l in (0, 1): q = np.minimum(e, 1) == l; put("tallf", l, x[q], y[q], cut(m, q), sz=rng.uniform(.8, 1.1, q.sum()), jit=8, tone=.88, dry=m["dry"][q] * .5)
for lod, dens, cd in ((0, 150, 140), (1, 24, 28)):
    x, y = spots(dens); k = lod_of(eye_dist(x, y), x, y) == lod; x, y = x[k], y[k]; m = M.maps(x, y); k = (m["free"] > -.01) & (rng.random(len(x)) < .55 + .45 * m["dry"] + .25 * ss(0, .4, m["wear"]) - .75 * ss(.6, 1., m["wear"])); x, y, m = x[k], y[k], cut(m, k); put("thatch", lod, x, y, m, sz=.6 + .7 * rng.random(len(x)), jit=2.5)
    x, y = spots(cd); k = lod_of(eye_dist(x, y), x, y) == lod; x, y = x[k], y[k]; m = M.maps(x, y); k = (m["free"] > .01) & (rng.random(len(x)) < shoulder(x, y) * m["clover"] ** 1.3); x, y, m = x[k], y[k], cut(m, k); put("clover", lod, x, y, m, sz=.75 + .35 * m["hgt"], jit=5, dry=m["dry"] * .4)
x, y = spots(26); m = M.maps(x, y); k = (eye_dist(x, y) >= MID) & (m["free"] > .01) & (rng.random(len(x)) < m["clover"] ** 1.3 * .8); put("clover", 1, x[k], y[k], cut(m, k), sc=1.12, dry=m["dry"][k] * .4)
x, y = spots(26); m = M.maps(x, y); k = (m["free"] > .02) & (rng.random(len(x)) < .62 * m["clover"] ** 1.5 * ss(-.25, .35, noise(x, y, .45, 95)) + .006); put("clovh", 0, x[k], y[k], cut(m, k), sc=rng.uniform(.8, 1.15, k.sum()), jit=7, dry=0 * x[k])   # flower heads, in loose groups
# moss, crumbs, pebbles
x, y = spots(210); k = eye_dist(x, y) < 6; x, y = x[k], y[k]; m = M.maps(x, y); k = (m["free"] > -.02) & (rng.random(len(x)) < 1.1 * m["moss"] + .10 * (m["patio"] < .05)); put("moss", 0, x[k], y[k], cut(m, k), sc=rng.uniform(.5, 1.25, k.sum()), sz=rng.uniform(.6, 1.2, k.sum()), jit=3)
x, y = spots(330); k = eye_dist(x, y) < 5.5; x, y = x[k], y[k]; m = M.maps(x, y); k = (m["free"] > -.015) & (rng.random(len(x)) < ss(.30, .85, m["wear"])); put("crumb", 0, x[k], y[k], cut(m, k), jit=1)
x, y = spots(3.2); m = M.maps(x, y); k = (m["free"] > .0) & (rng.random(len(x)) < .18 + .8 * m["wear"] + .5 * (m["patio"] < .3)); put("pebble", 0, x[k], y[k], cut(m, k), jit=2)
# litter: maple leaves and twigs under the crown, drifted downwind and along the edges
def litter(cls, n, sc, dz, jit, cx=-3.0, cy=9.6):
    x = np.append(rng.normal(cx, 2.1, n * 5), rng.uniform(-7.8, 7.8, n * 2)); y = np.append(rng.normal(cy, 2.2, n * 5), rng.uniform(.3, 16.8, n * 2)); m = M.maps(x, y); w = np.append(np.full(n * 5, .55), np.full(n * 2, .22)) + .7 * np.exp(-np.maximum(np.minimum(m["fence"], m["patio"]), 0) / .2) * (np.arange(len(x)) >= n * 5); k = np.flatnonzero((m["free"] > .02) & (rng.random(len(x)) < w)); k = rng.permutation(k)[:n]; q = cut(m, k); put(cls, 0, x[k], y[k], q, sc=rng.uniform(*sc, len(k)), dz=dz(q, len(k)), jit=jit, dry=0 * x[k])
up = lambda q, n: rng.uniform(.010, .040, n) * np.clip(q["hgt"], .3, 1) * (q["den"] > .4) + .002; litter("mleaf", 175, (.82, 1.05), up, 13); litter("bleaf", 130, (.85, 1.15), up, 14, 2.9, 14.0); litter("ttwig", 26, (.8, 1.1), up, 5); litter("twig", 75, (.7, 1.5), lambda q, n: rng.uniform(.004, .03, n) * (q["den"] > .4), 7)
A = {k: np.concatenate([q[k] for q in PTS]) for k in PTS[0]}
# --- his feet. e1..e3 = (frame on, frame off, amount) of the three strongest treads per tuft, pd = push direction (away from the sole)
def steps():
    for f in ("core/body_events.json", "core/events.json"):
        j = M._load(f); s = next((j[k] for k in ("steps", "footfalls") if j.get(k) and "x" in j[k][0]), None) if isinstance(j, dict) else None
        if s: print("steps from", f, len(s)); return [dict(x=q["x"], y=q["y"], yaw=math.radians(q.get("yaw_deg", 0)), on=q["f_on"], off=q["f_off"], vc=-.021 if q.get("foot") == "L" else .021) for q in s if q["y"] > 3.4]
    d = np.array(json.load(open(R + "/core/camera.json"))["data"]); o = []; k = 0; acc = 0; last = 0
    for f in range(420, 1530):
        acc += math.hypot(*(d[f, :2] - d[f - 1, :2]))
        if acc > .62:
            v = d[min(f + 12, 1799), :2] - d[f - 12, :2]; yaw = math.atan2(-v[0], v[1]); k += 1; sd = .085 * (1 if k % 2 else -1); o.append(dict(x=d[f, 0] - sd * math.cos(yaw), y=d[f, 1] - sd * math.sin(yaw), yaw=yaw, on=f - 4, off=f + 20)); acc = 0
    print("steps: synthetic", len(o)); return [q for q in o if q["y"] > 3.4]
BOOST = float(os.environ.get("BOOST", .1)); ST = steps(); n = len(A["i"]); ev = np.zeros((n, max(3, len(ST)))); pd = np.zeros((n, 2))
for k, s in enumerate(ST):
    dx, dy = A["p"][:, 0] - s["x"], A["p"][:, 1] - s["y"]; near = np.hypot(dx, dy) < .32; fx, fy = -math.sin(s["yaw"]), math.cos(s["yaw"]); vc = s.get("vc", 0.); u, v = dx * fx + dy * fy, dx * fy - dy * fx - vc; q = (np.abs(u / .148) ** 3 + np.abs(v / .056) ** 3) ** (1 / 3); d = (q - 1) * .07   # BODY's real sole: 29 x 11 cm, its middle 2.1 cm to the outside of the step point
    a = np.where(q < 1, 1. + BOOST * np.clip((1 - q) / .3, 0, 1), np.exp(-(np.maximum(d, 0) / float(os.environ.get("RIM", .027))) ** 2)) * near; a[a < .06] = 0; ev[:, k] = a; w = np.stack([dx - fy * vc + fx * .02, dy + fx * vc + fy * .02], 1); w /= np.linalg.norm(w, axis=1)[:, None] + 1e-6; pd += w * a[:, None]
o = np.argsort(-ev, 1)[:, :3]; on = np.array([s["on"] for s in ST] + [0] * 3); of = np.array([s["off"] for s in ST] + [0] * 3); A["pd"] = np.column_stack([pd / (np.linalg.norm(pd, axis=1)[:, None] + 1e-6), 0 * pd[:, 0]])
for j in range(3): a = np.take_along_axis(ev, o[:, j:j + 1], 1)[:, 0]; A[f"e{j + 1}"] = np.stack([on[o[:, j]], of[o[:, j]], a], 1)
A["press"] = (ev.max(1) > 0) & np.isin(A["c"], ["turf", "fine", "tallf", "annua", "crab", "dead", "clover", "clovh", "dand", "dandf", "dandc", "plan", "edge"])
# --- soil mesh: fine under his path, coarse elsewhere
def lines(a, b, fa, fb, f, c): lo = np.arange(a, fa, c); hi = np.arange(fb, b + c * .5, c); return np.concatenate([lo, np.arange(fa, fb, f), hi])
gx, gy = lines(-8.35, 8.35, -2.7, 1.7, .015, .07), lines(-8., 17.35, 3.4, 8.6, .015, .07); X, Y = np.meshgrid(gx, gy); m = M.maps(X.ravel(), Y.ravel()); Z = ground.z(X.ravel(), Y.ravel()) + micro(X.ravel(), Y.ravel(), m["wear"])
nx = len(gx); i, j = np.meshgrid(np.arange(nx - 1), np.arange(len(gy) - 1)); v = (j * nx + i).ravel(); F = np.stack([v, v + 1, v + 1 + nx, v + nx], 1); cx, cy = (gx[:-1] + gx[1:]) / 2, (gy[:-1] + gy[1:]) / 2; CX, CY = [q.ravel() for q in np.meshgrid(cx, cy)]; F = F[~((np.abs(CX) < 3.9) & (CY > .1) & (CY < 3.5) | (CX > -5.5) & (CX < 7.3) & (CY < -.1))]; u, inv = np.unique(F, return_inverse=True); F = inv.reshape(-1, 4)
G = dict(gv=np.stack([X.ravel(), Y.ravel(), Z], 1)[u], gf=F, gm=np.stack([m["wear"], m["moss"], m["dry"], m["den"] * (m["free"] > 0)], 1)[u])
print({str(a): int(b) for a, b in zip(*np.unique(A['c'], return_counts=True))}); del A["c"]; np.savez(R + "/work/LAWN/scatter.npz", **{k: (v.astype("f4") if v.dtype.kind == "f" else v) for k, v in {**A, **G}.items()}, names=np.array([q[0] for q in lib] + [n for _, n in EX]), static=BUCK < 0); print("instances", n, "pressed", int(A["press"].sum()), "soil quads", len(F), f"{time.time() - t0:.0f}s")
