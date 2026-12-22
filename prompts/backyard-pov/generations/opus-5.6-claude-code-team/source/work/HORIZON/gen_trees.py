"""HORIZON background trees. Runs in the venv (numpy+scipy), writes work/HORIZON/trees/<name>.npz. No bpy.
   python work/HORIZON/gen_trees.py [name ...]
A tree is grown by space colonisation inside a lumpy crown envelope, then cut into rigid PARTS (trunk, limbs, sub-limbs) so build.py can sway each part
with cheap object keyframes. Leaves are folded 2-triangle diamonds of true size."""
import numpy as np, sys, os, time
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "trees")
def nrm(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def noise3(p, scale, seed):
    """cheap smooth value noise 0..1"""
    r = np.random.default_rng(seed); G = 24; g = r.random((G, G, G)); q = p / scale + 100.0; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2]); o = o + w * g[(i[:, 0] + a) % G, (i[:, 1] + b) % G, (i[:, 2] + c) % G]
    return o

# crown profiles: radius (0..1) as a function of relative height u in the crown 0..1
PROF = dict(round=lambda u: np.sqrt(np.clip(1 - (2 * u - 0.86) ** 2 / 1.3, 0, 1)), spread=lambda u: np.clip(1.25 * np.sqrt(np.clip(1 - u ** 2.2, 0, 1)) * np.clip(0.45 + 1.6 * u, 0, 1), 0, 1.0),
            oval=lambda u: np.sin(np.pi * np.clip(0.10 + 0.88 * u, 0, 1)) ** 0.7, column=lambda u: np.clip(np.sin(np.pi * np.clip(0.12 + 0.86 * u, 0, 1)), 0, 1) ** 0.5, cone=lambda u: np.clip(1.02 - u, 0, 1) ** 0.85)

SP = {
 # name: h total, r crown radius, base = crown start height, prof, natt attractors, kill, step, leaf (length, width), nleaf target, twig length, droop (<0 hangs), trunk radius
 "maple":   dict(h=14.5, r=5.6, base=2.4, prof="round", natt=20000, kill=.33, step=.20, leaf=(.110, .102), n=190000, twig=.46, droop=.10, tr=.27, lump=2.4, thr=.40, seed=3),
 "oak":     dict(h=12.5, r=6.4, base=2.6, prof="spread", natt=18000, kill=.35, step=.21, leaf=(.120, .068), n=190000, twig=.42, droop=.15, tr=.34, lump=2.0, thr=.44, seed=11, wob=.55),
 "locust":  dict(h=12.0, r=4.9, base=3.2, prof="spread", natt=11000, kill=.42, step=.22, leaf=(.058, .024), n=170000, twig=.50, droop=-.15, tr=.17, lump=1.7, thr=.50, seed=21),
 "birch":   dict(h=11.5, r=2.7, base=2.0, prof="oval", natt=5500, kill=.40, step=.20, leaf=(.064, .048), n=100000, twig=.42, droop=-.75, tr=.11, lump=1.4, thr=.44, seed=31, stems=3),
 "pear":    dict(h=10.5, r=2.5, base=1.9, prof="column", natt=10000, kill=.30, step=.17, leaf=(.078, .055), n=115000, twig=.24, droop=.35, tr=.15, lump=1.3, thr=.34, seed=41, up=.35),
 "plum":    dict(h=5.6, r=2.5, base=1.5, prof="round", natt=4000, kill=.32, step=.16, leaf=(.070, .040), n=60000, twig=.22, droop=.15, tr=.10, lump=1.1, thr=.40, seed=51),
 "young":   dict(h=8.2, r=3.1, base=1.9, prof="oval", natt=11000, kill=.25, step=.15, leaf=(.092, .074), n=100000, twig=.36, droop=.05, tr=.12, lump=1.6, thr=.45, seed=61, lean=(.9, .3)),
 "snag":    dict(h=10.8, r=3.9, base=2.9, prof="spread", natt=4200, kill=.48, step=.22, leaf=(.100, .055), n=26000, twig=.24, droop=.05, tr=.20, lump=2.2, thr=.50, seed=71, bare=.62, wob=.6),
}

