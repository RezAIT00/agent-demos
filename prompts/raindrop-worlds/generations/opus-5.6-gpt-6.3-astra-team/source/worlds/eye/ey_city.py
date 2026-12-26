"""Buildings of the round city (instanced thousands of times) and where they stand. Width along the shore = x, length along the ray = y."""
import numpy as np
from ey_util import *
import ey_time as TM, ey_iris as IR

WALL, ROOF, WIN, GOLD = 0, 1, 2, 3


class B:
    """one building as raw polygons"""
    def __init__(s, seed): s.v, s.f, s.m, s.r = [], [], [], np.random.default_rng(seed)
    def poly(s, pts, m): i = len(s.v); s.v += [tuple(p) for p in pts]; s.f.append(list(range(i, i + len(pts)))); s.m.append(m)
    def box(s, x0, x1, y0, y1, z0, z1, m=WALL, top=None):
        a, b, c, d, e, f, g, h = (x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)
        for p in ((a, b, f, e), (b, c, g, f), (c, d, h, g), (d, a, e, h)): s.poly(p, m)
        s.poly((e, f, g, h), m if top is None else top)
    def windows(s, x0, x1, y0, y1, z0, z1, dx=.13, dz=.17, w=.055, h=.09, lit=.6, e=.006):
        for z in np.arange(z0 + dz * .5, z1 - h, dz):
            for (ax, lo, hi, c, sg) in ((0, x0, x1, y0, -1), (0, x0, x1, y1, 1), (1, y0, y1, x0, -1), (1, y0, y1, x1, 1)):
                n = max(1, int((hi - lo) / dx)); st = (hi - lo) / n
                for k in range(n):
                    if s.r.random() > lit: continue
                    p = lo + st * (k + .5) - w / 2; q = [(p, c + sg * e, z), (p + w, c + sg * e, z), (p + w, c + sg * e, z + h), (p, c + sg * e, z + h)]
                    if ax: q = [(b, a, z_) for a, b, z_ in q]
                    s.poly(q if (sg < 0) ^ (ax == 1) else q[::-1], WIN)
    def gable(s, x0, x1, y0, y1, z, h, o=.05):
        xm = (x0 + x1) / 2; a, b = x0 - o, x1 + o; c, d = y0 - o, y1 + o; z0 = z - o * .8
        s.poly([(a, c, z0), (xm, c, z + h), (xm, d, z + h), (a, d, z0)][::-1], ROOF); s.poly([(b, c, z0), (xm, c, z + h), (xm, d, z + h), (b, d, z0)], ROOF)
        for y in (y0, y1): s.poly([(x0, y, z), (x1, y, z), (xm, y, z + h)], WALL)
        s.box(xm - .02, xm + .02, c, d, z + h - .015, z + h + .025, GOLD)
        n = max(2, int((d - c) / .16))                                          # standing seams on the copper
        for k in range(1, n):
            y = c + (d - c) * k / n
            for sg, e in ((-1, a), (1, b)): s.poly([(e, y - .008, z0 + .012), (xm, y - .008, z + h + .012), (xm, y + .008, z + h + .012), (e, y + .008, z0 + .012)], GOLD if k % 4 == 0 else ROOF)
    def cone(s, x, y, z, r0, r1, h, n=12, m=ROOF, rot=0.):
        a = np.arange(n) / n * 2 * np.pi + rot
        for i in range(n):
            j = (i + 1) % n; p = [(x + r0 * np.cos(a[i]), y + r0 * np.sin(a[i]), z), (x + r0 * np.cos(a[j]), y + r0 * np.sin(a[j]), z)]
            if r1 > 1e-4: s.poly(p + [(x + r1 * np.cos(a[j]), y + r1 * np.sin(a[j]), z + h), (x + r1 * np.cos(a[i]), y + r1 * np.sin(a[i]), z + h)], m)
            else: s.poly(p + [(x, y, z + h)], m)
    def cap(s, x, y, z, r, n=12, m=ROOF, rot=0.): a = np.arange(n) / n * 2 * np.pi + rot; s.poly([(x + r * np.cos(k), y + r * np.sin(k), z) for k in a], m)
    def dome(s, x, y, z, r, h, n=16, k=6, m=ROOF, onion=0.):
        t = np.linspace(0, np.pi / 2, k + 1); rr = r * np.cos(t) * (1 + onion * np.sin(2 * t)); zz = z + h * np.sin(t)
        for i in range(k): s.cone(x, y, zz[i], rr[i], max(rr[i + 1], 0 if i == k - 1 else rr[i + 1]), zz[i + 1] - zz[i], n, m)
    def ringwin(s, x, y, z0, z1, r, n=10, lit=.7, w=.05, h=.10, dz=.2):
        for z in np.arange(z0 + .06, z1 - h, dz):
            for k in range(n):
                if s.r.random() > lit: continue
                a = 2 * np.pi * (k + .5) / n; c, d = np.cos(a), np.sin(a); R = r * 1.012; s.poly([(x + R * c + w / 2 * d, y + R * d - w / 2 * c, z), (x + R * c - w / 2 * d, y + R * d + w / 2 * c, z), (x + R * c - w / 2 * d, y + R * d + w / 2 * c, z + h), (x + R * c + w / 2 * d, y + R * d - w / 2 * c, z + h)][::-1], WIN)
    def arch(s, p, n, z, w, h, lit=True, e=.012):
        """arched window with a stone frame and a sill on a wall point p (x, y) with outward direction n"""
        nx, ny = n; tx, ty = -ny, nx; pt = lambda u, v, o: (p[0] + tx * u + nx * o, p[1] + ty * u + ny * o, z + v)
        def shape(w_, h_, o, z0): a = np.linspace(0, np.pi, 7); return [pt(-w_ / 2, z0, o), pt(w_ / 2, z0, o)] + [pt(w_ / 2 * np.cos(k), h_ - w_ / 2 + w_ / 2 * np.sin(k), o) for k in a]
        s.poly(shape(w * 1.55, h + w * .30, e * .5, -w * .12), WALL if s.r.random() < .5 else GOLD); s.poly(shape(w, h, e, 0), WIN if lit else ROOF)
        s.poly([pt(-w * .04, 0, e * 1.4), pt(w * .04, 0, e * 1.4), pt(w * .04, h, e * 1.4), pt(-w * .04, h, e * 1.4)], WALL); s.poly([pt(-w / 2, h * .55, e * 1.4), pt(w / 2, h * .55, e * 1.4), pt(w / 2, h * .60, e * 1.4), pt(-w / 2, h * .60, e * 1.4)], WALL)
        q = [pt(-w * .9, -w * .22, 0), pt(w * .9, -w * .22, 0), pt(w * .9, -w * .22, e * 3.5), pt(-w * .9, -w * .22, e * 3.5)]; q2 = [(a, b, c + w * .14) for a, b, c in q]; s.poly(q2, GOLD); s.poly([q[3], q[2], q2[2], q2[3]], GOLD)
    def ringarch(s, x, y, z, r, n, w, h, lit=.75, rot=0.):
        for k in range(n): a = 2 * np.pi * (k + .5) / n + rot; c, d = np.cos(a), np.sin(a); s.arch((x + r * c, y + r * d), (c, d), z, w, h, s.r.random() < lit)
    def ribs(s, x, y, z0, z1, r0, r1, n, w=.035, m=WALL, out=.03):
        for k in range(n):
            a = 2 * np.pi * k / n; c, d = np.cos(a), np.sin(a); P_ = lambda r, u, z: (x + r * c - u * d, y + r * d + u * c, z)
            A = [P_(r0 - .02, -w, z0), P_(r0 + out, -w, z0), P_(r0 + out, w, z0), P_(r0 - .02, w, z0)]; B_ = [P_(r1 - .02, -w, z1), P_(r1 + out, -w, z1), P_(r1 + out, w, z1), P_(r1 - .02, w, z1)]
            for i in range(3): s.poly([A[i], A[i + 1], B_[i + 1], B_[i]], m)
    def band(s, x, y, z, r, h=.06, out=.04, n=32, m=GOLD): s.cone(x, y, z - h * .5, r, r + out, h * .35, n, m); s.cone(x, y, z - h * .15, r + out, r + out, h * .4, n, m); s.cone(x, y, z + h * .25, r + out, r, h * .3, n, m)
    def spire(s, x, y, z, r, h, n=8): s.cone(x, y, z, r, r * .3, h * .55, n); s.cone(x, y, z + h * .55, r * .3, 0, h * .45, n, GOLD)


