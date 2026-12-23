"""The town below the pagoda: tiled houses, shops, convenience store, lane with vending machines, lanterns, poles and cables, bicycles, stairs."""
from common import *
from stagekit import glow, pools
import people as pp
HO = "countries/jp/handoff.json"
PLA, WOD, TIL, SID, CON, GLA, WIN, ALU, LWD, NOR, SGN, WHI, DRK, LAN, SHP, LAU, STO, RED = range(18)
def m_sign():
    g = mat("jp_signs"); c = g.img("countries/jp/assets/signs.png", g.uv(), ext="EXTEND"); return g.out(g.adds(g.bsdf(g.hsv(c, .5, .95, .85), .5), g.shader("Emission", Color=c, Strength=g.night(.18, 4.))))
def m_win():
    """glass panes: some lit warm behind curtains, the rest mirror the sky"""
    g = mat("jp_window"); r = g.attr("rnd"); u = g.uv(); cur = g.wave(u, 7., 1.5, 2) if False else g.noise(u * (9., .4, 1.), 1., 3, .5); lit = r.gt(g.night(.70, .36)); c = g.mix((.022, .028, .032), g.mix((.32, .30, .26), (.20, .20, .19), cur), r.lt(.38) * .8); e = g.shader("Emission", Color=(1., .66, .34, 1), Strength=lit * g.map(cur, .3, .7, .5, 1.3) * g.map(r, .36, 1., .6, 1.4) * g.night(.35, 7.)); return g.out(g.adds(g.bsdf(c, .07, None, Specular_IOR_Level=.6), e))
def m_shop():
    """lit shop interior seen through glass: shelves with goods"""
    g = mat("jp_shopglow"); u = g.uv(); y = u.y; row = g.math("FLOOR", y / .36); sh = ((y / .36).frac()).lt(.10); cell = g.white(g.xyz(g.math("FLOOR", u.x / .11), row, g.math("FLOOR", g.attr("rnd") * 40))); col = g.hsv((.85, .28, .12), cell, 1., 1.); col = g.mix(col, (.95, .88, .72), g.white(g.xyz(row, g.math("FLOOR", u.x / .11), 3.)) * .75); col = g.mix(col, (.06, .05, .04), ((u.x / .11).frac()).lt(.13)); col = g.mix(col, (.95, .92, .85), sh); return g.out(g.adds(g.bsdf(col, .25), g.shader("Emission", Color=g.mix(col, (1., .80, .55), .35), Strength=g.night(.75, 7.))))
def m_siding():
    g = mat("jp_siding"); p = g.pos(); o = g.obj(); r = g.rand(); z = (o.z / .18).frac(); c = g.ramp(r, [(0, (.62, .58, .50)), (.25, (.46, .40, .33)), (.5, (.55, .56, .55)), (.75, (.34, .25, .19)), (1, (.66, .63, .58))]); s = g.noise(p * (1., 1., .1), 1.8, 5, .6).ss(.52, .72); c = g.mix(c, g.hsv(c, .5, 1., .55), s * .5); return g.out(g.bsdf(c, .7, g.bump(z.lt(.10), .012, .8)))
def m_boards():
    g = mat("jp_boards"); p = g.pos(); o = g.obj(); t = g.tex("brown_planks_03", o * (1., 1., 1.), 2.2, box=True); r = g.rand(); c = g.hsv(t["col"], .5, .75, g.map(r, 0, 1, .32, .75)); return g.out(g.bsdf(c, .75, g.nmap(t["nor"], 1.2)))
def slope(b, W, ye, yr, ze, zr, M, rib=.30, course=.30):
    """tiled slope facing -y, real ribs and courses"""
    n = max(2, int(round(W / rib))); rib = W / n; k = np.array([0, .24, .38, .5, .62, .76]); x = np.r_[(np.arange(n)[:, None] + k).ravel(), n] * rib - W / 2; f = np.r_[np.tile(k, n), 0]; pr = .06 * np.sqrt(np.clip(1 - ((f - .5) / .26) ** 2, 0, 1)); Ls = math.hypot(ye - yr, zr - ze); m = max(3, int(Ls / course)); s = np.repeat(np.arange(m + 1) / m, 2)[1:-1]; st = np.tile([.028, 0.], m); y = -ye + (ye - yr) * s; z = ze + (zr - ze) * s + st - .10 * np.sin(s * np.pi) * (ye - yr) / 5
    b.grid(np.stack(np.broadcast_arrays(x[:, None], y[None], z[None] + pr[:, None]), -1), TIL, np.stack(np.broadcast_arrays(x[:, None], (s * Ls)[None]), -1), M=M, smooth=False); e = np.stack([np.stack([x, x * 0 - ye, ze + .028 + pr], 1), np.stack([x, x * 0 - ye + .01, ze + 0 * pr - .06], 1)], 1); b.grid(e, TIL, M=M, smooth=False, flip=True)
    nrm = np.array([0, -(zr - ze), ye - yr]); nrm = nrm / np.linalg.norm(nrm); u = np.array([[-W / 2, -ye, ze], [W / 2, -ye, ze], [W / 2, -yr, zr], [-W / 2, -yr, zr]]) - nrm * .10; b.add(u, quads=[[3, 2, 1, 0]], mat=LWD, M=M)
    for sx in (-1, 1): v = np.array([[sx * W / 2, -ye, ze + .05], [sx * W / 2, -yr, zr + .05], [sx * W / 2, -yr, zr - .24], [sx * W / 2, -ye, ze - .20]]); b.add(np.r_[v, v - [sx * .05, 0, 0]], quads=[[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7]], mat=WOD, M=M); b.tube(np.linspace([sx * (W / 2 - .08), -ye, ze + .10], [sx * (W / 2 - .08), -yr, zr + .10], 6), .075, 6, TIL, M=M)