def attractors(s, rng):
    pts = np.zeros((0, 3)); prof = PROF[s["prof"]]
    while len(pts) < s["natt"]:
        n = 60000; u = rng.random(n); a = rng.random(n) * 2 * np.pi; q = rng.random(n) ** 0.42      # denser toward the shell
        lob = 1 + 0.16 * np.sin(2 * a + s["seed"]) + 0.12 * np.sin(3 * a + 2.1 * s["seed"] + 5 * u) + 0.07 * np.sin(5 * a + 9 * u)
        dirn = np.stack([np.cos(a) * 1.0, np.sin(a) * 1.0, u * 1.9], 1); big = noise3(dirn, .62, s["seed"] + 40); fin = noise3(dirn, .27, s["seed"] + 41); R = s["r"] * prof(u) * lob * (.62 + .52 * big + .26 * fin); p = np.stack([q * R * np.cos(a), q * R * np.sin(a), s["base"] + u * (s["h"] - s["base"])], 1)
        keep = rng.random(n) < (R / s["r"]) ** 2 + .04; p[:, 2] += (big - .5) * u * .16 * s["h"]      # ragged top
        if "lean" in s: p[:, 0] += s["lean"][0] * u ** 1.5; p[:, 1] += s["lean"][1] * u
        keep &= 0.65 * noise3(p, s["lump"], s["seed"]) + 0.35 * noise3(p, s["lump"] * .45, s["seed"] + 1) > s["thr"]
        pts = np.concatenate([pts, p[keep]])
    return pts[:s["natt"]]

def colonise(s, rng):
    A = attractors(s, rng); st = s["step"]; P = []; par = []; D = []
    for k in range(s.get("stems", 1)):
        a = 2.4 * k + 1; base = np.array([.16 * np.cos(a), .16 * np.sin(a), -.3]) * (s.get("stems", 1) > 1); lean = np.array([np.cos(a), np.sin(a), 0]) * (.13 if s.get("stems", 1) > 1 else .05); p = base + np.array([0, 0, -.3 if s.get("stems", 1) == 1 else 0]); d = nrm(np.array([lean[0], lean[1], 1.0])); pi = -1
        while p[2] < s["base"] + .25 * (s["h"] - s["base"]) * (.6 if s["prof"] != "column" else 2.4):
            P.append(p); par.append(pi); D.append(d); pi = len(P) - 1; d = nrm(d + rng.normal(0, .035, 3) * np.array([1, 1, .2]) + np.array([0, 0, .05])); p = p + d * st
    P = list(P); near_d = np.full(len(A), 1e9); near_i = np.zeros(len(A), int); alive = np.ones(len(A), bool); start = 0; kids = {}; wob = s.get("wob", .28)
    for it in range(400):
        new = np.array(P[start:]); t = cKDTree(new); d, i = t.query(A); b = d < near_d; near_d[b] = d[b]; near_i[b] = i[b] + start; start = len(P); alive &= near_d > s["kill"]
        if not alive.any(): break
        idx = np.nonzero(alive)[0]; v = nrm(A[idx] - np.array(P)[near_i[idx]]); n = len(P); S = np.zeros((n, 3)); np.add.at(S, near_i[idx], v); act = np.unique(near_i[idx]); d = nrm(S[act]); prev = np.array(D)[act]
        d = nrm(d + .55 * prev + rng.normal(0, wob, d.shape) * .6 + np.array([0, 0, s.get("up", .06)])); added = 0
        for a, dd in zip(act, d):
            ks = kids.setdefault(int(a), [])
            if len(ks) >= 3 or any(np.dot(dd, k) > .9 for k in ks): continue
            ks.append(dd); P.append(P[a] + dd * st); par.append(int(a)); D.append(dd); added += 1
        if not added:
            alive[idx[rng.random(len(idx)) < .5]] = False
            if len(P) == start: P.append(P[-1] + D[-1] * .02); par.append(len(P) - 2); D.append(D[-1])
    return np.array(P), np.array(par), np.array(D)

