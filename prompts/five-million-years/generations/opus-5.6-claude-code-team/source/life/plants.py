"""Plant prototypes as plain triangle meshes (numpy). Real sizes in metres, foot at the origin.
Each returns dict(v (n,3), f (m,3), c (n,3) linear colour with baked depth shading)."""
import math
import numpy as np

def _ico():
    p = (1 + 5 ** .5) / 2
    v = np.array([(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)], float)
    f = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
    v /= np.linalg.norm(v, axis=1, keepdims=True); V = list(map(tuple, v)); mid = {}
    def m(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid:
            q = np.array(V[a]) + V[b]; V.append(tuple(q / np.linalg.norm(q))); mid[k] = len(V) - 1
        return mid[k]
    F = []
    for a, b, c in f:
        x, y, z = m(a, b), m(b, c), m(c, a); F += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
    return np.array(V), np.array(F)
ICO_V, ICO_F = _ico()

class Mesh:
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], 0
    def add(s, v, f, c):
        v = np.asarray(v, float); c = np.broadcast_to(np.asarray(c, float), (len(v), 3)); s.v.append(v); s.f.append(np.asarray(f) + s.n); s.c.append(c); s.n += len(v)
    def done(s): return dict(v=np.concatenate(s.v).astype("f4"), f=np.concatenate(s.f).astype("i4"), c=np.concatenate(s.c).clip(0, 1).astype("f4"))

def tube(M, pts, r, col, k=5):
    pts = np.asarray(pts, float); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); A = np.cross(T, [0.31, .95, 0.05]); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(T, A); r = np.broadcast_to(r, len(pts))
    V = np.concatenate([pts + (A * math.cos(q) + B * math.sin(q)) * r[:, None] for q in np.arange(k) * 2 * math.pi / k]); n = len(pts); F = []
    for i in range(k):
        j = (i + 1) % k
        for a in range(n - 1): F += [(i * n + a, j * n + a, j * n + a + 1), (i * n + a, j * n + a + 1, i * n + a + 1)]
    M.add(V, F, col)

def clump(M, r, c, R, squash, col, shade, cards=10, card=.55):
    """one mass of leaves: a crumpled ball with loose leaf sprays standing off it"""
    d = ICO_V @ _rot(r); rad = R * (1 + .30 * r.normal(size=len(d)).clip(-1.4, 1.6)); v = d * rad[:, None] * [1, 1, squash] + c
    up = .5 + .5 * d[:, 2]; k = 1.45 * shade * (.42 + .75 * up) * (1 + .16 * r.normal(size=len(d))); M.add(v, ICO_F, col[None] * k[:, None])
    if cards:
        n = r.normal(size=(cards, 3)); n[:, 2] = np.abs(n[:, 2]) * .9 - .1; n /= np.linalg.norm(n, axis=1, keepdims=True); p = c + n * R * r.uniform(.95, 1.30, (cards, 1)) * [1, 1, squash]
        a = np.cross(n, r.normal(size=(cards, 3))); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(n, a) + .5 * n; s = card * r.uniform(.6, 1.4, (cards, 1)); q = np.stack([p - a * s * .6, p + a * s * .6, p + b * s * 1.3], 1).reshape(-1, 3)
        kk = np.repeat(1.45 * shade * (.60 + .55 * (n[:, 2] * .5 + .5)) * r.uniform(.8, 1.25, cards), 3); M.add(q, np.arange(cards * 3).reshape(-1, 3), col[None] * kk[:, None])

def _rot(r):
    q, _ = np.linalg.qr(r.normal(size=(3, 3))); return q

def tree(seed, W=10., H=7., hb=6., n=30, R=(1.1, 1.9), kind="dome", col=(.05, .085, .025), bark=(.13, .11, .09), squash=.78, hue=.12, cards=10):
    r = np.random.default_rng(seed); M = Mesh(); col = np.array(col); top = hb + H; w = W / 2
    tube(M, [(0, 0, -2.5), (r.normal(0, .15), r.normal(0, .15), hb * .6), (r.normal(0, .5), r.normal(0, .5), hb + H * .55)], [W * .032, W * .026, W * .010], bark)
    lob = r.uniform(0, 2 * math.pi, 3); amp = r.uniform(.06, .2, 3)
    for i in range(n):
        u = (i + .5) / n; ph = i * 2.39996 + r.normal(0, .35); rr = math.sqrt(u) * (1 + r.normal(0, .07)); rr *= 1 + sum(a * math.cos((k + 2) * ph + l) for k, (a, l) in enumerate(zip(amp, lob))) * u
        if kind == "dome": z = hb + H * (1 - .92 * u ** 1.35) - r.uniform(0, .12) * H
        elif kind == "umbrella": z = hb + H * (1 - .35 * u ** 2) - r.choice([0, .28, .5], p=[.7, .2, .1]) * H
        elif kind == "cone": z = hb + H * (1 - u ** .62); rr = u ** .7 * (1 + r.normal(0, .1))
        elif kind == "ragged": z = hb + H * r.uniform(.25, 1.0) * (1 - .5 * u); rr *= r.uniform(.7, 1.15)
        s = r.uniform(*R) * (1.12 - .35 * u); c = np.array([rr * w * .84 * math.cos(ph), rr * w * .84 * math.sin(ph), z - s * squash]); cc = col * (1 + hue * r.normal(size=3) * [1, .6, .6]) * r.uniform(.82, 1.18)
        clump(M, r, c, s, squash, cc, .62 + .48 * (z - hb) / H, cards)
    if kind in ("umbrella", "ragged"):
        for i in range(6):
            ph = r.uniform(0, 6.28); e = r.uniform(.35, .7) * w; tube(M, [(0, 0, hb * r.uniform(.55, .9)), (math.cos(ph) * e * .5, math.sin(ph) * e * .5, hb + H * .35), (math.cos(ph) * e, math.sin(ph) * e, hb + H * .7)], [.16, .11, .05], bark, 3)
    return M.done()

