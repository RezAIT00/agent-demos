"""Copacabana: street frame, apartment-block generator, favela houses. Pure numpy; everything lands in A.Acc accumulators."""
import numpy as np, math
from a3geo import *
import a3lib as A

WALL, GLASS, FRAME, RAILG, AWN, AC, CONC, METAL, PLANT, TANK, FABRIC = range(11)
_B = np.array([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], float)
_F = np.array([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])

# promenade centre line; n > 0 is inland, s runs outward
_c0 = chaikin([(-133, 552), (-124, 585), (-120.5, 640), (-121.5, 700), (-115.5, 750), (-101, 795), (-80, 838), (-59, 874), (-42, 902)], 4)
_L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_c0, axis=0), axis=1))]
S_END = _L[-1]
_s = np.arange(0, S_END, 1.0)
_p = np.stack([np.interp(_s, _L, _c0[:, 0]), np.interp(_s, _L, _c0[:, 1])], 1)
_t = A.nrm(np.gradient(_p, axis=0)); _n = np.stack([_t[:, 1], -_t[:, 0]], 1)


def street(s, n):
    s, n = np.broadcast_arrays(np.asarray(s, float), np.asarray(n, float))
    f = lambda a: np.interp(s, _s, a)
    nx, ny = f(_n[:, 0]), f(_n[:, 1]); l = np.hypot(nx, ny)
    return f(_p[:, 0]) + nx / l * n, f(_p[:, 1]) + ny / l * n


def heading(s):
    return math.atan2(np.interp(s, _s, _t[:, 1]), np.interp(s, _s, _t[:, 0]))


class Boxes:
    def __init__(s):
        s.r = []

    def add(s, a0, a1, d0, d1, z0, z1, mat, tone=0.0, rnd=.5, u=0.0):
        s.r.append((a0, a1, d0, d1, z0, z1, mat, tone, rnd, u))

    def flush(s, acc, o, ang, flip=1):
        """a = along ang, d = depth away from the street (inland), o = xyz of the front-left corner"""
        if not s.r: return
        r = np.array(s.r, float)
        ca, sa = math.cos(ang), math.sin(ang)
        p = r[:, None, [0, 2, 4]] + _B[None] * (r[:, None, [1, 3, 5]] - r[:, None, [0, 2, 4]])
        x = o[0] + p[..., 0] * ca + p[..., 1] * sa * flip; y = o[1] + p[..., 0] * sa - p[..., 1] * ca * flip
        V = np.stack([x, y, o[2] + p[..., 2]], -1)
        f = _F if flip < 0 else _F[:, ::-1]
        for m in np.unique(r[:, 6]):
            k = np.flatnonzero(r[:, 6] == m)
            acc.add(V[k].reshape(-1, 3), (np.arange(len(k))[:, None, None] * 8 + f[None]).reshape(-1, 4), int(m), smooth=False,
                    tone=np.repeat(r[k, 7], 8), rnd=np.repeat(r[k, 8], 8), u=(r[k, 9][:, None] + _B[None, :, 0] * (r[k, 1] - r[k, 0])[:, None]).ravel())
        s.r = []