def conifer(kind, rng):
    """explicit skeleton: whorls of branches with flat side sprays"""
    P, par, D = [], [], []
    H, R, base = dict(spruce=(15.5, 3.3, .5), pine=(17.0, 3.4, 6.5))[kind]; st = .22; p = np.array([0, 0, -.3]); d = np.array([0, 0, 1.0]); pi = -1; trunk = []
    while p[2] < H: P.append(p); par.append(pi); D.append(d); pi = len(P) - 1; trunk.append(pi); d = nrm(d + rng.normal(0, .012 if kind == "spruce" else .03, 3) + [0, 0, .08]); p = p + d * st
    tips = []
    z = base
    while z < H - (.45 if kind == "spruce" else .25):
        u = (z - base) / (H - base); nb = rng.integers(4, 7) if kind == "spruce" else rng.integers(2, 5); a0 = rng.random() * 6.28
        for b in range(nb):
            if kind == "pine" and rng.random() < .22: continue
            if kind == "spruce" and rng.random() < .07: continue
            a = a0 + 6.283 * b / nb + rng.normal(0, .22); L = R * ((1 - u) ** 1.05 * (1 - .25 * u) + .012) * rng.uniform(.66, 1.15) * (1 if rng.random() > .1 else .55) if kind == "spruce" else R * (np.sin(np.pi * min(1, .28 + .72 * u)) ** .8 + .12) * rng.uniform(.5, 1.15)
            zz = z + rng.normal(0, .12); pi = trunk[min(len(trunk) - 1, max(0, int((zz + .3) / st)))]; q = P[pi].copy(); slope = (.30 - .55 * (1 - u)) if kind == "spruce" else .25 + .5 * u; d = nrm(np.array([np.cos(a), np.sin(a), slope])); s0 = 0.0; prev = pi; side = 1
            while s0 < L:
                s0 += st * .9; d = nrm(d + np.array([0, 0, (.035 if s0 > .55 * L else -.02) if kind == "spruce" else .03]) + rng.normal(0, .03, 3)); q = q + d * st * .9; P.append(q); par.append(prev); D.append(d); prev = len(P) - 1; tips.append(prev)
                if s0 > (.18 * L if kind == "spruce" else .5 * L):
                    for sd in ((1, -1) if kind == "spruce" else (1, -1, 1)):      # side sprays
                        l2 = (L - s0) * .55 + .22; l2 = min(l2, 1.0) * rng.uniform(.6, 1.1) if kind == "spruce" else rng.uniform(.35, .95); lat = nrm(np.cross(d, [0, 0, 1.0])) * sd; e = nrm(d * .75 + lat + rng.normal(0, .12, 3) + np.array([0, 0, -.12 if kind == "spruce" else .25])); r2 = q.copy(); pr = prev; s1 = 0
                        while s1 < l2: s1 += .16; e = nrm(e + np.array([0, 0, -.05 if kind == "spruce" else .06]) + rng.normal(0, .05, 3)); r2 = r2 + e * .16; P.append(r2); par.append(pr); D.append(e); pr = len(P) - 1; tips.append(pr)
        z += rng.uniform(.26, .42) if kind == "spruce" else rng.uniform(.45, .95)
    return np.array(P), np.array(par), np.array(D), np.array(tips)

def radii(P, par, tr, ex=2.35, tip=.0035):
    n = len(P); a = np.zeros(n); kids = np.bincount(par[par >= 0], minlength=n)
    for i in range(n - 1, -1, -1):
        if kids[i] == 0: a[i] = tip ** ex
        if par[i] >= 0: a[par[i]] += a[i]
    r = a ** (1 / ex); r0 = r[par < 0].max(); k = np.log(tr / tip) / np.log(r0 / tip); r = tip * (r / tip) ** k
    z = P[:, 2] - P[:, 2].min(); return r * (1 + .55 * np.exp(-z / .35) * (r > .3 * tr)), kids

