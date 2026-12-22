"""LAWN prototypes as plain arrays (numpy only). proto() -> dict(v, f(quads), col(rgba, a = translucency), w (wind weight), ph (phase), m (material name))
Linear albedo anchors: ColorChecker 'foliage' (.095,.150,.056). Real sunlit lawns average R/G .8, B/G .25 because of straw, so dead matter does the yellowing, not the green."""
import math, numpy as np
rad = np.radians
STRAW = np.array([[.40, .31, .165], [.32, .235, .115], [.46, .37, .22], [.235, .165, .085], [.17, .115, .062], [.30, .265, .17]])
GREEN = dict(kbg=(.058, .102, .040), rye=(.076, .138, .036), fine=(.082, .118, .056), tf=(.052, .098, .034), crab=(.120, .182, .050), annua=(.125, .196, .052), clover=(.066, .118, .032), plan=(.074, .128, .040), dand=(.066, .120, .032))

class Bag:
    def __init__(s): s.v, s.f, s.c, s.w, s.p, s.n = [], [], [], [], [], 0
    def add(s, v, f, c, w, p):
        s.v.append(v.reshape(-1, 3)); s.f.append(f.reshape(-1, 4) + s.n); s.c.append(c.reshape(-1, 4)); s.w.append(np.asarray(w).ravel()); s.p.append(np.asarray(p).ravel()); s.n += s.v[-1].shape[0]
    def out(s, m="blade"): return dict(v=np.concatenate(s.v).astype("f4"), f=np.concatenate(s.f).astype("i4"), col=np.concatenate(s.c).astype("f4"), w=np.concatenate(s.w).astype("f4"), ph=np.concatenate(s.p).astype("f4"), m=m)

def grid(n, r, c):
    i = np.arange(r * c).reshape(r, c); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return (q[None] + (np.arange(n) * r * c)[:, None, None]).reshape(-1, 4)

def sweep(bag, rng, base, az, Ln, W, th0, kap, *, rows, cols=3, fold=.25, twist=None, col=None, tipc=None, cut=None, sheath=.5, trans=.5, prof=None, pw=1.5, zmin=.0015, lift=0., rib=1.18, wx=1., edge=None, waver=0.):
    """a family of ribbon leaves. base (n,3), az heading, th0/kap degrees from vertical at root / added toward the tip, W full width, cut bool (mown tip)."""
    n = len(az); cut = np.zeros(n, bool) if cut is None else cut; s = np.tile(np.asarray(rows, float), (n, 1))
    s[cut, -2] = np.clip(1 - rng.uniform(.0014, .0036, cut.sum()) / Ln[cut], .88, .99)
    if s.shape[1] > 3: s[cut, -3] = np.minimum(s[cut, -3], s[cut, -2] - .06)
    sm = np.concatenate([s[:, :1] * 0, (s[:, 1:] + s[:, :-1]) / 2], 1); th = rad(th0)[:, None] + rad(kap)[:, None] * sm ** pw; ds = np.diff(s, axis=1, prepend=0) * Ln[:, None]
    f = np.stack([np.cos(az), np.sin(az), 0 * az], -1); side0 = np.stack([-np.sin(az), np.cos(az), 0 * az], -1); z = np.array([0, 0, 1.])
    T = np.sin(th)[..., None] * f[:, None] + np.cos(th)[..., None] * z; P = base[:, None] + np.cumsum(T * ds[..., None], 1); N = -np.cos(th)[..., None] * f[:, None] + np.sin(th)[..., None] * z
    tw = (rng.normal(0, .5, n) if twist is None else twist)[:, None] * s ** 1.2; S = np.cos(tw)[..., None] * side0[:, None] + np.sin(tw)[..., None] * N; Nn = np.cos(tw)[..., None] * N - np.sin(tw)[..., None] * side0[:, None]
    if waver: P = P + S * (np.cumsum(rng.normal(0, waver, s.shape), 1) * s)[..., None]
    if prof is None:   # narrow at the sheath, parallel sided, then either a point or a square mown end
        pt = np.clip((1 - s) / .42, 0, 1) ** .75; wid = (.55 + .45 * np.clip(s / .22, 0, 1)) * np.where(cut[:, None], .82 + .18 * pt, pt * .97 + .03)
    else: wid = prof(s)
    u = np.linspace(-1, 1, cols); hw = (W[:, None] * wid / 2)[..., None]; d = np.broadcast_to(u, hw.shape[:2] + (cols,)) * hw
    if edge is not None: d = d * edge(s, u)
    V = P[:, :, None] + S[:, :, None] * d[..., None] + Nn[:, :, None] * (np.abs(u) ** 1.2 * hw * 2 * fold)[..., None]
    if cut.any(): V[cut, -1] += T[cut, -1][:, None] * (rng.uniform(-1, 1, (cut.sum(), cols)) * W[cut, None] * .45)[..., None]      # ragged torn end
    V[..., 2] = np.maximum(V[..., 2], zmin + rng.uniform(0, .002, (n, 1, 1))) + lift
    C = np.broadcast_to(col[:, None, None], (n, s.shape[1], cols, 3)).copy(); a = np.full(C.shape[:3], 1.) * (trans if np.isscalar(trans) else trans[:, None, None])
    if sheath: k = (sheath * np.clip(1 - s / .26, 0, 1))[..., None, None]; C = C * (1 - k) + k * np.array([.19, .20, .105])
    if tipc is not None:
        tc, amt, reach = tipc; k = np.clip((s - 1 + reach[:, None]) / reach[:, None], 0, 1) ** 1.6 * amt[:, None]; C = C * (1 - k[..., None, None]) + k[..., None, None] * tc[:, None, None]
    if cut.any():
        e = STRAW[rng.integers(0, 5, cut.sum())] * rng.uniform(.38, .9, (cut.sum(), 1)) * np.clip(W[cut] / .0022, .6, 1)[:, None]; C[cut, -1] = e[:, None]; C[cut, -2] = C[cut, -2] * .45 + .55 * e[:, None]; a[cut, -1] *= .5
    if cols == 3: C[:, :, 1] *= rib
    C *= rng.uniform(.93, 1.07, (n, s.shape[1], 1, 1)); h = np.clip(V[..., 2] / .065, 0, 2.2) ** 1.7 * wx; ph = np.broadcast_to(rng.uniform(0, 6.283, n)[:, None, None], h.shape)
    bag.add(V, grid(n, s.shape[1], cols), np.concatenate([np.clip(C, .004, .8), a[..., None]], -1), h, ph); return V

