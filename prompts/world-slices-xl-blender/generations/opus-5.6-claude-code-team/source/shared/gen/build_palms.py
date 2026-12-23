"""blender -b --python shared/gen/build_palms.py -> shared/datepalm.blend. Phoenix dactylifera, true size, real leaflets."""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.dirname(H)]
from a2lib import *
import wscommon as ws
from veg_mats import *
from build_broadleaf import coll, emit, join, clump, report

def frond(rng, L, elev, az, npl, segs, dead=False, wid=.034):
    """returns leaf verts/tris, rachis verts/quads. elev = start angle above horizontal"""
    t = np.linspace(0, 1, segs + 1); sag = rng.uniform(1.0, 1.55) * (1.25 if dead else 1)
    ang = elev - sag * t ** 1.35 * (0.55 + .45 * np.cos(max(elev, -.5))); tw = rng.normal(0, .25)
    dl = L / segs; h = np.r_[0, np.cumsum(np.cos((ang[1:] + ang[:-1]) / 2) * dl)]; z = np.r_[0, np.cumsum(np.sin((ang[1:] + ang[:-1]) / 2) * dl)]
    side = np.cumsum(rng.normal(0, .018, segs + 1)) * L * .5
    P = np.stack([h, side, z], 1); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    B = np.cross(T, [0, 0, 1.]); B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-6); N = np.cross(B, T)
    B, N = B * np.cos(tw) + N * np.sin(tw), N * np.cos(tw) - B * np.sin(tw)
    s = np.linspace(.13, .995, npl); s = np.repeat(s, 2) + rng.normal(0, .003, npl * 2); s = np.clip(s, .1, 1); sg = np.tile([1., -1.], npl)
    ip = lambda A: np.stack([np.interp(s, t, A[:, k]) for k in range(3)], 1)
    p, tt, b, n = ip(P), ip(T), ip(B), ip(N)
    ll = L * (.135 * np.sin(np.clip((s - .05) / .95, 0, 1) ** .62 * np.pi) ** .55 + .02) * rng.uniform(.82, 1.12, len(s))
    fw = np.interp(s, [0, .2, 1], [.35, .62, 1.05]) + rng.normal(0, .09, len(s)); v = rng.uniform(.18, .85, len(s)) * (-.4 if dead else 1)
    d = tt * np.sin(fw)[:, None] + (b * sg[:, None] * np.cos(v)[:, None] + n * np.sin(v)[:, None]) * np.cos(fw)[:, None]
    d /= np.linalg.norm(d, axis=1, keepdims=True); w = np.cross(d, n); w /= np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-6)
    droop = np.array([0, 0, -1.]) * (ll * rng.uniform(.06, .28, len(s)) * (3 if dead else 1))[:, None]; W = wid * rng.uniform(.8, 1.2, len(s))[:, None]
    q = np.stack([p - w * W * .3, p + w * W * .3, p + d * ll[:, None] * .5 + w * W * .5 + droop * .22, p + d * ll[:, None] * .5 - w * W * .5 + droop * .22, p + d * ll[:, None] + droop], 1)
    k = np.arange(len(s))[:, None] * 5
    tr = np.vstack([k + [0, 1, 2], k + [0, 2, 3], k + [3, 2, 4]]) if npl > 30 else np.vstack([k + [0, 2, 4], k + [0, 4, 3]])
    R = [[np.cos(az), np.sin(az), 0], [-np.sin(az), np.cos(az), 0], [0, 0, 1]]
    rad = np.interp(t, [0, .06, .2, 1], [.055, .03, .016, .004]); u = np.stack([P + B * rad[:, None], P + N * rad[:, None] * .7, P - B * rad[:, None], P - N * rad[:, None] * .5], 1)
    i = np.arange(segs)[:, None] * 4; rq = np.vstack([i + [a, (a + 1) % 4, (a + 1) % 4 + 4, a + 4] for a in range(4)])
    return q.reshape(-1, 3) @ R, tr, np.repeat(rng.random(len(s)), 5), u.reshape(-1, 3) @ R, rq

