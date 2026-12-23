"""Five-storey pagoda, about 38 m, real bracket sets, rafters, ribbed tile roofs with lifted corners. Plus the great torii in the lake."""
from common import *
def m_wood(name, c0, c1, rough=.6, worn=(.20, .13, .09), k=.5):
    g = mat("jp_" + name); p = g.obj(); n = g.noise(p * (1., 1., .25), 3.2, 6, .62); f = g.noise(p, .9, 5, .6); c = g.mix(c0, c1, g.attr("rnd") * .6 + n * .4); c = g.mix(c, worn, (n * .55 + f * .55).ss(.58, .72) * k); return g.out(g.bsdf(c, g.map(n, .3, .7, rough * .8, rough * 1.15), g.bump(n, .012, .7)))
def m_tile(name="tile", base=((.050, .054, .060), (.100, .105, .112)), rough=.42):
    g = mat("jp_" + name); p = g.pos(); r = g.rand(); n = g.noise(p, .55, 6, .62); f = g.noise(p, 5., 5, .6); w = g.white(g.math("FLOOR", g.uv() * (1 / .28, 1 / .245, 0.))); c = g.mix(*base, w * .75 + f * .25); c = g.mix(c, (.045, .055, .028), (n * .8 + f * .25).ss(.60, .72) * .55); c = g.mix(c, (.19, .18, .165), (n + f * .2).ss(.42, .30) * .35); c = g.hsv(c, .5, 1., g.map(r, 0, 1, .75, 1.25)); return g.out(g.bsdf(c, g.map(f, .3, .7, rough * .8, rough * 1.35), g.bump(f, .008, .5)))
def m_plaster(name="plaster", a=(.72, .69, .63), b=(.52, .47, .40)):
    g = mat("jp_" + name); p = g.pos(); n = g.noise(p, .8, 6, .62); s = g.noise(p * (1., 1., .10), 2.2, 5, .6); c = g.mix(a, b, (n * .6 + s * .5).ss(.5, .75)); return g.out(g.bsdf(c, .85, g.bump(g.noise(p, 9., 4), .01, .6)))
def curved_side(b, e, bi, ze, rise, up, mt, sol, M, rib=.285, rows=13):
    """one roof side facing -y: e eave half span, bi half width at the top"""
    x = np.arange(-e, e + 1e-6, rib / 6); x = np.r_[x, e]; tm = np.clip((e - np.abs(x)) / (e - bi), 0, 1); s = np.linspace(0, 1, rows); T = tm[:, None] * s[None]; Lh = e * (1 - T) + bi * T; sx = np.abs(x)[:, None] / np.maximum(Lh, 1e-6); X = np.repeat(x[:, None], rows, 1); Y = -Lh; Z = ze + rise * (.62 * T + .38 * T ** 2.2) + up * np.clip(sx, 0, 1) ** 4.2 * (1 - T) ** 2; ph = (x / rib) % 1; prof = np.where(np.abs(ph - .5) < .24, .075 * np.sqrt(np.clip(1 - ((ph - .5) / .24) ** 2, 0, 1)), 0)
    Zt = Z + prof[:, None]; b.grid(np.stack([X, Y, Zt], -1), mt, np.stack([X, T * (e - bi) * 1.2], -1), M=M, flip=False)
    zf = Z[:, 0]; F = np.stack([np.stack([x, Y[:, 0], Zt[:, 0]], 1), np.stack([x, Y[:, 0] + .02, zf - .07], 1)], 1); b.grid(F, mt, M=M, smooth=False, flip=True)              # tile ends
    G = np.stack([np.stack([x, Y[:, 0] + .08, zf - .07], 1), np.stack([x, Y[:, 0] + .10, zf - .24], 1), np.stack([x, np.full(len(x), -(bi + .2)) * (np.abs(x) <= bi + .2) - np.abs(x) * (np.abs(x) > bi + .2), np.full(len(x), ze + .16)], 1)], 1); b.grid(G, sol, M=M, smooth=False, flip=True); return lambda q: ze + up * (abs(q) / e) ** 4.2