def shade(rng, base, n, hue=.10, val=.16):
    """per-blade colour: some bluer, some yellower, some paler"""
    y = rng.normal(0, 1, n)[:, None]; c = np.array(base) * np.exp(rng.normal(0, val, (n, 1))) * np.exp(y * hue * np.array([1., .25, -.5])); return c

def comb(rng, az, k):
    """bend all headings toward one random side: a tuft that flops one way, never a star"""
    d = rng.uniform(0, 6.283); return np.arctan2(np.sin(az) + k * math.sin(d), np.cos(az) + k * math.cos(d))

def shoots(rng, n, sig, leaves):
    k = max(1, round(n / leaves)); r = sig * 1.12 * np.sqrt(-np.log(1 - .97 * rng.random(k))); a = rng.uniform(0, 6.283, k); sx, sy = r * np.cos(a), r * np.sin(a); plane = rng.uniform(0, 6.283, k); i = np.repeat(np.arange(k), leaves); j = np.tile(np.arange(leaves), k)
    base = np.stack([sx[i], sy[i], 0 * sx[i]], -1) + rng.normal(0, .0012, (k * leaves, 3)) * [1, 1, 0]; out = a[i] + rng.normal(0, .4, len(i)); az = plane[i] + np.pi * (j % 2) + rng.normal(0, .35, len(i)); return base, az, out, j, r[i]

R7, R5, R4 = (0, .16, .36, .57, .76, .91, 1), (0, .24, .52, .82, 1), (0, .38, .80, 1)
def lod(l): return dict(rows=(R7, R5, R4)[l], cols=(3, 2, 2)[l])

def turf(rng, l=0, mix=.55, n=76, sig=.027, wk=1., cutp=.62, H=.056, dead=.16, yellow=0., ribbon=.35):
    """bluegrass + ryegrass sod piece, mown a week ago"""
    b = Bag(); ng = round(n * (1 - dead)); base, az, out, j, r = shoots(rng, ng, sig, 3); n = len(az); g = rng.random(n) < mix
    az = comb(rng, az, rng.uniform(.2, .7)); Ln = np.where(j == 0, .098, np.where(j == 1, .108, .088)) * rng.normal(1, .26, n).clip(.45, 1.8); th = np.array([15., 34, 57])[j] + rng.normal(0, 13, n); kp = np.array([30., 62, 70])[j] * rng.uniform(.2, 1.9, n)
    fl = rng.random(n) < .15; th[fl] = rng.uniform(62, 90, fl.sum()); kp[fl] = rng.uniform(-14, 26, fl.sum()); base[fl, 2] = rng.uniform(.004, .032, fl.sum()); W = np.where(g, rng.normal(.0022, .0004, n), rng.normal(.0028, .0006, n)).clip(.0012, .0048) * wk; hc = H + rng.normal(.004, .006, n); cut = np.zeros(n, bool)
    s = np.linspace(0, 1, 9)[1:]
    for _ in range(3):
        zt = (np.cos(rad(th)[:, None] + rad(kp)[:, None] * s ** 1.5).mean(1)) * Ln; o = (zt > hc) & (rng.random(n) < cutp + cut); Ln = np.where(o, Ln * hc / np.maximum(zt, 1e-3), Ln); cut |= o
    c = np.where(g[:, None], shade(rng, GREEN["kbg"], n), shade(rng, GREEN["rye"], n)); k = rng.random(n); yl = (k < .13 + yellow)[:, None]; c = np.where(yl, c * [1.9, 1.45, 1.05], c)
    tipc = (STRAW[rng.integers(0, 4, n)], np.where(rng.random(n) < .22 + yellow, rng.uniform(.3, .95, n), 0), rng.uniform(.1, .45, n))
    sweep(b, rng, base, az, Ln, W, th, kp, fold=rng.uniform(.12, .34) if l == 0 else .0, col=c, tipc=tipc, cut=cut, **lod(l))
    nd = round(len(az) * dead / (1 - dead)); a = rng.uniform(0, 6.283, nd); q = np.abs(rng.normal(0, sig * 1.25, nd))   # brown leaves still hanging on the shoots
    sweep(b, rng, np.stack([q * np.cos(a), q * np.sin(a), rng.uniform(0, .010, nd)], -1), rng.uniform(0, 6.283, nd), rng.uniform(.025, .065, nd), rng.uniform(.0012, .0028, nd) * wk, rng.uniform(25, 82, nd), rng.uniform(5, 80, nd), fold=.1 if l == 0 else 0, col=STRAW[rng.integers(0, 6, nd)] * rng.uniform(.65, 1.2, (nd, 1)), sheath=0, trans=.3, rib=1.05, wx=.3, **lod(l))
    m = rng.binomial(max(3, round(n * .05)), ribbon)
    if m:
        a = rng.uniform(0, 6.283, m); q = sig * 1.5 * np.sqrt(rng.random(m)); L_ = rng.lognormal(-2.85, .42, m).clip(.02, .15); tone = np.where(rng.random(m) < .3, 1., .55) * rng.uniform(.55, 1.1, m)
        sweep(b, rng, np.stack([q * np.cos(a), q * np.sin(a), rng.uniform(.004, .036, m)], -1), rng.uniform(0, 6.283, m), L_, rng.lognormal(-6.05, .35, m).clip(.0011, .0052) * wk ** .5, rng.uniform(58, 96, m), rng.uniform(-45, 75, m), rows=(0, .09, .2, .33, .47, .62, .78, .92, 1) if l == 0 else R5, cols=3 if l == 0 else 2, fold=.18 if l == 0 else 0, col=STRAW[rng.integers(0, 6, m)] * tone[:, None] * [1.05, 1.03, 1.0], sheath=0, trans=.35, rib=1.05, wx=.4, waver=.0045 if l == 0 else .003, twist=rng.normal(0, 2.0, m), pw=rng.uniform(.8, 2.6))
    return b.out()