def frond(M, r, base, az, L, rise, droop, col, nl=20, wl=.95, wid=.13, dead=False):
    """one feather leaf: curved rib with two rows of hanging leaflets"""
    t = np.linspace(0, 1, nl + 2); h = np.array([math.cos(az), math.sin(az), 0]); side = np.array([-math.sin(az), math.cos(az), 0]); x = L * (t - .10 * t ** 2 * droop); z = L * (rise * t - droop * t ** 2.1 * .75)
    P = base + h * x[:, None] + np.array([0, 0, 1.]) * z[:, None] + side * (r.normal(0, .10) * t ** 2 * L)[:, None]; tw = r.normal(0, .25); V, C = [], []
    for i in range(1, nl + 1):
        T = P[i + 1] - P[i - 1]; T /= np.linalg.norm(T); ll = wl * L * .24 * math.sin(math.pi * min(1, .12 + .80 * t[i])) ** .8 * r.uniform(.85, 1.1)
        for sg in (-1, 1):
            d = side * sg * math.cos(tw * sg) + T * .42 + np.array([0, 0, 1.]) * (-.30 - .35 * t[i] + sg * tw * .6); d /= np.linalg.norm(d); V += [P[i] - T * wid * L * .16, P[i] + T * wid * L * .16, P[i] + d * ll]; k = 1.4 * r.uniform(.75, 1.25) * (.75 + .35 * t[i]); C += [col * k, col * k, col * k * 1.12]
    M.add(np.array(V), np.arange(len(V)).reshape(-1, 3), np.array(C)); s = np.stack([P[:-1] - side * .03, P[1:] - side * .03, P[1:] + side * .03], 1).reshape(-1, 3); M.add(s, np.arange(len(s)).reshape(-1, 3), col * [1.3, 1.1, .8])

def palm(seed, h=15., L=4.6, n=20, lean=.18, col=(.075, .115, .03), trunk=(.20, .175, .145)):
    r = np.random.default_rng(seed); M = Mesh(); col = np.array(col); t = np.linspace(0, 1, 7); la = r.uniform(0, 6.28); off = h * lean * (t ** 1.6) * r.uniform(.3, 1.6); P = np.stack([np.cos(la) * off, np.sin(la) * off, -1.5 + (h + 1.5) * t], 1)
    tube(M, P, np.interp(t, [0, .12, 1], [.30, .19, .12]) * (h / 15) ** .5, trunk); top = P[-1]
    for i in range(n):
        u = (i + .5) / n; az = i * 2.39996 + r.normal(0, .15); frond(M, r, top, az, L * r.uniform(.85, 1.1), 1.05 - 1.45 * u, .55 + .55 * u + r.normal(0, .06), col * (1.15 - .30 * u) * (np.array([1.6, 1.1, .8]) if u > .92 else 1))
    for i in range(7): M.add(ICO_V * .17 + top + r.normal(0, .22, 3) + [0, 0, -.35], ICO_F, (.10, .085, .03))
    return M.done()

def fern(seed, h=3.2, L=2.4, n=15, col=(.085, .150, .032)):
    r = np.random.default_rng(seed); M = Mesh(); col = np.array(col); tube(M, [(0, 0, -.8), (r.normal(0, .15), r.normal(0, .15), h)], [.13, .09], (.05, .04, .03), 4)
    for i in range(n): u = (i + .5) / n; frond(M, r, np.array([0, 0, h]), i * 2.39996, L * r.uniform(.85, 1.1), .75 - .5 * u, .55 + .3 * u, col * r.uniform(.8, 1.2) * (1.1 - .25 * u), nl=12, wl=1.25, wid=.22)
    return M.done()