def house(seed):
    b = B(seed); r = b.r; w = r.uniform(.72, .98); l = r.uniform(1.0, 1.9); h = r.uniform(.5, 1.15); x, y = w / 2, l / 2; b.box(-x, x, -y, y, -.8, h); b.windows(-x, x, -y, y, .1, h); k = r.uniform(.30, .5); b.gable(-x, x, -y, y, h, k)
    for _ in range(r.integers(1, 4)): cx, cy = r.uniform(-.7, .7) * x * .6, r.uniform(-.8, .8) * y; b.box(cx - .045, cx + .045, cy - .06, cy + .06, h, h + k + .13)
    for _ in range(r.integers(1, 4)):
        sg = r.choice([-1, 1]); cy = r.uniform(-.7, .7) * y; cx = sg * x * .55; b.box(cx - .09, cx + .09, cy - .08, cy + .08, h, h + k * .72, WALL, ROOF); px = cx + sg * .097; b.poly([(px, cy - .05, h + k * .42), (px, cy + .05, h + k * .42), (px, cy + .05, h + k * .66), (px, cy - .05, h + k * .66)], WIN)
    if r.random() < .3: b.cone(x * .8, y * .8, -.8, .16, .16, h + k + .8, 10, WALL); b.ringwin(x * .8, y * .8, h * .3, h + k, .16, 6, .6, .04, .07); b.spire(x * .8, y * .8, h + k, .2, .55)
    return b