def fescue(rng, l=0, n=95, sig=.024, wk=1.):
    b = Bag(); base, az, out, j, r = shoots(rng, n, sig, 3); n = len(az); az = comb(rng, np.where(rng.random(n) < .3, out, az), rng.uniform(.3, .9)); Ln = rng.normal(.086, .020, n).clip(.035, .13); c = shade(rng, GREEN["fine"], n, .08, .18); dd = rng.random(n) < .17; c[dd] = STRAW[rng.integers(0, 6, dd.sum())] * .9
    cut = rng.random(n) < .35; Ln[cut] *= .85; sweep(b, rng, base, az, Ln, rng.uniform(.0008, .0014, n) * wk, rng.normal(14, 12, n), rng.uniform(15, 95, n), rows=(R7, R5, R4)[l], cols=2, fold=0, col=c, cut=cut, trans=.3, wx=1.25); return b.out()

def tallf(rng, l=0, n=34, sig=.026, wk=1., H=.068):
    b = Bag(); base, az, out, j, r = shoots(rng, n, sig, 3); n = len(az); az = comb(rng, np.where(rng.random(n) < .4, out, az) + rng.normal(0, .7, n), rng.uniform(.6, 1.3)); Ln = rng.normal(.112, .028, n).clip(.05, .19); th = rng.normal(22, 14, n).clip(0, 80); kp = rng.uniform(8, 85, n); zt = np.cos(rad(th + kp * .4)) * Ln; cut = (zt > H) & (rng.random(n) < .75); Ln = np.where(cut, Ln * (H + rng.normal(.006, .008, n)) / zt, Ln)
    tipc = (STRAW[rng.integers(0, 4, n)], np.where(rng.random(n) < .3, rng.uniform(.4, 1, n), 0), rng.uniform(.08, .3, n)); sweep(b, rng, base, az, Ln, rng.normal(.0044, .0009, n).clip(.0024, .0066) * wk, th, kp, fold=.22 if l == 0 else 0, col=shade(rng, GREEN["tf"], n, .08, .13), tipc=tipc, cut=cut, wx=.7, **lod(l)); return b.out()

def tall_edge(rng, l=0, n=46, sig=.022, wk=1.):
    """uncut fringe where the mower cannot reach: long, floppy, half of it dead at the bottom, a few seed stalks"""
    b = Bag(); base, az, out, j, r = shoots(rng, n, sig, 3); n = len(az); az = np.where(rng.random(n) < .6, out, az); Ln = rng.normal(.125, .035, n).clip(.05, .23); dd = rng.random(n) < .24; c = shade(rng, GREEN["rye"], n, .14, .2); c[dd] = STRAW[rng.integers(0, 6, dd.sum())]
    sweep(b, rng, base, az, Ln, rng.uniform(.002, .0048, n) * wk, rng.normal(13, 9, n), rng.uniform(15, 105, n) + dd * 25, fold=.2 if l == 0 else 0, col=c, tipc=(STRAW[rng.integers(0, 4, n)], np.where(rng.random(n) < .4, rng.uniform(.3, 1, n), 0), rng.uniform(.1, .5, n)), wx=.8, **lod(l))
    if rng.random() < .55: panicles(b, rng, rng.integers(1, 4), sig, .15, l)
    return b.out()