def size(par):
    n = len(par); s = np.ones(n)
    for i in range(n - 1, 0, -1):
        if par[i] >= 0: s[par[i]] += s[i]
    return s

def parts(P, par, r, tr, limbs=11, subs=4):
    """cut into rigid parts: 0 = trunk, then limbs, then sub-limbs. returns part id per node (the segment par->node belongs to node's part), parent part, pivot"""
    n = len(P); sz = size(par); pid = np.zeros(n, int); parent = [-1]; piv = [np.zeros(3)]; lev = [0]; tot = sz[par < 0].max()
    for i in range(n):
        if par[i] < 0: continue
        q = pid[par[i]]; L = lev[q]; lim = tot / (limbs * 1.3) if L == 0 else tot / (limbs * subs * 1.3)
        if L < 2 and sz[i] <= lim * 1.6 and sz[i] > lim * .12 and P[i][2] > .8: parent.append(q); piv.append(P[par[i]].copy()); lev.append(L + 1); pid[i] = len(parent) - 1
        else: pid[i] = q
    return pid, np.array(parent), np.array(piv), np.array(lev)

def tubes(P, par, r, D, sel):
    """tube segments for nodes in sel (each from its parent)"""
    V, F, U = [], [], []; o = 0
    for lo, hi, m in ((0, .010, 3), (.010, .045, 4), (.045, .12, 7), (.12, 9, 14)):
        i = sel[(r[sel] >= lo) & (r[sel] < hi) & (par[sel] >= 0)]
        if not len(i): continue
        p = par[i]; a = P[p]; b = P[i]; t = nrm(b - a); x = nrm(np.cross(t, np.where(np.abs(t[:, 2:3]) > .9, [[1., 0, 0]], [[0, 0, 1.]]))); y = np.cross(t, x); ang = np.arange(m) * 2 * np.pi / m
        ra = np.minimum(r[p], r[i] * 1.35 + .002); ring = lambda c, rr: c[:, None] + rr[:, None, None] * (np.cos(ang)[None, :, None] * x[:, None] + np.sin(ang)[None, :, None] * y[:, None])
        v = np.concatenate([ring(a - t * ra[:, None] * .25, ra), ring(b + t * r[i][:, None] * .25, r[i])], 1).reshape(-1, 3); k = np.arange(m); q = np.stack([k, (k + 1) % m, (k + 1) % m + m, k + m], 1); f = (q[None] + (np.arange(len(i)) * 2 * m)[:, None, None]).reshape(-1, 4) + o
        V.append(v); F.append(f); o += len(v)
    return (np.concatenate(V), np.concatenate(F)) if V else (np.zeros((0, 3)), np.zeros((0, 4), int))

def leaves(P, D, src, s, rng, n, center):
    """n leaves on twiglets from nodes src. returns verts (n,4,3), node index per leaf"""
    per = 7; m = int(np.ceil(n / per)); i = src[rng.integers(0, len(src), m)]; out = P[i] - center; out[:, 2] *= .5; out = nrm(out)
    d = nrm(.55 * D[i] + .55 * out + rng.normal(0, .5, (m, 3)) + np.array([0, 0, s["droop"]])); L = s["twig"] * rng.uniform(.5, 1.2, m) * np.where(rng.random(m) < .09, rng.uniform(1.6, 2.6, m), 1);     # some long loose shoots break the outline
    ll, lw = s["leaf"]; k = np.arange(per)
    t = (k + .6) / per; st0 = P[i] - D[i] * rng.random((m, 1)) * s["step"] + rng.normal(0, .03, (m, 3)); c = st0[:, None] + d[:, None] * (L[:, None] * t[None])[..., None]; c[..., 2] -= (.18 if s["droop"] < 0 else .05) * L[:, None] * t[None] ** 2 * (2.5 if s["droop"] < -.4 else 1)
    side = nrm(np.cross(d, np.array([0, 0, 1.0]) + rng.normal(0, .25, (m, 3))))[:, None] * np.where(k % 2, 1, -1)[None, :, None]
    ax = nrm(.6 * d[:, None] + .85 * side + rng.normal(0, .35, (m, per, 3)) + np.array([0, 0, -.28])); up = nrm(np.array([0, 0, 1.0]) + .45 * out[:, None] + rng.normal(0, .48, (m, per, 3))); w = nrm(np.cross(ax, up)); nn = np.cross(w, ax)
    sc = rng.uniform(.62, 1.18, (m, per, 1)); l = ll * sc; ww = lw * .5 * sc * rng.uniform(.8, 1.1, (m, per, 1)); fold = rng.uniform(.10, .45, (m, per, 1)); mid = c + ax * l * .42
    v = np.stack([c, mid + w * ww * np.cos(fold) + nn * ww * np.sin(fold), c + ax * l - nn * l * .12, mid - w * ww * np.cos(fold) + nn * ww * np.sin(fold)], 2)
    return v.reshape(-1, 4, 3)[:n], np.repeat(i, per)[:n]