def block(acc, rng, o, ang, W, D, floors, flip=1, detail=1.0, style=None, tone=None):
    """One apartment block. Each flat has its own state, so no two windows repeat."""
    B = Boxes(); add = B.add
    tone = rng.integers(0, 10) / 10 + .05 if tone is None else tone
    tn2 = rng.integers(0, 10) / 10 + .05
    if abs(tn2 - tone) < .15: tn2 = (tn2 + .3) % 1.0
    st = rng.choice(["varanda", "varanda", "bands", "punched", "brise", "varanda2"]) if style is None else style
    g0 = 4.3; fh = rng.uniform(2.88, 3.15); H = g0 + floors * fh
    wr = lambda: rng.random()
    proj = 1.45 if st.startswith("varanda") else 0.0
    # core volume, party walls and roof
    add(0, W, .0, D, 0, H, WALL, tone, wr())
    add(-.02, W + .02, -.12, D, H, H + .28, CONC, 0, wr())
    for a0, a1, d0, d1 in ((0, W, -.1, .12), (0, W, D - .2, D), (0, .2, 0, D), (W - .2, W, 0, D)):
        add(a0, a1, d0, d1, H + .28, H + 1.15, WALL, tone, wr())
    # ground floor: shops, lobby, garage
    a = .5
    while a < W - 2:
        w = min(rng.uniform(2.6, 5.5), W - .4 - a); k = rng.random()
        if k < .60:
            add(a, a + w - .35, -.06, .1, .45, 3.0, GLASS, rng.random() * .99, rng.random() * .5); add(a - .05, a + w - .3, -.14, .05, 3.05, 3.75, FABRIC if rng.random() < .6 else FRAME, 0, rng.random())
            if rng.random() < .65: add(a, a + w - .35, -1.7 - rng.random(), -.05, 2.95, 3.05, AWN, 0, rng.random(), rng.random() * 9)
        elif k < .8: add(a, a + w - .35, -.05, .1, 0, 3.1, METAL, 0, rng.random())
        else: add(a, a + w - .35, -.05, .1, 0, 3.3, CONC, 0, rng.random())
        a += w
    add(0, W, -.22 - proj * .8, 0, g0 - .32, g0 - .02, CONC if rng.random() < .5 else WALL, tn2, wr())
    nb = max(2, int(round(W / rng.uniform(2.9, 3.7)))); bw = W / nb
    rail = rng.choice(["wall", "wall", "bars", "glass", "half"])
    shut = rng.uniform(.15, .55)
    fin = rng.random() < .4
    for fl in range(floors):
        z = g0 + fl * fh
        if proj:
            add(.0, W, -proj, .0, z - .10, z + .08, CONC if rng.random() < .15 else WALL, tn2, wr())
        for b in range(nb):
            a0 = b * bw; a1 = a0 + bw; r = rng.random; own = r()
            if st.startswith("varanda"):
                if rail == "wall" or (rail == "half" and b % 2): add(a0, a1, -proj, -proj + .10, z + .08, z + 1.0, WALL, tone if st == "varanda" else tn2, own)
                elif rail == "glass": add(a0 + .03, a1 - .03, -proj + .02, -proj + .05, z + .12, z + 1.02, RAILG, 0, own); add(a0, a1, -proj, -proj + .07, z + 1.02, z + 1.08, FRAME, 0, .2)
                else:
                    add(a0, a1, -proj, -proj + .05, z + 1.0, z + 1.06, METAL, 0, own); add(a0, a1, -proj, -proj + .05, z + .16, z + .20, METAL, 0, own)
                    if detail > .7:
                        for q in np.arange(a0 + .08, a1, .16): add(q, q + .022, -proj + .01, -proj + .035, z + .2, z + 1.0, METAL, 0, own)
                if fin or b in (0,) or own < .12: add(a0 - .07, a0 + .07, -proj, 0, z, z + fh, WALL, tone, own)
                if b == nb - 1: add(a1 - .07, a1, -proj, 0, z, z + fh, WALL, tone, own)
                if own < .27:                                         # balcony glazed in by its owner
                    k = rng.integers(3, 6)
                    for q in range(k):
                        x0 = a0 + .08 + q * (bw - .16) / k; x1 = x0 + (bw - .16) / k
                        add(x0 + .025, x1 - .025, -proj + .04, -proj + .07, z + 1.04, z + fh - .16, GLASS, r() * .99, r()); add(x0 - .02, x0 + .03, -proj + .02, -proj + .09, z + 1.0, z + fh - .1, FRAME, 0, own)
                else:
                    add(a0 + .30, a1 - .30, -.03, .06, z + .10, z + 2.35, GLASS, r() * .99, r())
                    add((a0 + a1) / 2 - .03, (a0 + a1) / 2 + .03, -.06, .02, z + .1, z + 2.35, FRAME, 0, own); add(a0 + .24, a1 - .24, -.07, .02, z + 2.33, z + 2.42, FRAME, 0, own)
                    if r() < .20: add(a0 + .1, a1 - .1, -proj - .35 - r() * .5, -proj + .05, z + 2.25, z + 2.30, AWN, 0, r(), r() * 9)
                    if detail > .7:
                        if r() < .32:
                            q = a0 + .3 + r() * (bw - 1.3); add(q, q + .75, -proj - .02 if rail == "bars" else -proj + .1, -proj + .3, z + 1.0, z + 1.18 + .3 * r(), PLANT, 0, r())
                        if r() < .22: q = a0 + .3 + r() * (bw - 1.6); add(q, q + rng.uniform(.6, 1.2), -proj - .03, -proj - .005, z + .35, z + 1.06, FABRIC, 0, r())
                        if r() < .35: q = a0 + .4 + r() * (bw - 1.4); add(q, q + .5, -.9, -.4, z + .08, z + .9, FRAME, 0, r())
                    if r() < .30: q = a0 + .1 + r() * .4; add(q, q + .78, -.62, -.30, z + 2.42, z + 2.42 + .34, AC, 0, r())
            elif st == "bands":
                bay = (b // 2 + fl) % 7 == 0 or own < .10
                add(a0, a1, -.02, .06, z + .92, z + 2.42, GLASS, r() * .99, r())
                for q in np.linspace(a0, a1, 4)[:-1]: add(q - .03, q + .03, -.07, .02, z + .92, z + 2.42, FRAME, 0, .1)
                add(a0, a1, -.06, .01, z + 1.98, z + 2.03, FRAME, 0, .1)
                add(a0, a1, -.42, 0, z + (.10 if not bay else .60), z + .90, WALL if own < .82 else CONC, tn2 if own < .88 else tone, own); add(a0, a1, -.50, 0, z + .88, z + .95, CONC, 0, own)
                if r() < shut: k = z + 2.42 - rng.uniform(.3, 1.45); add(a0 + .04, a1 - .04, -.05, -.01, k, z + 2.42, CONC if r() < .6 else FABRIC, 0, r())
                if r() < .30: k = r() * .5; add(a0 + .05 + k, a0 + bw / 3 + .05 + k, -.36, -.30, z + 1.0, z + 1.96, GLASS, r() * .99, r())
                if r() < .36: q = a0 + .2 + r() * (bw - 1.1); add(q, q + .74, -.86, -.40, z + .36, z + .80, AC, 0, r())
                if r() < .20: add(a0 + .06, a1 - .06, -1.1 - r() * .4, -.05, z + 2.36, z + 2.41, AWN, 0, r(), r() * 9)
                if r() < .26: q = a0 + .2 + r() * (bw - 1.2); add(q, q + .8, -.46, -.18, z + .95, z + 1.10 + .3 * r(), PLANT, 0, r())
                if r() < .14: q = a0 + .3 + r() * (bw - 1.5); add(q, q + rng.uniform(.6, 1.1), -.53, -.505, z + .30, z + .96, FABRIC, 0, r())
                if b % 2 == 0: add(a0 - .16, a0 + .16, -.62, 0, z - .1, z + fh - .1, WALL, tone, wr() if fl == 0 else .5)
            elif st == "punched":
                w = bw * rng.uniform(.44, .5); q = a0 + (bw - w) / 2
                add(q, q + w, -.015, .05, z + .95, z + 2.25, GLASS, r() * .99, r())
                add(q - .08, q + w + .08, -.12, .02, z + .85, z + .95, CONC, 0, own); add(q - .06, q, -.05, .02, z + .95, z + 2.25, FRAME, 0, .1); add(q + w, q + w + .06, -.05, .02, z + .95, z + 2.25, FRAME, 0, .1); add(q + w / 2 - .025, q + w / 2 + .025, -.05, .02, z + .95, z + 2.25, FRAME, 0, .1)
                if r() < shut: k = z + 2.25 - rng.uniform(.25, 1.3); add(q, q + w, -.05, -.01, k, z + 2.25, FRAME, 0, r())
                if r() < .45: add(q + w * .1, q + w * .1 + .72, -.48, -.02, z + .38, z + .80, AC, 0, r())
                if r() < .10: add(q - .1, q + w + .1, -.95, -.03, z + 2.2, z + 2.25, AWN, 0, r(), r() * 9)
            else:                                                        # brise-soleil grid
                add(a0 - .06, a0 + .06, -.75, 0, z, z + fh, WALL, tn2, .5); add(a0, a1, -.75, 0, z - .06, z + .07, WALL, tn2, .5)
                add(a0 + .1, a1 - .1, -.02, .05, z + .3, z + fh - .3, GLASS, r() * .99, r())
                if r() < .55:
                    for q in np.arange(z + 1.4, z + fh - .15, .24): add(a0 + .06, a1 - .06, -.72, -.45, q, q + .03, CONC, 0, own)
                if r() < .3: q = a0 + .3; add(q, q + .75, -.5, -.05, z + .4, z + .85, AC, 0, r())
        if st == "bands": add(0, W, -.55, .02, z - .16, z + .06, WALL, tone, .5)
    if st == "brise": add(W - .06, W + .06, -.75, 0, g0, H, WALL, tn2, .5); add(0, W, -.75, 0, H - .06, H + .07, WALL, tn2, .5)
    # party walls: a few small bathroom windows, stacks and pipes
    for side in (0, W):
        for col in range(rng.integers(1, 3)):
            d = rng.uniform(3, D - 3)
            for fl in range(floors):
                z = g0 + fl * fh
                x0, x1 = (-.02, .03) if side == 0 else (W - .03, W + .02)
                if rng.random() < .85: add(x0, x1, d, d + .8, z + 1.3, z + 2.1, GLASS, rng.random() * .99, rng.random())
                if rng.random() < .2: add(-.4 if side == 0 else W + .02, -.02 if side == 0 else W + .4, d + 1.1, d + 1.8, z + 1.3, z + 1.75, AC, 0, rng.random())
    # back wall windows
    for fl in range(floors):
        z = g0 + fl * fh
        for b in range(nb): add(b * bw + .8, b * bw + bw - .8, D - .03, D + .02, z + .95, z + 2.1, GLASS, rng.random() * .99, rng.random())
    # roof life: set-back penthouse, lift house, tanks, antennas, plants, parasol
    z = H + .28
    if rng.random() < .7:
        ph = rng.uniform(2.7, 3.0); s0 = rng.uniform(2.0, 3.5)
        add(.6, W - .6 - rng.random() * 3, s0, D - 3, z, z + ph, WALL, tone if rng.random() < .5 else tn2, wr()); add(.4, W - .4, s0 - .5, D - 2.8, z + ph, z + ph + .16, CONC, 0, wr())
        for q in np.arange(1.0, W - 4, 2.1): add(q, q + 1.8, s0 - .03, s0 + .02, z + .2, z + 2.3, GLASS, rng.random() * .99, rng.random())
        for q in range(rng.integers(2, 6)): x0 = rng.uniform(.4, W - 1.6); add(x0, x0 + rng.uniform(.6, 1.4), .3, 1.1, z + .0, z + rng.uniform(.6, 1.6), PLANT, 0, rng.random())
        z += ph + .16
    x0 = rng.uniform(1, max(1.2, W - 6)); h = rng.uniform(2.4, 4.2)
    add(x0, x0 + rng.uniform(3, 4.6), D * .45, D * .45 + rng.uniform(3, 4.4), z, z + h, WALL, tone, wr()); add(x0 - .15, x0 + 4.7, D * .45 - .15, D * .45 + 4.6, z + h, z + h + .14, CONC, 0, wr())
    for q in range(rng.integers(1, 4)): x1 = rng.uniform(.8, W - 1); add(x1, x1 + .05, D * .5, D * .5 + .05, z, z + rng.uniform(3, 7), METAL, 0, .5)
    for q in range(rng.integers(1, 4)): x1 = rng.uniform(.8, W - 2); d1 = rng.uniform(D * .55, D - 2); add(x1, x1 + 1.3, d1, d1 + 1.3, H + .28, H + 1.5, TANK, 0, rng.random())
    # what people keep up there: washing, a pool, loungers, solar water heaters, pots, dishes, ducts, a painted waterproof skin
    if rng.random() < .75: add(.2, W - .2, .3, D - .2, H + .28, H + .31, [FABRIC, CONC, WALL, METAL][rng.integers(4)], tn2, rng.random())
    for q in range(int(W * D / 24)):
        x1, d1 = rng.uniform(.5, W - 2.4), rng.uniform(.5, D - 2.2); k = rng.random(); zz = H + .30
        if k < .22:
            c_ = min(3.6, W - .5 - x1); add(x1, x1 + .04, d1, d1 + .04, zz, zz + 1.95, METAL); add(x1 + c_, x1 + c_ + .04, d1, d1 + .04, zz, zz + 1.95, METAL); add(x1, x1 + c_, d1 + .01, d1 + .03, zz + 1.90, zz + 1.92, METAL)
            for w_ in np.arange(.1, c_ - .4, .6): add(x1 + w_, x1 + w_ + rng.uniform(.35, .56), d1 + .01, d1 + .04, zz + rng.uniform(.8, 1.3), zz + 1.9, FABRIC, 0, rng.random())
        elif k < .40: add(x1, x1 + 2.0, d1, d1 + 1.1, zz + .3, zz + .38, GLASS, .3, .02); add(x1, x1 + 2.0, d1 + 1.1, d1 + 1.5, zz + .5, zz + .9, METAL, 0, .9)
        elif k < .62: add(x1, x1 + rng.uniform(.5, 1.6), d1, d1 + .6, zz, zz + rng.uniform(.5, 1.7), PLANT, 0, rng.random())
        elif k < .74: add(x1, x1 + 1.8, d1, d1 + .6, zz + .1, zz + .38, FABRIC, 0, rng.random()); add(x1 + .2, x1 + 2.0, d1 + .9, d1 + 2.4, zz + 2.1, zz + 2.15, AWN, 0, rng.random(), rng.random() * 9)
        elif k < .86: add(x1, x1 + rng.uniform(1.5, 4), d1, d1 + .4, zz + .2, zz + .6, METAL, 0, rng.random())
        else: add(x1, x1 + 1.2, d1, d1 + 1.2, zz + .4, zz + 1.6, TANK, 0, rng.random())
    if W > 13 and rng.random() < .3: add(W - 6.4, W - 1.0, .8, 3.6, H + .28, H + .72, CONC); add(W - 6.2, W - 1.2, 1.0, 3.4, H + .7, H + .74, GLASS, .3, .80)
    for q in range(rng.integers(1, 5)): x1 = rng.uniform(.8, W - 2); d1 = rng.uniform(D * .4, D - 2); add(x1, x1 + .9, d1, d1 + .45, z if rng.random() < .3 else H + .28, (z if rng.random() < .3 else H + .28) + .8, AC, 0, rng.random())
    B.flush(acc, o, ang, flip)
    return H


def shack(acc, rng, c, ang, W, D, floors, zb):
    """Favela house: brick or painted box, slab ends, tiny windows, blue water tank, laundry, rebar for the next floor"""
    B = Boxes(); add = B.add
    raw = rng.random() < .52
    tone = rng.random() * .999
    fh = 2.65; z = 0.0
    add(0, W, 0, D, -9, 0, CONC, 0, rng.random())
    for fl in range(floors):
        o0 = rng.uniform(-.35, .35) if fl else 0
        m = WALL if raw else FABRIC
        add(o0, W + o0 * .5, 0, D, z, z + fh, m, tone, rng.random()); add(o0 - .12, W + o0 * .5 + .12, -.15, D + .1, z + fh - .16, z + fh, CONC, 0, rng.random())
        for a in (o0, W + o0 * .5 - .2): add(a, a + .2, -.03, .1, z, z + fh, CONC, 0, .4)
        a = o0 + .5
        while a < W - 1.2:
            if rng.random() < .75:
                w = rng.uniform(.8, 1.4); door = fl == 0 and rng.random() < .35
                add(a, a + (.85 if door else w), -.04, .03, z + (.05 if door else .95), z + 2.1, GLASS if not door else METAL, rng.random() * .999, rng.random()); add(a - .06, a + w + .06, -.09, .02, z + 2.1, z + 2.18, CONC, 0, .5)
                if rng.random() < .2: add(a, a + .7, -.45, -.02, z + .5, z + .88, AC, 0, rng.random())
            a += rng.uniform(1.6, 2.6)
        for sd in (0, 1):
            if rng.random() < .8: d = rng.uniform(.6, D - 1.6); x = (o0 - .03, o0 + .02) if sd == 0 else (W + o0 * .5 - .02, W + o0 * .5 + .03); add(*x, d, d + 1.0, z + .95, z + 2.05, GLASS, rng.random() * .999, rng.random())
        z += fh
    k = rng.random()
    if k < .55:                                                          # laje: open roof terrace
        add(.05, W - .05, .05, D - .05, z - .06, z + .03, CONC, 0, rng.random())
        for a0, a1, d0, d1 in ((0, W, 0, .12), (0, W, D - .12, D), (0, .12, 0, D), (W - .12, W, 0, D)): add(a0, a1, d0, d1, z, z + rng.choice([.35, .9]), WALL if raw else FABRIC, tone, rng.random())
        for a in (.1, W - .2):
            for d in (.1, D - .2): add(a, a + .03, d, d + .03, z, z + rng.uniform(.8, 1.5), METAL, 0, .5)
        if rng.random() < .6:
            y = rng.uniform(.5, D - .6); add(.2, W - .2, y, y + .01, z + 1.9, z + 1.91, METAL, 0, .5)
            for a in (.2, W - .23): add(a, a + .04, y, y + .04, z, z + 1.95, METAL, 0, .5)
            a = .4
            while a < W - .9: w = rng.uniform(.35, .9); add(a, a + w, y, y + .02, z + 1.9 - rng.uniform(.5, 1.0), z + 1.9, FABRIC, rng.random() * .99, rng.random()); a += w + rng.uniform(.05, .3)
    else:                                                                # fibre-cement or tin sheet
        add(-.3, W + .3, -.4, D + .3, z + .25, z + .31, METAL, 0, .2 + .6 * rng.random())
    if rng.random() < .85: x0, d0 = rng.uniform(.2, W - 1.4), rng.uniform(.3, D - 1.4); add(x0 - .1, x0 + 1.2, d0 - .1, d0 + 1.2, z, z + .5, CONC, 0, .5); add(x0, x0 + 1.1, d0, d0 + 1.1, z + .5, z + 1.45, TANK, 0, rng.random())
    B.flush(acc, (c[0], c[1], zb), ang)
    return z


def _mats(prefix, d):
    import mats as MT
    L = [MT.simple(f"{prefix}_{k}", *v[0], **v[1]) for k, v in d.items()]
    for m in L:                                                      # the saloon is lit at night
        if m.name.endswith("_glass") and "glider" not in m.name:
            n = A.N(m.node_tree); p = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED")
            n.put(p, "Emission Color", (1, .90, .68, 1)); n.put(p, "Emission Strength", n.m("MULTIPLY", A.night_value(n, "br"), n.rng(n.noise(n("TexCoord").outputs["Object"], 1.9, 3, .6), .35, .65, .25, 1.3)))
    return L


def bus(name, coll, c1, c2, seed=0):
    """Rio city bus, 12 m, front = +Y, wheels on z = 0."""
    M_ = _mats(name, dict(paint=((c1, .32), dict(coat=.6)), band=((c2, .32), dict(coat=.6)), glass=(((.012, .016, .018), .05), dict(coat=1.0)), dark=(((.02, .02, .021), .6), {}), lamp=(((.85, .83, .76), .15), dict(coat=1.0)), tail=(((.45, .012, .008), .2), dict(coat=1.0)), hub=(((.22, .22, .225), .42), {})))
    m, n = A.material(name + "_led"); led = n.m("GREATER_THAN", n.noise(n("TexCoord").outputs["Object"], 9.0, 2, .5), .5)
    A.out(n, n("BsdfPrincipled", Base_Color=(.01, .01, .01, 1), Roughness=.3, Emission_Color=n.mix(led, (.01, .003, 0), (1, .42, .03)), Emission_Strength=2.2)); M_.insert(6, m)
    ac = A.Acc(["rnd"]); g = np.random.default_rng(seed)
    a = np.concatenate([np.linspace(q, q + np.pi / 2, 7) for q in (0, np.pi / 2, np.pi, 3 * np.pi / 2)]); r = .34
    cx = np.where(np.cos(a + 1e-6) > 0, 1, -1); cy = np.where(np.sin(a + 1e-6) > 0, 1, -1); cx = np.repeat([1, -1, -1, 1], 7); cy = np.repeat([1, 1, -1, -1], 7)
    ring = lambda ins: np.stack([cx * (1.275 - r - ins) + np.cos(a) * r, cy * (6.0 - r - ins) + np.sin(a) * r], 1)
    lv = [(.34, .03), (.62, 0), (1.02, 0), (1.22, 0), (2.36, .04), (2.62, .05), (2.92, .08), (3.05, .20), (3.10, .40)]; mt = [3, 0, 1, 2, 0, 1, 0, 0]; k = len(a)
    V = np.concatenate([np.c_[ring(i), np.full(k, z)] for z, i in lv]); j = np.arange(k); jn = (j + 1) % k
    for b, m_ in enumerate(mt): ac.add(V[b * k:(b + 2) * k], np.stack([j, jn, jn + k, j + k], 1), m_, rnd=.5)
    ac.add(np.r_[V[-k:], [[0, 0, 3.12]]], np.stack([j, jn, np.full(k, k)], 1), 0, rnd=.5)
    def bx(c, s, m_): v, f = A.box(c, s); ac.add(v, f, m_, smooth=False, rnd=.5)
    for y in np.arange(-5.2, 5.3, 1.48):
        for x in (-1.25, 1.25): bx((x, y, 1.79), (.05, .10, 1.16), 0)
    for y in (4.75, -.6): bx((1.262, y, 1.42), (.05, 1.25, 1.98), 3); bx((1.285, y, 1.55), (.03, .98, 1.6), 2); bx((1.30, y, 1.5), (.03, .05, 1.9), 3)          # doors on the kerb side
    bx((0, 5.965, 2.48), (1.7, .06, .24), 6); bx((1.27, 3.4, 2.48), (.04, 1.1, .2), 6)
    for x in (-.92, .92): bx((x, 5.97, .80), (.38, .08, .20), 4); bx((x, -5.98, 1.0), (.26, .06, .42), 5); v, f, *_ = A.tube([(x * 1.2, 5.9, 2.2), (x * 1.55, 6.25, 2.15), (x * 1.55, 6.25, 1.75)], .035, 6); ac.add(v, f, 3, rnd=.5); bx((x * 1.55, 6.25, 1.95), (.20, .06, .42), 3)
    bx((0, -1.2, 3.2), (1.7, 2.6, .24), 0)
    for y in (3.35, -3.1):
        for x in (-1, 1):
            for d, r_, m_ in ((1.272, .64, 3), (1.288, .50, 3), (1.303, .27, 7), (1.318, .11, 3)): v, f = A.sphere(20, 8); ac.add(v * [.020, r_, r_] + [x * d, y, .5 if r_ < .6 else .56], f, m_, rnd=.5)
    return ac.build(name, M_, coll)


def glider(name):
    """Hang-glider, 10 m span, flies towards +Y."""
    import bpy, mats as MT
    c = bpy.data.collections.new(name); c.use_fake_user = True
    m, n = A.material("br_sail"); cl = n.ramp(n.attr("rnd").outputs[2], [(0, (.72, .70, .64)), (.25, (.72, .05, .03)), (.5, (.74, .50, .04)), (.75, (.03, .16, .50))], "CONSTANT")
    A.out(n, n("MixShader", i0=.45, i1=n("BsdfPrincipled", Base_Color=cl, Roughness=.45), i2=n("BsdfTranslucent", Color=cl)))
    pole, suit, skin = MT.simple("br_gl_pole", (.55, .55, .56), .3, .8), MT.simple("br_gl_suit", (.05, .07, .12), .7), MT.simple("br_gl_helmet", (.75, .74, .70), .3, coat=.6)
    ac = A.Acc(["rnd"]); u, v = np.meshgrid(np.linspace(-1, 1, 41), np.linspace(0, 1, 13), indexing="ij"); au = np.abs(u)
    le, te = 1.9 - 2.75 * au, -.75 - 1.05 * au**1.3 + .10 * np.abs(np.sin(u * 10 * np.pi / 2)); y = le + (te - le) * v
    z = .34 * np.sin(np.pi * v**.7) * (1 - .55 * au) + .10 * au - .30 * au * v
    P = np.stack([u * 5.0, y, z], -1); q = np.arange(41 * 13).reshape(41, 13); f = np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4)
    col = np.where(v < .14, .30, np.where(au < .30, .05, np.where(au < .55, .55, np.where(au < .8, .80, .30)))); ac.add(P.reshape(-1, 3), f, 0, rnd=col.ravel())
    T_ = lambda pts, r=.022: (lambda t: ac.add(t[0], t[1], 1, rnd=.5))(A.tube(np.array(pts, float), r, 6))
    T_([(0, 1.95, 0), (-5, -.85, .10)], .03); T_([(0, 1.95, 0), (5, -.85, .10)], .03); T_([(0, 2.0, 0), (0, -1.5, .02)], .026); T_([(-2.6, .45, -.02), (2.6, .45, -.02)], .026)
    for s in (-1, 1): T_([(0, .35, 0), (s * .75, .55, -1.55)]); T_([(s * .75, .55, -1.55), (s * 2.6, .45, 0)], .006); T_([(s * .75, .55, -1.55), (0, 1.95, 0)], .006); T_([(s * .75, .55, -1.55), (0, -1.4, 0)], .006)
    T_([(-.75, .55, -1.55), (.75, .55, -1.55)]); T_([(0, .1, 0), (0, -.15, -1.0)], .008)
    vs, fs = A.sphere(18, 12); ac.add(vs * [.24, .95, .20] + [0, -.45, -1.18], fs, 2, rnd=.5); ac.add(vs * [.13, .15, .14] + [0, .66, -1.08], fs, 3, rnd=.5)
    for s in (-1, 1): t = A.tube(np.array([(s * .22, .35, -1.15), (s * .42, .50, -1.38), (s * .38, .56, -1.54)]), .05, 7); ac.add(t[0], t[1], 2, rnd=.5)
    ac.build(name + "_m", [m, pole, suit, skin], c); return c