def panicles(b, rng, n, sig, hh, l=0):
    """seed stalks of annual / common meadow grass"""
    a = rng.uniform(0, 6.283, n); q = np.abs(rng.normal(0, sig, n)); base = np.stack([q * np.cos(a), q * np.sin(a), 0 * a], -1); Ln = hh * rng.uniform(.7, 1.2, n); az = rng.uniform(0, 6.283, n); th = rng.uniform(2, 24, n); kp = rng.uniform(0, 30, n)
    V = sweep(b, rng, base, az, Ln, np.full(n, .0009), th, kp, rows=R5, cols=2, fold=0, prof=lambda s: 1 - .5 * s, col=np.tile([[.24, .26, .12]], (n, 1)), sheath=0, trans=.3); ax = V.mean(2)
    for i in range(n):
        m = 22 if l == 0 else 10; k = rng.uniform(0, 1, m); p = ax[i, 2] * (1 - k[:, None]) + ax[i, 4] * k[:, None] if hh < .1 else ax[i, 3] * (1 - k[:, None]) + ax[i, 4] * k[:, None]; az2 = rng.uniform(0, 6.283, m); d = (1 - k) * .014 + .003; p = p + np.stack([np.cos(az2) * d * rng.random(m), np.sin(az2) * d * rng.random(m), .3 * d], -1)
        sweep(b, rng, p, az2, rng.uniform(.003, .0052, m), np.full(m, .0016), rng.uniform(10, 75, m), np.zeros(m), rows=(0, .5, 1), cols=2, fold=0, prof=lambda s: .25 + .75 * np.sin(np.pi * np.clip(s, .05, .95)), col=shade(rng, (.27, .29, .15), m, .15, .2), sheath=0, trans=.4, twist=rng.uniform(-1, 1, m), wx=1.)

def annua(rng, l=0, n=50, sig=.024, wk=1., heads=True):
    b = Bag(); base, az, out, j, r = shoots(rng, n, sig, 3); n = len(az); sweep(b, rng, base, az, rng.normal(.050, .011, n).clip(.02, .08), rng.normal(.0025, .0004, n) * wk, np.array([10., 28, 50])[j] + rng.normal(0, 9, n), rng.uniform(5, 60, n), fold=.2 if l == 0 else 0, col=shade(rng, GREEN["annua"], n, .08, .13), tipc=(STRAW[rng.integers(0, 4, n)], np.where(rng.random(n) < .15, .7, 0), np.full(n, .25)), **lod(l))
    if heads: panicles(b, rng, rng.integers(3, 8), sig, .062, l)
    return b.out()

def crab(rng, l=0, wk=1.):
    b = Bag()
    for i in range(rng.integers(4, 7)):
        a = rng.uniform(0, 6.283); m = rng.integers(4, 7); r = np.linspace(.006, rng.uniform(.05, .095), m); wob = a + np.cumsum(rng.normal(0, .12, m)); z = .004 + .018 * (r / .09) ** 1.4 * rng.uniform(.4, 1.4)
        base = np.stack([r * np.cos(wob), r * np.sin(wob), z], -1); az = wob + np.where(np.arange(m) % 2, .75, -.75) + rng.normal(0, .25, m); sweep(b, rng, base, az, rng.normal(.047, .010, m).clip(.02, .07), rng.normal(.0072, .001, m) * wk, rng.uniform(38, 74, m), rng.uniform(5, 50, m), fold=.14 if l == 0 else 0, col=shade(rng, GREEN["crab"], m, .10, .12), tipc=(STRAW[rng.integers(0, 4, m)], np.where(rng.random(m) < .25, .8, 0), np.full(m, .2)), cut=rng.random(m) < .3, sheath=.2, wx=.4, waver=.0008, **lod(l))
        stem(b, base, .0011, np.array([.20, .15, .085]))
    return b.out()

def stem(b, pts, r, c, w=0., tr=.2):
    """three-sided tube along points (k,3)"""
    k = len(pts); t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; u = np.cross(t, [.31, .17, .93]); u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; v = np.cross(t, u); r = np.broadcast_to(r, k)
    V = np.stack([pts + (u * math.cos(a) + v * math.sin(a)) * r[:, None] for a in (0, 2.094, 4.189, 6.283)], 1); C = np.broadcast_to(np.append(c, tr), V.shape[:2] + (4,)); b.add(V, grid(1, k, 4), C.copy(), np.broadcast_to(np.clip(pts[:, 2:3] / .065, 0, 2) ** 1.7 * w, V.shape[:2]), np.zeros(V.shape[:2]))

def dead(rng, l=0, n=42, sig=.032, wk=1.):
    """a straw-coloured tuft that lies down"""
    b = Bag(); a = rng.uniform(0, 6.283, n); q = np.abs(rng.normal(0, sig, n)); sweep(b, rng, np.stack([q * np.cos(a), q * np.sin(a), rng.uniform(0, .008, n)], -1), a + rng.normal(0, 1., n), rng.uniform(.03, .075, n), rng.uniform(.0012, .0030, n) * wk, rng.uniform(25, 80, n), rng.uniform(0, 80, n), fold=.12 if l == 0 else 0, col=STRAW[rng.integers(0, 6, n)] * rng.uniform(.75, 1.25, (n, 1)), sheath=0, trans=.35, rib=1.05, cut=rng.random(n) < .4, wx=.4, **lod(l)); return b.out()