def needles(P, D, src, kind, rng, n):
    """short spindle tufts along the sprays"""
    i = src[rng.integers(0, len(src), n)]; d = D[i]; spread = .55 if kind == "spruce" else .80; L, W = (.13, .026) if kind == "spruce" else (.17, .016)
    ax = nrm(d + rng.normal(0, spread, (n, 3)) + np.array([0, 0, -.10 if kind == "spruce" else .22])); c = P[i] - d * rng.random((n, 1)) * (.16 if kind == "spruce" else .20); w = nrm(np.cross(ax, rng.normal(0, 1, (n, 3)))); sc = rng.uniform(.6, 1.2, (n, 1)); mid = c + ax * L * sc * .45
    nn = np.cross(w, ax); return np.stack([c, mid + w * W * sc * .5 + nn * W * .2, c + ax * L * sc, mid - w * W * sc * .5 + nn * W * .2], 1), i

def arbor(name):
    """one clipped-by-nobody arborvitae: upright flat sprays on a spire, dark core inside"""
    k = int(name[-1]); rng = np.random.default_rng(200 + k); H, R = ((3.5, .60), (3.1, .74), (3.8, .58))[k]; n = 19000; lead = (((0, 0, 1), (.26, .14, .80), (-.22, .2, .62)), ((0, 0, .92), (-.34, .1, 1), (.3, -.2, .74), (.05, .36, .6)), ((0, 0, 1), (.2, -.24, .88)))[k]
    w_ = np.array([l[2] for l in lead]); q = rng.choice(len(lead), n, p=w_ / w_.sum()); lead = np.array(lead); hh = H * lead[q, 2]; u = rng.random(n) ** 1.15; a = rng.random(n) * 6.2832; prof = np.minimum(1, (u + .02) / .10) ** .5 * (1 - u) ** .55 * 1.10
    p = np.stack([np.cos(a), np.sin(a), u * 3], 1) + q[:, None] * 3.1; lump = .55 + .60 * noise3(p * np.array([1, 1, 1.6]), .55, k + 5) + .35 * noise3(p, .24, k + 9); rad = R * (.62 + .38 * lead[q, 2]) * prof * lump * np.where(rng.random(n) < .06, rng.uniform(1.0, 1.35, n), rng.uniform(.74, 1.04, n)); c = np.stack([lead[q, 0] * np.minimum(1, u * 2.2 + .2) + rad * np.cos(a), lead[q, 1] * np.minimum(1, u * 2.2 + .2) + rad * np.sin(a), u * hh * (.97 + .06 * noise3(p, .4, 3))], 1); out = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    ax = nrm(np.array([0, 0, 1.0]) + out * rng.uniform(.15, .75, (n, 1)) + rng.normal(0, .22, (n, 3))); w = nrm(np.cross(ax, out + rng.normal(0, .5, (n, 3)))); L = rng.uniform(.07, .15, (n, 1)); W = L * rng.uniform(.20, .34, (n, 1)); nn = np.cross(w, ax); mid = c + ax * L * .55
    lv = np.stack([c, mid + w * W + nn * W * .3, c + ax * L, mid - w * W + nn * W * .3], 1); m = 10; zs = np.linspace(-.1, .95, 9); ring = np.arange(m) * 2 * np.pi / m
    v = np.concatenate([np.stack([R * .50 * (min(1, (z + .12) / .1) ** .5 * (1 - z) ** .62) * np.cos(ring), R * .50 * (min(1, (z + .12) / .1) ** .5 * (1 - z) ** .62) * np.sin(ring), 0 * ring + z * H], 1) for z in zs]); f = np.array([[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(len(zs) - 1) for j in range(m)])
    np.savez(os.path.join(OUT, name + ".npz"), parent=np.array([-1]), pivot=np.zeros((1, 3)), level=np.array([0]), n=1, v0=v.astype("f4"), f0=f.astype("i4"), l0=lv.astype("f4"), lod_v=v.astype("f4"), lod_f=f.astype("i4"), lod_l=lv[:10].astype("f4")); print(name, "ok")

def make(name):
    t0 = time.time()
    if name.startswith("arbor"): return arbor(name)
    if name in ("spruce", "pine"):
        rng = np.random.default_rng(5 if name == "spruce" else 8); P, par, D, src = conifer(name, rng); tr = .21 if name == "spruce" else .23; r, kids = radii(P, par, tr, 2.6, .0035); n = 150000 if name == "spruce" else 85000; limbs, subs = 16, 2
        if name == "pine": rr = np.linalg.norm(P[src][:, :2], axis=1); src = src[(kids[src] == 0) & ((rr > .8) | (P[src][:, 2] > 14.6))]; w = noise3(P[src], .7, 77); src = src[w > .36]
        lv, li = needles(P, D, src, name, rng, n)
    else:
        s = SP[name]; rng = np.random.default_rng(s["seed"]); P, par, D = colonise(s, rng); tr = s["tr"]; r, kids = radii(P, par, tr); src = np.nonzero(r < .0085)[0]; limbs, subs = 11, 4
        if "bare" in s: src = src[noise3(P[src], 2.6, 99) > s["bare"] - .08]
        w = noise3(P[src], .42, 55); src = src[w > dict(snag=.50, maple=.29, oak=.31, young=.28).get(name, .22)]; lv, li = leaves(P, D, src, s, rng, s["n"], np.array([0, 0, s["base"] + .3 * (s["h"] - s["base"])])); n = len(lv)
    pid, parent, piv, lev = parts(P, par, r, tr, limbs, subs); out = dict(parent=parent, pivot=piv, level=lev, n=len(parent)); lp = pid[li]; tb = tl = 0
    for k in range(len(parent)):
        v, f = tubes(P, par, r, D, np.nonzero(pid == k)[0]); l = lv[lp == k]; out[f"v{k}"] = (v - piv[k]).astype("f4"); out[f"f{k}"] = f.astype("i4"); out[f"l{k}"] = (l - piv[k]).astype("f4"); tb += len(f) * 2; tl += len(l) * 2
    # far LOD: one mesh, thick wood only, a sixth of the leaves, bigger
    sub = rng.permutation(len(lv))[:len(lv) // 6]; l = lv[sub]; c = l.mean(1, keepdims=True); v, f = tubes(P, par, r, D, np.nonzero(r > .028)[0]); out.update(lod_v=v.astype("f4"), lod_f=f.astype("i4"), lod_l=(c + (l - c) * 2.1).astype("f4"))
    np.savez(os.path.join(OUT, name + ".npz"), **out); print(f"{name}: nodes {len(P)} parts {len(parent)} (limbs {(lev==1).sum()}) wood tris {tb} leaf tris {tl} h {P[:,2].max():.1f} w {np.ptp(lv[...,0]):.1f} {time.time()-t0:.1f}s", flush=True)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(SP) + ["spruce", "pine", "arbor0", "arbor1", "arbor2"]
    for n in names: make(n)
