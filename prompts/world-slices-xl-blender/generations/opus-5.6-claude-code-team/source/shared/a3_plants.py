"""Builds shared/coconut_palms.blend, shared/tropical_canopy.blend, shared/meadow_grass.blend (agent 3).
python tools/ws.py cpu -- blender -b --python shared/a3_plants.py -- palms|canopy|meadow"""
import sys, os, math
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")]
import numpy as np, bpy
import wscommon as ws
import a3lib as A
from wedge import fbm

UP = np.array([0, 0, 1.0])


def coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    c.use_fake_user = True
    return c


# =================================================================== palms
def frond(acc, rng, base, az, el, L, age, nl=95, droop=1.0, seg=4, lw=0.05, ll=0.98, mats=(0, 1)):
    ns = 26
    s = np.linspace(0, 1, ns)
    e = el - droop * (0.25 * s + 1.15 * s**2.0)
    side_curl = rng.normal(0, 0.22) * s**1.5
    a = az + side_curl
    d = np.stack([np.cos(e) * np.cos(a), np.cos(e) * np.sin(a), np.sin(e)], 1)
    p = base + np.concatenate([[np.zeros(3)], np.cumsum((d[1:] + d[:-1]) / 2 * L / (ns - 1), 0)])
    ph = rng.uniform(0, 6.28)
    w = s**1.7 * L * 0.085
    r = np.interp(s, [0, .06, .2, 1], [.075, .042, .026, .004])
    v, q, u, vl = A.tube(p, r, 5)
    acc.add(v, q, mats[1], sway=np.repeat(w, 5), ph=ph, rnd=.6, age=age * .9 + .12, vlen=vl)
    # leaflets
    for sgn in (-1, 1):
        t = np.linspace(0.17, 0.995, nl) + rng.normal(0, .002, nl)
        keep = rng.random(nl) > (0.03 + 0.25 * age)
        t = np.clip(t[keep], 0, 1)
        m = len(t)
        P = np.stack([np.interp(t, s, p[:, k]) for k in range(3)], 1)
        T = A.nrm(np.stack([np.interp(t, s, d[:, k]) for k in range(3)], 1))
        S = A.nrm(np.cross(T, UP) + 1e-6)
        Nn = np.cross(S, T)
        ln = ll * np.interp(t, [.17, .3, .5, .8, .95, 1.0], [.55, .9, 1.0, .78, .42, .3]) * rng.normal(1, .07, m) * (L / 5.0)**.5
        fw = np.interp(t, [.17, .5, 1.0], [.18, .42, 1.5]) + rng.normal(0, .06, m)
        up = np.interp(t, [.17, .6, 1.0], [.45, .30, .10]) + rng.normal(0, .10, m) - .5 * age
        D = A.nrm(sgn * S + T * fw[:, None] + Nn * up[:, None])
        k = seg + 1
        q_ = np.linspace(0, 1, k)
        sag = (0.55 + 0.45 * rng.random(m) + .9 * age) * 0.42
        pts = P[:, None] + D[:, None] * (ln[:, None] * q_)[..., None] - UP * (ln[:, None] * sag[:, None] * q_**2.1)[..., None]
        W = A.nrm(T[:, None] - np.sum(T[:, None] * D[:, None], -1, keepdims=True) * D[:, None])
        tw = rng.normal(0, .35, m)
        W = A.nrm(W * np.cos(tw)[:, None, None] + np.cross(D, W[:, 0])[:, None] * np.sin(tw)[:, None, None])
        hw = lw * .5 * np.interp(q_, [0, .12, .5, 1], [.45, 1.0, .85, .06]) * (L / 5.0)
        a_ = pts + W * hw[None, :, None]
        b_ = pts - W * hw[None, :, None]
        v = np.stack([a_, b_], 2).reshape(-1, 3)
        base_i = np.arange(m)[:, None, None] * 2 * k + np.arange(seg)[None, :, None] * 2
        q = (base_i + np.array([0, 1, 3, 2])).reshape(-1, 4)
        sw = np.interp(t, s, w)[:, None] + q_ * .055
        rn = np.clip(rng.normal(.5, .2, m) - .2 * age, 0, 1)
        ag = np.clip(age + rng.random(m)**6 * .5 + 0, 0, 1)
        agt = np.clip(ag[:, None] + np.where(q_ > .8, .22, 0) * (rng.random(m)[:, None] > .5), 0, 1)
        acc.add(v, q, mats[0], sway=np.repeat(sw.ravel(), 2), ph=np.repeat((ph + t * 1.4)[:, None] + q_ * .5, 2).ravel(),
                rnd=np.repeat(rn, 2 * k), age=np.repeat(agt.ravel(), 2), vlen=0)