def thatch(rng, l=0, n=105, R=.080, wk=1., clip=.10):
    """dead stems, old blades and a few clippings lying on the soil and in the bottom of the sward"""
    b = Bag(); a = rng.uniform(0, 6.283, n); q = R * np.sqrt(rng.random(n)); g = rng.random(n) < clip; grey = rng.uniform(0, .6, (n, 1)); c = STRAW[rng.integers(0, 6, n)] * rng.lognormal(-.62, .42, (n, 1)); lum = c.mean(1, keepdims=True); c = c * (1 - grey) + grey * lum * [1.04, 1., .92]; c[g] = shade(rng, (.115, .132, .058), g.sum(), .2, .25)
    Ln = rng.lognormal(-3.45, .55, n).clip(.007, .11); Ln[g] = rng.uniform(.006, .022, g.sum()); fine = rng.random(n) < .55; W = np.where(fine, rng.uniform(.0004, .0009, n), rng.uniform(.0010, .0030, n)) * wk; c[fine] *= .8
    sweep(b, rng, np.stack([q * np.cos(a), q * np.sin(a), rng.uniform(.0005, .012, n) + g * rng.uniform(.003, .014, n)], -1), rng.uniform(0, 6.283, n), Ln, W, rng.uniform(70, 100, n), rng.uniform(-40, 40, n), rows=(0, .14, .3, .48, .66, .84, 1) if l == 0 else R5, cols=2, fold=0, col=c.clip(.015, .5), sheath=0, trans=.2, twist=rng.normal(0, 1.4, n), wx=0, waver=.0035 if l == 0 else .0025, pw=1.1, prof=lambda s: .6 + .4 * np.sin(np.pi * s)); return b.out()

def leaflet(b, rng, c, d, up, size, col, wind, ph, chev=1., fine=True):
    """one obcordate clover leaflet: hinge c, outward direction d, normal up"""
    s = np.array([0, .22, .48, .72, .9, 1.]) if fine else np.array([0, .5, 1.]); u = np.array([-1, -.5, 0, .5, 1]) if fine else np.array([-1, 0, 1]); sd = np.cross(up, d); wd = np.interp(s, [0, .22, .48, .72, .9, 1], [.05, .52, .86, 1, .86, .52]) * size * .48
    x = s[:, None] * size * np.ones_like(u) - (s[:, None] ** 6) * (1 - np.abs(u)) * size * .10; V = c + d * x[..., None] + sd * (wd[:, None] * u)[..., None] + up * ((np.abs(u) * wd[:, None] * .22) - (s[:, None] ** 2) * size * .10)[..., None]
    k = np.exp(-((s[:, None] - (.60 - .24 * np.abs(u))) / .13) ** 2) * .55 * chev; C = col * (1 - k[..., None]) + k[..., None] * np.array([.17, .225, .125]); C = C * (1 + .15 * (u == 0))[None, :, None]; b.add(V, grid(1, len(s), len(u)), np.concatenate([C, np.full(C.shape[:2] + (1,), .55)], -1), np.full(C.shape[:2], wind), np.full(C.shape[:2], ph))

def clover(rng, l=0, n=44, R=.075, heads=0, hmin=.026, hmax=.058, sz=1.):
    b = Bag(); n = n if l == 0 else round(n * .7)
    for i in range(n):
        a, q = rng.uniform(0, 6.283), R * math.sqrt(rng.random()); h = rng.uniform(hmin, hmax); top = np.array([q * math.cos(a), q * math.sin(a), h]); root = top * [1, 1, 0] + np.append(rng.normal(0, .012, 2), 0); mid = (root + top) / 2 + np.append(rng.normal(0, .003, 2), 0); w = (h / .065) ** 1.7 * .8; ph = rng.uniform(0, 6.283)
        if l == 0: stem(b, np.stack([root, mid, top]), .00055, np.array([.13, .155, .075]), .8)
        up = np.array([rng.normal(0, .26), rng.normal(0, .26), 1.]); up /= np.linalg.norm(up); size = rng.uniform(.0085, .0165) * sz * (1.25 if l else 1); col = shade(rng, GREEN["clover"], 1, .08, .15)[0]; yaw = rng.uniform(0, 6.283); cv = rng.uniform(.3, 1.2)
        if rng.random() < .06: col = np.array([.23, .19, .07]) * rng.uniform(.8, 1.2)
        for k in range(3):
            t = yaw + k * 2.094 + rng.normal(0, .08); d = np.array([math.cos(t), math.sin(t), 0]); d -= up * d.dot(up); d /= np.linalg.norm(d); un = up - d * rng.uniform(-.05, .30); un /= np.linalg.norm(un); leaflet(b, rng, top, d, un, size * rng.uniform(.9, 1.08), col * rng.uniform(.92, 1.08), w, ph, cv, l == 0)
    for i in range(heads):
        a, q = rng.uniform(0, 6.283), R * math.sqrt(rng.random()); h = rng.uniform(.045, .078); top = np.array([q * math.cos(a), q * math.sin(a), h]); root = top * [1, 1, 0] + np.append(rng.normal(0, .01, 2), 0); stem(b, np.stack([root, (root + top) / 2 + np.append(rng.normal(0, .004, 2), 0), top]), .0008, np.array([.15, .18, .08]), .8)
        m = 64 if l == 0 else 26; age = rng.uniform(0, .75); k = np.arange(m) + .5; el = np.arccos(1 - 1.75 * k / m); az = k * 2.39996; dead_ = el > 3.0 - 2.1 * age; c = np.where(dead_[:, None], [.26, .165, .09], shade(rng, (.60, .58, .50), m, .05, .08)); p = top + np.stack([np.sin(el) * np.cos(az), np.sin(el) * np.sin(az), np.cos(el)], -1) * .0022 + [0, 0, .003]
        sweep(b, rng, p, az, rng.uniform(.0062, .0088, m), np.full(m, .0024 if l == 0 else .0042), np.degrees(el) + dead_ * 28, np.full(m, -12.), rows=(0, .45, .8, 1) if l == 0 else (0, .6, 1), cols=2, fold=0, prof=lambda s: .35 + .65 * np.sin(np.pi * np.clip(s, .05, .9)), col=c, sheath=0, trans=.45, wx=.8, twist=rng.normal(0, .5, m))
    return b.out()