def court(seed):
    b = B(seed); r = b.r; x, y = r.uniform(.8, 1.0), r.uniform(.9, 1.3); h = r.uniform(.6, .95); t = .34
    for (a0, a1, c0, c1) in ((-x, -x + t, -y, y), (x - t, x, -y, y)): b.box(a0, a1, c0, c1, -.8, h); b.windows(a0, a1, c0, c1, .1, h, lit=.55); b.gable(a0, a1, c0, c1, h, .24)
    for sg in (-1, 1): c = sg * (y - t / 2); b.box(-x + t, x - t, c - t / 2, c + t / 2, -.8, h * .9, WALL, ROOF); b.windows(-x + t, x - t, c - t / 2, c + t / 2, .1, h * .9)
    b.box(-x + t, x - t, -y + t, y - t, -.8, .03, GOLD); b.cone(0, 0, .03, .16, .12, .1, 12, WALL); b.cap(0, 0, .125, .12, 12, WIN)
    for a in (-1, 1):
        for c in (-1, 1): b.cone(a * x * .93, c * y * .93, -.8, .15, .15, h + 1.15, 10, WALL); b.spire(a * x * .93, c * y * .93, h + .35, .19, .5)
    return b


def tower(seed):
    b = B(seed); r = b.r; kind = seed % 4; w = r.uniform(.42, .6); z = -.8; H = r.uniform(3.2, 5.8)
    if kind in (0, 1):
        lv = r.integers(3, 5); zs = np.linspace(0, H, lv + 1)
        for i in range(lv):
            q = w * (1 - .17 * i); b.box(-q, q, -q, q, zs[i] - (.8 if i == 0 else 0), zs[i + 1], WALL, ROOF); hh_ = zs[i + 1] - zs[i]; nr = max(1, int(hh_ / .42))
            for j in range(nr):
                for sd in range(4):
                    a = sd * np.pi / 2; c, d = round(np.cos(a)), round(np.sin(a))
                    for u in np.linspace(-.62, .62, 4) * q: b.arch((c * q - d * u, d * q + c * u), (c, d), zs[i] + .10 + j * hh_ / nr, .085, .24, r.random() < .62)
            for a in (-1, 1):
                for c in (-1, 1): b.box(a * q - .035, a * q + .035, c * q - .035, c * q + .035, zs[i], zs[i + 1], WALL)
            b.box(-q - .02, q + .02, -q - .02, q + .02, zs[i] + hh_ * .5 - .015, zs[i] + hh_ * .5 + .015, GOLD); b.box(-q - .035, q + .035, -q - .035, q + .035, zs[i + 1] - .05, zs[i + 1] + .02, GOLD)
            if i < lv - 1:
                for a in (-1, 1):
                    for c in (-1, 1): b.spire(a * q * .86, c * q * .86, zs[i + 1], .06, .42, 6)
        q = w * (1 - .17 * (lv - 1)); (b.spire(0, 0, H, q * 1.05, 1.5, 8) if kind == 0 else (b.cone(0, 0, H, q * .8, q * .8, .25, 14, WALL), b.ringwin(0, 0, H, H + .25, q * .8, 10, .9), b.dome(0, 0, H + .25, q * .92, q * 1.1, 16, 6, ROOF, .18), b.cone(0, 0, H + .25 + q * 1.08, .05, 0, .6, 6, GOLD)))
    else:
        rr = w * .85; n = 32; zg = H * .70; b.cone(0, 0, -.8, rr * 1.18, rr, zg + .8, n, WALL); b.ribs(0, 0, -.8, zg, rr * 1.18, rr, 8, .045, WALL, .035); lv = int(zg / .62)
        for i in range(lv):
            z_ = .12 + i * zg / lv; f = (z_ + .8) / (zg + .8); b.ringarch(0, 0, z_, rr * (1.18 - .18 * f) + .002, 8, .115, .27, .62)
            if i % 2 == 1: b.band(0, 0, z_ - .09, rr * (1.18 - .18 * f), .05, .045)
        for k in range(24): a = 2 * np.pi * k / 24; c, d = np.cos(a), np.sin(a); b.cone((rr + .05) * c, (rr + .05) * d, zg - .10, .012, .055, .20, 6, GOLD)       # corbels
        g = rr * 1.30; b.cone(0, 0, zg + .02, rr, g, .10, n, WALL); b.cone(0, 0, zg + .12, g, g, .50, n, WALL); b.band(0, 0, zg + .13, g, .05, .03); b.ringarch(0, 0, zg + .20, g + .002, 14, .11, .27, .95); b.band(0, 0, zg + .60, g, .07, .05); b.cap(0, 0, zg + .62, g, n, ROOF)
        for k in range(18): a = 2 * np.pi * k / 18; b.box(g * np.cos(a) - .035, g * np.cos(a) + .035, g * np.sin(a) - .035, g * np.sin(a) + .035, zg + .60, zg + .74, WALL)      # battlements
        r2 = rr * .80; h2 = H * .30 - .1; b.cone(0, 0, zg + .60, r2, r2 * .94, h2, n, WALL); b.ribs(0, 0, zg + .6, zg + .6 + h2, r2, r2 * .94, 8, .03, WALL, .025); nl = max(1, int(h2 / .55)); [b.ringarch(0, 0, zg + .74 + i * h2 / nl, r2 * .985, 8, .10, .27, .7) for i in range(nl)]
        zt = zg + .60 + h2; b.band(0, 0, zt, r2 * .94, .08, .10)
        if kind == 2:
            R0 = rr * 1.08; b.cone(0, 0, zt + .02, R0, R0 * .80, .16, n); b.cone(0, 0, zt + .18, R0 * .80, R0 * .16, 1.25, n); b.cone(0, 0, zt + 1.43, R0 * .16, .012, .62, 12, GOLD); b.ribs(0, 0, zt + .19, zt + 1.42, R0 * .80, R0 * .16, 12, .012, GOLD, .014)
            for k in range(4): a = k * np.pi / 2 + .4; x_, y_ = R0 * .62 * np.cos(a), R0 * .62 * np.sin(a); b.arch((x_ * 1.10, y_ * 1.10), (np.cos(a), np.sin(a)), zt + .30, .10, .20); b.cone(x_, y_, zt + .26, .075, .075, .26, 8, WALL); b.cone(x_, y_, zt + .52, .10, 0, .22, 8)
        else:
            b.cone(0, 0, zt + .02, r2, r2, .30, n, WALL); b.ringarch(0, 0, zt + .05, r2 + .002, 10, .09, .22, 1.); b.band(0, 0, zt + .33, r2, .05, .05); b.dome(0, 0, zt + .35, rr * .98, rr * 1.30, 32, 12, ROOF, .22); zt2 = zt + .35 + rr * 1.27; b.cone(0, 0, zt2, .07, .05, .16, 10, WIN); b.cone(0, 0, zt2 + .16, .085, 0, .55, 10, GOLD)
            t = np.linspace(0, np.pi / 2 * .97, 11); rr_ = rr * .98 * np.cos(t) * (1 + .22 * np.sin(2 * t)); zz_ = zt + .35 + rr * 1.30 * np.sin(t)
            for i in range(10): b.ribs(0, 0, zz_[i], zz_[i + 1], rr_[i], rr_[i + 1], 12, .010, GOLD, .012)
    return b


