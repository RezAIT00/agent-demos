"""Mud-brick village with a minaret, on the inner bank."""
from common import *
from stagekit import glow
from plants import source
def m_mud(name, a, b, c):
    g = mat("eg_" + name); p = g.pos(); r = g.rand(); i = g.attr("rnd"); t = g.tex("clay_plaster", p, 2.6, box=True); n1, n2, n3 = g.noise(p, .35, 5, .6), g.noise(p, 2.4, 6, .65), g.noise(p, 14., 4, .6); col = g.mix(a, b, (n1 * .6 + i * .5).ss(.3, .7)); col = g.mix(col, g.hsv(t["col"], .5, .5, 1.7), .55, "MULTIPLY"); bare = (n2 * .7 + n1 * .5).ss(.62, .74); col = g.mix(col, c, bare)
    st = g.noise(p * (1., 1., .12), 1.6, 5, .6).ss(.52, .7); col = g.mix(col, g.hsv(col, .5, 1.05, .6), st * .5); return g.out(g.bsdf(col, .95, g.bump(n2 * .6 + n3 * .3 - bare * .5, .05, .9, g.nmap(t["nor"], 1.))))
def m_winglow():
    """dark window holes; every second one is lit at night"""
    g = mat("eg_winglow"); r = g.attr("rnd"); return g.out(g.adds(g.bsdf((.012, .010, .009), .9), g.shader("Emission", Color=g.mix((1., .50, .18), (1., .78, .48), g.white(g.xyz(r * 311., 0, 0))), Strength=r.gt(g.night(.90, .45)) * g.night(.35, 8.))))
def wall(b, p, q, z0, z1, mt, rng, th=.4, batter=.03):
    """lumpy wall panel from p to q (outside on the right hand side)"""
    p, q = np.array(p, float), np.array(q, float); d = q - p; L_ = np.linalg.norm(d); d /= L_; o = np.array([d[1], -d[0]]); nu, nv = max(4, int(L_ / .55)), max(4, int((z1 - z0) / .55)); u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij"); sd = rng.random() * 99; w = .10 * fbm(u * L_ / 1.6 + sd, v * (z1 - z0) / 1.3, 4, 3) * np.sin(u * np.pi) ** .3; top = .10 * fbm(u * L_ / 1.9 + sd, v * 0, 3, 5) * v; off = w + batter * (1 - v) * (z1 - z0); X = p[None, None] + d * (u * L_)[..., None] + o * off[..., None]; P = np.concatenate([X, (z0 + v * (z1 - z0) + top)[..., None]], -1); b.grid(P, mt, np.stack([u * L_, v * (z1 - z0)], -1), smooth=True); In = P[:, -1].copy(); I2 = In.copy(); I2[:, :2] -= o * th; I3 = I2.copy(); I3[:, 2] = z1 - .75; b.grid(np.stack([In, I2, I3], 1), mt, smooth=False)