def gable(b, W, D, ze, pitch, M, ev=.75):
    """ridge along x, W x D plan"""
    zr = ze + (D / 2 + ev) * pitch; slope(b, W + 1.1, D / 2 + ev, .05, ze, zr, M); slope(b, W + 1.1, D / 2 + ev, .05, ze, zr, M @ rotz(math.pi)); b.box((0, 0, zr + .10), (W + 1.1, .30, .34), TIL, bev=.03, M=M); b.tube([(-(W / 2 + .6), 0, zr + .32), (0, 0, zr + .30), (W / 2 + .6, 0, zr + .32)], .09, 8, TIL, M=M)
    for sx in (-1, 1):
        b.box((sx * (W / 2 + .60), 0, zr + .22), (.14, .46, .62), TIL, bev=.05, M=M); v = np.array([[sx * W / 2, -D / 2, ze + ev * pitch - .12], [sx * W / 2, D / 2, ze + ev * pitch - .12], [sx * W / 2, 0, zr - .1]]); b.add(v, tris=[[0, 1, 2] if sx > 0 else [0, 2, 1]], mat=PLA, M=M)
        b.tube([(-W / 2 - .5, sx * (D / 2 + ev + .06), ze - .06), (W / 2 + .5, sx * (D / 2 + ev + .06), ze - .09)], .055, 6, DRK, M=M); b.cyl((W / 2 - .1, sx * (D / 2 + .06), ze - .1), (W / 2 - .1, sx * (D / 2 + .06), .1), .035, .035, 6, DRK, M=M)
    return zr + .5
def window(b, rng, c, w, h, M, grille=False, shutter=True):
    x, y, z = c; b.box((x, y - .02, z), (w + .12, .12, h + .12), ALU, M=M); n = 2 if w > .9 else 1
    for i in range(n): b.box((x + (i - (n - 1) / 2) * w / n, y - .06 - .03 * (i % 2), z), (w / n - .05, .05, h - .05), WIN, M=M, rnd=rng.random())
    if n == 2: b.box((x, y - .10, z), (.05, .05, h), ALU, M=M)
    if grille: [b.box((x + q, y - .15, z), (.035, .05, h + .1), WOD, M=M) for q in np.arange(-w / 2, w / 2 + .01, .11)]
    elif shutter and rng.random() < .5: b.box((x + w / 2 + .38, y - .10, z), (.62, .20, h + .12), rng.choice([ALU, WOD, SID]), bev=.02, M=M)