def palace(seed):
    b = B(seed); r = b.r; x, y = r.uniform(1.0, 1.25), r.uniform(1.1, 1.4); h = r.uniform(.9, 1.2); b.box(-x, x, -y, y, -.8, h, WALL, ROOF); b.windows(-x, x, -y, y, .05, h, .15, .24, .07, .15, .75); b.box(-x - .05, x + .05, -y - .05, y + .05, h - .03, h + .05, GOLD, ROOF)
    R_ = r.uniform(.5, .68); b.cone(0, 0, h, R_, R_, .5, 20, WALL); b.ringwin(0, 0, h + .05, h + .5, R_, 16, 1, .08, .26, .5); b.dome(0, 0, h + .5, R_ * 1.06, R_ * 1.15, 24, 8, ROOF, .06); b.cone(0, 0, h + .5 + R_ * 1.13, .09, .07, .22, 8, WIN); b.spire(0, 0, h + .7 + R_ * 1.13, .11, .7, 8)
    for k in range(8): a = k * np.pi / 4; b.cone(R_ * 1.07 * np.cos(a), R_ * 1.07 * np.sin(a), h + .45, .03, .02, .3, 5, GOLD)
    for a in (-1, 1):
        for c in (-1, 1): b.cone(a * x * .84, c * y * .84, h, .15, .15, .5, 10, WALL); b.ringwin(a * x * .84, c * y * .84, h, h + .5, .15, 6, .9, .05, .14, .4); b.dome(a * x * .84, c * y * .84, h + .5, .17, .24, 12, 5, ROOF, .2); b.cone(a * x * .84, c * y * .84, h + .73, .025, 0, .3, 5, GOLD)
    return b


