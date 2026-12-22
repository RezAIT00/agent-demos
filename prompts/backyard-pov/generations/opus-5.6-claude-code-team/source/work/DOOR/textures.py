"""Dirt, wear and smear maps for the door, drawn with numpy.  python work/DOOR/textures.py PART   parts: glass_in glass_out leaf_in leaf_out edge jamb"""
import os, sys
import numpy as np, cv2
from scipy.ndimage import gaussian_filter as G
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import dims as D
OUT = os.path.join(D.L.__file__.replace("\\", "/").rsplit("/core/", 1)[0], "assets", "DOOR"); os.makedirs(OUT, exist_ok=True)

def fbm(h, w, beta, rng, lo=0.0, sx=1.0, sy=1.0):
    """power-law noise, 0..1 by rank-ish scaling. lo = lowest frequency kept (cycles/px); sx, sy stretch"""
    H, W = cv2.getOptimalDFTSize(h), cv2.getOptimalDFTSize(w)
    fy = np.fft.fftfreq(H)[:, None] * sy; fx = np.fft.rfftfreq(W)[None] * sx; f = np.hypot(fx, fy); f[0, 0] = 1
    a = f ** (-beta / 2) * (f > lo); a[0, 0] = 0
    ph = rng.random(a.shape, dtype=np.float32) * 2 * np.pi
    n = np.fft.irfft2(a * np.exp(1j * ph), s=(H, W))[:h, :w].astype(np.float32); n = (n - n.mean()) / n.std(); return np.clip(n * 0.2 + 0.5, 0, 1)
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def save(n, *ch):
    im = np.stack([np.clip(c, 0, 1) for c in ch], -1); im = (im * 255 + 0.5).astype(np.uint8)
    p = os.path.join(OUT, n + ".png"); cv2.imwrite(p, im[..., ::-1]); prev = cv2.resize(im[..., ::-1], None, fx=.2, fy=.2, interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(HERE, "prev_" + n + ".jpg"), prev); print(n, im.shape, [round(float(c.mean()), 4) for c in ch])

class Pane:
    def __init__(s, seed): s.w, s.h = 1536, 4416; s.x0, s.x1, s.z0, s.z1 = -D.GX, D.GX, D.GZ0, D.GZ1; s.k = s.w / (s.x1 - s.x0); s.r = np.random.default_rng(seed)
    def px(s, x, z): return (x - s.x0) * s.k, (s.z1 - z) * s.k
    def grid(s): X = np.linspace(s.x0, s.x1, s.w, dtype=np.float32)[None]; Z = np.linspace(s.z1, s.z0, s.h, dtype=np.float32)[:, None]; return X, Z
    def layer(s): return np.zeros((s.h, s.w), np.float32)

def stroke(im, pts, rad, val, S=4):
    pts = np.round(np.array(pts) * 16).astype(np.int32).reshape(-1, 1, 2); cv2.polylines(im, [pts], False, float(val), max(1, int(rad * 2)), cv2.LINE_AA, 4)

def dab(im, pts, rad, val, blur=0.0, add=False):
    """soft stroke drawn in its own little window, merged by max (or added)"""
    pts = np.array(pts, float); m = int(rad * 2 + blur * 4 + 3); h, w = im.shape
    x0, y0 = np.floor(pts.min(0)).astype(int) - m; x1, y1 = np.ceil(pts.max(0)).astype(int) + m; x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
    if x1 <= x0 or y1 <= y0: return im
    q = np.zeros((y1 - y0, x1 - x0), np.float32); stroke(q, pts - (x0, y0), rad, 1)
    if blur: q = G(q, blur)
    v = im[y0:y1, x0:x1]; im[y0:y1, x0:x1] = v + q * val if add else np.maximum(v, q * val); return im