def signq(b, c, w, h, k, M, vert=False, two=True):
    """k-th sign as a board facing -y"""
    x, y, z = c; u0, v0, du, dv = ((k % 4) / 4, 1 - (k // 4 + 1) * 160 / 1792, .25, 160 / 1792) if not vert else ((k % 16) / 16, 0., 1 / 16, 512 / 1792); b.box((x, y + .05, z), (w + .06, .08, h + .06), WOD, M=M); q = np.array([[-w / 2, 0, -h / 2], [w / 2, 0, -h / 2], [w / 2, 0, h / 2], [-w / 2, 0, h / 2]]) + [x, y - .002, z]; uv = np.array([[u0, v0], [u0 + du, v0], [u0 + du, v0 + dv], [u0, v0 + dv]]); b.add(q, quads=[[0, 1, 2, 3]], mat=SGN, uv=uv, M=M)
def lantern(b, c, s, M, red=True):
    th = np.linspace(0, 2 * np.pi, 13); t = np.linspace(0, 1, 13); r = .17 * s * (np.sin(np.clip(t * .8 + .1, 0, 1) * np.pi) ** .55) * (1 + .03 * np.cos(t * 12 * 2 * np.pi)); P = np.stack([r[:, None] * np.cos(th), r[:, None] * np.sin(th), np.repeat((t * .48 * s)[:, None], 13, 1)], -1) + np.array(c); b.grid(P, LAN if red else 22, M=M, flip=True); [b.cyl((c[0], c[1], c[2] + z), (c[0], c[1], c[2] + z + .03), .09 * s, .09 * s, 10, DRK, M=M) for z in (-.02, .47 * s)]
def acunit(b, c, M, rz=0): b.box(c, (.80, .32, .62), WHI, rz, bev=.02, M=M); m = M @ rotz(rz, c); b.cyl((-.12, -.17, 0), (-.12, -.175, 0), .24, .24, 14, DRK, M=m)
def awning(b, x, y, z, w, M, mt): t = np.linspace(-w / 2, w / 2, int(w / .16) + 1); P = np.stack([np.stack([x + t, t * 0 + y, t * 0 + z], 1), np.stack([x + t, t * 0 + y - 1.05, t * 0 + z - .42], 1), np.stack([x + t, t * 0 + y - 1.06, t * 0 + z - .62 - .05 * np.cos(t / .16 * np.pi)], 1)], 1); b.grid(P, mt, M=M, smooth=False)
def noren(b, x, y, z, w, M, mt, n=4): b.cyl((x - w / 2 - .1, y - .03, z), (x + w / 2 + .1, y - .03, z), .018, .018, 6, WOD, M=M); [b.grid(np.stack([np.stack([np.full(5, x - w / 2 + (i + q) * w / n * .97), y - .03 - .05 * np.sin(np.linspace(0, 2.5, 5) + i + q * 2), z - np.linspace(0, .72, 5)], 1) for q in (0, .33, .66, 1)], 0), mt, M=M, smooth=True, flip=True) for i in range(n)]
def house(rng, kind):
    b = Build(); I = np.eye(4); w = rng.uniform(7.2, 10.5); d = rng.uniform(7.6, 9.6); y0 = -d / 2; H1 = 2.95; two = kind != "low"; Ht = H1 + (2.75 if two else 0); wall = dict(machiya=WOD, plaster=PLA, modern=SID, low=rng.choice([WOD, PLA, SID]))[kind]; up = PLA if kind == "machiya" and rng.random() < .6 else wall
    b.box((0, 0, .1), (w + .1, d + .1, .9), CON, M=I); b.box((0, 0, .5 + (H1 - .5) / 2), (w, d, H1 - .5), wall); two and b.box((0, .25, H1 + (Ht - H1) / 2 + .1), (w - .02, d - .5, Ht - H1 + .5), up)
    shop = kind in ("machiya", "low") or rng.random() < .3; yf = y0
    if kind in ("machiya", "plaster", "low"): [b.box((x, y0 - .015, .5 + (H1 - .5) / 2), (.13, .10, H1 - .5), WOD) for x in np.linspace(-w / 2 + .06, w / 2 - .06, 5)]
    if shop:
        sw = w * rng.uniform(.52, .74); sx = rng.choice([-1, 1]) * (w - sw) / 2 * .8; b.box((sx, yf - .02, 1.42), (sw + .16, .12, 2.35), WOD); b.box((sx, yf - .05, 1.40), (sw, .10, 2.15), SHP, rnd=rng.random(), M=I); np_ = int(sw / .85); [b.box((sx - sw / 2 + (i + .5) * sw / np_, yf - .13, 1.40), (.05, .05, 2.15), LWD) for i in range(-0, np_)]; [b.box((sx, yf - .13, z), (sw, .05, .05), LWD) for z in (.36, .95, 2.45)]
        k = int(rng.integers(0, 32)); signq(b, (sx, yf - .30, 2.98 if two else 2.72), min(sw, 3.2), min(sw, 3.2) * .28, k, I)
        if rng.random() < .7: noren(b, sx + sw * .2, yf - .22, 2.38, 1.7, I, rng.choice([NOR, RED, LAU]))
        else: awning(b, sx, yf - .1, 2.65, sw, I, rng.choice([RED, NOR, LAU]))
        for s in (-1, 1):
            if rng.random() < .8: lantern(b, (sx + s * (sw / 2 + .05), yf - .42, 1.75), 1.25, I, rng.random() < .75)
        rng.random() < .7 and signq(b, (w / 2 - .32, yf - .9 + .3, 3.9), .5, 2.0, int(rng.integers(0, 16)), I @ rotz(math.pi / 2, (0, 0, 0)) if False else I, True)
        for i in range(rng.integers(2, 6)): x = rng.uniform(-w / 2, w / 2); r = rng.uniform(.13, .22); b.cyl((x, yf - .55, 0), (x, yf - .55, r * 2), r * .8, r, 10, rng.choice([STO, RED, LWD, NOR])); [b.box((x + rng.normal(0, .1), yf - .55 + rng.normal(0, .1), r * 2 + .16), (.20, .20, .26), 18, rng.random() * 3, bev=.05) for _ in range(3)]
    else:
        dx = rng.uniform(-.3, .3) * w; b.box((dx, yf - .03, 1.42), (1.3, .12, 2.2), WOD); b.box((dx, yf - .08, 1.40), (1.05, .08, 2.05), WIN, rnd=rng.random()); b.box((dx, yf - .5, 2.72), (2.0, 1.1, .10), CON if kind == "modern" else TIL, bev=.02); window(b, rng, (dx + (2.4 if dx < 0 else -2.4), yf, 1.7), 1.6, 1.1, I, kind != "modern")
    if two:
        if kind != "modern" or rng.random() < .4: slope(b, w + .5, d / 2 + 1.0, d / 2 - .25, H1 - .12, H1 + .42, I)
        n = 3 if w > 8.6 else 2
        for i in range(n): x = (i - (n - 1) / 2) * w / n; ww = rng.choice([1.2, 1.6, 1.7]); window(b, rng, (x, y0 + .25, H1 + 1.65), ww, 1.15, I, kind == "machiya")
        if kind == "modern":
            bx = rng.choice([-1, 1]) * w * .2; bw = w * .5; b.box((bx, y0 - .30, H1 + .25), (bw, 1.1, .12), CON); [b.box((bx + q, y0 - .82, H1 + .75), (.03, .03, 1.0), ALU) for q in np.arange(-bw / 2, bw / 2 + .01, .12)]; b.box((bx, y0 - .82, H1 + 1.28), (bw, .06, .05), ALU); b.cyl((bx - bw / 2, y0 - .4, H1 + 2.2), (bx + bw / 2, y0 - .4, H1 + 2.2), .015, .015, 6, ALU)
            for q in np.arange(-bw / 2 + .3, bw / 2 - .2, .55):
                if rng.random() < .75: hh = rng.uniform(.5, 1.0); b.box((bx + q, y0 - .4, H1 + 2.2 - hh / 2), (rng.uniform(.3, .5), .02, hh), rng.choice([LAU, NOR, RED, LAU]))
        acunit(b, (rng.uniform(-w * .3, w * .3), y0 - .35 + .4, H1 + .72), I)
    top = gable(b, w, d, Ht, rng.uniform(.42, .52), I) if rng.random() < .72 or not two else gable(b, d, w, Ht, rng.uniform(.40, .46), rotz(math.pi / 2))
    for s in (-1, 1):                                                                                              # sides: windows, AC, gas
        Ms = rotz(s * math.pi / 2); [window(b, rng, (x, -w / 2, z), .9, .9, Ms, False, False) for x in (-d * .22, d * .2) for z in ((1.8, H1 + 1.6) if two else (1.8,)) if rng.random() < .75]; acunit(b, (rng.uniform(-d * .3, d * .3), -w / 2 - .3, .36), Ms); rng.random() < .5 and b.cyl((d * .36, -w / 2 - .3, 0), (d * .36, -w / 2 - .3, 1.35), .19, .19, 12, WHI, M=Ms)
    Mb = rotz(math.pi); [window(b, rng, (x, -d / 2 + (.25 if z > 3 else 0), z), 1.3, 1.0, Mb) for x in (-w * .25, w * .25) for z in ((1.8, H1 + 1.6) if two else (1.8,))]; x, y = w * .3, .4
    if rng.random() < .5: b.cyl((x, y, top - 1.6), (x, y, top + 1.5), .02, .02, 5, ALU); [b.cyl((x - .45, y + q, top + 1.3), (x + .45, y + q, top + 1.3), .008, .008, 4, ALU) for q in np.arange(-.5, .6, .16)]; b.cyl((x, y - .5, top + 1.3), (x, y + .6, top + 1.3), .012, .012, 4, ALU)
    return b, w + .9, d + 1.2, top
def konbini(rng):
    b = Build(); w, d, h = 13.5, 9.5, 3.7; b.box((0, 0, h / 2), (w, d, h), WHI); y = -d / 2; b.box((0, y - .03, 1.55), (w - 1.2, .10, 2.7), SHP, rnd=.3); [b.box((x, y - .11, 1.55), (.07, .08, 2.7), ALU) for x in np.linspace(-w / 2 + .6, w / 2 - .6, 9)]; b.box((0, y - .22, 3.42), (w + .1, .45, .95), LAU, bev=.03); [b.box((0, y - .45, z), (w + .1, .03, hh), m) for z, hh, m in ((3.62, .16, RED), (3.42, .10, 19), (3.22, .16, NOR))]; signq(b, (-2.8, y - .5, 3.42), 3.0, .82, 11, np.eye(4)); b.box((0, 0, h + .18), (w + .2, d + .2, .5), CON); b.box((0, -.0, h + .38), (w - .3, d - .3, .2), CON); [b.box((x, 1.5, h + .95), (1.5, 1.0, 1.1), WHI, bev=.03) for x in (-3, -.8, 3.5)]; b.box((w / 2 - 1.6, y - .45, .55), (1.8, .55, 1.1), 19, bev=.04); return b, w + .4, d + 1.2, h + 1.6
def flats(rng):
    b = Build(); w, d, h = 11.5, 8.5, 9.0; b.box((0, 0, h / 2), (w, d, h), SID); y = -d / 2
    for f in range(3):
        z = f * 3.0; b.box((0, y - .65, z + .06 if f else .02), (w, 1.35, .14), CON); f and b.box((0, y - 1.28, z + .62), (w, .08, 1.05), CON, bev=.02)
        for i in range(4): x = (i - 1.5) * w / 4; b.box((x + w / 8, y - .65, z + 1.5), (.1, 1.3, 2.9), CON); window(b, rng, (x - .1, y, z + 1.25), 1.8, 1.95, np.eye(4), False, False); f and rng.random() < .8 and acunit(b, (x + .8, y - .5, z + .45), np.eye(4)); f and [b.box((x - .7 + q, y - 1.0, z + 1.75), (.4, .02, rng.uniform(.5, .9)), rng.choice([LAU, NOR, LAU, RED])) for q in np.arange(0, 1.5, .5) if rng.random() < .5]
    b.box((0, 0, h + .1), (w + .3, d + .3, .3), CON); b.cyl((2.5, 1, h), (2.5, 1, h + 2.0), .8, .8, 16, WHI); [b.box((-3 + i * 1.2, 1, h + .7), (.9, .4, .8), WHI, bev=.02) for i in range(3)]; Mb = rotz(math.pi); [window(b, rng, (x, y, f * 3 + 1.7), 1., 1., Mb, False, False) for f in range(3) for x in (-4, -1.4, 1.4, 4)]; return b, w + .4, d + 1.8, h + 2
def vending(k):
    b = Build(); bc = [RED, LAU, NOR][k]; b.box((0, 0, .98), (1.02, .72, 1.83), bc, bev=.03); b.box((0, -.365, 1.30), (.90, .02, .95), 20); r = np.random.default_rng(k)
    for j in range(3):
        for i in range(9): b.box((-.38 + i * .095, -.39, 1.04 + j * .29), (.06, .04, .19), [RED, NOR, 18, LWD, LAU, 19][r.integers(0, 6)], bev=.015); b.box((-.38 + i * .095, -.38, .915 + j * .29), (.05, .02, .025), RED if r.random() < .1 else ALU)
    b.box((0, -.37, .38), (.62, .03, .20), DRK); b.box((.36, -.37, .72), (.14, .03, .16), ALU); return b
def bicycle(b, M, mt):
    for y in (-.53, .53): a = np.linspace(0, 2 * np.pi, 25); b.tube(np.c_[a * 0, y + .33 * np.cos(a), .34 + .33 * np.sin(a)], .018, 5, DRK, M=M); [b.cyl((0, y, .34), (0, y + .32 * math.cos(t), .34 + .32 * math.sin(t)), .0025, .0025, 3, ALU, M=M) for t in np.arange(0, 6.28, .5236)]; b.tube(np.c_[a[:11] * 0, y + .37 * np.cos(a[:11]), .34 + .37 * np.sin(a[:11])], .024, 4, mt, M=M)
    P = dict(bb=(0, -.08, .30), st=(0, -.22, .78), hd=(0, .36, .82), hb=(0, .40, .68), r=(0, -.53, .34), f=(0, .53, .34)); [b.cyl(P[i], P[j], .018, .018, 6, mt, M=M) for i, j in (("bb", "st"), ("bb", "hb"), ("st", "r"), ("bb", "r"), ("hb", "f"), ("hd", "hb"), ("st", "bb"))]; b.box((0, -.25, .84), (.17, .27, .07), DRK, bev=.03, M=M); b.tube([(-.29, .22, 1.0), (-.2, .33, 1.02), (0, .35, .98), (.2, .33, 1.02), (.29, .22, 1.0)], .013, 5, ALU, M=M); b.cyl((0, .36, .8), (0, .35, .99), .014, .014, 5, ALU, M=M)
    for s in (0, 1): [b.box((0, .60, .72 + .055 * i), (.36 - .0 * i, .26, .012), ALU, M=M) for i in range(5)] if s else b.box((0, -.55, .70), (.13, .38, .02), ALU, M=M)
def stonelantern():
    b = Build(); f = lambda pr, n=6: b.grid(np.stack([np.array([r for r, z in pr])[:, None] * np.cos(np.linspace(0, 2 * np.pi, n + 1)), np.array([r for r, z in pr])[:, None] * np.sin(np.linspace(0, 2 * np.pi, n + 1)), np.repeat(np.array([z for r, z in pr])[:, None], n + 1, 1)], -1), STO, smooth=False, flip=True)
    f([(.40, 0), (.40, .16), (.30, .24), (.16, .30)]); f([(.15, .28), (.13, .75), (.17, .80), (.13, .85), (.15, 1.28)], 12); f([(.15, 1.26), (.36, 1.38), (.36, 1.48), (.0, 1.48)]); f([(.23, 1.48), (.23, 1.84)]); [b.box((.19 * math.cos(a), .19 * math.sin(a), 1.66), (.05, .17, .20), WIN, rz=a, rnd=.9) for a in np.arange(6) * math.pi / 3 + math.pi / 6]; f([(.20, 1.84), (.55, 1.86), (.52, 1.95), (.22, 2.14), (.08, 2.20)]); f([(.08, 2.2), (.13, 2.28), (.11, 2.38), (.0, 2.52)], 10); return b
def town_mats():
    import pagoda, rail
    fl = lambda n, c, r=.6, **k: flat("jp_" + n, c, r, **k); g = mat("jp_lantern"); r = g.attr("rnd"); g.out(g.adds(g.bsdf((.55, .05, .03), .7), g.shader("Emission", Color=(1., .16, .05, 1), Strength=g.night(1.1, 14.)))); lan = g.m; g = mat("jp_vendlight"); g.out(g.shader("Emission", Color=(.9, .96, 1., 1), Strength=g.night(1.6, 14.))); vl = g.m; g = mat("jp_stonework"); p = g.pos(); t = g.tex("concrete_wall_004", p, 1.7, box=True); n = g.noise(p, 1.3, 6, .62); c = g.mix(g.hsv(t["col"], .5, .5, .8), (.20, .20, .18), .4); c = g.mix(c, (.07, .09, .035), n.ss(.52, .68) * .7); sto = g.out(g.bsdf(c, .9, g.nmap(t["nor"], 1.2)))
    mats = [pagoda.m_plaster(), m_boards(), pagoda.m_tile(), m_siding(), rail.m_concrete(), fl("glass", (.02, .025, .03), .08), m_win(), fl("alu", (.34, .33, .32), .45, Metallic=.5), fl("lightwood", (.36, .22, .12), .7), fl("indigo", (.035, .055, .14), .85), m_sign(), fl("whitegoods", (.60, .60, .57), .5), fl("darkmetal", (.05, .048, .045), .5), lan, m_shop(), fl("cloth", (.68, .67, .63), .9), sto, fl("red", (.46, .045, .03), .6), fl("leafpot", (.05, .10, .03), .8), fl("green", (.05, .25, .14), .5), vl, glow("jp_streetlamp", (1., .80, .55), .3, 70.), glow("jp_lantern_white", (1., .72, .40), .5, 14.)]
    return mats
def build(C):
    rng = np.random.default_rng(8); M_, NR = C["MAIN"], C["NEAR"]; sys.modules.get("pagoda") or __import__("pagoda"); import pagoda, rail
    mats = town_mats(); sto = mats[STO]; lan = mats[LAN]; vl = mats[20]
    HS = bpy.data.collections.new("jp_src_house"); dims = []; kinds = ["machiya", "machiya", "plaster", "modern", "machiya", "plaster", "modern", "low", "low", "low", "modern", "plaster"]
    for i, k in enumerate(kinds + ["konbini", "flats"]):
        q = np.random.default_rng(100 + i); np.random.seed(i); b, w, d, h = konbini(q) if k == "konbini" else flats(q) if k == "flats" else house(q, k); o = b.out(f"jp_house_{i:02d}", mats, HS); dims.append((k, w, d, h, len(o.data.loops) - 2 * len(o.data.polygons)))
    print("[jp] house tris", [x[4] for x in dims]); hz = lambda x, y: float(L.fast(x, y))
    # ---- plots along the streets
    R_, used = [], []
    def corners(x, y, a, w, d): c, s = math.cos(a), math.sin(a); return np.array([(x + c * u - s * v, y + s * u + c * v) for u, v in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
    def sep(A, B):
        for P in (A, B):
            for i in range(2):
                e = P[i + 1] - P[i]; a, c = A @ e, B @ e
                if a.max() < c.min() or c.max() < a.min(): return True
        return False
    for si, S_ in enumerate(L.STREETS):
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S_, axis=0), axis=1))]; hw = 3.1 if si == 0 else 2.6
        for sg in (1, -1):
            s = 3. + 2 * (sg > 0)
            while s < arc[-1] - 5:
                c = np.array([np.interp(s, arc, S_[:, k]) for k in (0, 1)]); dv = np.array([np.interp(s + 2, arc, S_[:, k]) for k in (0, 1)]) - np.array([np.interp(s - 2, arc, S_[:, k]) for k in (0, 1)]); dv /= np.linalg.norm(dv); n = np.array([-dv[1], dv[0]]) * sg; a = math.atan2(-n[0], n[1]); done = False; order = list(rng.permutation(12)) + [13]
                if si == 0 and sg > 0 and 20 < c[0] < 27: order = [12] + order
                if rng.random() < .10: s += 7; continue
                if (si in (3, 4) and c[0] > 24) or (si == 5 and c[1] < 536): s += 4; continue                              # the high street, see fill_town.py
                for k in order[:7]:
                    _, w, d, h, _ = dims[k]; m = c + dv * w / 2 + n * (hw + d / 2 + rng.uniform(0, .7)); Q = corners(*m, a, w, d); gx = np.linspace(0, 1, 4); G_ = np.array([(1 - i) * ((1 - j) * Q[0] + j * Q[3]) + i * ((1 - j) * Q[1] + j * Q[2]) for i in gx for j in gx]); dc, cz = L.dcam(*G_.T); z = min(hz(*q) for q in Q); zmx = max(hz(*q) for q in Q)
                    if ((dc < 3.4) & (cz < z + h + 1.7)).any() or ((cz < z + h + .2) & (dc < 5.5)).any() or zmx - z > 2.4 or abs(L.steps_x(m[1]) - m[0]) < w / 2 + 2.6 and m[1] > 610 or L.fast(*G_.T, 't').min() < 10.5 + 0 * w or L.fast(*G_.T, 'l').min() < 5 or edge(*G_.T).min() < 6: continue
                    if any((L.fast(*G_.T, 'k') if j == 0 else polydist(G_[:, 0], G_[:, 1], T[::20] if j < 5 else T[::59])[0]).min() < 2.4 for j, T in enumerate(L.STREETS) if j != si) or any(not sep(Q, U) for U in used): continue
                    used.append(Q); R_.append((*m, z + .03, a, k)); s += w + rng.uniform(.4, 1.4); done = True; break
                if not done: s += 2.5
    R_ = np.array(R_); scatter("jp_houses", HS, R_[:, :3], R_[:, 3], 1., R_[:, 4].astype(int), M_); print("[jp] houses", len(R_), "on the lane", sum(1 for r in R_ if L.fast(r[0], r[1], 'k') < 13)); np.save(L.H + "/assets/houses.npy", np.concatenate([np.array(used).reshape(len(used), 8)], 1))
    # ---- streets: asphalt ribbon, kerb line, white edge lines
    g = mat("jp_asphalt"); p = g.pos(); t = g.tex("asphalt_02", p, 3.2); n = g.noise(p, .5, 6, .6); c = g.mix(g.hsv(t["col"], .5, .6, .75), (.14, .135, .125), n.ss(.45, .7) * .5); u = g.uv(); ln = (u.x.abs() - .86).abs().lt(.022); c = g.mix(c, (.62, .61, .58), ln * n.ss(.72, .5) * .8); pet = g.noise(p, 1.1, 5, .6).ss(.52, .66) * g.white(g.math("FLOOR", p.x * 28), ) .gt(.80) * g.white(g.math("FLOOR", p.y * 28)).gt(.55); c = g.mix(c, (.74, .52, .56), pet * .9); asp = g.out(g.bsdf(c, .8, g.nmap(t["nor"], .8))); b = Build()
    for si, S_ in enumerate(L.STREETS + [L.LANE[:62]]):
        d = np.gradient(S_, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); n = np.stack([-d[:, 1], d[:, 0]], 1); hw = 2.75 if si in (0, 6) else 2.2; w = np.linspace(-1, 1, 9); P = S_[:, None] + n[:, None] * (w * hw)[None, :, None]; z = L.height(P[..., 0], P[..., 1]); z = np.maximum(z, z[:, 4:5] - .05) + .055 + .004 * (si % 3) - .02 * w[None] ** 2; b.grid(np.concatenate([P, z[..., None]], -1), 0, np.stack(np.broadcast_arrays(w[None], np.arange(len(S_))[:, None]), -1), flip=True, smooth=True)
    b.out("jp_streets", [asp], M_)
    # ---- lane furniture
    S_ = L.LANE; arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S_, axis=0), axis=1))]
    def at(s): c = np.array([np.interp(s, arc, S_[:, k]) for k in (0, 1)]); e = np.array([np.interp(s + 1, arc, S_[:, k]) for k in (0, 1)]) - c; e /= max(np.linalg.norm(e), 1e-9); return c, e, np.array([-e[1], e[0]])
    b = Build(); s0 = float(arc[np.argmin(np.abs(S_[:, 0] - 6))]); PO = []; Vs = bpy.data.collections.new("jp_src_vend"); [vending(k).out(f"jp_vend_{k}", mats, Vs) for k in range(3)]; V = []
    for i, s in enumerate(np.arange(s0 + 4, arc[-1] - 6, 11.5)):                                               # lantern strings between posts
        c, e, n = at(s); z = hz(*c); [b.cyl((*(c + n * sg * 3.0), z - .2), (*(c + n * sg * 3.0), z + 4.6), .05, .045, 8, WOD) for sg in (-1, 1)]; t = np.linspace(-1, 1, 15); q = np.c_[c + n * (t * 3.0)[:, None], z + 4.5 - .45 * (1 - t ** 2)]; b.tube(q, .009, 4, DRK); [lantern(b, tuple(q[j] - [0, 0, .62]), 1.15, np.eye(4), (j + i) % 4 != 0) for j in range(1, 14, 2)]
    for s in np.arange(s0 + 26, arc[-1] - 2, 24.): c, e, n = at(s); PO.append(c - n * 3.35)
    pole = lambda b, x, y, z, a: (b.cyl((x, y, z - 1), (x, y, z + 9.2), .17, .11, 12, CON), [b.box((x, y, z + h), (1.7, .10, .10), 7, rz=a) for h in (8.7, 8.0)], [b.cyl((x + math.cos(a) * q, y + math.sin(a) * q, z + h), (x + math.cos(a) * q, y + math.sin(a) * q, z + h + .22), .05, .035, 8, WHI) for q in (-.75, 0, .75) for h in (8.75, 8.05)], b.cyl((x + math.cos(a) * .42, y + math.sin(a) * .42, z + 6.5), (x + math.cos(a) * .42, y + math.sin(a) * .42, z + 7.35), .24, .24, 14, ALU), b.box((x, y, z + 5.6), (.22, .30, .42), DRK, rz=a, bev=.03))
    sl = []
    lines = [PO] + [[np.array([x, y - 2.9 + .02 * (x - 90)]) for x in np.arange(8, 185, 27.)] for y in (578, 548, 518, 488)]
    for ln in lines:
        A = [];
        for i, c in enumerate(ln): e = ln[min(i + 1, len(ln) - 1)] - ln[max(i - 1, 0)]; a = math.atan2(e[1], e[0]) + math.pi / 2; z = hz(*c); pole(b, c[0], c[1], z, a); A.append((c, z, a)); sl.append((c[0] + math.cos(a) * 1.35, c[1] + math.sin(a) * 1.35)); b.cyl((c[0], c[1], z + 5.9), (*sl[-1], z + 6.25), .03, .025, 6, ALU); b.box((*sl[-1], z + 6.22), (.62, .26, .10), ALU, rz=a, bev=.02); b.box((*sl[-1], z + 6.15), (.52, .20, .05), 21, rz=a)
        for (c0, z0, a0), (c1, z1, a1) in zip(A, A[1:]):
            for h, q, sag, r_ in [(8.98, x, .55, .010) for x in (-.75, 0, .75)] + [(8.28, x, .6, .012) for x in (-.75, .75)] + [(6.0, .12, .75, .022), (5.7, -.12, .8, .028), (7.2, .2, .6, .016)]: t = np.linspace(0, 1, 12); o0, o1 = np.array([math.cos(a0), math.sin(a0)]) * q, np.array([math.cos(a1), math.sin(a1)]) * q; b.tube(np.c_[c0 + o0 + (c1 + o1 - c0 - o0) * t[:, None], z0 + h + (z1 - z0) * t - sag * 4 * t * (1 - t)], r_, 4, DRK)
        for c, z, a in A:                                                                                           # service drops to the nearest houses
            j = np.argsort(np.hypot(R_[:, 0] - c[0], R_[:, 1] - c[1]))[:4]
            for k in j: t = np.linspace(0, 1, 9); e = np.array([*R_[k, :2], R_[k, 2] + 5.2 if dims[int(R_[k, 4])][3] > 7 else R_[k, 2] + 2.9]); q = c + (e[:2] - c) * .72; b.tube(np.c_[c + (q - c) * t[:, None], z + 7.2 + (e[2] - z - 7.2) * t - .5 * 4 * t * (1 - t)], .010, 4, DRK)
    b.out("jp_streetgear", mats, M_); pools("jp_streetpools", M_, np.array(sl), 8.5, L.fast, (1., .72, .42), .55)
    for s in list(np.arange(s0 + 9, arc[-1] - 8, 17.)):
        c, e, n = at(s); sg = rng.choice([-1, 1]); a = math.atan2(-n[0] * sg, n[1] * sg); k = rng.integers(2, 4); [V.append((*(c + n * sg * 3.15 + e * 1.08 * i), hz(*c) + .06, a, rng.integers(0, 3))) for i in range(k)]
    V = np.array(V); scatter("jp_vending", Vs, V[:, :3], V[:, 3], 1., V[:, 4].astype(int), NR)
    b = Build(); bi = 0                                                                                             # bicycles
    for s in list(np.arange(s0 + 5, arc[-1] - 5, 12.5)):
        c, e, n = at(s); sg = rng.choice([-1, 1])
        for i in range(rng.integers(2, 7)): q = c + n * sg * 3.05 + e * (.62 * i - 4); a = math.atan2(-n[0], n[1]) + rng.normal(0, .12); Mx = rotz(a, (*q, hz(*q) + .06)); lean = np.eye(4); lean[0, 2] = .13; bicycle(b, Mx @ lean, rng.choice([RED, ALU, NOR, 19, DRK])); bi += 1
    b.out("jp_bicycles", mats, NR)
    # ---- stairs to the pagoda, with stone lanterns and a small torii
    b = Build(); y0 = float(np.interp(L.steps_x(620), S_[:, 0], S_[:, 1])) + 3.; ys = np.arange(y0, L.PAGODA[1] - 13.0, .36); xs = L.steps_x(ys); zs = np.maximum.accumulate(L.height(xs, ys)) + .10; q = np.round(zs / .155) * .155; [b.box((x, y, z - .42), (3.6, .40, 1.0), STO, bev=.03) for x, y, z in zip(xs, ys, q)]; [b.box((x + sg * 2.0, y, z - .25), (.34, .40, 1.05), STO) for x, y, z in zip(xs, ys, zs) for sg in (-1, 1)]
    for sg in (-1, 1): b.tube(np.c_[xs[::6] + sg * 1.55, ys[::6], zs[::6] + .95], .028, 6, RED); [b.cyl((xs[i] + sg * 1.55, ys[i], zs[i] - .1), (xs[i] + sg * 1.55, ys[i], zs[i] + .95), .022, .022, 6, RED) for i in range(0, len(ys), 12)]
    b.out("jp_stairs", mats, M_); SL = bpy.data.collections.new("jp_src_slantern"); stonelantern().out("jp_slantern", mats, SL); P = []
    for y in np.arange(y0 + 2, L.PAGODA[1] - 12, 6.): [P.append((L.steps_x(y) + sg * 2.75, y)) for sg in (-1, 1)]
    P += [(L.PAGODA[0] + sx * 9.6, L.PAGODA[1] + sy * 9.6) for sx in (-1, 1) for sy in (-1, 1)]; P = np.array(P); scatter("jp_slanterns", SL, np.c_[P, L.height(*P.T) - .03], rng.random(len(P)) * .3, rng.uniform(.95, 1.25, len(P)), None, M_)
    pagoda.torii(rotz(0., (L.steps_x(y0 + 1.), y0 + 1., hz(L.steps_x(y0), y0) + .2)), NR, .40); bpy.data.objects["jp_torii"].name = "jp_torii_small"
    # ---- people and parked cars
    H = lambda x, y: hz(x, y) + .075; W_ = [[tuple(at(s)[0] + at(s)[2] * o) for s in np.arange(s0 + a, s0 + a + ln, 4.)] for a, ln, o in ((0, 60, 1.6), (12, 70, -1.4), (30, 60, .9), (50, 60, -2.0), (5, 40, -.6), (64, 60, 1.9))]; W_ += [[(L.steps_x(y) + o, y) for y in np.arange(y0, L.PAGODA[1] - 13, 3.)] for o in (-.7, .8)]
    pp.walkers(W_[:6], kind="jp", seed=2, coll=NR, camera=HO, at_frame=240, ground=H, many=5); pp.walkers(W_[6:], kind="jp", seed=5, coll=NR, camera=HO, at_frame=240, ground=lambda x, y: float(np.interp(y, ys, q)) + .08, many=5)
    P, A = [], []
    for s in np.arange(s0 + 6, arc[-1] - 6, 6.5): c, e, n = at(s); sg = rng.choice([-1, 1]); q_ = c + n * sg * rng.uniform(1.6, 2.4); k = rng.integers(1, 4); [(P.append((*(q_ + rng.normal(0, .55, 2)), H(*q_))), A.append(math.degrees(math.atan2(n[0] * sg, n[1] * sg)) + rng.normal(0, 50))) for _ in range(k)]
    for _ in range(16): t = rng.random() * 6.28; r = rng.uniform(8.6, 11.); x, y = L.PAGODA[0] + r * math.cos(t), L.PAGODA[1] + r * math.sin(t); P.append((x, y, H(x, y))); A.append(math.degrees(math.atan2(-math.cos(t), -math.sin(t))) + rng.normal(0, 30))
    pp.crowd(P, A, kind="jp", seed=3, action={"stand": 3, "talk": 3, "phone": 2, "photo": 2}, coll=NR, camera=HO)
    F, A = [], []
    for c in L.CELLS:                                                                                               # farmers bend over the seedlings
        m = c["q"].mean(0); d, _ = L.dcam(*m[:, None]); 
        if c["rice"] > .3 and d[0] < 62 and rng.random() < .55: [(F.append((*(m + rng.normal(0, 5, 2)), c["z"] - .22)), A.append(rng.uniform(0, 360))) for _ in range(rng.integers(1, 4))]
    pp.crowd(F, A, kind="jp_farm", seed=4, action={"stoop": 4, "stand": 1}, coll=NR, camera=HO); print("[jp] farmers", len(F))
    F, A = [], []
    for sg in (-1, 1):                                                                                              # commuters on the platforms
        for _ in range(46): y = rng.uniform(456, 545); i = int(np.argmin(np.abs(L.TRACK[:, 1] - y))); t = L.TRACK[min(i + 1, 599)] - L.TRACK[i - 1]; t /= np.linalg.norm(t); n = np.array([t[1], -t[0]]); q_ = L.TRACK[i] + n * sg * rng.uniform(4.9, 7.2); F.append((*q_, L.RAIL_Z + 1.17)); A.append(math.degrees(math.atan2(-n[0] * sg, -n[1] * sg)) + rng.normal(0, 35))
    pp.crowd(F, A, kind="jp", seed=6, action={"stand": 4, "phone": 3, "talk": 1}, coll=M_, lod=2)
    vc = linkcol("shared/vehicles.blend", ["car_minivan", "car_van", "car_compact"]); src = group("jp_src_car", list(vc.values())); P = []
    for si in (1, 2, 3, 4):
        T = L.STREETS[si]; [P.append((T[i, 0], T[i, 1] + sg * 1.25, 0, -math.pi / 2 * sg, rng.integers(0, 3))) for i in range(4, 78, 7) for sg in (-1, 1) if rng.random() < .4]
    P = np.array(P); scatter("jp_cars", src, np.c_[P[:, :2], L.height(P[:, 0], P[:, 1]) + .06], P[:, 3], 1., P[:, 4].astype(int), M_)