def palm(name, seed, H, lean, c, mats, nf=27, L=5.0, nl=95, seg=4, sides=12, r0=.155, nuts=True, kind="coco", skirt=2):
    rng = np.random.default_rng(seed)
    acc = A.Acc(["sway", "ph", "rnd", "age", "vlen"])
    ns = int(H * 9)
    s = np.linspace(0, 1, ns)
    az = rng.uniform(0, 6.28)
    off = lean * H * (s**1.0 * .35 + .65 * (1 - (1 - s)**2.2))
    wob = .12 * np.sin(s * 5 + rng.uniform(0, 6)) * s
    p = np.stack([np.cos(az) * off - np.sin(az) * wob, np.sin(az) * off + np.cos(az) * wob, H * s - .4 * (1 - s)], 1)
    rad = r0 * np.interp(s, [0, .03, .09, .3, 1], [2.0, 1.55, 1.12, .95, .72])
    rad = rad * (1 + .035 * np.sin(s * H / .11 * 2 * np.pi) + .04 * fbm(s * 9 + seed, s * 0, 3))
    v, q, u, vl = A.tube(p, rad, sides)
    phs = rng.uniform(0, 6.28)
    acc.add(v, q, 2, sway=np.repeat(s**2 * H * .012, sides), ph=phs, vlen=vl, rnd=.5)
    top = p[-1]
    base = acc.n
    tmp = A.Acc(acc.names)
    for i in range(nf):
        f = i / (nf - 1)                                   # 0 youngest, 1 oldest
        el = math.radians(np.interp(f, [0, .15, .45, .8, 1], [84, 66, 32, -8, -42]) + rng.normal(0, 5))
        frond(tmp, rng, top + np.array([0, 0, .15 - .35 * f]), i * 2.39996 + rng.normal(0, .1), el, L * np.interp(f, [0, .12, .3, 1], [.6, .85, 1, .93]) * rng.normal(1, .05),
              0.0 if f < .8 else rng.choice([0, .12, .3]), nl, droop=np.interp(f, [0, .3, 1], [.42, 1.05, .85]) * rng.normal(1, .12), seg=seg)
    for i in range(skirt):                                 # dead, hanging
        frond(tmp, rng, top - [0, 0, .45], rng.uniform(0, 6.28), math.radians(-66), L * .8, .95, int(nl * .7), droop=.35, seg=3)
    # crown moves with the trunk top
    for (f_, m_, s_), v_ in zip(tmp.f, tmp.v):
        pass
    off_n = 0
    for k, v_ in enumerate(tmp.v):
        f_, m_, s_ = tmp.f[k]
        acc.add(v_, f_ - off_n, m_, s_, **{a: tmp.a[a][k] + (H * .012 if a == "sway" else 0) for a in tmp.names})
        off_n += len(v_)
    sv, sq = A.sphere(8, 6)
    if nuts:
        for b in range(rng.integers(3, 6)):
            a = rng.uniform(0, 6.28)
            stem = top + np.array([math.cos(a) * .32, math.sin(a) * .32, -.25])
            hue = rng.random()
            for j in range(rng.integers(4, 9)):
                c_ = stem + rng.normal(0, .15, 3) * [1, 1, .9] + [math.cos(a) * .06, math.sin(a) * .06, -.1 * j / 4]
                acc.add(sv * [.105, .105, .135] * rng.normal(1, .08) + c_, sq, 3, sway=H * .012, ph=phs, rnd=np.clip(hue + rng.normal(0, .12), 0, 1))
    # fibre collar
    for j in range(16):
        a = rng.uniform(0, 6.28)
        q0 = top + [math.cos(a) * .10, math.sin(a) * .10, -.55 + rng.random() * .3]
        q1 = q0 + [math.cos(a) * .16, math.sin(a) * .16, .45]
        v, q, _, vl = A.tube(np.stack([q0, (q0 + q1) / 2 + [math.cos(a) * .05, math.sin(a) * .05, 0], q1]), [.08, .07, .02], 4)
        acc.add(v, q, 1, sway=H * .012, ph=phs, rnd=.3, age=.75, vlen=vl)
    ob = acc.build(name, mats, c)
    return ob, acc.tris()


def palm_mats():
    leaf = A.leaf_material("WS_palm_leaf", [(0, (.030, .062, .010)), (.4, (.058, .108, .016)), (.75, (.105, .150, .022)), (1, (.19, .20, .035))],
                           dead=(.24, .145, .065), rough=.36, trans=.30)
    rach = A.leaf_material("WS_palm_rachis", [(0, (.10, .10, .025)), (1, (.24, .22, .06))], dead=(.16, .085, .04), rough=.5, trans=0.0)
    trunk = A.bark_material("WS_palm_trunk", (.17, .145, .118), (.34, .305, .26), 9, ring=8.5, bump=.8)
    m, n = A.material("WS_coconut")
    c = n.ramp(n.attr("rnd").outputs[2], [(0, (.10, .15, .02)), (.55, (.24, .24, .03)), (.8, (.34, .19, .04)), (1, (.16, .08, .035))])
    A.out(n, n("BsdfPrincipled", Base_Color=c, Roughness=.38))
    return [leaf, rach, trunk, m]