def palm(seed, h, lod, nf=46, lean=.05, dates=True, skirt=8):
    rng = np.random.default_rng(seed); npl, segs = [(58, 12), (30, 7), (24, 4)][lod]; wid = [.036, .062, .115][lod]; nf = int(nf * [1, .9, .85][lod])
    a = rng.random() * 6.28; bow = rng.normal(0, .02); zz = np.linspace(0, h, [int(h / .25), int(h / .8), int(h / 2)][lod] + 1)
    cx = lambda z: np.stack([np.cos(a) * (lean * z + bow * z * z / h * 4), np.sin(a) * (lean * z + bow * z * z / h * 4), z], -1)
    C = cx(zz); r0 = rng.uniform(.19, .24); rr = r0 * [1, 1, 1.05][lod] * (1 + .45 * np.exp(-zz / .5) + .12 * np.exp(-(h - zz) / 1.2)); rr[-1] *= .3 if lod == 2 else 1
    V, T, Q, UV, LT, LD, tm, qm = [], [], [], [], [], [], [], []; n = 0
    def add(v, t=None, q=None, uv=None, lt=0., m=0):
        nonlocal n
        V.append(v); UV.append(np.zeros((len(v), 2)) if uv is None else uv); LT.append(np.broadcast_to(lt, len(v))); LD.append(np.ones(len(v)))
        if t is not None: T.append(t + n); tm.append(np.full(len(t), m))
        if q is not None: Q.append(q + n); qm.append(np.full(len(q), m))
        n += len(v)
    ns = [16, 9, 6][lod]; th = np.linspace(0, 2 * np.pi, ns + 1)
    ring = C[:, None] + rr[:, None, None] * np.stack([np.cos(th), np.sin(th), th * 0], -1)[None]; i = (np.arange(len(C) - 1)[:, None] * (ns + 1) + np.arange(ns)[None]).ravel()
    add(ring.reshape(-1, 3), q=np.stack([i, i + 1, i + ns + 2, i + ns + 1], 1), uv=np.stack(np.broadcast_arrays(th[None] / 6.283 * 2, zz[:, None] / .75), -1).reshape(-1, 2), m=0)
    if lod < 2:                                                       # spiral of cut petiole stubs
        dz = [.05, .15][lod]; k = np.arange(int((h + .25) / dz)); z = k * dz + .1; ph = k * 2.39996; R = np.interp(z, zz, rr); c = cx(z); o = np.stack([np.cos(ph), np.sin(ph), ph * 0], 1); sd = np.stack([-np.sin(ph), np.cos(ph), ph * 0], 1); up = np.array([0, 0, 1.])
        fresh = np.clip((z - h + 1.4) / 1.4, 0, 1); ln = (.055 + .10 * fresh + rng.random(len(k)) * .035)[:, None]; w = (.085 if lod == 0 else .13) * (1 - .25 * rng.random(len(k)))[:, None]; tk = .045 if lod == 0 else .08
        b = c + o * (R * .93)[:, None]; e = b + o * ln + up * (.10 + ln * .9)
        v = np.stack([b + sd * w - up * tk, b - sd * w - up * tk, b - sd * w + up * tk, b + sd * w + up * tk, e + sd * w * .55 - up * .012, e - sd * w * .55 - up * .012, e - sd * w * .5 + up * .018, e + sd * w * .5 + up * .018], 1).reshape(-1, 3)
        f = np.array([[0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [3, 0, 4, 7], [4, 5, 6, 7]]); q = (np.arange(len(k))[:, None, None] * 8 + f).reshape(-1, 4)
        add(v, q=q[:, ::-1], uv=np.tile(np.random.default_rng(1).random((8, 2)) * .3, (len(k), 1)), m=1)
    top = cx(np.array([h]))[0]
    for j in range(nf):
        u = (j + .5) / nf; el = 1.45 - 2.15 * u ** 1.15 + rng.normal(0, .07); L = rng.uniform(3.5, 4.5) * (0.62 + .38 * min(1, u * 4))
        lv, lt, r, rv, rq = frond(rng, L, el, j * 2.39996 + rng.normal(0, .12), npl, segs, wid=wid); base = top + [0, 0, .35 * (1 - u) - .1]
        add(lv + base, t=lt, lt=r * .7 + .3 * u, m=2); 
        if lod < 2: add(rv + base, q=rq, m=3)
    for j in range(int(skirt * [1, .8, .4][lod])):                                                # hanging dead fronds
        lv, lt, r, rv, rq = frond(rng, rng.uniform(2.4, 3.6), rng.uniform(-1.05, -.75), rng.random() * 6.28, max(12, npl // 2), segs, True, wid); base = top + [0, 0, -.35]
        add(lv + base, t=lt, lt=r, m=4)
        if lod < 2: add(rv + base, q=rq, m=4)
    if dates and lod < 2:
        for j in range(7):
            az = rng.random() * 6.28; o = np.array([np.cos(az), np.sin(az), 0]); m = [260, 70][lod]; s = rng.random(m) ** .7
            pt = top + o * (.35 + .55 * s ** .5)[:, None] + np.array([0, 0, -1.]) * (.05 + 1.0 * s ** 1.6)[:, None] + rng.normal(size=(m, 3)) * (.05 + .1 * s)[:, None]; sz = [.026, .05][lod]
            oc = np.array([[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1.4], [0, 0, -1.4]]) * sz; f = np.array([[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]])
            add((pt[:, None] + oc).reshape(-1, 3), t=(np.arange(m)[:, None, None] * 6 + f).reshape(-1, 3), lt=np.repeat(rng.random(m), 6), m=5)
    d = dict(co=np.vstack(V), t=np.vstack(T), q=np.vstack(Q), uv=np.vstack(UV), lt=np.concatenate(LT), ld=np.concatenate(LD), tm=np.concatenate(tm), qm=np.concatenate(qm)); return d

if __name__ == "__main__":
    ws.fresh(); rng = np.random.default_rng(4)
    dt = mat("A2_date_fruit"); r = dt.attr("leaf_t"); dt.out(dt.bsdf(dt.mix((.42, .15, .02), (.20, .045, .012), r), .35))
    mats = [bark("A2_palm_trunk", "palm_tree_bark", 1., (.62, .52, .40)), bark("A2_palm_stub", "palm_bark", .5, (.95, .80, .62)),
            leaf("A2_palm_leaf", (.040, .062, .024), (.125, .165, .070), (.20, .26, .07), hue=.015, rough=.40, tr=.26), leaf("A2_palm_rachis", (.09, .10, .03), (.17, .17, .06), (.2, .2, .05), tr=.05), leaf("A2_palm_dead", (.13, .085, .042), (.27, .19, .10), (.3, .2, .09), hue=.01, rough=.7, tr=.2), dt.m]
    names, D = [], {}
    for nm, h, sd, ln, sk in (("A", 9.5, 2, .03, 9), ("B", 13.0, 3, .06, 6), ("C", 6.5, 6, .05, 12), ("D", 2.2, 8, .02, 4)):
        for lod, tag in enumerate(("HERO", "MID", "FAR")):
            d = palm(sd, h, lod, lean=ln, skirt=sk, dates=nm != "D"); c = coll(f"PALM_date_{nm}_{tag}"); emit(c.name, d, mats, c); names.append(c.name); D[nm] = d
    def cl(name, menu, n, rad, md):
        P, parts, w = [], [], np.array([m[1] for m in menu], float); w /= w.sum()
        for _ in range(3000):
            if len(parts) >= n: break
            a, r = rng.random() * 6.283, rad * rng.random() ** .6; x, y = np.cos(a) * r, np.sin(a) * r
            if all((x - p[0]) ** 2 + (y - p[1]) ** 2 > md * md for p in P): P.append((x, y)); parts.append((menu[rng.choice(len(menu), p=w)][0], x, y, rng.random() * 6.283, rng.uniform(.8, 1.2), 0))
        out = {k: [] for k in ("co", "t", "q", "uv", "lt", "ld", "tm", "qm")}; k0 = 0
        for d, x, y, a, s, _ in parts:
            c, k = np.cos(a) * s, np.sin(a) * s; out["co"].append(d["co"] @ np.array([[c, k, 0], [-k, c, 0], [0, 0, s]]) + [x, y, 0]); out["t"].append(d["t"] + k0); out["q"].append(d["q"] + k0); k0 += len(d["co"])
            for i in ("uv", "lt", "ld", "tm", "qm"): out[i].append(d[i])
        emit(name, {k: (np.vstack(v) if v[0].ndim == 2 else np.concatenate(v)) for k, v in out.items()}, mats, coll(name)); names.append(name)
    M = [(D["A"], 3), (D["B"], 2), (D["C"], 3), (D["D"], 2)]
    cl("PALM_CLUMP_DATE_A", M, 12, 14, 3.2); cl("PALM_CLUMP_DATE_B", M, 16, 17, 3.0)
    report(names); ws.save("shared/datepalm.blend")