def scrub(seed, W=5.0, H=1.3, n=11, col=(.07, .115, .03), fronds=0):
    """low mat of fern, ti and tall grass for the steep faces"""
    r = np.random.default_rng(seed); M = Mesh(); col = np.array(col)
    for i in range(n):
        a = i * 2.39996; q = math.sqrt((i + .5) / n) * W / 2 * r.uniform(.8, 1.2); s = r.uniform(.45, .95); clump(M, r, np.array([q * math.cos(a), q * math.sin(a), H * r.uniform(.15, .75) - .1]), s, .62, col * r.uniform(.75, 1.3) * (1 + .1 * r.normal(size=3)), .95, 7, .45)
    for i in range(fronds):
        b = np.array([r.normal(0, W * .25), r.normal(0, W * .25), .4]); az = r.uniform(0, 6.28)
        for k in range(6): frond(M, r, b, az + k * 1.05, r.uniform(.9, 1.5), .7, .8, col * [1.2, 1.25, 1.0], nl=6, wl=1.4, wid=.3)
    return M.done()

def snag(seed, h=13.):
    r = np.random.default_rng(seed); M = Mesh(); c = (.33, .31, .28); tube(M, [(0, 0, -1), (.2, .1, h * .5), (.5, -.2, h)], [.28, .2, .06], c)
    for i in range(9): z = r.uniform(.45, .92) * h; a = r.uniform(0, 6.28); l = r.uniform(1.5, 4); tube(M, [(.2, 0, z), (math.cos(a) * l * .5, math.sin(a) * l * .5, z + l * .35), (math.cos(a) * l, math.sin(a) * l, z + l * .55)], [.09, .06, .02], c, 3)
    return M.done()

# ---------------------------------------------------------------- the species list: name -> (group, meshes)
def library():
    L = {}
    def put(g, *m): L.setdefault(g, []).extend(m)
    # broad canopy trees: mape, mango, banyan, mara, hutu
    greens = [(.062, .104, .028), (.050, .088, .032), (.080, .128, .032), (.046, .078, .036), (.095, .132, .042), (.092, .088, .034)]      # the last one is the bronze of new leaves
    for i, c in enumerate(greens):
        put("canopy", tree(100 + i, 11 + (i % 3) * 1.2, 6.5 + (i % 2), 6.5, 34, (1.2, 2.0), "dome", c), tree(130 + i, 9.0 + (i % 3), 6.0, 6.0, 26, (1.1, 1.8), "ragged" if i % 3 == 2 else "dome", c))
    for i in range(3): put("kukui", tree(200 + i, 10.5, 6.5, 6., 30, (1.1, 1.8), "dome", (.150, .195, .105), hue=.06))                 # silver-green candlenut of the gullies
    for i in range(3): put("umbrella", tree(220 + i, 18 + 2 * i, 4.5, 12.5, 44, (1.2, 2.1), "umbrella", (.082, .130, .036), (.30, .28, .25), .5))   # flat emergent crowns
    for i in range(3): put("giant", tree(240 + i, 17 + i, 10, 10, 52, (1.5, 2.6), "dome", [(.052, .086, .026), (.074, .106, .030), (.046, .078, .034)][i]))
    for i in range(2): put("iron", tree(260 + i, 6.5, 13, 3.5, 34, (.8, 1.3), "cone", (.054, .074, .042), hue=.05))                 # ironwood on dry spurs and shore
    for i in range(2): put("flower", tree(280 + i, 9.5, 5, 6, 26, (1.1, 1.8), "dome", [(.20, .070, .026), (.20, .150, .035)][i]))          # tulip tree, flowering hibiscus
    for i in range(6): put("small", tree(300 + i, 5.0 + .4 * i, 3.6, 2.4, 15, (.8, 1.35), "dome", [(.074, .122, .030), (.092, .145, .036), (.056, .094, .028), (.110, .150, .050), (.070, .104, .032), (.084, .135, .028)][i], cards=9))
    for i in range(3): put("fern", fern(320 + i, 2.4 + i))
    for i in range(6): put("palm", palm(340 + i, 11 + 1.6 * i, 4.4 + .15 * i, lean=[.05, .12, .3, .2, .4, .08][i]))
    for i in range(5): put("scrub", scrub(360 + i, 4.2 + .5 * i, 1.0 + .2 * i, col=[(.070, .112, .028), (.095, .130, .036), (.055, .092, .024), (.110, .135, .048), (.080, .125, .028)][i], fronds=(0, 3, 0, 0, 4)[i]))
    put("snag", snag(380), snag(381, 10))
    return L
if __name__ == "__main__":
    import time; t = time.time(); L = library(); print({k: [len(m["f"]) for m in v] for k, v in L.items()}, time.time() - t)