def smear(im, r, p, x, z, L, ang, width, val, curve=0.0, soft=.9):
    """a greasy drag: many thin uneven bristle lines side by side, stronger where it starts, fading and breaking up"""
    mm = p.k / 1000; n = max(3, int(width * 1000 / .9)); w = int((L + width) * p.k * 1.3 + 30 * mm); c = p.px(x, z); x0, y0 = int(c[0] - w), int(c[1] - w); q = np.zeros((2 * w, 2 * w), np.float32)
    for i in range(n):
        o = (r.random() - .5) * width; e = 1 - (abs(o) / (width / 2)) ** 3 * .6; a0, a1 = r.uniform(0, .12) * L, L * r.uniform(.45, 1.0); m = 10; pts = []
        for j in range(m + 1):
            t = a0 + (a1 - a0) * j / m; th = ang + curve * t / max(L, 1e-4); px = x + np.cos(th) * t - np.sin(th) * o; pz = z + np.sin(th) * t + np.cos(th) * o; u = p.px(px, pz); pts.append((u[0] - x0, u[1] - y0))
        v = r.random() ** 1.7 * e; k = 4
        for j in range(m): 
            if r.random() > .12: stroke(q, pts[j:j + 2], r.uniform(.25, .75) * mm, v * (1 - .75 * (j / m) ** 1.3))
    q = G(q, soft * mm); q = q / max(1e-6, np.percentile(q[q > 1e-3], 97) if (q > 1e-3).any() else 1); h, W = im.shape
    a, b, c0, d = max(0, y0), min(h, y0 + 2 * w), max(0, x0), min(W, x0 + 2 * w)
    if b > a and d > c0: v = im[a:b, c0:d]; im[a:b, c0:d] = 1 - (1 - v) * (1 - np.clip(q[a - y0:b - y0, c0 - x0:d - x0], 0, 1.2) * val).clip(0, 1)