def bridge(seed):
    """spans x = -1..1 over a canal, 0.5 wide"""
    b = B(seed); n = 10; xs = np.linspace(-1.15, 1.15, n + 1); zt = .28 + .34 * np.cos(xs / 1.15 * np.pi / 2); zb = np.maximum(-.6, -.35 + .72 * np.sqrt(np.maximum(0, 1 - (xs / .82) ** 2))); y = .24
    for i in range(n):
        a, c = xs[i], xs[i + 1]; b.poly([(a, -y, zt[i]), (c, -y, zt[i + 1]), (c, y, zt[i + 1]), (a, y, zt[i])], WALL)
        for sg in (-1, 1): b.poly([(a, sg * y, zb[i]), (c, sg * y, zb[i + 1]), (c, sg * y, zt[i + 1] + .09), (a, sg * y, zt[i] + .09)][::-sg], WALL)
        b.poly([(a, -y, zb[i]), (a, y, zb[i]), (c, y, zb[i + 1]), (c, -y, zb[i + 1])], WALL)
        if i % 2 == 0:
            for sg in (-1, 1): b.cone(a, sg * y, zt[i] + .08, .012, .012, .2, 5, GOLD); b.cone(a, sg * y, zt[i] + .28, .035, .035, .07, 6, WIN); b.cap(a, sg * y, zt[i] + .35, .04, 6, GOLD)
    return b


