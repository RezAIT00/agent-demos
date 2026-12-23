"""The opened tomb in the entry face: painted walls, sarcophagus, gold in lamplight."""
from common import *
# room frame: a = along the face (r), d = depth into the wedge, z. Entry face normal points to -out
S_, C_ = math.sin(HALF), math.cos(HALF); R0, R1, Z0_, Z1_ = L.TOMB; W, D = R1 - R0, 13.
def P3(a, d, z): a, d, z = np.broadcast_arrays(np.asarray(a, float), np.asarray(d, float), np.asarray(z, float)); return np.stack([-a * S_ + d * C_, a * C_ + d * S_, z], -1)
M4 = np.array([[-S_, C_, 0, -R0 * S_], [C_, S_, 0, R0 * C_], [0, 0, 1, Z0_], [0, 0, 0, 1.]])       # local (a - R0, d, z - Z0) -> wedge; mirrored axes
def wallmat(name, tex):
    g = mat("eg_" + name); n = g.noise(g.pos(), 3.1, 6, .6); return g.out(g.bsdf(g.img(f"countries/eg/assets/{tex}.jpg", g.uv()), .82, g.bump(n, .03, .6), Specular_IOR_Level=.25))
def gold(name, dark=.0):
    g = mat("eg_" + name); n = g.noise(g.obj(), 9, 6, .6); return g.out(g.bsdf(g.mix((.86, .54, .16), (.55, .27, .06), n.ss(.4, .7)), g.map(n, .3, .7, .16, .42), g.bump(n, .006, .5), Metallic=1.))