def do_palms():
    mats = palm_mats()
    c = coll("WS_PALM_COCO")
    tot = {}
    for i, (H, ln, L) in enumerate([(9.5, .16, 4.8), (12.5, .10, 5.2), (15.5, .22, 5.0), (7.0, .05, 4.9), (11.0, .34, 5.0), (17.5, .07, 4.7)]):
        ob, t = palm(f"WS_palm_{'ABCDEF'[i]}", 11 + i, H, ln, c, mats, L=L, nf=26 + i % 3)
        A.add_wind(ob)
        ob["height"] = H
        tot[ob.name] = t
    c2 = coll("WS_PALM_COCO_LOD")
    for i, (H, ln, L) in enumerate([(9.5, .16, 4.8), (12.5, .10, 5.2), (15.5, .22, 5.0)]):
        ob, t = palm(f"WS_palm_lod_{'ABC'[i]}", 11 + i, H, ln, c2, mats, L=L, nf=20, nl=34, seg=2, sides=6, nuts=False, skirt=1)
        tot[ob.name] = t
    c3 = coll("WS_PALM_JUCARA")          # slender forest palm with a green crownshaft
    for i, H in enumerate([12.0, 15.0, 9.0]):
        ob, t = palm(f"WS_jucara_{'ABC'[i]}", 40 + i, H, .06, c3, mats, L=3.0, nf=13, nl=48, seg=3, sides=8, r0=.085, nuts=False, skirt=1)
        A.add_wind(ob)
        tot[ob.name] = t
    return "shared/coconut_palms.blend", tot