def boat(seed):
    b = B(seed); n = 8; ys = np.linspace(-.5, .5, n + 1); w = .15 * np.sqrt(np.maximum(0, 1 - (ys / .5) ** 2)) ; z = .04 + .16 * (ys / .5) ** 4
    for i in range(n): b.poly([(-w[i], ys[i], z[i]), (w[i], ys[i], z[i]), (w[i + 1], ys[i + 1], z[i + 1]), (-w[i + 1], ys[i + 1], z[i + 1])], GOLD); [b.poly([(sg * w[i] * .5, ys[i], z[i] - .12), (sg * w[i], ys[i], z[i]), (sg * w[i + 1], ys[i + 1], z[i + 1]), (sg * w[i + 1] * .5, ys[i + 1], z[i + 1] - .12)], WALL) for sg in (-1, 1)]
    for y in (-.22, 0, .22): b.dome(0, y, .1, .07, .1, 8, 3, WIN); b.cone(0, y, .04, .05, .07, .06, 8, WIN)
    return b


def to_mesh(b, name, mats, col):
    me = bpy.data.meshes.new(P + name); me.from_pydata(b.v, [], b.f); me.polygons.foreach_set("material_index", b.m)
    for m in mats: me.materials.append(m)
    me.update(); o = bpy.data.objects.new(P + name, me); col.objects.link(o); return o


def library(mats, col, only=None):
    """returns {kind: [indices in sorted collection order]}"""
    kinds, i = {}, 0
    for k, fn, n in (("a_house", house, 16), ("b_court", court, 5), ("c_tower", tower, 12), ("d_palace", palace, 4), ("e_bridge", bridge, 1), ("f_boat", boat, 1)):
        if only and k not in only: continue
        kinds[k[2:]] = []
        for j in range(n): to_mesh(fn(100 * (i + 1) + j), ("lib_%s_%02d" if only is None else "lib" + str(len(only)) + "_%s_%02d") % (k, j), mats, col); kinds[k[2:]].append(i); i += 1
    return kinds


def layout(kinds, seed=3):
    """polar plan: arrays th, q, z-angle, lean, scale, index. All positions at lake radius 20"""
    r = np.random.default_rng(seed); out = []; W = lambda q: 20 + q * 40.6
    def add(th, q, k, s=1., lean=0., sz=1., rot=0.): out.append((th, q, rot, lean, s, sz, r.choice(kinds[k])))
    N = 72
    for sec in range(N):
        t0 = (sec) * 2 * np.pi / N; mid = t0 + np.pi / N; gap = .20
        near_canal = sec % 6 in (0, 5)
        rr = 21.15
        while rr < 58.6:
            w = rr * 2 * np.pi / N; edge0 = edge1 = gap
            if sec % 6 == 0: edge0 = .95
            if sec % 6 == 5: edge1 = .95
            if sec % 6 == 3: edge0 = .5
            if sec % 6 == 2: edge1 = .5
            use = w - edge0 - edge1
            if abs(rr - 32) < .95: rr = 33.0; continue
            if abs(rr - 46.1) < .7: rr = 46.9; continue
            hgt = 1 + .35 * r.normal(); big = r.random()
            if use < .55: rr += 1; continue
            if rr < 23.2: n = max(1, round(use / 1.0)); L = 1.15
            else: n = max(1, round(use / .95)); L = r.uniform(1.15, 1.8)
            cw = use / n
            for i in range(n):
                th = t0 + (edge0 + cw * (i + .5)) / rr; q = (rr + L / 2 - 20) / 40.6; s = cw / .98
                if rr < 22: add(th, q, "tower", s * r.uniform(.95, 1.2), r.uniform(.12, .22), r.uniform(.85, 1.25)) if r.random() < .8 else add(th, q, "palace", s * .5)
                elif abs(rr - 33.0) < .2 or abs(rr + L - 31) < .9: add(th, q, "tower", s * .95, r.uniform(0, .05), r.uniform(.5, .9)) if r.random() < .55 else add(th, q, "house", s, 0, r.uniform(1, 1.4))
                elif r.random() < .05: add(th, q, "tower", s * .9, 0, r.uniform(.4, .75))
                else: add(th, q, "house", s * r.uniform(.94, 1.0), 0, np.clip(hgt, .6, 1.6) * r.uniform(.85, 1.15), np.pi * r.integers(0, 2))
            if n >= 2 and big < .10 and rr > 24:
                for _ in range(n): out.pop()
                add(t0 + (edge0 + use / 2) / rr, (rr + 1.1 - 20) / 40.6, "court" if r.random() < .7 else "palace", min(1.05, use / 2.1)); L = 2.3
            rr += L + (.05 if r.random() < .75 else .35)
    for k in range(12):
        for q in (.055, .16, .26, .36, .46, .56, .69, .80, .90): add(k * np.pi / 6, q, "bridge", 1., 0, 1.)
    return np.array(out)