def dandelion(rng, l=0, flower=0, clock=0):
    b = Bag(); n = rng.integers(8, 15); az = np.arange(n) * 2.4 + rng.normal(0, .25, n); rows = np.linspace(0, 1, 34 if l == 0 else 10)
    off_ = rng.uniform(0, 1, (n, 1, 1)); nt = rng.uniform(3.6, 5.2, (n, 1, 1)); dep = rng.uniform(.45, .82, (n, 1, 1))
    def edge(s, u):
        x = (s[..., None] * nt + off_ + .5 * (u > 0)) % 1.; saw = np.where(x < .72, 1 - x / .72, (x - .72) / .28); k = np.clip((.80 - s[..., None]) / .12, 0, 1); return 1 - dep * k * (1 - saw) * np.abs(u) ** .5
    c = shade(rng, GREEN["dand"], n, .10, .14); old = rng.random(n) < .10; c[old] = np.array([.17, .135, .055]) * rng.uniform(.7, 1.15, (old.sum(), 1))
    sweep(b, rng, np.stack([np.cos(az) * .005, np.sin(az) * .005, np.full(n, .004)], -1), az, rng.uniform(.065, .125, n), rng.uniform(.018, .029, n), rng.uniform(40, 72, n), rng.uniform(5, 38, n), rows=rows, cols=5 if l == 0 else 3, fold=.14, col=c, prof=lambda s: .16 + .84 * np.clip(s / .72, 0, 1) ** 1.3 * np.sqrt(np.clip((1.02 - s) / .26, 0, 1)), edge=edge, sheath=.6, rib=1., trans=.5, wx=.25, twist=rng.normal(0, .25, n), waver=.0008)
    for i in range(flower + clock):
        h = rng.uniform(.045, .085) if i < flower else rng.uniform(.10, .15); a = rng.uniform(0, 6.283); q = rng.uniform(.015, .05); top = np.array([q * math.cos(a), q * math.sin(a), h]); stem(b, np.stack([[0, 0, 0], top * [.45, .45, .5], top]), .0016, np.array([.21, .17, .09]), .5)
        if i < flower:
            m = 95; k = np.arange(m) + .5; az = k * 2.39996; el = 18 + 70 * np.sqrt(k / m); sweep(b, rng, np.tile(top, (m, 1)), az, .006 + .011 * np.sqrt(k / m) * rng.uniform(.85, 1.1, m), np.full(m, .0022), el, np.full(m, 8.), rows=(0, .5, 1), cols=2, fold=0, prof=lambda s: .6 + .4 * s, col=shade(rng, (.72, .43, .012), m, .05, .08), sheath=0, trans=.35, wx=.5)
        else:
            m = 120; k = np.arange(m) + .5; el = np.arccos(1 - 1.85 * k / m); az = k * 2.39996; d = np.stack([np.sin(el) * np.cos(az), np.sin(el) * np.sin(az), np.cos(el)], -1); keep = rng.random(m) > .22; d = d[keep]; az, el = az[keep], el[keep]; m = len(d)
            sweep(b, rng, top + d * .002, az, np.full(m, .013), np.full(m, .0003), np.degrees(el), np.zeros(m), rows=(0, .5, 1), cols=2, fold=0, prof=lambda s: 1 + 0 * s, col=np.tile([[.45, .42, .36]], (m, 1)), sheath=0, trans=.6, wx=.5)
            K = 9; e = np.repeat(d, K, 0); t = rng.uniform(0, 6.283, m * K); u = np.cross(e, [.3, .1, .95]); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(e, u); o = u * np.cos(t)[:, None] + v * np.sin(t)[:, None] + e * .45; o /= np.linalg.norm(o, axis=1)[:, None]
            sweep(b, rng, top + e * .0155, np.arctan2(o[:, 1], o[:, 0]), np.full(m * K, .0062), np.full(m * K, .00022), np.degrees(np.arccos(np.clip(o[:, 2], -1, 1))), np.zeros(m * K), rows=(0, .5, 1), cols=2, fold=0, prof=lambda s: 1 + 0 * s, col=np.tile([[.72, .71, .68]], (m * K, 1)), sheath=0, trans=.6, wx=.5)
    return b.out()