def pagoda(M0, coll):
    mats = [m_wood("vermilion", (.40, .062, .024), (.50, .095, .035)), m_tile(), m_plaster(), m_wood("green", (.045, .13, .075), (.06, .17, .10), .6), m_wood("darkwood", (.060, .036, .022), (.10, .062, .038), .7), flat("jp_ochre", (.60, .42, .13), .6), None, flat("jp_stone", (.30, .29, .27), .9)]
    g = mat("jp_bronze"); n = g.noise(g.obj(), 3., 6, .6); g.out(g.bsdf(g.mix((.30, .20, .09), (.09, .16, .12), n.ss(.42, .6)), .45, Metallic=.8)); mats[6] = g.m; b = Build(); RED, TIL, WHT, GRN, DRK, OCH, BRZ, STN = range(8)
    b.box((0, 0, .15), (12.2, 12.2, 2.3), STN, bev=.08, M=M0); b.box((0, 0, 1.36), (11.6, 11.6, .16), STN, bev=.05, M=M0)
    for k in range(4):                                                                               # steps on each side
        Mk = M0 @ rotz(k * math.pi / 2); [b.box((0, -6.25 - .3 * j, 1.18 - .22 * j), (3.2, .34, .24), STN, bev=.02, M=Mk) for j in range(6)]
    z = 1.44; BW = [3.25, 2.9, 2.6, 2.32, 2.05]; HW = [3.5, 2.15, 2.0, 1.88, 1.78]; EV = [7.0, 6.5, 6.05, 5.62, 5.25]; RS = [2.05, 1.95, 1.9, 1.85, 3.0]
    for i in range(5):
        w, h, e = BW[i], HW[i], EV[i]; nx = BW[i + 1] + .25 if i < 4 else .55; b.box((0, 0, z + h / 2), (2 * w - .24, 2 * w - .24, h + 1.6), WHT, M=M0)
        for k in range(4):
            Mk = M0 @ rotz(k * math.pi / 2); cols = [-w, -w * .36, w * .36, w]
            for c in cols[:-1]: b.cyl((c, -w, z - .1), (c, -w, z + h), .17, .16, 12, RED, M=Mk)
            for zz, hh, th in ((.12, .24, .14), (h * .72, .18, .12), (h - .12, .26, .16)): b.box((0, -w - .02, z + zz), (2 * w + .3, th + .22, hh), RED, bev=.015, M=Mk)
            dw = w * .72 - .22; b.box((0, -w - .01, z + h * .40), (dw, .14, h * .60), DRK, M=Mk); [b.box((s * dw / 4, -w - .09, z + h * .40), (dw / 2 - .05, .05, h * .57), RED, bev=.01, M=Mk) for s in (-1, 1)]; [b.box((s * dw / 4, -w - .125, z + h * f), (dw / 2 - .1, .03, .05), OCH, M=Mk) for s in (-1, 1) for f in (.2, .4, .6)]
            for s in (-1, 1): c = s * w * .68; ww = w * .64 - .40; b.box((c, -w - .0, z + h * .45), (ww, .12, h * .40), DRK, M=Mk); [b.box((c + q, -w - .07, z + h * .45), (.055, .055, h * .40), GRN, rz=.785, M=Mk) for q in np.arange(-ww / 2 + .06, ww / 2, .125)]
            # bracket sets, three steps out
            for c in cols + [0.]:
                small = c == 0.; steps = 1 if small else 3
                for j in range(steps): y = -w - .42 * (j + 1); zz = z + h + .18 + .30 * j; b.box((c, -w - .21 * (j + 1), zz), (.17, .42 * (j + 1) + .2, .17), RED, bev=.012, M=Mk); b.box((c, y, zz + .15), (1.15 - .12 * j, .16, .16), RED, bev=.012, M=Mk); [b.box((c + q, y, zz + .28), (.22, .22, .12), RED, bev=.02, M=Mk) for q in (-.45, 0, .45)]; b.box((c, y - .235, zz), (.12, .02, .12), OCH, M=Mk)
            for j in range(3): b.box((0, -w - .42 * (j + 1), z + h + .52 + .30 * j), (2 * w + .84 * (j + 1) + .2, .13, .15), RED, bev=.01, M=Mk)
            ze = z + h + 1.18; lift = curved_side(b, e, nx, ze, RS[i], .78, TIL, RED, Mk)
            for q in np.arange(-e + .22, e - .1, .27):                                                      # two tiers of rafters
                y1 = max(w + .3, abs(q) * 1.0); 
                if y1 > e - .35: continue
                zl = lift(q); b.box((q, -(y1 + e - .95) / 2, (ze + zl) / 2 - .24), (.095, max(e - .95 - y1, .1), .12), RED, M=Mk); b.box((q, -(e - .62), zl - .20), (.085, 1.05, .10), RED, M=Mk); b.box((q, -(e - .09), zl - .20), (.09, .02, .105), OCH, M=Mk)
            t = np.linspace(0, 1, 12); Lh = e * (1 - t) + nx * t; hz = ze + RS[i] * (.62 * t + .38 * t ** 2.2) + .78 * (1 - t) ** 2; hip = np.stack([Lh, -Lh, hz + .10], 1); b.tube(hip, .15, 8, TIL, M=Mk); b.tube(hip + [0, 0, .17], .085, 8, TIL, M=Mk); b.box(tuple(hip[0] + [0, 0, .12]), (.34, .34, .52), TIL, rz=.785, bev=.06, M=Mk); b.cyl((e - .1, -e + .1, hz[0] - .3), (e - .1, -e + .1, hz[0] - .62), .07, .11, 10, BRZ, M=Mk)    # hip ridge, demon tile, wind bell
            if i < 4:                                                                                   # balcony of the next storey
                zb = ze + RS[i] - .05; wb = BW[i + 1] + .62; b.box((0, -wb + .15, zb), (2 * wb, .7, .12), RED, M=Mk); [b.box((0, -wb - .1, zb + f), (2 * wb + .5, .07, .07), RED, M=Mk) for f in (.28, .52, .80)]; [b.box((q, -wb - .1, zb + .42), (.08, .08, .84), RED, M=Mk) for q in np.linspace(-wb, wb, 8)]
        z = z + h + 1.18 + RS[i] + .05
    def ring(pr, n=20): th = np.linspace(0, 2 * np.pi, n + 1); pr = np.array(pr, float); b.grid(np.stack([pr[:, None, 0] * np.cos(th), pr[:, None, 0] * np.sin(th), np.repeat(pr[:, None, 1], n + 1, 1)], -1).transpose(1, 0, 2), BRZ, M=M0, flip=True)
    zs = z - .25; b.box((0, 0, zs + .3), (1.35, 1.35, .75), BRZ, bev=.05, M=M0); ring([(.62, zs + .65), (.60, zs + .95), (.35, zs + 1.2), (.12, zs + 1.3)]); ring([(.12, zs + 1.3), (.52, zs + 1.5), (.55, zs + 1.6), (.12, zs + 1.62)]); b.cyl((0, 0, zs), (0, 0, zs + 10.6), .10, .05, 10, BRZ, M=M0)
    for j in range(9): r = .74 - .038 * j; q = zs + 2.2 + .62 * j; ring([(r, q), (r + .05, q + .07), (r, q + .14), (r - .07, q + .07), (r, q)]); [b.box((0, 0, q + .07), (2 * r, .05, .05), BRZ, rz=a, M=M0) for a in (0, 1.05, 2.09)]
    for a in range(4): t = np.linspace(0, 1, 12); f = np.sin(t * np.pi) ** .6 * (.62 + .1 * np.sin(t * 19)); b.grid(np.stack([np.stack([.05 + 0 * f, 0 * f, zs + 7.9 + 1.5 * t], 1), np.stack([.05 + f, 0 * f + .02, zs + 7.9 + 1.5 * t + .1], 1)], 0), BRZ, M=M0 @ rotz(a * math.pi / 2), smooth=False)
    ring([(0, zs + 9.75), (.17, zs + 9.92), (0, zs + 10.12)]); ring([(0, zs + 10.15), (.20, zs + 10.35), (.12, zs + 10.6), (0, zs + 10.85)]); o = b.out("jp_pagoda", mats, coll); print("pagoda top", round(zs + 10.85, 1), "tris", len(o.data.loops) - 2 * len(o.data.polygons)); return o