def house(b, rng, x, y, w, d, h, a, z, mats):
    M = rotz(a, (x, y, 0)); c, s = math.cos(a), math.sin(a); W = lambda u, v: (x + c * u - s * v, y + s * u + c * v); mt = rng.integers(0, 3); C_ = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]; r = rng.random()
    for k in range(4): wall(b, W(*C_[k]), W(*C_[(k + 1) % 4]), z - .8, z + h, mt, rng)
    b.box((0, 0, z + h - .7), (w - .3, d - .3, .12), 3, M=M)                                                                               # roof
    for k in range(4):
        (u0, v0), (u1, v1) = C_[k], C_[(k + 1) % 4]; L_ = math.hypot(u1 - u0, v1 - v0); fl = int(h // 3.0); ang = math.atan2(v1 - v0, u1 - u0)
        for f in range(max(fl, 1)):
            for t in np.arange(1.3, L_ - 1.0, rng.uniform(2.2, 3.4)):
                door = f == 0 and rng.random() < .28; ww, hh = (1.05, 2.1) if door else (rng.choice([.6, .75, .9]), rng.choice([.8, 1.0, 1.2])); zc = z + (1.0 if door else 1.75) + f * 3.; tt = t / L_; cu, cv = u0 + (u1 - u0) * tt, v0 + (v1 - v0) * tt
                if rng.random() < .2 and not door: continue
                Mw = M @ rotz(ang, (cu, cv, 0)); bt = -.045 * (h - (zc - z)) * .7; b.box((0, bt - .02, zc), (ww + .16, .16, hh + .16), 4, M=Mw); b.box((0, bt - .09, zc), (ww, .06, hh), (5 if door else 15) if rng.random() < .55 or not door else 6, M=Mw, rnd=(abs(zc * 7.13 + tt * 91.7 + x * 3.1 + k) * 13.37) % 1)
                if not door and rng.random() < .6: [b.box((sg * (ww / 2 + ww * .25), bt - .13, zc), (ww * .5, .05, hh), 6 + int(r * 2.99), M=Mw) for sg in (-1, 1)]
                elif door: b.box((0, bt - .13, zc - .02), (ww * .92, .05, hh * .96), 6 + int(rng.random() * 2.99), M=Mw)
    top = z + h - .62
    for _ in range(rng.integers(1, 5)):
        u, v = rng.uniform(-w * .38, w * .38), rng.uniform(-d * .38, d * .38); k = rng.random()
        if k < .34:                                                                                              # satellite dish, aimed south
            th = np.linspace(0, 2 * np.pi, 17); rr = np.linspace(0, .48, 6); P = np.stack([rr[:, None] * np.cos(th), rr[:, None] * np.sin(th), np.repeat(.9 * rr[:, None] ** 2, 17, 1)], -1); el, az = .75, 2.6 - a; R1 = np.array([[1, 0, 0], [0, math.cos(el), -math.sin(el)], [0, math.sin(el), math.cos(el)]]); R2 = rotz(az)[:3, :3]; Mx = np.eye(4); Mx[:3, :3] = R2 @ R1; Mx[:3, 3] = (u, v, top + .95); b.grid(P, 9, M=M @ Mx); b.cyl((u, v, top), (u, v, top + .95), .03, .03, 6, 5, M=M)
        elif k < .6: [b.box((u + rng.normal(0, .5), v + rng.normal(0, .5), top + .14), (.9, .45, .32), 10, rng.random() * 3, bev=.06, M=M) for _ in range(4)]      # straw bales
        elif k < .8: b.cyl((u, v, top), (u, v, top + 1.1), .42, .42, 14, 9, M=M)
        else: [b.box((u, v + i * .55, top + 1.5 - .3), (.03, .48, .75), 11 + rng.integers(0, 3), M=M) for i in range(3)]; b.cyl((u, v - .5, top + 1.6), (u, v + 1.7, top + 1.6), .012, .012, 4, 5, M=M); [b.cyl((u, v + i, top), (u, v + i, top + 1.65), .03, .03, 5, 5, M=M) for i in (-.5, 1.7)]
def minaret(b, x, y, z):
    M = rotz(.12, (x, y, z)); b.box((0, 0, 4.2), (4.2, 4.2, 9.4), 12, bev=.10, M=M); b.box((0, 0, 9.05), (4.7, 4.7, .35), 12, bev=.08, M=M)
    for k in range(4): a = k * math.pi / 2; Mk = M @ rotz(a); b.box((0, -2.12, 5.2), (1.0, .10, 2.4), 15, M=Mk, rnd=.95); b.box((0, -2.15, 6.55), (1.3, .12, .2), 13, M=Mk); [b.box((i * 1.45, -2.12, 5.2), (.55, .06, 5.0), 13, M=Mk) for i in (-1, 1)]
    def ring(pr, n, mt=12, smooth=True): th = np.linspace(0, 2 * np.pi, n + 1); pr = np.array(pr, float); b.grid(np.stack([pr[:, None, 0] * np.cos(th), pr[:, None, 0] * np.sin(th), np.repeat(pr[:, None, 1], n + 1, 1)], -1).transpose(1, 0, 2), mt, M=M, flip=True, smooth=smooth)
    ring([(1.95, 9.2), (1.8, 15.6), (1.9, 15.8), (2.5, 16.5), (2.62, 16.6), (2.62, 16.85), (0, 16.85)], 8, 12, False); [b.cyl((2.5 * math.cos(t), 2.5 * math.sin(t), 16.8), (2.5 * math.cos(t), 2.5 * math.sin(t), 17.75), .06, .06, 6, 13, M=M) for t in np.arange(0, 6.28, .3)]; ring([(2.45, 17.7), (2.56, 17.7), (2.56, 17.85), (2.45, 17.85)], 24)
    ring([(1.25, 16.8), (1.18, 21.8), (1.25, 22.), (1.65, 22.5), (1.7, 22.7), (0, 22.7)], 24); [b.cyl((1.05 * math.cos(t), 1.05 * math.sin(t), 22.7), (1.05 * math.cos(t), 1.05 * math.sin(t), 24.9), .10, .09, 8, 12, M=M) for t in np.arange(0, 6.28, .785)]
    ring([(2.66, 16.9), (2.76, 16.9), (2.76, 17.05), (2.66, 17.05), (2.66, 16.9)], 24, 16); ring([(1.72, 22.55), (1.80, 22.55), (1.80, 22.7), (1.72, 22.7), (1.72, 22.55)], 24, 16); b.cyl((0, 0, 22.8), (0, 0, 24.7), .42, .42, 12, 16, M=M)
    ring([(1.4, 24.9), (1.4, 25.2), (1.0, 25.3), (1.22, 26.1), (1.18, 26.9), (.7, 27.9), (.22, 28.7), (.10, 29.2), (0, 29.3)], 24, 13); b.cyl((0, 0, 29.2), (0, 0, 31.), .035, .02, 6, 14, M=M)
    D = rotz(.12, (x + 9.5, y + 3.5, z)); b.box((0, 0, 2.6), (13, 11, 6.6), 12, bev=.12, M=D); [b.box((i, s * 5.45, 6.2), (.7, .25, .8), 12, bev=.05, M=D) for i in np.arange(-6, 6.1, 1.25) for s in (-1, 1)]; th = np.linspace(0, 2 * np.pi, 33); pr = np.array([(3.6, 5.9), (3.6, 7.6), (3.75, 7.7), (3.8, 8.6), (3.5, 10.1), (2.7, 11.6), (1.5, 12.7), (.4, 13.3), (0, 13.5)]); b.grid(np.stack([pr[:, None, 0] * np.cos(th), pr[:, None, 0] * np.sin(th), np.repeat(pr[:, None, 1], 33, 1)], -1).transpose(1, 0, 2), 13, M=D, flip=True); b.cyl((0, 0, 13.4), (0, 0, 14.8), .04, .02, 6, 14, M=D); [b.box((i, -5.52, 3.), (1.1, .12, 2.6), 15, M=D, rnd=.93) for i in (-4.4, -2.2, 0, 2.2, 4.4)]
def build(C):
    rng = np.random.default_rng(17); vx, vy, vr, vs = L.VILLAGE
    mats = [m_mud("mud_a", (.38, .27, .165), (.46, .335, .21), (.25, .165, .095)), m_mud("mud_b", (.45, .34, .22), (.54, .43, .30), (.30, .20, .12)), m_mud("mud_c", (.33, .22, .13), (.41, .29, .18), (.22, .14, .08)), m_mud("roof", (.30, .215, .135), (.38, .28, .18), (.24, .17, .10)), m_mud("frame", (.42, .32, .21), (.5, .4, .27), (.3, .2, .12)),
            flat("eg_dark", (.012, .010, .009), .9), flat("eg_shut_blue", (.055, .16, .25), .7), flat("eg_shut_green", (.06, .16, .10), .7), flat("eg_shut_wood", (.17, .10, .055), .75), flat("eg_dish", (.55, .54, .51), .5), flat("eg_straw", (.42, .31, .13), .95), flat("eg_cloth_red", (.38, .05, .04), .9), m_mud("lime", (.60, .53, .42), (.68, .61, .50), (.42, .33, .22)), m_mud("limewhite", (.70, .66, .57), (.76, .72, .63), (.5, .42, .31)), flat("eg_brass", (.55, .36, .12), .35, Metallic=1.), m_winglow(), glow("eg_neon", (.10, 1., .35), .25, 16.)]
    b = Build(); P = []
    for _ in range(2600):
        a, r = rng.random() * 6.283, rng.random() ** .5; x, y = vx + math.cos(a) * r * vr * .97, vy + math.sin(a) * r * vs * .97; w, d = rng.uniform(6, 12.5), rng.uniform(5.5, 10); R_ = math.hypot(w, d) / 2 * .93
        if math.hypot(x - 40, y - 512) < 15.5 or abs((y - vy) - .12 * (x - vx) - 3) < R_ * .75 + 1.6 or abs((x - vx) + .2 * (y - vy) + 14) < R_ * .75 + 1.6: continue
        if all(math.hypot(x - p[0], y - p[1]) > (R_ + p[2]) * .86 for p in P): P.append((x, y, R_, w, d))
        if len(P) > 58: break
    for x, y, _, w, d in P: house(b, rng, x, y, w, d, rng.choice([3.4, 3.8, 6.2, 6.8, 9.2], p=[.28, .24, .24, .16, .08]), .12 + rng.normal(0, .07), float(L.height(np.array([x]), np.array([y]))[0]), mats)
    minaret(b, 34, 508, 3.2); o = b.out("eg_village", mats, C["MAIN"]); print("houses", len(P), "tris", len(o.data.loops) - 2 * len(o.data.polygons))