def plantain(rng, l=0, spikes=2):
    b = Bag(); n = rng.integers(6, 11); az = np.arange(n) * 2.4 + rng.normal(0, .3, n); c = shade(rng, GREEN["plan"], n, .09, .13); u = np.linspace(-1, 1, 9 if l == 0 else 3)
    V0 = len(b.c); sweep(b, rng, np.stack([np.cos(az) * .004, np.sin(az) * .004, np.full(n, .003)], -1), az, rng.uniform(.05, .095, n), rng.uniform(.024, .042, n), rng.uniform(44, 72, n), rng.uniform(2, 32, n), rows=np.linspace(0, 1, 11 if l == 0 else 6), cols=len(u), fold=.12, col=c, prof=lambda s: np.interp(s, [0, .30, .42, .6, .78, .92, 1], [.10, .12, .55, 1, .9, .5, .05]), sheath=.35, rib=1., wx=.2, twist=rng.normal(0, .2, n), waver=.0007)
    if l == 0: C = b.c[V0].reshape(n, 11, 9, 4); C[:, :, ::2, :3] *= .94; C[:, :, 4, :3] *= 1.14; V = b.v[V0].reshape(n, 11, 9, 3); V[:, 2:-1, 1::2, 2] += .0009
    for i in range(spikes):
        a = rng.uniform(0, 6.283); h = rng.uniform(.05, .11); top = np.array([math.cos(a) * .035, math.sin(a) * .035, h]); p = np.stack([top * [t ** 1.5, t ** 1.5, t] for t in np.linspace(0, 1, 7)]); stem(b, p, np.array([.0010, .0010, .0010, .0019, .0023, .0021, .0010]), np.array([.155, .135, .070]), .4)
    return b.out()

def moss(rng, l=0, n=620, R=.065):
    b = Bag(); a = rng.uniform(0, 6.283, n); q = R * np.sqrt(rng.random(n)); h = .011 * (1 - (q / R) ** 2) * (.6 + .4 * np.sin(q * 160 + a * 3)) * rng.uniform(.7, 1.2); sweep(b, rng, np.stack([q * np.cos(a), q * np.sin(a), h * .7], -1), a + rng.normal(0, 1.2, n), rng.uniform(.005, .011, n), rng.uniform(.0010, .0020, n), rng.uniform(5, 55, n) + q / R * 30, rng.uniform(0, 50, n), rows=(0, .5, 1), cols=2, fold=0, col=shade(rng, (.098, .118, .026), n, .18, .28), sheath=0, trans=.35, wx=0, prof=lambda s: .5 + .5 * np.sin(np.pi * np.clip(s, .1, .97))); return b.out()

def crumbs(rng, n=46, R=.055, big=.0055):
    """loose crumbly soil: lumpy little polyhedra"""
    ph = (1 + 5 ** .5) / 2; I = np.array([(-1, ph, 0), (1, ph, 0), (-1, -ph, 0), (1, -ph, 0), (0, -1, ph), (0, 1, ph), (0, -1, -ph), (0, 1, -ph), (ph, 0, -1), (ph, 0, 1), (-ph, 0, -1), (-ph, 0, 1)]) / 1.902
    F = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); b = Bag(); F4 = np.concatenate([F, F[:, 2:]], 1)
    for i in range(n):
        r = big * rng.random() ** 2.6 + .0007; a, q = rng.uniform(0, 6.283), R * math.sqrt(rng.random()); V = I * rng.uniform(.55, 1.35, (12, 1)) * r * rng.uniform(.7, 1.25, 3) + [q * math.cos(a), q * math.sin(a), r * .45]; c = np.array([.105, .081, .060]) * rng.uniform(.6, 1.5) * rng.uniform(.8, 1.2, (12, 1))
        if rng.random() < .05: c = np.array([.30, .28, .25]) * rng.uniform(.6, 1.2) * np.ones((12, 1))
        b.add(V, F4, np.concatenate([c, np.zeros((12, 1))], 1), np.zeros(12), np.zeros(12))
    return b.out("soilbit")

def twig(rng):
    b = Bag(); n = 9; L = rng.uniform(.05, .20); t = np.linspace(0, 1, n); a = np.cumsum(rng.normal(0, .16, n)); p = np.stack([np.cumsum(np.cos(a)) * L / n, np.cumsum(np.sin(a)) * L / n, .004 + .010 * np.abs(np.sin(t * 2.5 + rng.uniform(0, 3)))], -1); p -= p.mean(0) * [1, 1, 0]; c = np.array([.13, .10, .075]) * rng.uniform(.7, 1.5); r = np.linspace(rng.uniform(.0014, .0030), .0008, n); stem(b, p, r, c, 0, 0)
    for i in range(rng.integers(0, 4)):
        k = rng.integers(2, n - 2); d = a[k] + rng.choice([-1, 1]) * rng.uniform(.5, 1.1); l = rng.uniform(.012, .05); stem(b, np.stack([p[k], p[k] + [math.cos(d) * l * .5, math.sin(d) * l * .5, .002], p[k] + [math.cos(d + .1) * l, math.sin(d + .1) * l, .005]]), r[k] * .6 * np.array([1, .8, .5]), c * 1.05, 0, 0)
    return b.out("soilbit")