def warp(im, r, amt, scale):
    """push everything about a little so nothing keeps a drawn outline"""
    h, w = im.shape; a = (fbm(h // 4, w // 4, 3.2, r, lo=scale) - .5) * 5 * amt; b = (fbm(h // 4, w // 4, 3.2, r, lo=scale) - .5) * 5 * amt
    a, b = cv2.resize(a, (w, h)), cv2.resize(b, (w, h)); X, Y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); return cv2.remap(im, X + a, Y + b, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

def glass_in():
    p = Pane(11); r = p.r; X, Z = p.grid(); k = p.k; mm = k / 1000
    grease = p.layer(); film = p.layer()
    fine = fbm(p.h, p.w, 1.6, r); big = fbm(p.h, p.w, 3.0, r); streakv = fbm(p.h, p.w, 1.2, r, sx=1, sy=14)
    # arcs from the last half-hearted wipe with a cloth
    arcs = p.layer()
    for _ in range(13):
        cx, cz = r.uniform(-.2, .2), r.uniform(.45, 1.8); Rr = r.uniform(.12, .30); a0 = r.uniform(0, 6.28); sp = r.uniform(.5, 1.5)
        for j in range(60):
            rr = Rr + r.normal(0, .030); wb = r.normal(0, .004); aa = np.linspace(a0 + r.uniform(0, .4), a0 + sp + r.uniform(-.3, .3), 26); stroke(arcs, [p.px(cx + rr * np.cos(t) * 1.15, cz + (rr + wb * np.sin(3 * t)) * np.sin(t)) for t in aa], r.uniform(.4, 2.6) * mm, r.uniform(.05, .3))
    arcs = warp(G(arcs, 2.6), r, 5 * mm, 1 / 200) * (.3 + .9 * ss(fine, .3, .7))
    film += 0.10 * arcs * ss(big, .3, .75)
    # finger smears and prints: mostly left side near the lever, some at the top edge and middle
    def finger(im, x, z, L, ang, val, wmm=8):
        n = max(2, int(L / .002)); dab(im, [p.px(x + np.cos(ang) * L * t + .004 * np.sin(5 * t), z + np.sin(ang) * L * t) for t in np.linspace(0, 1, n)], wmm * mm, val, 2.2 * mm)
    spots = [(-.235, 1.02), (-.215, 1.07), (-.19, 1.10), (-.16, 1.105), (-.25, .93), (-.10, 1.38), (-.065, 1.405), (-.03, 1.41), (.005, 1.39), (.17, 1.55), (-.24, 1.30), (-.22, 1.27), (.20, .98)]
    for x, z in spots:
        x += r.normal(0, .006); z += r.normal(0, .006); finger(grease, x, z, r.uniform(.006, .014), 1.35 + r.normal(0, .35), r.uniform(.45, .8), r.uniform(6.5, 8.5))
    for _ in range(8):   # dragged fingers
        x, z = r.uniform(-.26, .12), r.uniform(.85, 1.5); a = r.choice([r.normal(-.2, .3), r.normal(-1.7, .3), r.normal(2.6, .3)]); L = r.uniform(.04, .15); cu = r.normal(0, .35)
        for f in range(r.integers(1, 5)): smear(grease, r, p, x - .020 * f * np.sin(a) + r.normal(0, .002), z + .020 * f * np.cos(a), L * r.uniform(.5, 1.1), a + r.normal(0, .06), r.uniform(.008, .012), r.uniform(.12, .38), cu)
    # side of a hand where the door gets pushed
    for (x, z, a) in ((-.225, 1.16, 1.2), (-.21, 1.02, 1.5)):
        q = p.layer(); c = p.px(x, z); cv2.ellipse(q, (int(c[0]), int(c[1])), (int(24 * mm), int(47 * mm)), np.degrees(-a) + 90, 0, 360, 1.0, -1); grease = np.maximum(grease, .42 * G(q, 5 * mm) * ss(fine, .35, .62))
    # dog: nose dabs and swipes 0.34..0.62 m, a taller jump or two at 0.8
    nose = p.layer(); blot = fbm(p.h, p.w, 2.2, r, lo=1 / 160)
    for _ in range(125):
        x = float(np.clip(r.normal(-.06, .12), -.25, .25)); z = float(np.clip(r.normal(.46, .07), .29, .70)) if r.random() < .93 else r.uniform(.74, .86); a = r.choice([r.normal(.2, .5), r.normal(3.0, .5), r.normal(1.4, .3)])
        if r.random() < .62: smear(nose, r, p, x, z, r.uniform(.015, .075), a, r.uniform(.012, .028), r.uniform(.15, .55), r.normal(0, .9), 1.1)
        else:
            q = p.layer() if False else None; c = p.px(x, z); rr = r.uniform(.007, .013) * p.k; y0, y1, x0, x1 = [int(v) for v in (max(0, c[1] - 2 * rr), min(p.h, c[1] + 2 * rr), max(0, c[0] - 2 * rr), min(p.w, c[0] + 2 * rr))]
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32); d = np.hypot((xx - c[0]) * r.uniform(.8, 1.1), (yy - c[1]) * r.uniform(.9, 1.3)) / rr; m = ss(1.12 - d + (blot[y0:y1, x0:x1] - .5) * 1.6, 0, .35) * (.35 + .65 * ss(blot[y0:y1, x0:x1], .35, .65)); m = m * (1 - .55 * np.exp(-((xx - c[0]) ** 2 + (yy - c[1]) ** 2) / (rr * .35) ** 2)); nose[y0:y1, x0:x1] = 1 - (1 - nose[y0:y1, x0:x1]) * (1 - m * r.uniform(.25, .6))
    nose = warp(nose, r, 1.6 * mm, 1 / 60); grease = warp(grease, r, 1.0 * mm, 1 / 50)
    lick = p.layer()
    for _ in range(9):
        x, z = p.px(r.normal(-.05, .12), r.uniform(.33, .5)); stroke(lick, [(x + r.normal(0, 1.2), z + i * 9 * mm) for i in range(int(r.integers(4, 15)))], r.uniform(.7, 1.6) * mm, r.uniform(.3, .8))
    nose = np.clip(.85 * nose * (.55 + .6 * ss(fine, .3, .7)) + .45 * G(lick, 1.2), 0, 1)
    grease = np.clip(grease * (.45 + .8 * ss(fine, .3, .65)), 0, 1)
    dust = .035 + .05 * ss(big, .35, .8) + .16 * np.exp(-(Z - p.z0) / .02) + .06 * np.exp(-np.minimum(X - p.x0, p.x1 - X) / .010)
    specks = p.layer(); n = 2600; xs, ys, v = r.integers(0, p.w, n), r.integers(0, p.h, n), r.uniform(.2, .9, n); specks[ys, xs] = v; specks = G(specks, .7) * 2.6
    hairs = p.layer()
    for _ in range(22):
        x, y = r.uniform(0, p.w), r.uniform(p.h * .55, p.h); a = r.uniform(0, 6.28); q = [(x, y)]
        for _ in range(12): a += r.normal(0, .25); x += np.cos(a) * 3 * mm; y += np.sin(a) * 3 * mm; q.append((x, y))
        stroke(hairs, q, .5, .5)
    R = dust * (.6 + .8 * fine) + film + .42 * nose + .16 * grease + .5 * specks + .35 * hairs
    save("glass_in", R, np.clip(grease + nose * .8 + arcs * .12, 0, 1), specks)

def glass_out():
    p = Pane(23); r = p.r; X, Z = p.grid(); k = p.k; mm = k / 1000
    fine = fbm(p.h, p.w, 1.5, r); big = fbm(p.h, p.w, 3.0, r); streakv = fbm(p.h, p.w, 1.1, r, sx=1, sy=22)
    def drops(n, rmin, rmax, zpow):
        im = p.layer()
        for _ in range(n):
            x = r.uniform(0, p.w); y = p.h * r.random() ** zpow; rad = (rmin + (rmax - rmin) * r.random() ** 2.6) * mm; v = r.uniform(.25, 1) ** 1.4
            c = (int(x * 16), int(y * 16)); ax = (max(8, int(rad * 16)), max(8, int(rad * r.uniform(1, 1.35) * 16))); an = r.uniform(-20, 20)
            cv2.ellipse(im, c, ax, an, 0, 360, float(v * .26), -1, cv2.LINE_AA, 4)                                 # mineral film inside
            cv2.ellipse(im, c, ax, an, r.uniform(0, 80), r.uniform(250, 360), float(v), max(1, int(.32 * mm + .4)), cv2.LINE_AA, 4)   # dried rim, broken
            if r.random() < .5: cv2.ellipse(im, (c[0], c[1] + ax[1] // 2), (ax[0] // 2, ax[1] // 3), 0, 0, 360, float(v * .7), -1, cv2.LINE_AA, 4)   # dirt settles at the low side
        return im
    d = np.maximum(drops(5200, .5, 3.2, .75), drops(2600, .3, 1.2, .5))
    runs = p.layer()
    for _ in range(46):
        x = r.uniform(0, p.w); y = r.uniform(0, p.h * .8); L = r.uniform(.05, .6) * k; q = []; t = 0
        while t < L: q.append((x, y + t)); x += r.normal(0, .35 * mm); t += 6 * mm
        if len(q) > 1: w = r.uniform(.8, 2.4) * mm; v = r.uniform(.25, .7); a = p.layer(); dab(a, q, w, v); xs = np.array(q)[:, 0]; c0, c1 = int(max(0, xs.min() - 6 * w)), int(min(p.w, xs.max() + 6 * w)); a = a[:, c0:c1]; runs[:, c0:c1] = np.maximum(runs[:, c0:c1], np.clip(a - G(a, w * .8) * .9, 0, 1))
    splash = ss(1 - (Z - p.z0) / .5, .2, 1.0) * ss(fine, .42, .75)
    dust = .055 + .09 * ss(big, .3, .8) * (.5 + ss(streakv, .35, .7)) + .22 * np.exp(-(Z - p.z0) / .018) + .10 * np.exp(-np.minimum(X - p.x0, p.x1 - X) / .012) + .06 * np.exp(-(p.z1 - Z) / .02)
    keep = .35 + .65 * ss(big, .28, .6)
    bird = p.layer(); c = p.px(.12, 1.52)
    for i in range(14): cv2.circle(bird, (int(c[0] + r.normal(0, 4) * mm), int(c[1] + abs(r.normal(0, 14)) * mm)), int(max(1, r.uniform(.5, 2.6) * mm)), .9, -1, cv2.LINE_AA)
    R = dust + .62 * d * keep + .45 * runs * keep + .30 * splash + .5 * G(bird, .8)
    save("glass_out", R, np.clip(.25 * big + .3 * d, 0, 1), d)

class Leaf:
    def __init__(s, seed): s.w, s.h = 2048, 4512; s.k = s.h / (D.LZ1 - D.LZ0); s.r = np.random.default_rng(seed); s.x0 = D.LX0; s.z1 = D.LZ1
    def px(s, x, z): return (x - s.x0) * s.w / D.LW, (s.z1 - z) * s.k
    def grid(s): return np.linspace(D.LX0, D.LX1, s.w, dtype=np.float32)[None], np.linspace(D.LZ1, D.LZ0, s.h, dtype=np.float32)[:, None]
    layer = Pane.layer
def bump2(X, Z, x, z, sx, sz): return np.exp(-(((X - x) / sx) ** 2 + ((Z - z) / sz) ** 2) / 2)

def chips(n1, n2, bias):
    """nested chip depth 0..1: noise islands that grow where bias is high"""
    a = G(n1, 1.7); a = (a - a.mean()) / a.std() * .2 + .5                       # flakes, not specks
    f = .86 * a + .14 * n2 + bias; return np.clip((f - .80) * 7.0, 0, 1)

def leaf(which):
    inn = which == "in"; p = Leaf(31 if inn else 47); r = p.r; X, Z = p.grid(); mm = p.k / 1000
    n1 = fbm(p.h, p.w, 2.0, r, lo=1 / 420); n2 = fbm(p.h, p.w, 1.3, r, lo=1 / 60); big = fbm(p.h, p.w, 3.0, r); sv = fbm(p.h, p.w, 1.2, r, sx=1, sy=16)
    el, er, eb, et = X - D.LX0, D.LX1 - X, Z - D.LZ0, D.LZ1 - Z
    lx = D.GX + D.FR; inside = np.maximum(np.abs(X) - lx, np.maximum(D.GZ0 - D.FR - Z, Z - (D.GZ1 + D.FR)))      # >0 outside the lite frame
    latch = bump2(el * 0 + Z, 0, D.HZ + .05, 0, .16, 1)
    b = .30 * np.exp(-el / .0032) * (.35 + .9 * latch) + .20 * np.exp(-er / .0026) + .30 * np.exp(-eb / .012) * (.6 + .5 * (np.abs(X) > .3)) + .12 * np.exp(-et / .003)
    if not inn: b += .10 * np.exp(-eb / .10) + .10 * np.exp(-np.abs(inside) / .004) * ss(1.1 - Z, 0, .9)
    C = chips(n1, n2, 1.4 * b - (.24 if inn else .17))
    # knocks: a few honest dents and nicks with bare middle
    for _ in range(7 if inn else 14):
        x = r.choice([D.LX0 + abs(r.normal(0, .006)), r.uniform(-.40, .42)], p=[.45, .55]); z = r.uniform(.75, 1.45) if x < D.LX0 + .03 else D.LZ0 + .17 * r.random(); c = p.px(x, z); s = r.uniform(.7, 2.6) * mm; pts = np.array([[c[0] + s * r.uniform(.4, 1.3) * np.cos(a), c[1] + s * r.uniform(.4, 1.3) * np.sin(a) * 1.5] for a in np.linspace(0, 6.28, 9)[:-1]])
        q = p.layer(); cv2.fillPoly(q, [np.int32(pts * 16)], float(r.uniform(.35, 1)), cv2.LINE_AA, 4); C = np.maximum(C, q)
    # hairline cracks in the paint where rails meet stiles
    crack = p.layer(); jx = .312
    for sx in (-1, 1):
        for z0, z1 in ((D.LZ0, D.GZ0 - D.FR + .004), (D.GZ1 + D.FR - .004, D.LZ1)):
            z = z0; q = []
            while z < z1: q.append(p.px(sx * jx + r.normal(0, .00022), z)); z += .006
            stroke(crack, q, .32 * mm, r.uniform(.6, 1))
    crack = np.maximum(crack * ss(fbm(p.h, p.w, 2.2, r), .3, .5), 0)
    # hand grime
    gr = p.layer()
    if inn:
        halo = 1.0 * bump2(X, Z, -.375, .945, .050, .055) + .75 * bump2(X, Z, -.315, .925, .050, .040) + .55 * bump2(X, Z, -.385, D.DBZ, .042, .045) + .75 * np.exp(-el / .016) * np.exp(-((Z - 1.10) / .17) ** 2) + .35 * bump2(X, Z, -.41, 1.30, .03, .10)
        soft = G(n1, 11 * mm); soft = (soft - soft.mean()) / soft.std(); skin = G(sv, 1.2 * mm)
        halo = 1 - np.exp(-1.0 * halo); gr += .78 * halo * np.clip(.80 + .11 * soft, .3, 1.2) * (.82 + .36 * skin)
        # where the hand slides in behind and under the lever: 3-4 finger drags, plus old ones
        for k in range(4): smear(gr, r, p, -.352 + .019 * k + r.normal(0, .002), .945 + r.normal(0, .004), r.uniform(.035, .060), -1.75 + r.normal(0, .08), r.uniform(.011, .014), r.uniform(.30, .50), r.normal(0, .25), 2.6)
        for _ in range(16): smear(gr, r, p, r.normal(-.355, .035), r.normal(.985, .06), r.uniform(.012, .045), r.normal(-1.5, .5), r.uniform(.009, .014), r.uniform(.08, .24), r.normal(0, .4), 2.4)
        for z in (1.17, 1.21, 1.243): smear(gr, r, p, D.LX0 + .004, z + r.normal(0, .004), r.uniform(.025, .045), r.normal(.1, .15), .013, .30, r.normal(0, .3), 2.4)   # fingers round the edge, pulling it shut
    else:
        gr += .55 * (bump2(X, Z, -.385, .95, .05, .05) + .6 * bump2(X, Z, -.385, D.DBZ, .045, .04)) * (.4 + .8 * ss(sv, .3, .7)) + .35 * ss(sv, .42, .8) * ss(1.3 - Z, 0, 1.3)
    gr += (.5 if inn else .75) * np.exp(-eb / .09) * (.4 + .8 * n1) + .32 * np.exp(-np.abs(inside) / .0035) * (.5 + .7 * sv) + .06 * ss(big, .45, .85) + .16 * np.exp(-et / .006)
    # runs of dirty water below the lite corners (outside) / drips of old paint (inside)
    for _ in range(12 if not inn else 0):
        x = r.uniform(-.30, .30); q = [p.px(x + r.normal(0, .0005), z) for z in np.arange(D.GZ0 - D.FR, D.LZ0 + r.uniform(0, .1), -.006)]
        m = len(q); w0, v0 = r.uniform(.6, 2.2), r.uniform(.12, .32); [dab(gr, q[int(m * k / 6):int(m * (k + 1) / 6) + 1], w0 * r.uniform(.7, 1.2) * mm, v0 * (1 - k / 6.5), 1.8 * mm, True) for k in range(6) if len(q[int(m * k / 6):int(m * (k + 1) / 6) + 1]) > 1]
    # scuffs and scratches
    sc = p.layer()
    if inn:
        for _ in range(15):   # dog asking to go out: groups of 3-4 claws
            x, z = r.normal(-.375, .035), r.uniform(.36, .80); a = -1.57 + r.normal(0, .16); L = r.uniform(.03, .13); v = r.uniform(.2, .75); 
            for f in range(r.integers(3, 5)):
                q = [p.px(x + f * .0105 + np.cos(a) * L * t + .0006 * np.sin(3 * t), z + np.sin(a) * L * t) for t in np.linspace(0, 1, 10)]; stroke(sc, q, r.uniform(.25, .55) * mm, v * r.uniform(.5, 1))
    for _ in range(34):       # shoe rubber, low
        x, z = r.uniform(-.42, .42), D.LZ0 + .015 + abs(r.normal(0, .06)); smear(gr, r, p, x, z, r.uniform(.012, .08), r.choice([0, 3.14]) + r.normal(0, .35), r.uniform(.002, .012), r.uniform(.12, .55), r.normal(0, .5), .5)
    for _ in range(60):
        x, z = r.uniform(D.LX0, D.LX1), r.uniform(.05, 1.9); a = r.uniform(0, 3.14); L = r.uniform(.006, .05); stroke(sc, [p.px(x + np.cos(a) * L * t, z + np.sin(a) * L * t) for t in (0, .5, 1)], .4, r.uniform(.15, .5))
    save("leaf_" + which, C, gr, np.clip(np.maximum(sc * .75, crack), 0, 1))

def edge():
    """latch edge (u 0-0.5) and hinge edge (u 0.5-1), 44 mm each, v = height"""
    h, w = 4512, 2 * 100 * 2; r = np.random.default_rng(5); u = np.linspace(0, 1, w // 2, dtype=np.float32)[None]; Z = np.linspace(D.LZ1, D.LZ0, h, dtype=np.float32)[:, None]; outs = []
    for s in range(2):
        n1 = fbm(h, w // 2, 1.9, r, lo=1 / 260); n2 = fbm(h, w // 2, 1.2, r, lo=1 / 40); sv = fbm(h, w // 2, 1.2, r, sx=1, sy=20); e = np.minimum(u, 1 - u) * .044
        lat = np.exp(-((Z - 1.02) / .22) ** 2); b = .26 * np.exp(-e / .0035) * (.55 + .8 * lat * (s == 0)) + .10 * lat * (s == 0) + .05 * np.exp(-(Z - D.LZ0) / .1)
        C = chips(n1, n2, b - .06); g = .55 * lat * (s == 0) * (.4 + .8 * sv) + .22 * ss(sv, .4, .8) + .4 * np.exp(-e / .002); rub = (.7 * ss(sv, .52, .7) * np.exp(-((u - .45) / .2) ** 2)) * (.3 + lat if s == 0 else .25)
        outs.append((C, g, rub))
    save("edge", *[np.concatenate([outs[0][i], outs[1][i]], 1) for i in range(3)])

def jamb():
    """jamb, stop and brick mould wear, 0.16 m x 2.05 m, tiled by the shader; u = across, v = height"""
    h, w = 4512, 512; r = np.random.default_rng(9); Z = np.linspace(2.05, 0, h, dtype=np.float32)[:, None]; u = np.linspace(0, 1, w, dtype=np.float32)[None]
    n1 = fbm(h, w, 1.9, r, lo=1 / 300); n2 = fbm(h, w, 1.2, r, lo=1 / 50); sv = fbm(h, w, 1.2, r, sx=1, sy=18)
    b = .10 * np.exp(-Z / .16) + .06 * np.exp(-((Z - 1.0) / .13) ** 2) + .16 * np.exp(-np.minimum(u, 1 - u) / .012); C = chips(n1, n2, b - .16)
    g = .55 * np.exp(-Z / .12) * (.4 + .9 * n1) + .35 * np.exp(-((Z - 1.05) / .2) ** 2) * (.3 + sv) + .22 * ss(sv, .42, .8)
    save("jamb", C, g, ss(G(n2, 2), .72, .9) * .4)
f = dict(glass_in=glass_in, glass_out=glass_out, leaf_in=lambda: leaf("in"), leaf_out=lambda: leaf("out"), edge=edge, jamb=jamb)
for a in sys.argv[1:]: f[a]()