def lathe(prof, n=28): th = np.linspace(0, 2 * np.pi, n + 1); pr = np.asarray(prof, float); return np.stack([pr[:, None, 0] * np.cos(th), pr[:, None, 0] * np.sin(th), np.repeat(pr[:, None, 1], n + 1, 1)], -1)
def build(C):
    cut = C["CUT"]; H = Z1_ - Z0_; stone = mat("eg_tomb_stone"); g = stone; p = g.pos(); t = g.tex("worn_rock_natural_01", p, 2.2, box=True); g.out(g.bsdf(g.mix(t["col"], (.58, .45, .30), .6), .9, g.bump(g.noise(p, 2., 6, .6), .06, .7, g.nmap(t["nor"], 1.)))); stone = g.m
    fl = mat("eg_tomb_floor"); g = fl; p = g.pos(); t = g.tex("sandstone_cracks", p, 2.6); sd = g.tex("sand_01", p, 1.7); n = g.noise(p, .6, 5, .6); g.out(g.bsdf(g.mix(g.mix(t["col"], (.45, .33, .2), .4), g.mix(sd["col"], (.55, .39, .22), .5), n.ss(.45, .6)), .9, g.nmap(t["nor"], .9))); fl = g.m
    mats = [stone, fl, wallmat("wall_back", "tomb_back"), wallmat("wall_left", "tomb_left"), wallmat("wall_right", "tomb_right"), None]
    g = mat("eg_ceiling"); g.out(g.bsdf(g.img("countries/eg/assets/tomb_ceiling.jpg", g.uv()), .85)); mats[5] = g.m
    b = Build(); sg = 24
    def quad(p00, p10, p11, p01, mt, uv=((0, 0), (1, 0), (1, 1), (0, 1)), n=sg, bumpy=.03):
        s, t = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing="ij"); A = [np.array(q, float) for q in (p00, p10, p11, p01)]; X = A[0] * ((1 - s) * (1 - t))[..., None] + A[1] * (s * (1 - t))[..., None] + A[2] * (s * t)[..., None] + A[3] * ((1 - s) * t)[..., None]; U = np.stack([uv[0][0] + (uv[1][0] - uv[0][0]) * s, uv[0][1] + (uv[3][1] - uv[0][1]) * t], -1)
        nr = np.cross(A[1] - A[0], A[3] - A[0]); nr /= np.linalg.norm(nr); X = X + nr * (bumpy * fbm(s * 9, t * 6, 4, 3) * np.sin(s * np.pi) ** .2 * np.sin(t * np.pi) ** .2)[..., None]; b.grid(X, mt, U)
    a0, a1, z0, z1 = R0 - .5, R1 + .5, Z0_, Z1_ + .55; f = 1.3; q = lambda a, d, z: tuple(P3(a, d, z))
    quad(q(a1, D, z0), q(a0, D, z0), q(a0, D, z1), q(a1, D, z1), 2, ((1, 0), (0, 0), (0, 1), (1, 1)))        # back wall: seen from outside, r grows to the right of the viewer or left, uv follows the viewer
    quad(q(a0, D, z0), q(a0, f, z0), q(a0, f, z1), q(a0, D, z1), 3); quad(q(a1, f, z0), q(a1, D, z0), q(a1, D, z1), q(a1, f, z1), 4); quad(q(a0, f, z1), q(a1, f, z1), q(a1, D, z1), q(a0, D, z1), 5, ((0, 0), (W / 2.6, 0), (W / 2.6, D / 2.6), (0, D / 2.6)), 40, .10); quad(q(a0, f - .5, z0), q(a1, f - .5, z0), q(a1, D, z0), q(a0, D, z0), 1, n=60, bumpy=.10)
    # two painted pillars left standing, a stepped lintel lip
    for a in (R0 + 5.1, R1 - 5.1): 
        v = P3(*[np.array(x) for x in zip(*[(a + i * .52, 5.2 + j * .52, z) for z in (z0, z1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])]); 
        for k in range(4): i, j = k, (k + 1) % 4; b.add([v[i], v[j], v[j + 4], v[i + 4]], quads=[[0, 1, 2, 3]], mat=2, uv=[(.012, .05), (.058, .05), (.058, .86), (.012, .86)])
    b.out("eg_tomb_room", mats, cut)
    # ---- burial goods, local frame in metres (x along face, y into the rock, z up)
    granite = mat("eg_granite"); g = granite; n = g.voro(g.obj(), 34.); m_ = g.noise(g.obj(), 60, 3); granite = g.out(g.bsdf(g.mix(g.mix((.115, .040, .028), (.20, .085, .06), n.ln(0, .9)), (.045, .04, .04), m_.ss(.56, .62)), .38, None)); G1, G2 = gold("gold"), gold("gold_old"); lap = flat("eg_lapis", (.018, .055, .20), .35); wood = flat("eg_blackwood", (.035, .022, .015), .4); alab = flat("eg_alabaster", (.68, .56, .40), .3, Subsurface_Weight=.2); clay = flat("eg_clay", (.36, .16, .075), .8); linen = flat("eg_linen", (.55, .47, .35), .9)
    MS = [granite, G1, lap, wood, alab, clay, linen, G2]; o = Build(); cx, cy = W / 2, 6.6
    o.box((cx, cy, .22), (4.3, 2.4, .44), 0, bev=.05, M=M4); o.box((cx, cy, .44 + .62), (3.5, 1.65, 1.24), 0, bev=.07, M=M4)       # plinth and box
    lid = np.eye(4); lid[:3, 3] = (cx + .5, cy + 1.45, .85); tl = math.radians(38); lid[:3, :3] = np.array([[1, 0, 0], [0, math.cos(tl), math.sin(tl)], [0, -math.sin(tl), math.cos(tl)]]); o.box((0, 0, 0), (3.6, 1.75, .30), 0, bev=.09, M=M4 @ lid)      # lid leaning behind
    # anthropoid gold coffin lying in the open box, raised so that it shows
    t = np.linspace(0, 1, 60); hw = np.interp(t, [0, .015, .05, .12, .175, .215, .30, .45, .70, .87, .90, .96, 1], [.05, .19, .27, .285, .235, .36, .46, .43, .315, .25, .27, .30, .10]); hh = np.interp(t, [0, .015, .05, .12, .175, .23, .35, .6, .85, .91, .96, 1], [.05, .20, .30, .33, .25, .33, .37, .31, .25, .38, .42, .1]); th = np.linspace(0, np.pi, 33)
    X = np.repeat((t * 2.55 - 1.27)[:, None], 33, 1); Y = hw[:, None] * np.sign(np.cos(th)) * np.abs(np.cos(th)) ** .85; Z = hh[:, None] * np.sin(th) ** .85; fc = np.exp(-((t[:, None] - .095) / .045) ** 2) * np.exp(-(np.cos(th) / .45) ** 2); Z = Z + .05 * fc + .035 * np.exp(-((t[:, None] - .10) / .012) ** 2) * np.exp(-(np.cos(th) / .13) ** 2)
    arms = np.exp(-((t[:, None] - .30 - .05 * np.abs(np.cos(th)) * 1.5) / .02) ** 2) * .035; Z = Z + arms; TT = np.repeat(t[:, None], 33, 1); idx = np.zeros((59, 32), int) + 1; band = (np.floor(TT[:-1, :-1] * 46) % 4 == 0) & (TT[:-1, :-1] > .22) & (TT[:-1, :-1] < .88); stripe = (np.floor(TT[:-1, :-1] * 120) % 2 == 0) & (TT[:-1, :-1] < .17) & (np.abs(np.cos(th[:-1]))[None] > .62); idx[band | stripe] = 2
    o.add(np.stack([X + cx, Y + cy, Z + 1.62], -1).reshape(-1, 3), quads=(lambda i: np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4))(np.arange(60 * 33).reshape(60, 33)), mat=idx.ravel(), smooth=True, M=M4); o.box((cx, cy, 1.55), (2.7, 1.0, .16), 7, bev=.04, M=M4)
    up = np.eye(4); k = 1.32; up[:3, :3] = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]) @ np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1]]) * k; up[:3, 3] = (cx, cy + 2.7, .3 + 1.27 * k); o.add(np.stack([X, -Y, Z], -1).reshape(-1, 3), quads=(lambda i: np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4))(np.arange(60 * 33).reshape(60, 33)), mat=idx.ravel(), smooth=True, M=M4 @ up); o.box((cx, cy + 3.0, .16), (1.7, 1.3, .32), 0, bev=.04, M=M4)
    rng = np.random.default_rng(2); jar = [(0, 0), (.13, .0), (.20, .10), (.225, .28), (.19, .46), (.10, .56), (.085, .62), (.125, .66), (.12, .68), (0, .68)]; tall = [(0, 0), (.06, 0), (.17, .22), (.22, .55), (.19, .84), (.09, .96), (.08, 1.08), (.12, 1.12), (0, 1.12)]
    def put(prof, x, y, s, mt, z=0.): Mx = np.eye(4); Mx[:3, :3] *= s; Mx[:3, 3] = (x, y, z); o.grid(lathe(prof).transpose(1, 0, 2), mt, M=M4 @ Mx, flip=True)
    for k in range(15): put(tall, 1.1 + .52 * (k % 5) + rng.normal(0, .05), 8.6 + .55 * (k // 5) + rng.normal(0, .05), rng.uniform(.85, 1.15), 5)
    for k in range(9): put(jar, W - 1.2 - .5 * (k % 3), 3.0 + .55 * (k // 3), rng.uniform(.8, 1.2), 4)
    for k in range(4): put(jar, cx - 1.05 + .7 * k, cy - 2.0, .95, 4); put([(0, 0), (.10, 0), (.12, .10), (.07, .2), (.05, .26), (0, .28)], cx - 1.05 + .7 * k, cy - 2.0, .95, 1, .64)     # canopic jars
    for sx in (-1, 1):                                                                                        # two guardian figures in black and gold
        x, y = cx + sx * 3.2, cy - .6; o.box((x, y, .12), (.6, 1.0, .24), 1, bev=.02, M=M4); 
        for l in (-.1, .1): o.cyl((x + l, y + l * 1.6, .24), (x + l * .8, y, 1.05), .075, .105, 12, 3, M=M4)
        o.cyl((x, y, .85), (x, y, 1.12), .22, .19, 16, 1, M=M4); o.grid(lathe([(0, 1.0), (.17, 1.02), (.15, 1.2), (.20, 1.45), (.235, 1.58), (.12, 1.68), (.065, 1.74), (.07, 1.8), (0, 1.8)]).transpose(1, 0, 2) + [x, y, 0], 3, M=M4, flip=True); o.grid(lathe([(0, 1.70), (.10, 1.74), (.125, 1.86), (.10, 1.98), (0, 2.03)]).transpose(1, 0, 2) + [x, y, 0], 3, M=M4, flip=True); o.grid(lathe([(.20, 1.66), (.17, 1.80), (.145, 1.95), (.11, 2.04), (0, 2.07)]).transpose(1, 0, 2) + [x, y + .035, 0], 1, M=M4, flip=True)
        o.cyl((x - sx * .30, y - .32, .24), (x - sx * .30, y - .32, 2.0), .018, .018, 8, 1, M=M4); o.cyl((x + .2 * sx * -1, y, 1.55), (x - sx * .30, y - .32, 1.30), .05, .04, 10, 3, M=M4); o.cyl((x + .2 * sx, y, 1.55), (x + .24 * sx, y - .05, 1.0), .05, .04, 10, 3, M=M4)
    # chests, throne, chariot wheels, heaps of gold
    for x, y, s in ((2.0, 5.2, 1.), (W - 2.4, 9.2, 1.2), (3.3, 10.6, .9), (W - 4.4, 10.9, 1.)): o.box((x, y, .36 * s), (1.15 * s, .62 * s, .52 * s), 1, bev=.03, M=M4); o.box((x, y, .66 * s), (1.2 * s, .68 * s, .10 * s), 2, bev=.03, M=M4); [o.box((x + i * .5 * s, y + j * .25 * s, .06), (.07, .07, .14), 3, M=M4) for i in (-1, 1) for j in (-1, 1)]
    for x in (W - 3.0, W - 4.3):
        a = np.linspace(0, 2 * np.pi, 41); y0 = 11.6; ring = np.stack([x + .62 * np.cos(a), np.full(41, y0), .66 + .62 * np.sin(a)], 1); o.tube(ring, .035, 8, 1, M=M4); [o.cyl((x, y0, .66), (x + .6 * math.cos(k * np.pi / 3), y0, .66 + .6 * math.sin(k * np.pi / 3)), .018, .018, 6, 1, M=M4) for k in range(6)]
    for hx, hy, hr, hn in ((cx - 2.6, 3.6, .9, 420), (cx + 2.9, 3.2, .75, 340), (5., 9.6, .8, 300), (cx + .3, 3.4, .5, 160)):
        r = hr * rng.random(hn) ** .6; a = rng.random(hn) * 6.28; h = .42 * hr * (1 - (r / hr) ** 1.3) * rng.random(hn) ** .3
        for x, y, z in zip(hx + r * np.cos(a), hy + r * np.sin(a), h):
            u_ = rng.normal(size=3); u_ /= np.linalg.norm(u_); R_ = rng.uniform(.022, .055); o.cyl(np.array([x, y, z + .02]) - u_ * .006, np.array([x, y, z + .02]) + u_ * .006, R_, R_, 8, 1 if rng.random() < .93 else 2, M=M4, smooth=False)
        put([(0, 0), (.16, 0), (.05, .06), (.04, .3), (.2, .46), (.22, .5), (0, .47)], hx + .2, hy + .1, 1., 1, .2)
    o.out("eg_tomb_goods", MS, cut)
    # oil lamps: small bowls with a flame and a warm light each
    fm = mat("eg_flame"); g = fm; g.out(g.shader("Emission", Color=(1., .42, .10, 1), Strength=60.)); fm = g.m; lamp = Build(); wrld = lambda x, y, z: (M4 @ np.array([x, y, z, 1.]))[:3]
    for k, (x, y, e) in enumerate(((cx - 2.9, 4.9, 1.), (cx + 2.9, 4.9, 1.), (1.6, 11.6, .9), (W - 1.6, 11.7, .9), (cx, 11.9, 1.1), (2.2, 2.4, .55), (W - 2.2, 2.2, .55))):
        lamp.cyl((x, y, 0), (x, y, 1.15), .03, .02, 8, 0, M=M4); lamp.grid(lathe([(.02, 1.15), (.15, 1.22), (.17, 1.28), (.13, 1.24), (0, 1.22)], 16).transpose(1, 0, 2) + [x, y, 0], 0, M=M4, flip=True); lamp.grid(lathe([(0, 1.24), (.035, 1.28), (.045, 1.33), (.02, 1.42), (0, 1.50)], 10).transpose(1, 0, 2) + [x, y, 0], 1, M=M4, flip=True)
        li = bpy.data.lights.new(f"eg_lamp{k}", "POINT"); li.energy = 620 * e; li.color = (1., .60, .27); li.shadow_soft_size = .12; ob = bpy.data.objects.new(f"eg_lamp{k}", li); ob.location = wrld(x, y, 1.75); cut.objects.link(ob); d = li.driver_add("energy").driver; d.type = "SCRIPTED"; d.expression = f"{620 * e:.0f}*(1+.10*sin(frame*{.61 + .07 * k:.3f}+{k})+.06*sin(frame*{1.37 + .05 * k:.3f}+{2 * k}))"
    lamp.out("eg_tomb_lamps", [G1, fm], cut)