def scatter(name, L, h2, libcol, col, tall=True, floor=None):
    """points that follow the lake edge (same maths as the iris) + geometry nodes that put the buildings on them"""
    nt, nq = h2.shape; th, q = L[:, 0], L[:, 1]; hh = np.maximum(h2[(th / (2 * np.pi) * nt).astype(int) % nt, np.clip((q * (nq - 1)).astype(int), 0, nq - 1)] * .85, -.2) * .55 + .05
    if floor is not None: hh = 0 * hh + floor
    def pos(P_): rr = IR.radius(q, P_); return np.stack([rr * np.cos(th), rr * np.sin(th), IR.base_z(q) + hh], 1)
    ob = mesh_np(name, pos(20.), col=col, attrs={"rot": np.stack([-L[:, 3] * 0 + L[:, 3] * -np.sin(0), 0 * th, th - np.pi / 2], 1), "lean": np.stack([L[:, 3] * np.where(np.abs(L[:, 2]) > 1, 1, 1), 0 * th, 0 * th], 1), "flip": np.stack([0 * th, 0 * th, L[:, 2]], 1), "scl": np.stack([L[:, 4], L[:, 4], L[:, 4] * L[:, 5]], 1), "idx": L[:, 6], "q": q})
    ks = shape_keys(ob, [("small", pos(5.))]); kf(ks, 'key_blocks["small"].value', TM.FR, (20 - TM.pupil) / 15.)
    ng = bpy.data.node_groups.new(P + name + "_gn", "GeometryNodeTree"); ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t_ = T(ng); N = ng.nodes; Lk = ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); ci = N.new("GeometryNodeCollectionInfo"); ci.inputs["Collection"].default_value = libcol; ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    ip = N.new("GeometryNodeInstanceOnPoints"); ip.inputs["Pick Instance"].default_value = True
    def attr(n, t): a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = t; a.inputs["Name"].default_value = n; return a.outputs["Attribute"]
    def rot(n): e = N.new("FunctionNodeEulerToRotation"); Lk.new(attr(n, "FLOAT_VECTOR"), e.inputs[0]); return e.outputs[0]
    def rr_(a_, b_): e = N.new("FunctionNodeRotateRotation"); e.rotation_space = "LOCAL"; Lk.new(a_, e.inputs[0]); Lk.new(b_, e.inputs[1]); return e.outputs[0]
    r2 = rr_(rr_(rot("rot"), rot("lean")), rot("flip"))
    va = N.new("ShaderNodeValue"); va.name = "tall"; from_ = __import__("ey_mats").relit; hi = t_.max(E(t_, va.outputs[0]), from_(t_, E(t_, attr("q", "FLOAT")))) if tall else E(t_, va.outputs[0]); cx = N.new("ShaderNodeCombineXYZ"); cx.inputs[0].default_value = cx.inputs[1].default_value = 1; Lk.new(hi.s, cx.inputs[2]); wd = t_.min(1., hi * 12.); Lk.new(wd.s, cx.inputs[0]); Lk.new(wd.s, cx.inputs[1]); vm = N.new("ShaderNodeVectorMath"); vm.operation = "MULTIPLY"; Lk.new(attr("scl", "FLOAT_VECTOR"), vm.inputs[0]); Lk.new(cx.outputs[0], vm.inputs[1])
    Lk.new(gi.outputs[0], ip.inputs["Points"]); Lk.new(ci.outputs[0], ip.inputs["Instance"]); Lk.new(attr("idx", "INT"), ip.inputs["Instance Index"]); Lk.new(r2, ip.inputs["Rotation"]); Lk.new(vm.outputs[0], ip.inputs["Scale"]); Lk.new(ip.outputs[0], go.inputs[0])
    kf(ng, 'nodes["tall"].outputs[0].default_value', TM.FR, TM.tall if tall else np.ones(len(TM.FR))); md = ob.modifiers.new("city", "NODES"); md.node_group = ng; return ob