def dryleaf(rng):
    """placeholder curled dead leaf until TREES sends its own"""
    b = Bag(); L, W = rng.uniform(.045, .085), rng.uniform(.024, .042); c = np.array([[.20, .115, .055], [.26, .165, .075], [.15, .085, .045], [.33, .24, .09]])[rng.integers(0, 4)] * rng.uniform(.8, 1.2); u = 7
    sweep(b, rng, np.array([[-L / 2, 0, .005]]), np.zeros(1), np.array([L]), np.array([W]), np.array([rng.uniform(70, 95)]), np.array([rng.uniform(-45, 30)]), rows=np.linspace(0, 1, 11), cols=u, fold=rng.uniform(-.22, .34), col=c[None], sheath=0, trans=.35, wx=0, rib=1, waver=.0012, prof=lambda s: np.interp(s, [0, .08, .12, .3, .5, .75, .93, 1], [.05, .05, .25, .82, 1, .72, .28, .02]) * (1 + .10 * np.sin(s * 38))); V = b.v[0]; V[:, 2] += rng.normal(0, .0012, len(V)); C = b.c[0].reshape(11, 7, 4); C[:, 3, :3] *= 1.35; C[:, :, :3] *= rng.uniform(.8, 1.15, (11, 7, 1)); return b.out()

def library(seed=5):
    """ordered list of (name, class, lod, delay bucket or -1, proto)"""
    g = lambda i: np.random.default_rng(seed * 1000 + i); o = []; k = [0]
    def put(cls, lv, fn, cnt, wind=True, **kw):
        for i in range(cnt): k[0] += 1; o.append((f"LAWN_p_{k[0]:03d}_{cls}{lv}_{i}", cls, lv, (i % 5) if wind else -1, fn(g(k[0]), **{a: (v(i) if callable(v) else v) for a, v in kw.items()})))
    put("turf", 0, turf, 20, mix=lambda i: (.2, .5, .85, .65)[i % 4], yellow=lambda i: (.0, .06, 0, .16)[i % 4], cutp=lambda i: (.6, .75, .45)[i % 3]); put("turf", 1, turf, 20, l=1, n=300, sig=.066, wk=1.24, mix=lambda i: (.2, .5, .85, .65)[i % 4], yellow=lambda i: (.0, .06, 0, .16)[i % 4]); put("turf", 2, turf, 10, l=2, n=300, sig=.098, wk=2.1, mix=lambda i: (.25, .55, .8)[i % 3], yellow=lambda i: (.0, .08, .16)[i % 3])
    put("fine", 0, fescue, 5); put("fine", 1, fescue, 5, l=1, n=230, sig=.062, wk=1.7); put("fine", 2, fescue, 5, l=2, n=240, sig=.090, wk=2.9)
    put("tallf", 0, tallf, 5); put("tallf", 1, tallf, 5, l=1, wk=1.1); put("edge", 0, tall_edge, 5); put("edge", 1, tall_edge, 5, l=1, wk=1.25)
    put("annua", 0, annua, 5); put("annua", 1, annua, 5, l=1, n=110, sig=.048, wk=1.3); put("crab", 0, crab, 5); put("crab", 1, crab, 5, l=1, wk=1.1)
    put("dead", 0, dead, 5); put("dead", 1, dead, 5, l=1, n=100, sig=.064, wk=1.4); put("dead", 2, dead, 5, l=2, n=170, sig=.10, wk=2.1)
    put("thatch", 0, thatch, 8, False); put("thatch", 1, thatch, 6, False, l=1, n=300, R=.19, wk=1.9)
    put("clover", 0, clover, 10); put("clover", 1, clover, 5, l=1, n=150, R=.155); put("clovh", 0, clover, 8, n=2, R=.012, heads=1)
    put("dand", 0, dandelion, 3); put("dandf", 0, dandelion, 2, flower=lambda i: 1 + i); put("dandc", 0, dandelion, 1, clock=1); put("plan", 0, plantain, 5, spikes=lambda i: (0, 2, 1, 3, 0)[i])
    put("moss", 0, moss, 5, False); put("crumb", 0, crumbs, 6, False); put("pebble", 0, crumbs, 2, False, n=7, R=.06, big=.011); put("twig", 0, twig, 6, False); put("dleaf", 0, dryleaf, 9, False); return o
if __name__ == "__main__":
    import time; t = time.time(); L = library(); print(len(L), "protos", sum(len(p["f"]) for *_, p in L), "quads", round(time.time() - t, 2), "s")
    for c in dict.fromkeys((a[1], a[2]) for a in L): q = [a[4] for a in L if (a[1], a[2]) == c]; print(c, len(q), "quads", int(np.mean([len(p["f"]) for p in q])), "zmax", round(float(np.mean([p["v"][:, 2].max() for p in q])), 3), "col", np.mean([p["col"][:, :3].mean(0) for p in q], 0).round(3), "nan" if any(np.isnan(p["v"]).any() for p in q) else "")