def torii(M, coll, s=1.):
    gm = bpy.data.materials.get; mats = [gm("jp_vermilion") or m_wood("vermilion", (.40, .062, .024), (.50, .095, .035)), gm("jp_tile") or m_tile(), gm("jp_darkwood") or m_wood("darkwood", (.060, .036, .022), (.10, .062, .038), .7), gm("jp_stone") or flat("jp_stone", (.30, .29, .27), .9)]; b = Build(); M = M @ np.diag([s, s, s, 1.])
    for sg in (-1, 1):
        t = np.linspace(0, 1, 14); b.tube(np.c_[sg * (5.45 - .30 * t), 0 * t, -3.5 + 16.4 * t], .72 - .20 * t + .10 * np.exp(-t * 9), 20, 0, M=M); b.tube(np.c_[sg * (5.6 - .28 * t), 0 * t, -3.5 + 5.3 * t], .80 + 0 * t, 20, 2, M=M)
        for sy in (-1, 1): b.tube(np.c_[sg * (5.35 - .05 * t), sy * (3.6 - .55 * t), -3.5 + 10.6 * t], .40 - .05 * t, 14, 0, M=M); b.box((sg * 5.3, sy * 3.05, 7.25), (1.25, 1.25, .18), 1, bev=.05, M=M); b.box((sg * 5.3, sy * 3.05, 7.42), (.8, .8, .2), 1, bev=.05, M=M)
        for zz in (2.3, 5.4): b.box((sg * 5.33, 0, zz), (.30, 8.0, .55), 0, bev=.03, M=M)
    b.box((0, 0, 9.7), (14.6, .42, .95), 0, bev=.04, M=M); [b.box((sg * 5.2, 0, 9.7), (.95, .62, 1.25), 0, bev=.03, M=M) for sg in (-1, 1)]; b.box((0, -.05, 10.95), (1.5, .24, 1.6), 0, bev=.04, M=M); b.box((0, -.19, 10.95), (1.15, .04, 1.25), 2, M=M); b.box((0, .19, 10.95), (1.15, .04, 1.25), 2, M=M)
    x = np.linspace(-1, 1, 41); L2 = 10.6; zc = 12.35 + 1.05 * np.abs(x) ** 2.4
    for hw, z0, z1, mt, ln in ((.48, -.55, .25, 0, .93), (.60, .25, .95, 0, 1.0), (1.0, .95, 1.12, 1, 1.05)):
        X = x * L2 * ln; P = np.stack([np.stack([X, 0 * X + y, zc + z], 1) for y, z in ((-hw * .85, z0), (-hw, z1), (0, z1 + (.38 if mt else 0)), (hw, z1), (hw * .85, z0), (-hw * .85, z0))], 1); b.grid(P, mt, M=M, smooth=False); [b.add(P[i, :5], quads=[[0, 1, 2, 3]], tris=[[0, 3, 4]], mat=mt, M=M) for i in (0, -1)]
    b.out("jp_torii", mats, coll)
def build(C):
    px, py = L.PAGODA; pagoda(rotz(math.radians(-8), (px, py, L.PAG_Z - .55)), C["MAIN"]); torii(rotz(math.radians(82), (201, 649.5, L.LAKE_Z)), C["MAIN"], .92)