# =================================================================== canopy
def crown(acc, rng, c, R, H, mat, leaf=(.26, .12), dens=1.0, blobs=9, flat=.55, rnd=(.5, .2), droop=.25, core=5, flowers=0.0, fmat=0, ph=0.0):
    """Lumpy crown: leaf shells over blobs that sit on a dome of radius R, height H. c = centre of the dome base."""
    bl = []
    g = 2.39996
    for i in range(blobs):
        f = math.sqrt((i + .5) / blobs)
        a = i * g + rng.normal(0, .3)
        rr = R * .74 * f * rng.normal(1, .1)
        z = H * math.sqrt(max(0, 1 - (f * .86)**2)) * rng.normal(1, .10)
        bl.append((c + np.array([math.cos(a) * rr, math.sin(a) * rr, z - H * .28]), R * np.interp(blobs, [3, 9, 20], [.62, .42, .27]) * rng.uniform(.78, 1.25)))
    sv, sq = A.sphere(10, 7)
    cen = np.array([b[0] for b in bl]); rad = np.array([b[1] for b in bl])
    for bi, (b, r) in enumerate(bl):
        nl = int(2 * np.pi * r * r * dens * 46 * (.026 / (leaf[0] * leaf[1])) * .82)
        nt = max(6, nl // 9)
        d = A.nrm(rng.normal(0, 1, (nt, 3)) + [0, 0, .30])
        sd = int(rng.integers(999))
        lump = 1 + .34 * fbm(d[:, 0] * 3.1 + b[0], d[:, 1] * 3.1 + b[1] + d[:, 2] * 2.3, 4, sd)
        dep = 1 - .42 * rng.random(nt)**1.5
        sq3 = np.array([1, 1, flat + .2])
        P = b + d * (r * lump * dep)[:, None] * sq3
        o = [k for k in range(len(bl)) if k != bi]
        dist = np.min(np.linalg.norm((P[:, None] - cen[None, o]) / sq3, axis=-1) / rad[None, o], 1) if o else np.full(nt, 9.0)
        k = dist > .62
        P, d, dep = P[k], d[k], dep[k]
        nt = len(P)
        ax = A.nrm(d * .8 + UP * .55 + rng.normal(0, .22, (nt, 3)))      # shoot axis; leaves radiate around it
        s1 = A.nrm(np.cross(ax, rng.normal(0, 1, (nt, 3))))
        s2 = np.cross(ax, s1)
        q = 9
        ang = np.arange(q) * 2.39996 + rng.uniform(0, 6.28, (nt, 1)) + rng.normal(0, .25, (nt, q))
        el = np.linspace(.05, 1.15, q)[None] + rng.normal(0, .15, (nt, q))
        dr = (np.cos(ang) * np.cos(el))[..., None] * s1[:, None] + (np.sin(ang) * np.cos(el))[..., None] * s2[:, None] + np.sin(el)[..., None] * ax[:, None]
        base = P[:, None] + ax[:, None] * (np.linspace(-.35, .15, q) * leaf[0])[None, :, None]
        Ls = leaf[0] * rng.uniform(.7, 1.25, (nt, q)) * np.linspace(1.15, .7, q)
        nn = ax[:, None] * 1.0 + UP * .35 + rng.normal(0, .18, (nt, q, 3)) - dr * .3
        m = nt * q
        tr = np.clip(rng.normal(rnd[0], rnd[1], nt) + .22 * (d[:, 2] - .3) - .35 * (1 - dep), 0, 1)
        rn = np.clip(np.repeat(tr, q) + np.tile(np.linspace(-.10, .24, q), nt) + rng.normal(0, .06, m), 0, 1)
        isf = np.repeat(rng.random(nt) < flowers, q)
        v, f = A.leaves(base.reshape(-1, 3), dr.reshape(-1, 3), nn.reshape(-1, 3), Ls.ravel(), Ls.ravel() * leaf[1] / leaf[0], .16, droop)
        fi = isf[np.tile(np.arange(m), 2)]
        w = np.repeat(np.clip((base.reshape(-1, 3)[:, 2] - c[2]) * .012 + .03, 0, .3), 4)
        acc.add(v, f[~fi], mat, sway=w, ph=ph, rnd=np.repeat(rn, 4), age=np.repeat(rng.random(m)**16, 4))
        if fi.any():
            acc.f.append((f[fi] + acc.n - len(v), fmat, True))
        ni = max(10, int(26 * r * r))                                  # dark inner foliage instead of a solid core
        dd = A.nrm(rng.normal(0, 1, (ni, 3))); pp_ = b + dd * (r * .55 * rng.random(ni)**.5)[:, None] * sq3
        v, f = A.leaves(pp_, A.nrm(dd + rng.normal(0, .6, (ni, 3))), A.nrm(rng.normal(0, 1, (ni, 3)) + UP), leaf[0] * rng.uniform(1.8, 2.8, ni), leaf[1] * rng.uniform(1.9, 2.8, ni), .1, .2)
        acc.add(v, f, mat, sway=.05, ph=ph, rnd=np.repeat(np.clip(rng.normal(.10, .07, ni), 0, 1), 4), age=0)
    return bl


def trunk(acc, rng, base, top, r, bl, mat, ph=0.0):
    k = 9
    s = np.linspace(0, 1, k)
    p = base + (top - base) * s[:, None] + np.stack([np.sin(s * 4 + rng.uniform(0, 6)), np.cos(s * 3 + rng.uniform(0, 6)), 0 * s], 1) * .18 * s[:, None]
    v, q, _, vl = A.tube(p, r * np.interp(s, [0, .08, 1], [1.6, 1.0, .6]), 8)
    acc.add(v, q, mat, vlen=vl, ph=ph)
    for b, br in bl:
        m = (top + b) / 2 + [0, 0, -.3]
        v, q, _, vl = A.tube(np.stack([p[-2], (p[-1] + m) / 2, m, b]), [r * .5, r * .4, r * .3, .03], 5)
        acc.add(v, q, mat, vlen=vl, ph=ph)


def palmate(acc, rng, P, d, R, mat, rn, age=0.0, sway=.1, ph=0.0, lobes=9):
    """Cecropia leaf: umbrella of lobes. One leaf at P with facing d."""
    d = A.nrm(d)
    a = np.linspace(.35, 2 * np.pi - .35, lobes) + rng.uniform(0, 6)
    s1 = A.nrm(np.cross(d, [.3, .7, .2])); s2 = np.cross(d, s1)
    dirs = np.cos(a)[:, None] * s1 + np.sin(a)[:, None] * s2 - d * .30
    n = np.repeat(d[None], lobes, 0) + dirs * .3
    v, f = A.leaves(np.repeat(P[None], lobes, 0), dirs, n, R * rng.uniform(.8, 1.1, lobes), np.full(lobes, R * .40), .16, .12)
    acc.add(v, f, mat, sway=sway, ph=ph, rnd=np.clip(rn + rng.normal(0, .05), 0, 1), age=age)


def cecropia(acc, rng, base, H, mats, ph=0.0):
    top = base + [rng.normal(0, .5), rng.normal(0, .5), H]
    fork = base + (top - base) * .62
    v, q, _, vl = A.tube(np.linspace(base, fork, 6), [.16, .13, .12, .12, .11, .10], 7)
    acc.add(v, q, mats["pale"], vlen=vl, ph=ph)
    for i in range(rng.integers(5, 8)):
        a = i * 2.4 + rng.normal(0, .3)
        rr = rng.uniform(1.2, 2.8)
        e = fork + [math.cos(a) * rr, math.sin(a) * rr, H * .38 * rng.uniform(.6, 1.05)]
        m = (fork + e) / 2 + [math.cos(a) * .5, math.sin(a) * .5, -.35]
        v, q, _, vl = A.tube(np.stack([fork, m, e]), [.08, .06, .04], 5)
        acc.add(v, q, mats["pale"], vlen=vl, ph=ph)
        for j in range(11):
            b = j * 2.4 + rng.normal(0, .2)
            el = rng.uniform(-.1, .9)
            o = np.array([math.cos(b) * math.cos(el), math.sin(b) * math.cos(el), math.sin(el)]) * .62
            palmate(acc, rng, e + o, o * .5 + UP * .75, rng.uniform(.42, .62), mats["cec"], rng.uniform(.2, 1), age=rng.random()**8, ph=ph)


def banana(acc, rng, base, H, mats, ph=0.0):
    v, q, _, vl = A.tube(base + np.outer(np.linspace(0, 1, 4), [0, 0, H * .5]), [.14, .11, .09, .05], 7)
    acc.add(v, q, mats["pale"], vlen=vl)
    for i in range(9):
        a = i * 2.4 + rng.normal(0, .2)
        L = rng.uniform(1.6, 2.5)
        s = np.linspace(0, 1, 9)
        e = np.radians(rng.uniform(45, 82)) - s * rng.uniform(1.0, 1.9)
        d = np.stack([np.cos(e) * math.cos(a), np.cos(e) * math.sin(a), np.sin(e)], 1)
        p = base + [0, 0, H * .48] + np.cumsum(d * L / 8, 0)
        S = np.array([-math.sin(a), math.cos(a), 0])
        w = .30 * np.interp(s, [0, .18, .3, .8, 1], [.05, .08, 1, .85, .08])
        nn = np.cross(S, d)
        l_, r_ = p + S * w[:, None] + nn * .18 * w[:, None], p - S * w[:, None] + nn * .18 * w[:, None]
        v = np.stack([l_, p, r_], 1).reshape(-1, 3)
        i0 = np.arange(8)[:, None] * 3
        f = np.concatenate([i0 + [0, 1, 4, 3], i0 + [1, 2, 5, 4]])
        acc.add(v, f, mats["ban"], sway=np.repeat(s * .16, 3), ph=ph + a, rnd=rng.uniform(.3, 1), age=np.repeat(np.where(s > .9, rng.random() * .7, 0), 3))


def canopy_mats():
    L = A.leaf_material
    m = {}
    m["dark"] = L("WS_trop_dark", [(0, (.040, .072, .016)), (.5, (.080, .138, .026)), (1, (.165, .225, .045))], trans=.42, rough=.40)
    m["mid"] = L("WS_trop_mid", [(0, (.060, .104, .018)), (.5, (.118, .182, .030)), (1, (.235, .285, .055))], trans=.42, rough=.45)
    m["olive"] = L("WS_trop_olive", [(0, (.078, .092, .022)), (.5, (.150, .168, .042)), (1, (.275, .262, .080))], trans=.42, rough=.5)
    m["cec"] = L("WS_trop_cecropia", [(0, (.075, .10, .055)), (.5, (.15, .185, .105)), (1, (.30, .33, .24))], rough=.55, back=1.7)
    m["ban"] = L("WS_trop_banana", [(0, (.050, .095, .014)), (1, (.135, .200, .030))], rough=.33, trans=.42)
    m["core"], n = A.material("WS_trop_core")
    A.out(n, n("BsdfDiffuse", Color=(.036, .055, .018, 1)))
    m["bark"] = A.bark_material("WS_trop_bark", (.050, .042, .032), (.120, .102, .080), 5)
    m["pale"] = A.bark_material("WS_trop_bark_pale", (.23, .215, .18), (.42, .40, .35), 4)
    for k, c0, c1 in (("purple", (.17, .025, .20), (.42, .10, .46)), ("yellow", (.50, .30, .012), (.78, .56, .04)), ("orange", (.42, .09, .012), (.62, .20, .03))):
        m[k] = L("WS_trop_flower_" + k, [(0, c0), (1, c1)], rough=.6, trans=.35, spec=.2)
    return m


def do_canopy():
    M = canopy_mats()
    names = list(M)
    mi = {k: i for i, k in enumerate(names)}
    mats = [M[k] for k in names]
    AT = ["sway", "ph", "rnd", "age", "vlen"]
    tot = {}
    c = coll("WS_CANOPY")
    looks = [("dark", (.26, .12)), ("mid", (.22, .10)), ("olive", (.18, .085)), ("dark", (.34, .15)), ("mid", (.30, .12))]
    for ci in range(6):
        rng = np.random.default_rng(100 + ci)
        acc = A.Acc(AT)
        n = [7, 8, 6, 9, 7, 8][ci]
        for i in range(n):
            f = math.sqrt((i + .35) / n)
            a = i * 2.39996 + rng.uniform(0, .5)
            x, y = math.cos(a) * f * 9.2, math.sin(a) * f * 9.2
            big = i == 0 or rng.random() < .22
            R = rng.uniform(4.3, 5.6) if big else rng.uniform(2.7, 4.1)
            top = rng.uniform(13, 17.5) if big else rng.uniform(8.5, 13.5)
            k, lf = looks[rng.integers(5)]
            fl, fm = 0.0, 0
            if (ci, i) in ((1, 5), (4, 3)):             # one flowering tree in two of the six clumps
                fl, fm = .30, mi["yellow" if ci == 1 else "purple"]
            base = np.array([x, y, -1.0])
            cc = np.array([x + rng.normal(0, .5), y + rng.normal(0, .5), top - R * .62])
            bl = crown(acc, rng, cc, R, R * rng.uniform(.62, .9), mi[k], lf, dens=.74, blobs=int(rng.integers(8, 17)), core=mi["core"],
                       rnd=(rng.uniform(.3, .65), .19), flowers=fl, fmat=fm, ph=rng.uniform(0, 6))
            trunk(acc, rng, base, cc + [0, 0, -R * .2], .22 if big else .14, bl, mi["bark"])
        for i in range(rng.integers(1, 4)):
            a = rng.uniform(0, 6.28); r = rng.uniform(5, 11)
            cecropia(acc, rng, np.array([math.cos(a) * r, math.sin(a) * r, -1]), rng.uniform(11, 15), mi, rng.uniform(0, 6))
        for i in range(14):                                # understorey skirt, so patch edges are closed
            a = i / 14 * 6.28 + rng.normal(0, .2); r = rng.uniform(5, 12)
            R = rng.uniform(1.6, 3.0)
            crown(acc, rng, np.array([math.cos(a) * r, math.sin(a) * r, rng.uniform(.8, 5.5)]), R, R * .9, mi[["dark", "mid"][rng.integers(2)]], (.30, .13), .7,
                  blobs=4, core=mi["core"], rnd=(.35, .2))
        for i in range(3):
            a = rng.uniform(0, 6.28); r = rng.uniform(9, 12)
            banana(acc, rng, np.array([math.cos(a) * r, math.sin(a) * r, -.2]), rng.uniform(3, 5), mi, rng.uniform(0, 6))
        ob = acc.build(f"WS_canopy_{'ABCDEF'[ci]}", mats, c)
        tot[ob.name] = acc.tris()
    c = coll("WS_TROPTREE")
    spec = [("mid", 4.6, 11, 0, None), ("dark", 5.6, 13, 0, None), ("mid", 3.4, 8, .6, "yellow"), ("olive", 3.2, 7.5, .5, "purple"), ("olive", 4.2, 10, 0, None)]
    for i, (k, R, H, fl, fm) in enumerate(spec):
        rng = np.random.default_rng(200 + i)
        acc = A.Acc(AT)
        cc = np.array([0, 0, H - R * .7])
        kk, lf = [(x, y) for x, y in looks if x == k][0]
        bl = crown(acc, rng, cc, R, R * .85, mi[k], (lf[0] * .72, lf[1] * .72), .9, blobs=15, core=mi["core"], flowers=fl, fmat=mi[fm] if fm else 0)
        trunk(acc, rng, np.array([0, 0, -.6]), cc - [0, 0, R * .25], .20 + H * .008, bl, mi["bark"])
        ob = acc.build(f"WS_troptree_{'ABCDE'[i]}{'_' + fm if fm else ''}", mats, c)
        A.add_wind(ob)
        tot[ob.name] = acc.tris()
    rng = np.random.default_rng(300)
    for i in range(2):
        acc = A.Acc(AT)
        cecropia(acc, rng, np.array([0, 0, -.5]), 10 + 3 * i, mi)
        ob = acc.build(f"WS_troptree_{'FG'[i]}_cecropia", mats, c)
        A.add_wind(ob)
        tot[ob.name] = acc.tris()
    c = coll("WS_JUNGLE_FLOOR")          # 5 m patches of banana, heliconia, ferns and shrubs for hero edges
    for i in range(4):
        rng = np.random.default_rng(320 + i)
        acc = A.Acc(AT)
        for j in range(5):
            banana(acc, rng, np.array([*rng.uniform(-2, 2, 2), -.1]), rng.uniform(1.2, 3.6), mi, rng.uniform(0, 6))
        for j in range(5):
            R = rng.uniform(.6, 1.3)
            crown(acc, rng, np.array([*rng.uniform(-2.2, 2.2, 2), rng.uniform(.2, .8)]), R, R, mi[["mid", "dark", "olive"][rng.integers(3)]], (.17, .075), .9, blobs=5, core=mi["core"])
        for j in range(26):
            p = np.array([*rng.uniform(-2.5, 2.5, 2), rng.uniform(.3, .8)])
            palmate(acc, rng, p, rng.normal(0, .3, 3) + UP, rng.uniform(.25, .45), mi["ban"], rng.random())
        ob = acc.build(f"WS_jungle_{'ABCD'[i]}", mats, c)
        A.add_wind(ob, .8)
        tot[ob.name] = acc.tris()
    return "shared/tropical_canopy.blend", tot


# =================================================================== meadow
def blades(acc, rng, P, H, W, mat, lean=.35, seg=3, rn=None, age=None, dirz=None):
    m = len(P)
    a = rng.uniform(0, 6.28, m)
    d = np.stack([np.cos(a), np.sin(a), 0 * a], 1)
    S = np.stack([-np.sin(a + rng.normal(0, .5, m)), np.cos(a), 0 * a], 1)
    q = np.linspace(0, 1, seg + 1)
    le = np.abs(rng.normal(lean, lean * .6, m))
    pts = P[:, None] + d[:, None] * (H * le)[:, None, None] * (q**1.8)[None, :, None] + UP * (H[:, None] * (q - .28 * le[:, None] * q**2.4))[..., None]
    hw = W[:, None] * .5 * np.interp(q, [0, .3, 1], [.7, 1, .05])
    a_, b_ = pts + S[:, None] * hw[..., None], pts - S[:, None] * hw[..., None]
    v = np.stack([a_, b_], 2).reshape(-1, 3)
    f = (np.arange(m)[:, None, None] * 2 * (seg + 1) + np.arange(seg)[None, :, None] * 2 + np.array([0, 1, 3, 2])).reshape(-1, 4)
    rn = np.clip(rng.normal(.5, .22, m), 0, 1) if rn is None else rn
    age = (rng.random(m) < .14) * rng.uniform(.4, 1, m) if age is None else age
    ag = np.clip(age[:, None] + (q > .75) * .25 * (rng.random(m)[:, None] > .4), 0, 1)
    k = 2 * (seg + 1)
    acc.add(v, f, mat, sway=np.repeat((H[:, None] * q**1.6 * .13).ravel(), 2), ph=np.repeat(P[:, 0] * 1.3 + P[:, 1] * .7 + rng.uniform(0, .7, m), k),
            rnd=np.repeat(rn, k), age=np.repeat(ag.ravel(), 2))
    return pts[:, -1]


def disc(rng, n, R, clump=0.0, nc=12):
    r = R * np.sqrt(rng.random(n)) ; a = rng.uniform(0, 6.28, n)
    P = np.stack([np.cos(a) * r, np.sin(a) * r, 0 * r], 1)
    if clump:
        c = P[rng.integers(0, n, nc)]
        P = np.where(rng.random(n)[:, None] < clump, c[rng.integers(0, nc, n)] + np.concatenate([rng.normal(0, R * .09, (n, 2)), np.zeros((n, 1))], 1), P)
    return P


def do_meadow():
    G = A.leaf_material("WS_meadow_green", [(0, (.030, .042, .010)), (.45, (.066, .085, .020)), (1, (.150, .165, .045))], dead=(.27, .205, .105), rough=.5, trans=.36)
    D = A.leaf_material("WS_meadow_dry", [(0, (.17, .125, .055)), (.5, (.29, .225, .110)), (1, (.42, .345, .190))], dead=(.36, .29, .17), rough=.6, trans=.36)
    S = A.leaf_material("WS_meadow_seed", [(0, (.17, .12, .07)), (1, (.36, .29, .19))], rough=.7, trans=.4)
    fl = {k: A.leaf_material("WS_flower_" + k, [(0, a), (1, b)], rough=.6, trans=.35, spec=.2) for k, a, b in (
        ("white", (.62, .62, .58), (.80, .80, .76)), ("yellow", (.62, .40, .01), (.80, .60, .03)), ("lupin", (.075, .045, .26), (.26, .15, .52)),
        ("pink", (.42, .10, .22), (.60, .24, .38)), ("cotton", (.72, .71, .68), (.82, .82, .80)))}
    mats = [G, D, S, *fl.values()]
    mi = {"green": 0, "dry": 1, "seed": 2, **{k: 3 + i for i, k in enumerate(fl)}}
    AT = ["sway", "ph", "rnd", "age"]
    tot = {}

    def seedheads(acc, rng, tip, h, mat=2, n=7):
        for p in tip:
            m = n
            s = np.linspace(0, 1, m)
            P = p + np.outer(s - .8, [0, 0, h])
            a = np.arange(m) * 2.4
            dr = np.stack([np.cos(a), np.sin(a), 1.4 + 0 * a], 1)
            v, f = A.leaves(P, dr, np.stack([np.cos(a), np.sin(a), 0 * a], 1), np.full(m, h * .30), np.full(m, h * .10), .1)
            acc.add(v, f, mat, sway=.09, ph=p[0] * 1.3 + p[1] * .7, rnd=rng.random())

    def heads(acc, rng, tip, r, mat, petals=6, center="yellow"):
        for p in tip:
            a = np.linspace(0, 6.28, petals, endpoint=False) + rng.uniform(0, 1)
            t = rng.normal(0, .25, 2)
            up = A.nrm(np.array([t[0], t[1], 1.0]))
            dr = np.stack([np.cos(a), np.sin(a), .15 + 0 * a], 1)
            v, f = A.leaves(np.repeat(p[None], petals, 0), dr, np.repeat(up[None], petals, 0), np.full(petals, r), np.full(petals, r * .62), .12)
            acc.add(v, f, mat, sway=.05, ph=p[0] * 1.3 + p[1] * .7, rnd=rng.random())

    def patch(c, name, seed, base, R, n, h, w, lean, seeds=0, flowers=(), broad=0, wind=True, clump=.45, seg=3):
        rng = np.random.default_rng(seed)
        acc = A.Acc(AT)
        P = disc(rng, n, R, clump)
        edge = np.clip(1.25 - np.linalg.norm(P[:, :2], axis=1) / R, .35, 1)
        H = h * rng.uniform(.45, 1.15, n) * edge
        blades(acc, rng, P, H, w * rng.uniform(.7, 1.3, n), mi[base], lean, seg)
        if broad:
            Q = disc(rng, broad, R * .95)
            a = rng.uniform(0, 6.28, broad)
            L = rng.uniform(.04, .09, broad) * (1 + h)
            v, f = A.leaves(Q + [0, 0, .015], np.stack([np.cos(a), np.sin(a), rng.uniform(.1, .7, broad)], 1), np.repeat(UP[None], broad, 0), L, L * .5, .15, .1)
            acc.add(v, f, mi[base], sway=.004, ph=np.repeat(Q[:, 0], 4), rnd=np.repeat(rng.random(broad), 4))
        if seeds:
            tip = blades(acc, rng, disc(rng, seeds, R * .9), h * rng.uniform(1.1, 1.6, seeds), np.full(seeds, w * .45), mi["seed" if base == "green" else "dry"], lean * .5, seg)
            seedheads(acc, rng, tip, h * .24)
        for kind, k, r, hh, pet in flowers:
            tip = blades(acc, rng, disc(rng, k, R * .9, .5, 5), hh * rng.uniform(.7, 1.2, k), np.full(k, w * .5), mi["green"], .15, seg)
            heads(acc, rng, tip, r, mi[kind], pet)
        ob = acc.build(name, mats, c)
        if wind:
            A.add_wind(ob)
        tot[name] = acc.tris()

    c = coll("WS_MEADOW_SHORT")          # grazed turf, 2.4 m patches
    for i in range(4):
        patch(c, f"WS_meadow_short_{'ABCD'[i]}", 400 + i, "green", 1.2, 1500, .11, .006, .55, seeds=8, flowers=[("white", 5, .012, .09, 6), ("yellow", 4, .012, .10, 5)][:i % 3], broad=160, wind=False, seg=2)
    c = coll("WS_MEADOW_TALL")           # knee-high hay meadow with seed heads, 2 m patches
    for i in range(4):
        patch(c, f"WS_meadow_tall_{'ABCD'[i]}", 420 + i, "green", 1.0, 1300, .42, .007, .38, seeds=34, broad=70,
              flowers=[[], [("yellow", 12, .016, .45, 5)], [("white", 14, .018, .5, 8)], [("pink", 7, .02, .4, 6), ("yellow", 5, .014, .4, 5)]][i])
    c = coll("WS_MEADOW_DRY")            # golden dry grass, 2 m patches
    for i in range(4):
        patch(c, f"WS_meadow_dry_{'ABCD'[i]}", 440 + i, "dry", 1.0, 1200, [.35, .55, .75, .28][i], .006, .42, seeds=40, broad=20)
    c = coll("WS_COTTONGRASS")           # Icelandic fifa
    for i in range(2):
        patch(c, f"WS_cottongrass_{'AB'[i]}", 460 + i, "green", 1.0, 700, .26, .005, .4, flowers=[("cotton", 34, .026, .36, 9)])
    c = coll("WS_LUPIN")                 # Nootka lupin, 1.8 m patches of about 20 spikes
    for i in range(3):
        rng = np.random.default_rng(480 + i)
        acc = A.Acc(AT)
        n = 24
        P = disc(rng, n, .85)
        for p in P:
            H = rng.uniform(.45, .85)
            tip = blades(acc, rng, p[None], np.array([H]), np.array([.011]), mi["green"], .10, 3, age=np.zeros(1))[0]
            k = 46
            s = np.linspace(0, 1, k)
            a = np.arange(k) * 2.39996
            r = .028 * (1 - s * .8)
            Q = p + (tip - p) * (0.55 + .47 * s)[:, None] + np.stack([np.cos(a) * .006, np.sin(a) * .006, 0 * a], 1)
            v, f = A.leaves(Q, np.stack([np.cos(a), np.sin(a), .45 + 0 * a], 1), np.repeat(UP[None], k, 0), r + .010, r * .8 + .008, .25)
            acc.add(v, f, mi["lupin"], sway=np.repeat(.05 * (.4 + .6 * s), 4), ph=p[0] * 1.3 + p[1] * .7, rnd=np.repeat(np.clip(1 - s + rng.normal(0, .1, k), 0, 1), 4))
            for j in range(11):
                hh = rng.uniform(.06, .42) * H
                a0 = j * 2.4
                q0 = p + np.array([math.cos(a0) * .10, math.sin(a0) * .10, hh])
                b = np.linspace(0, 6.28, 8, endpoint=False)
                dr = np.stack([np.cos(b), np.sin(b), .35 + 0 * b], 1)
                v, f = A.leaves(np.repeat(q0[None], 8, 0), dr, np.repeat(UP[None], 8, 0), np.full(8, rng.uniform(.05, .075)), np.full(8, .017), .2)
                acc.add(v, f, mi["green"], sway=.02, ph=p[0] * 1.3 + p[1] * .7, rnd=rng.uniform(.3, .9))
        ob = acc.build(f"WS_lupin_{'ABC'[i]}", mats, c)
        A.add_wind(ob)
        tot[ob.name] = acc.tris()
    return "shared/meadow_grass.blend", tot


if __name__ == "__main__":
    ws.fresh()
    what = sys.argv[sys.argv.index("--") + 1]
    path, tot = dict(palms=do_palms, canopy=do_canopy, meadow=do_meadow)[what]()
    for k, v in tot.items():
        print(f"TRIS {k} {v}")
    print("TOTAL", sum(tot.values()))
    ws.save(path)
