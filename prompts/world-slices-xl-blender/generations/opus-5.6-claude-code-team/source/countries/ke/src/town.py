"""market town: shop rows with painted fronts, kiosks, market, fuel station, church, mosque, school with pitch, poles with wires. assets/town.blend
collections ke_shops_a..f (30 m row, front line y=0 facing +Y, buildings behind), ke_yards_a..d (tin houses and yards 26 x 22 m), ke_market, ke_fuel, ke_church, ke_mosque, ke_school, ke_pole"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; import mats as MT
WALL = [(.62, .56, .44), (.055, .22, .10), (.50, .10, .05), (.64, .44, .10), (.10, .24, .46), (.60, .58, .54), (.52, .25, .20), (.18, .38, .40)]
NM = [f"w{i}" for i in range(8)] + ["tin", "tinr", "dark", "glass", "wood", "conc", "sign", "sign2", "cloth", "cloth2", "goods", "tank", "steel", "white", "lamp", "dirt", "chalk", "plaster", "tile", "brick", "leaf", "leaf2", "clay", "ember", "brass"]; I = {k: i for i, k in enumerate(NM)}
def mats():
    def wall(name, c, bare=.70, dirt=(.30, .15, .085)):
        n = mat(name); p = n.pos(); x_, y_, z = n.sep(p); a, b, f = n.noise(p, .8, 6, .65), n.noise(n.scale(p, (2.6, 2.6, .22)), 1, 5, .68), n.noise(p, 7, 5, .7); big = n.noise(p, .19, 4, .6); q = n.hsv(c, .5, n.remap(big, .35, .65, .72, 1.05), n.remap(big, .3, .7, .80, 1.16)); q = n.mix(n.mul(n.ss(b, .50, .68), .62), q, (.13, .105, .085)); q = n.mix(n.mul(n.ss(n.add(a, n.mul(n.sub(f, .5), .3)), .57, .63), .55), q, n.hsv(c, .5, .45, 1.35))
        br = n.new("ShaderNodeTexBrick"); [n.set(br.inputs[k], v) for k, v in (("Color1", (.27, .20, .15)), ("Color2", (.36, .29, .23)), ("Mortar", (.18, .16, .14)), ("Scale", 1.0), ("Brick Width", .42), ("Row Height", .21), ("Mortar Size", .015))]; n.set(br.inputs["Vector"], n.comb(n.add(x_, y_), z, 0)); hole = n.ss(n.add(n.noise(p, .55, 6, .72), n.mul(n.ss(z, 7.2, 4.6), .07)), bare, bare+.012); q = n.mix(hole, q, br.outputs[0])
        q = n.mix(n.mul(n.ss(n.add(z, n.mul(n.sub(a, .5), 1.5)), 6.0, 4.75), .85), q, dirt); q = n.hsv(q, .5, 1, n.remap(f, .3, .7, .86, 1.12)); return n.out(n.bsdf(q, .88, normal=n.bump(n.sub(n.add(n.mul(a, .6), n.mul(f, .4)), n.mul(hole, 1.2)), .025)))
    for i, c in enumerate(WALL): wall(f"ke_tw_w{i}", c)
    wall("ke_tw_plaster", (.74, .71, .64), .74); n = mat("ke_tw_brick"); p = n.pos(); n.out(n.bsdf(n.mix(n.noise(p, 1.6, 6, .7), (.20, .14, .10), (.40, .32, .25)), .95, normal=n.bump(n.noise(p, 9, 4), .02)))
    n = mat("ke_tw_tile"); p = n.pos(); v = n.vor(n.scale(p, (1, 1, 1.4)), 5.5, out="Color"); a = n.noise(p, .7, 6, .7); q = n.mix(n.sep(v)[0], (.018, .16, .085), (.045, .30, .165)); st = n.ss(n.noise(n.scale(p, (1.5, 1.5, .25)), 1, 5, .65), .52, .70); q = n.mix(n.mul(st, .55), q, (.16, .17, .11)); q = n.mix(n.ss(a, .66, .70), q, (.42, .40, .34)); n.out(n.bsdf(q, n.mixf(st, .22, .6), normal=n.bump(n.vor(n.scale(p, (1, 1, 1.4)), 5.5, "DISTANCE_TO_EDGE"), .015), spec=.5))
    for k, c0, c1 in (("leaf", (.030, .075, .012), (.115, .205, .035)), ("leaf2", (.045, .085, .020), (.21, .23, .055))): n = mat("ke_tw_"+k); p = n.pos(); q = n.mix(n.noise(p, 1.4, 5, .7), c0, c1); n.out(n.mixs(.35, n.bsdf(q, .5, spec=.4), n.shader("BsdfTranslucent", Color=n.mix(1, q, (1.6, 1.5, .6), "MULTIPLY"))))
    simple("ke_tw_clay", (.27, .115, .06), .85, 0, .3, 4); simple("ke_tw_brass", (.62, .44, .16), .32, .9, .25, 5); n = mat("ke_tw_ember"); a = n.noise(n.pos(), 9, 4); n.out(n.bsdf((.05, .04, .035), .95, emit=(1, .24, .04), estr=n.mul(n.ss(a, .5, .65), 5))); n.id.cycles.emission_sampling = "NONE"
    for k, c1, c2 in (("tin", (.36, .36, .36), (.24, .12, .07)), ("tinr", (.34, .075, .04), (.20, .10, .06))):
        n = mat("ke_tw_" + k); u = n.uv(); p = n.pos(); a = n.noise(p, .7, 6, .7); s = n.m("SINE", n.mul(n.sep(u)[0], 2*math.pi/.09)); n.out(n.bsdf(n.mix(n.ss(a, .48, .64), c1, c2), .42, .55, normal=n.bump(s, .012), spec=.5))
    for k, c, r in (("dark", (.018, .016, .015), .9), ("glass", (.03, .04, .045), .12), ("wood", (.20, .12, .065), .75), ("conc", (.34, .32, .29), .9), ("sign", (.68, .60, .10), .5), ("sign2", (.62, .06, .05), .5), ("cloth", (.12, .20, .52), .85), ("cloth2", (.60, .30, .05), .85), ("tank", (.02, .02, .022), .5), ("steel", (.30, .30, .30), .5), ("white", (.72, .70, .66), .8), ("dirt", (.26, .13, .075), .95), ("chalk", (.75, .73, .68), .9)): simple("ke_tw_" + k, c, r, 0, .25, 1.5)
    n = mat("ke_tw_goods"); v = n.new("ShaderNodeTexVoronoi", feature="F1"); n.set(v.inputs["Vector"], n.pos()); n.set(v.inputs["Scale"], 5.0); n.out(n.bsdf(n.ramp(n.sep(v.outputs["Color"])[0], [(0, (.55, .10, .04)), (.2, (.62, .42, .05)), (.4, (.10, .26, .06)), (.6, (.58, .25, .04)), (.8, (.36, .28, .16))], "CONSTANT"), .7, normal=n.bump(v.outputs["Distance"], .05))); n = mat("ke_tw_lamp"); n.out(n.bsdf((.7, .66, .55), .5, emit=(1, .72, .38), estr=.25)); return [bpy.data.materials["ke_tw_" + k] for k in NM]
def gable(mb, x0, x1, y0, y1, z, h, m, over=.4, thick=.05, wall=None):
    """ridge along x"""
    ym = (y0+y1)/2; L = x1-x0+2*over
    for s in (-1, 1): ye = (y0-over) if s < 0 else (y1+over); ze = z - h*over/((y1-y0)/2); V = [(x0-over, ye, ze), (x1+over, ye, ze), (x1+over, ym, z+h), (x0-over, ym, z+h)]; w = math.hypot(ye-ym, h); mb.raw(V if s < 0 else V[::-1], [(0, 1, 2, 3)], m, [(0, 0), (L, 0), (L, w), (0, w)] if s < 0 else [(0, w), (L, w), (L, 0), (0, 0)]); mb.beam((x0-over, ye, ze-.05), (x1+over, ye, ze-.05), .10, .10, I["steel"])
    if wall is not None: [mb.raw([(x, y0, z), (x, y1, z), (x, ym, z+h)][::(1 if x == x1 else -1)], [(0, 1, 2)], wall) for x in (x0, x1)]
def shed(mb, x0, x1, y0, y1, z0, z1, m): L = x1-x0; mb.raw([(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], [(0, 1, 2, 3)], m, [(0, 0), (L, 0), (L, y1-y0), (0, y1-y0)]); mb.raw([(x0, y0, z0-.05), (x1, y0, z0-.05), (x1, y1, z1-.05), (x0, y1, z1-.05)], [(3, 2, 1, 0)], m, [(0, 0), (L, 0), (L, y1-y0), (0, y1-y0)])
def shop(mb, g, x, w, d, fl, wl):
    """front wall at y=-2.2 under a veranda, sign board, doors with goods, windows upstairs, roof with tank and aerial"""
    h = 3.3*fl + .5; y1 = -2.2; y0 = y1-d; mb.box((x+w/2, (y0+y1)/2, h/2), (w-.06, d, h), wl); mb.box((x+w/2, -1.1, .12), (w, 2.3, .24), I["conc"])
    k = max(1, int(w/3.4)); s = w/k
    for i in range(k): cx = x + s*(i+.5); dw = s*.62; mb.box((cx, y1+.02, 1.32), (dw, .08, 2.1), I["dark"] if g.random() < .75 else I["glass"]); mb.box((cx, y1+.10, 2.5), (dw+.2, .22, .22), I["steel"]); mb.box((cx - dw*.62, y1+.12, 1.3), (.12, .1, 2.1), int(g.integers(8))); 
    for i in range(k):
        cx = x + s*(i+.5)
        if g.random() < .7: mb.box((cx + g.uniform(-.8, .8), -1.5, .62), (g.uniform(.8, 1.6), .7, .75), I["goods"]); 
        if g.random() < .5: mb.box((cx + g.uniform(-1, 1), y1+.35, 1.5), (.9, .1, 1.1), I["cloth"] if g.random() < .5 else I["cloth2"])
    [mb.beam((x+q, -.15, .2), (x+q, -.15, 2.9), .12, .12, I["wood"]) for q in np.linspace(.1, w-.1, max(2, k+1))]; shed(mb, x-.05, x+w+.05, -.02-.35+.0, y1, 2.75, 3.12, I["tin"] if g.random() < .6 else I["tinr"]) if False else mb.raw([(x-.05, .15, 2.78), (x+w+.05, .15, 2.78), (x+w+.05, y1, 3.15), (x-.05, y1, 3.15)], [(0, 1, 2, 3)], I["tin"], [(0, 0), (w, 0), (w, 2.4), (0, 2.4)])
    mb.box((x+w/2, .10, 3.12), (w*.86, .08, .72), int(g.choice([I["sign"], I["sign2"], I["white"], 1, 4]))); mb.box((x+w/2, .15, 3.12), (w*.55, .03, .26), int(g.choice([I["white"], I["dark"], I["sign"]]))); mb.box((x+w*.5, y1+.25, 2.62), (.5, .16, .1), I["lamp"])
    for f in range(1, fl):
        for i in range(k*2): cx = x + w*(i+.5)/(k*2); mb.box((cx, y1+.01, 3.3*f+1.9), (1.0, .06, 1.15), I["glass"]); mb.box((cx, y1+.06, 3.3*f+1.28), (1.2, .14, .08), I["conc"]); [mb.box((cx + q, y1+.07, 3.3*f+1.9), (.03, .03, 1.15), I["steel"]) for q in (-.33, 0, .33)]
        mb.box((x+w/2, y1+.45, 3.3*f+.42), (w-.1, .9, .12), I["conc"]); [mb.beam((x+.1, y1+.88, 3.3*f+q), (x+w-.1, y1+.88, 3.3*f+q), .04, .04, I["steel"]) for q in (.9, 1.4)]
    back(mb, g, x, w, y0, h, fl, wl)
    if g.random() < .45: mb.box((x+w/2, (y0+y1)/2, h+.25), (w-.1, d, .10), I["conc"]); [mb.box((x+w/2, q, h+.4), (w, .16, .7), wl) for q in (y0+.1, y1-.1)]; [mb.box((q, (y0+y1)/2, h+.4), (.16, d, .7), wl) for q in (x+.12, x+w-.12)]; mb.lathe([(0, h+.3), (.75, h+.3), (.78, h+1.9), (.55, h+2.15), (.2, h+2.25), (0, h+2.25)], 12, I["tank"], (x+w*.3, y0+d*.4, 0)); [mb.tube([(x+w*q, y0+1+q, h+.3), (x+w*q, y0+1+q, h+1.6)], .03, 4, I["steel"]) for q in (.15, .5, .85)]; mb.tube([(x+w*.15, y0+1.15, h+1.5), (x+w*.85, y0+1.85, h+1.5)], .01, 3, I["steel"]); [mb.box((x+w*(.2+.12*i), y0+1.2+.12*i, h+1.15), (.55, .02, .7), int(g.choice([I["cloth"], I["cloth2"], I["white"], 2]))) for i in range(5)]
    else: gable(mb, x, x+w, y0, y1, h, d*.17, I["tin"] if g.random() < .7 else I["tinr"], .3, wall=wl); mb.tube([(x+w*.2, y0+d*.5, h+d*.17), (x+w*.2, y0+d*.5, h+d*.17+1.8)], .02, 4, I["steel"]); [mb.beam((x+w*.2-.5+.1*q, y0+d*.5, h+d*.17+1.2+.2*q), (x+w*.2+.5-.1*q, y0+d*.5, h+d*.17+1.2+.2*q), .02, .02, I["steel"]) for q in range(4)]
def win(mb, x, y, z, w=1.0, h=1.15, sy=-1, g=None):
    """window in a wall that faces sy*Y: frame, pane or shutters, burglar bars, sill"""
    t = g.random() if g is not None else .5; mb.box((x, y+sy*.02, z), (w+.16, .10, h+.16), I["conc"]); mb.box((x, y+sy*.075, z), (w, .02, h), I["glass"] if t < .62 else I["dark"]); mb.box((x, y+sy*.10, z-h/2-.10), (w+.34, .24, .08), I["conc"]); [mb.box((x+q*w, y+sy*.10, z), (.025, .03, h), I["steel"]) for q in (-.33, 0, .33)]; mb.box((x, y+sy*.10, z), (w, .03, .025), I["steel"])
    if t > .55: c = int(g.integers(8)) if g is not None else 4; [mb.box((x+q*(w*.5+w*.26), y+sy*.11, z), (w*.48, .04, h), c) for q in (-1, 1)]
    elif t < .16: mb.box((x, y+sy*.085, z-.1), (w*.9, .01, h*.75), I["cloth"] if t < .08 else I["cloth2"])
def line_(mb, g, a, b, n=7):
    """washing line with clothes"""
    a, b = np.array(a, float), np.array(b, float); t = np.linspace(0, 1, 9)[:, None]; X = a*(1-t) + b*t; X[:, 2] -= .22*np.sin(t[:, 0]*math.pi); mb.tube(X, .012, 3, I["steel"]); d = (b-a)/np.linalg.norm(b-a); w0 = np.array([-d[1], d[0], 0])
    for i in range(n):
        q = (i + g.uniform(.2, .8))/n; p = a*(1-q) + b*q; p[2] -= .22*math.sin(q*math.pi); w, h = g.uniform(.35, 1.0), g.uniform(.45, 1.1); c = int(g.choice([I["cloth"], I["cloth2"], I["white"], I["sign2"], 1, 3, 4, 7])); s_ = w0*g.uniform(-.12, .12); V = [p, p + d*w, p + d*w*.96 + s_ - [0, 0, h], p + d*w*.5 + s_*1.8 - [0, 0, h*1.03], p + d*w*.04 + s_ - [0, 0, h*.97]]; mb.raw(V, [(0, 1, 2, 3, 4)], c); mb.raw(np.array(V) + w0*.006, [(4, 3, 2, 1, 0)], c)
def hearth(mb, g, x, y):
    """cooking place: three stones, embers, sooty pot, firewood, stools, basins, jerrycans"""
    mb.lathe([(0, .03), (.55, .01)], 10, I["dark"], (x, y, 0)); mb.lathe([(0, .10), (.2, .05)], 8, I["ember"], (x, y, 0)); [mb.lathe([(0, 0), (.14, .03), (.13, .2), (0, .27)], 7, I["conc"], (x+.3*math.cos(q), y+.3*math.sin(q), 0)) for q in (.3, 2.4, 4.5)]; mb.lathe([(.08, .24), (.29, .30), (.32, .50), (.26, .62), (.29, .65), (0, .64)], 14, I["dark"], (x, y, 0)); [mb.tube([(x+.2*math.cos(q), y+.2*math.sin(q), .08), (x+1.1*math.cos(q), y+1.1*math.sin(q), .05)], .04, 5, I["wood"]) for q in g.uniform(0, 6.28, 4)]
    for _ in range(3): q = g.uniform(0, 6.28); a, b = x+1.4*math.cos(q), y+1.4*math.sin(q); mb.lathe([(0, .38), (.18, .38), (.18, .33), (.05, .3)], 9, I["wood"], (a, b, 0)); [mb.tube([(a+.13*math.cos(v), b+.13*math.sin(v), 0), (a+.08*math.cos(v), b+.08*math.sin(v), .34)], .018, 4, I["wood"]) for v in (0, 2.1, 4.2)]
    for _ in range(5): a, b = x+g.normal(0, 1.7), y+g.normal(0, 1.7); k = g.integers(3); mb.lathe([(0, .02), (.24, .03), (.33, .20), (.35, .21), (.22, .05)], 12, int(g.choice([4, 2, I["cloth"], I["sign2"]])), (a, b, 0)) if k == 0 else mb.box((a, b, .2), (.32, .2, .4), int(g.choice([3, I["sign"], 4])), g.uniform(0, 3)) if k == 1 else mb.lathe([(0, 0), (.15, .02), (.19, .18), (.10, .33), (.12, .37)], 10, I["clay"], (a, b, 0))
def wood(mb, g, x, y, rz=0.): m = MB(); [m.tube([(-.7+g.normal(0, .05), .12*i, .07+.11*j), (.7+g.normal(0, .05), .12*i, .07+.11*j)], .05, 5, I["wood"]) for i in range(9) for j in range(6)]; put(mb, m, x, y, rz)
def banana(mb, g, x, y, h=None):
    """banana clump: soft trunks, long arched leaves split along the ribs, some hanging dead"""
    for k in range(int(g.integers(2, 5))):
        a, b = x+g.normal(0, .5), y+g.normal(0, .5); H = (h or g.uniform(2.2, 3.6))*g.uniform(.6, 1); mb.tube([(a, b, 0), (a+.05, b, H*.5), (a+.02, b, H)], [.15, .12, .08], 8, I["leaf2"])
        for i in range(9):
            q = i*2.4 + g.uniform(-.3, .3); dead = i < 2; L = g.uniform(1.5, 2.5)*(H/3)**.4; t = np.linspace(0, 1, 7); up = g.uniform(.45, 1.1) if not dead else .1; R = L*(t - .12*t*t)*(.85 if not dead else .35); Zz = H + L*(up*t - (up+.75)*t*t if not dead else -.75*t); w = .30*np.sin(np.clip(t*1.05, 0, 1)*math.pi)**.6 + .02; c, s_ = math.cos(q), math.sin(q); C = np.stack([a+R*c, b+R*s_, Zz], 1); n_ = np.array([-s_, c, 0]); V = np.stack([C - n_*w[:, None] - [0, 0, .07], C, C + n_*w[:, None] - [0, 0, .07]], 1); mb.grid(V, I["leaf2"] if dead or i % 4 == 3 else I["leaf"])
def garden(mb, g, x, y, w=4., d=3.):
    """kitchen garden: ridges with rows of plants"""
    for i in range(int(d/.75)):
        yy = y - d/2 + .75*i; mb.beam((x-w/2, yy, .05), (x+w/2, yy, .05), .42, .16, I["dirt"])
        for q in np.arange(x-w/2+.2, x+w/2, .42):
            for v in g.uniform(0, 6.28, 5): l = g.uniform(.16, .34); mb.raw([(q, yy, .12), (q+l*.6*math.cos(v-.3), yy+l*.6*math.sin(v-.3), .12+l*.8), (q+l*math.cos(v), yy+l*math.sin(v), .12+l*.75), (q+l*.6*math.cos(v+.3), yy+l*.6*math.sin(v+.3), .12+l*.8)], [(0, 1, 2, 3)], I["leaf"] if i % 2 else I["leaf2"])
def hen(mb, g, x, y): q = g.uniform(0, 6.28); c, s_ = math.cos(q), math.sin(q); m = int(g.choice([I["white"], I["clay"], I["dark"]])); mb.tube([(x-.16*c, y-.16*s_, .27), (x-.05*c, y-.05*s_, .20), (x+.08*c, y+.08*s_, .22), (x+.14*c, y+.14*s_, .33), (x+.17*c, y+.17*s_, .37)], [.02, .09, .08, .035, .03], 7, m); mb.tube([(x, y, 0), (x, y, .14)], .012, 3, I["brass"])
def back(mb, g, x, w, y0, h, fl, wl):
    """what a shop house shows to the fields: windows, door, pipes, stains, stairs, washing, kitchen shed, tank, clutter"""
    mb.box((x+w/2, y0-.05, .30), (w-.05, .14, .60), I["conc"]); k = max(2, int(w/2.1)); di = int(g.integers(k))
    for f in range(fl):
        for i in range(k):
            cx = x + w*(i+.5)/k; zc = 3.3*f + 1.95
            if f == 0 and i == di: mb.box((cx, y0-.03, 1.10), (1.12, .12, 2.2), I["conc"]); mb.box((cx, y0-.10, 1.06), (.92, .05, 2.05), int(g.integers(8))); [mb.box((cx, y0-.45-.3*q, .24-.12*q), (1.4, .34, .24-.06*q), I["conc"]) for q in range(2)]; mb.raw([(cx-.9, y0, 2.6), (cx+.9, y0, 2.6), (cx+.9, y0-.9, 2.38), (cx-.9, y0-.9, 2.38)], [(3, 2, 1, 0), (0, 1, 2, 3)], I["tin"], [(0, 0), (1.8, 0), (1.8, .9), (0, .9)])
            elif g.random() < .88: win(mb, cx, y0, zc, g.uniform(.75, 1.1), g.uniform(.8, 1.15), -1, g)
        if f: mb.box((x+w/2, y0-.06, 3.3*f+.35), (w-.05, .16, .14), I["conc"])
    for q in ([.05, .96] if w > 6 else [.95]): xx = x+w*q; mb.tube([(xx, y0-.10, h-.1), (xx, y0-.10, .25), (xx, y0-.32, .10)], .05, 6, I["steel"] if g.random() < .5 else I["tank"]); [mb.box((xx, y0-.07, z), (.16, .06, .04), I["steel"]) for z in np.arange(.8, h, 1.3)]
    a, b = sorted(g.uniform(.1, .9, 2)); mb.tube([(x+w*a, y0-.07, .7), (x+w*b, y0-.07, .7), (x+w*b, y0-.07, h*.7)], .025, 5, I["steel"]); [mb.box((x+w*g.uniform(.1, .9), y0-.008, g.uniform(.8, h-.6)), (g.uniform(.4, 1.6), .02, g.uniform(.4, 1.3)), I["brick"] if g.random() < .5 else I["plaster"]) for _ in range(int(g.integers(1, 4)))]
    if fl > 1:
        if g.random() < .7 and w > 5:                                                                           # outside stair with landing
            zt = 3.3; x1 = x+w*.12; x2 = x1+3.6; n = 14; [mb.box((x2 - (x2-x1)*i/n, y0-.55, zt*i/n+.05), (.34, .95, .08), I["conc"]) for i in range(n+1)]; [mb.beam((x2, y0-q, 0), (x1, y0-q, zt), .08, .22, I["conc"]) for q in (.1, 1.0)]; mb.box((x1-.4, y0-.6, zt+.05), (1.5, 1.2, .12), I["conc"]); mb.beam((x1-1.1, y0-1.1, 0), (x1-1.1, y0-1.1, zt), .14, .14, I["conc"]); mb.tube([(x2, y0-1.02, .95), (x1, y0-1.02, zt+.95), (x1-1.1, y0-1.15, zt+1.0)], .025, 5, I["steel"]); [mb.tube([(x2-(x2-x1)*q, y0-1.02, zt*q), (x2-(x2-x1)*q, y0-1.02, zt*q+.95)], .018, 4, I["steel"]) for q in np.linspace(0, 1, 7)]; mb.box((x1-.4, y0-.07, zt+1.1), (.9, .06, 2.0), int(g.integers(8)))
        else: mb.box((x+w/2, y0-.6, 3.4), (w*.8, 1.2, .12), I["conc"]); [mb.box((x+w*.1+w*.8*q, y0-1.17, 3.95), (.05, .05, 1.0), I["steel"]) for q in np.linspace(0, 1, 11)]; [mb.beam((x+w*.1, y0-1.17, z), (x+w*.9, y0-1.17, z), .05, .05, I["steel"]) for z in (3.95, 4.42)]; line_(mb, g, (x+w*.12, y0-1.1, 5.2), (x+w*.88, y0-1.1, 5.2), 6); mb.box((x+w*.5, y0-.07, 4.45), (.9, .06, 2.0), int(g.integers(8)))
        [(mb.box((x+w*q, y0-.24, h-1.0), (.8, .34, .55), I["white"]), mb.lathe([(0, 0), (.2, .0), (.2, .03), (0, .03)], 12, I["dark"], (x+w*q, y0-.40, h-1.0))) for q in g.uniform(.15, .85, int(g.integers(0, 3)))]
    if g.random() < .55: xx = x+g.uniform(.2, .75)*w; sw = min(2.8, w*.5); mb.box((xx, y0-1.2, 1.05), (sw, 2.2, 2.1), int(g.choice([I["tin"], I["wood"], I["brick"]]))); mb.raw([(xx-sw*.6, y0-2.7, 2.05), (xx+sw*.6, y0-2.7, 2.05), (xx+sw*.6, y0-.02, 2.5), (xx-sw*.6, y0-.02, 2.5)], [(0, 1, 2, 3), (3, 2, 1, 0)], I["tin"] if g.random() < .6 else I["tinr"], [(0, 0), (3, 0), (3, 2.7), (0, 2.7)]); mb.box((xx, y0-2.33, .95), (.8, .06, 1.8), I["wood"]); mb.tube([(xx+sw*.3, y0-1.6, 2.1), (xx+sw*.3, y0-1.6, 3.3)], .07, 6, I["dark"])
    if g.random() < .6: xx = x+g.uniform(.15, .85)*w; [mb.beam((xx+a, y0-3.6+b, 0), (xx+a, y0-3.6+b, 1.7), .09, .09, I["steel"]) for a in (-.6, .6) for b in (-.6, .6)]; mb.box((xx, y0-3.6, 1.72), (1.5, 1.5, .08), I["wood"]); mb.lathe([(0, 1.76), (.68, 1.76), (.70, 3.1), (.5, 3.35), (.2, 3.42), (0, 3.42)], 14, I["tank"], (xx, y0-3.6, 0)); mb.tube([(xx, y0-2.95, 1.9), (xx, y0-1.0, 2.0), (xx, y0-.08, 2.0)], .025, 5, I["steel"])
    if g.random() < .8: line_(mb, g, (x+.5, y0-.15, 2.35), (x+w*.5, y0-5.2, 2.2), 7); mb.tube([(x+w*.5, y0-5.2, 0), (x+w*.5, y0-5.2, 2.3)], .045, 5, I["wood"])
    if g.random() < .5: hearth(mb, g, x+w*g.uniform(.3, .8), y0-4.6-g.uniform(0, 1.5))
    if g.random() < .55: wood(mb, g, x+w*g.uniform(.2, .8), y0-.9, 0)
    if g.random() < .45: banana(mb, g, x+w*g.uniform(.2, .9), y0-6.0)
    for _ in range(int(g.integers(3, 9))): xx, yy = x+g.uniform(.05, .95)*w, y0-g.uniform(.4, 5); q = g.integers(5); mb.lathe([(0, 0), (.29, 0), (.30, .85), (0, .86)], 12, int(g.choice([4, I["steel"], I["tinr"]])), (xx, yy, 0)) if q == 0 else mb.box((xx, yy, .2), (g.uniform(.4, .8), .45, .4), I["wood"] if q < 3 else I["goods"], g.uniform(0, 3)) if q < 4 else mb.lathe([(.18, .0), (.31, .03), (.31, .17), (.18, .2)], 14, I["tank"], (xx, yy, 0))
    [hen(mb, g, x+g.uniform(0, 1)*w, y0-g.uniform(1, 6)) for _ in range(3)]
def row(g, W=30):
    mb = MB(); x = 0
    while x < W-3.5: w = min(g.uniform(4.2, 9.5), W-x); shop(mb, g, x, w-.15, g.uniform(7, 11), int(g.choice([1, 1, 2, 2, 3])) if w > 5.5 else 1, int(g.integers(8))); x += w
    for i in range(3): yard_bits(mb, g, g.uniform(3, W-3), -17 - g.uniform(0, 3))
    return mb
def yard_bits(mb, g, x, y):
    mb.lathe([(0, 0), (.6, 0), (.62, 1.3), (.4, 1.5), (0, 1.55)], 14, I["tank"], (x, y, 0)); mb.box((x+1.6, y+.3, .3), (1.4, .7, .6), I["wood"], g.uniform(0, 3)); [mb.tube([(a, b, 0), (a, b, 2.0)], .04, 5, I["wood"]) for a, b in ((x-3.4, y), (x-.8, y+.4))]; line_(mb, g, (x-3.4, y, 1.95), (x-.8, y+.4, 1.95), 6); hearth(mb, g, x-1.5, y-2.6); [hen(mb, g, x+g.uniform(-4, 3), y+g.uniform(-4, 3)) for _ in range(5)]
def kiosk(mb, g, x, y, rz=0):
    m = MB(); c = int(g.integers(8)); w = g.uniform(1.8, 3); m.box((0, 0, 1.1), (w, 1.7, 2.2), c); m.box((0, .87, 1.35), (w*.7, .06, .8), I["dark"]); m.box((0, 1.05, .92), (w*.8, .4, .06), I["wood"]); m.box((0, 1.05, 1.02), (w*.6, .3, .16), I["goods"]); m.raw([(-w/2-.2, 1.5, 2.15), (w/2+.2, 1.5, 2.15), (w/2+.2, -1.05, 2.5), (-w/2-.2, -1.05, 2.5)], [(0, 1, 2, 3)], I["tin"], [(0, 0), (w, 0), (w, 2.5), (0, 2.5)]); put(mb, m, x, y, rz)
def put(mb, m, x, y, rz, z=0):
    k, q = math.cos(rz), math.sin(rz); V = np.concatenate(m.v) @ np.array([[k, q, 0], [-q, k, 0], [0, 0, 1]]) + [x, y, z]; b = mb.n; mb.v.append(V); mb.uv.append(np.concatenate(m.uv)); mb.f += [tuple(i+b for i in p) for p in m.f]; mb.mi += m.mi; mb.sm += m.sm; mb.n += len(V)
def stall(mb, g, x, y, rz):
    m = MB(); w = 2.6; [m.beam((sx*w/2, sy*.9, 0), (sx*w/2, sy*.9, 2.1+.25*(sy < 0)), .05, .05, I["wood"]) for sx in (-1, 1) for sy in (-1, 1)]; m.box((0, .1, .75), (w-.1, 1.2, .08), I["wood"]); m.box((0, .1, .87), (w-.25, 1.05, .17), I["goods"]); c = int(g.choice([I["cloth"], I["cloth2"], I["white"], I["sign2"], 1, 3])); u = np.linspace(-1, 1, 5); m.grid(np.array([[(a*(w/2+.35), b*1.35, 2.2 - .12*b - .10*(1-a*a) + g.normal(0, .02)) for b in u] for a in u]), c); [m.box((g.uniform(-1.2, 1.2), 1.1, .2), (.5, .4, .35), I["goods"]) for _ in range(2)]; put(mb, m, x, y, rz)
def house(mb, g, x, y, rz, w=None, d=None):
    m = MB(); w, d = w or g.uniform(5, 8), d or g.uniform(4, 5.5); c = int(g.choice([0, 5, 6, 3, 7, I["tin"], I["tin"]])); m.box((0, 0, 1.25), (w, d, 2.5), c); gable(m, -w/2, w/2, -d/2, d/2, 2.5, d*.2, I["tin"] if g.random() < .72 else I["tinr"], .35, wall=c); m.box((w*.1, d/2+.02, 1.02), (.9, .05, 2.0), int(g.integers(8))); [m.box((q*w, d/2+.02, 1.45), (.8, .05, .8), I["glass"]) for q in (-.28, .35)]; m.box((0, d/2+.6, .06), (w*.8, 1.1, .12), I["conc"]); [win(m, q*w, d/2, 1.45, .8, .85, 1, g) for q in (-.28, .35)]; [win(m, q*w, -d/2, 1.5, .8, .8, -1, g) for q in (-.3, .05, .34)]; m.box((0, 0, .18), (w+.10, d+.10, .36), I["conc"]); m.box((-w*.08, -d/2-.02, 1.0), (.8, .08, 1.95), int(g.integers(8))); m.tube([(w*.46, -d/2-.08, 2.4), (w*.46, -d/2-.08, .3)], .04, 5, I["steel"]); m.tube([(w*.2, -d*.2, 2.5), (w*.2, -d*.2, 3.9)], .06, 6, I["dark"]); [m.box((g.uniform(-.4, .4)*w, -d/2-.007, g.uniform(.6, 2)), (g.uniform(.4, 1.1), .02, g.uniform(.3, .9)), I["brick"]) for _ in range(2)]
    wood(m, g, -w*.25, d/2+.5) if g.random() < .5 else None; put(mb, m, x, y, rz)
def yards(g):
    mb = MB()
    for i in range(5): house(mb, g, (-8 + 8*(i % 3)) + g.uniform(-1, 1), (5.5 if i < 3 else -6) + g.uniform(-1, 1), g.choice([0, math.pi/2, math.pi]) + g.normal(0, .06))
    [yard_bits(mb, g, a + g.uniform(-1, 1), g.uniform(-1, 1)) for a in (-4, 7)]; garden(mb, g, -9.5, -2.5, 5, 4); garden(mb, g, 10, -9, 4.4, 2.6); [banana(mb, g, a, b) for a, b in ((-11.5, 9.6), (11.6, 9.4), (-11.6, -9.4), (3.5, .4), (11.6, 0))]
    P_ = [(-13, -11), (13, -11), (13, 11), (-13, 11)]
    for i in range(4):                                                    # tin and stick fence
        a, b = np.array(P_[i], float), np.array(P_[(i+1) % 4], float); L = np.linalg.norm(b-a); k = int(L/2)
        for j in range(k):
            if g.random() < .16: continue
            p, q = a + (b-a)*j/k, a + (b-a)*(j+1)/k; h = g.uniform(1.4, 1.9); mb.raw([(*p, 0), (*q, 0), (*q, h), (*p, h + g.uniform(-.1, .1))], [(0, 1, 2, 3)], I["tin"] if g.random() < .7 else I["wood"], [(0, 0), (2, 0), (2, h), (0, h)])
    return mb
def market(g):
    mb = MB()
    for i in range(6):
        for j in range(4): stall(mb, g, -14 + 5.4*i + g.uniform(-.5, .5), -9 + 5.6*j + g.uniform(-.5, .5), g.choice([0, math.pi]) + g.normal(0, .1))
    for i in range(16): mb.box((g.uniform(-17, 17), g.uniform(-12, 12), .25), (g.uniform(.6, 1.8), g.uniform(.6, 1.4), .3), I["goods"] if g.random() < .6 else I["cloth2"], g.uniform(0, 3))
    [kiosk(mb, g, -17 + 4.2*i, -14, 0) for i in range(9)]; [mb.box((g.uniform(-17, 17), g.uniform(-12, 12), .02), (.5, .4, .03), int(g.choice([I["white"], I["cloth"], I["sign2"]])), g.uniform(0, 3)) for _ in range(40)]; return mb
def fuel(g):
    mb = MB(); mb.box((0, 0, .06), (22, 14, .12), I["conc"]); [mb.box((sx*5, sy*2.6, 2.4), (.4, .4, 4.8), I["white"]) for sx in (-1, 1) for sy in (-1, 1)]; mb.box((0, 0, 5.1), (15, 9, .8), I["white"]); mb.box((0, 0, 5.0), (15.06, 9.06, .32), I["sign2"]); [mb.box((sx*3.5, 0, 1.0), (.8, .5, 1.7), I["sign2"]) for sx in (-1, 1)]; [mb.box((sx*3.5, 0, .2), (2.6, 1.2, .25), I["conc"]) for sx in (-1, 1)]; [mb.box((x, y, 4.66), (1.6, .5, .06), I["lamp"]) for x in (-4, 0, 4) for y in (-2, 2)]; mb.box((0, -10, 1.8), (11, 5, 3.6), I["white"]); mb.box((0, -7.45, 1.5), (8, .08, 2.2), I["glass"]); mb.box((0, -7.3, 3.2), (11, .2, .6), I["sign2"]); mb.box((9.5, 6, 3.4), (.3, .3, 6.8), I["steel"]); mb.box((9.5, 6, 6.3), (2.4, .3, 2.6), I["sign2"]); [mb.lathe([(0, .1), (.3, .1), (.3, 1.0), (0, 1.0)], 10, I["cloth"], (7 + .7*i, -8 + .4*(i % 2), 0)) for i in range(4)]; return mb
def church(g):
    mb = MB(); mb.box((0, 0, 2.4), (9, 18, 4.8), 0); m = MB(); gable(m, -9, 9, -4.5, 4.5, 4.8, 3.4, I["tinr"], .5, wall=0); put(mb, m, 0, 0, math.pi/2); mb.box((0, 10, 4.5), (3.6, 3.6, 9), 0); mb.lathe([(2.9, 9.0), (0, 13.0)], 4, I["tinr"], (0, 10, 0), False); mb.beam((0, 10, 13), (0, 10, 14.6), .12, .12, I["white"]); mb.beam((-.5, 10, 14), (.5, 10, 14), .12, .12, I["white"]); [mb.box((sx*4.52, y, 2.4), (.06, 1.0, 2.2), I["glass"]) for sx in (-1, 1) for y in np.arange(-7, 8, 2.8)]; mb.box((0, 11.83, 1.3), (1.6, .06, 2.5), I["wood"]); [mb.box((0, 11.83 if q else 8.17, 7.2), (1.0, .06, 1.6), I["dark"]) for q in (0, 1)]; return mb
def arch(w, h, n=11, point=.55):
    """outline of a pointed arch standing on 0, width w, full height h, from right foot over the top to the left foot"""
    r0 = w*(.5+point*.25); hs = h - math.sqrt(max(r0**2 - (r0-w/2)**2, .01)); a1 = math.acos((r0-w/2)/r0); a = np.linspace(0, a1, n); X = -(r0-w/2) + r0*np.cos(a); Zz = hs + r0*np.sin(a); R = np.stack([X, Zz], 1); return np.vstack([[(w/2, 0)], R, (R*[-1, 1])[::-1][1:], [(-w/2, 0)]])
def archwin(mb, x, y, z, w, h, sy=1, ax=0, lat=True, door=False):
    """arched opening on a wall: ax 0 = wall faces sy*Y, 1 = faces sy*X. moulded frame, dark recess, star lattice"""
    A = arch(w, h); T = (lambda u, v, o: (x+u, y+sy*o, z+v)) if ax == 0 else (lambda u, v, o: (x+sy*o, y+u, z+v)); V = [T(u, v, .03) for u, v in A]; fl_ = (sy > 0) == (ax == 0); mb.raw(V[::-1] if fl_ else V, [tuple(range(len(V)))], I["wood"] if door else I["dark"]); B = arch(w+.22, h+.14); mb.tube([T(u, v, .05) for u, v in B], .085, 7, I["plaster"]); mb.tube([T(u, v, .02) for u, v in arch(w+.56, h+.34)], .05, 5, I["tile"])
    if door: mb.beam(T(0, 0, .07), T(0, h*.95, .07), .06, .05, I["dark"]); [mb.beam(T(-w/2, h*q, .06), T(w/2, h*q, .06), .07, .04, I["wood"]) for q in (.1, .42, .68)]; [mb.box(T(q, h*.45, .10), (.06, .06, .14), I["brass"]) for q in (-.1, .1)]; return
    if lat:
        s_ = .24; top = lambda u: h - (h - (A[1][1]))*min(1, abs(u)/(w/2))**1.7
        for q in np.arange(-w/2 - h, w/2, s_):
            for d in (1, -1):
                P_ = [(u, (u-q)*1.0) if d > 0 else (u, (-u-q)*1.0) for u in np.linspace(-w/2, w/2, 25)]; P_ = [(u, v) for u, v in P_ if 0 <= v <= top(u)]
                if len(P_) > 1: mb.beam(T(*P_[0], .06), T(*P_[-1], .06), .035, .03, I["white"])
    mb.box(T(0, -.08, .10), (w+.5, .26, .12) if ax == 0 else (.26, w+.5, .12), I["plaster"])
def dome(mb, x, y, z, R, H, ribs=16, m="tile", seg=6, bulge=1.08):
    """onion dome with raised ribs, collar and brass finial with a crescent"""
    t = np.array([0, .06, .16, .28, .42, .56, .70, .82, .91, .97, 1.]); r_ = np.array([.94, 1.02, bulge, bulge*1.0, .97, .84, .64, .42, .22, .09, .02]); th = np.linspace(0, 2*np.pi, ribs*seg, endpoint=False); k = 1 + .085*np.maximum(np.cos(th*ribs), 0)**4 - .03; V = np.stack([x + R*r_[:, None]*k*np.cos(th), y + R*r_[:, None]*k*np.sin(th), z + H*np.repeat(t[:, None], len(th), 1)], -1); mb.grid(V, I[m], close=True); s_ = R*.05+.03; zz = z+H*.985; mb.lathe([(0, 0), (2.2*s_, 0), (.8*s_, 1.6*s_), (.8*s_, 3*s_), (2.0*s_, 4.2*s_), (2.0*s_, 5*s_), (.7*s_, 6.4*s_), (1.4*s_, 7.6*s_), (.5*s_, 9*s_), (.3*s_, 13*s_), (0, 13*s_)], 10, I["brass"], (x, y, zz)); a = np.linspace(-2.2, 2.2, 15) - math.pi/2; mb.tube(np.stack([x + 2.6*s_*np.cos(a), y + 0*a, zz + 15.3*s_ + 2.6*s_*np.sin(a)], 1), s_*(.62*np.cos((a+math.pi/2)/2.3)+.10), 6, I["brass"])
def mosque(g):
    """small-town mosque: hall with parapet and corner turrets, arcade, drum with windows under a ribbed dome, minaret with two balconies, walled court"""
    mb = MB(); W, H = 12., 5.4; pl = I["plaster"]; mb.box((0, 0, H/2), (W, W, H), pl); mb.box((0, 0, .28), (W+.35, W+.35, .56), I["conc"])
    for s_ in (-1, 1):
        for q in np.linspace(-W/2+.2, W/2-.2, 5): mb.box((q, s_*(W/2+.06), H/2), (.38, .16, H), pl); mb.box((s_*(W/2+.06), q, H/2), (.16, .38, H), pl)
        [archwin(mb, q, -W/2, 1.35, 1.25, 2.6, -1) for q in (-4.35, -1.45, 1.45, 4.35)] if s_ < 0 else None; [archwin(mb, s_*W/2, q, 1.35, 1.25, 2.6, s_, 1) for q in (-4.35, -1.45, 1.45, 4.35)]
    for z, o, h in ((H-.75, .14, .10), (H-.10, .22, .18), (H+.08, .34, .16)): mb.box((0, 0, z), (W+2*o, W+2*o, h), pl)
    for s_ in (-1, 1):                                                                                       # parapet with stepped merlons
        mb.box((0, s_*(W/2+.1), H+.42), (W+.4, .22, .55), pl); mb.box((s_*(W/2+.1), 0, H+.42), (.22, W+.4, .55), pl)
        for q in np.arange(-W/2+.45, W/2, .92): [(mb.box((a, b, H+.86), (.56 if ax == 0 else .18, .18 if ax == 0 else .56, .34), pl), mb.box((a, b, H+1.12), (.28 if ax == 0 else .18, .18 if ax == 0 else .28, .24), pl)) for a, b, ax in ((q, s_*(W/2+.1), 0), (s_*(W/2+.1), q, 1))]
        for t_ in (-1, 1): x, y = s_*(W/2+.1), t_*(W/2+.1); mb.lathe([(.52, 0), (.52, H+.4), (.66, H+.5), (.66, H+.7), (.46, H+.8), (.44, H+2.0), (.60, H+2.1), (.60, H+2.25), (.4, H+2.3)], 8, pl, (x, y, 0), smooth=False); dome(mb, x, y, H+2.25, .46, .85, 8, seg=4)
    mb.box((0, 0, H+.35), (W-.3, W-.3, .12), I["conc"]); mb.lathe([(4.3, H+.3), (4.3, H+.75), (3.75, H+.85), (3.72, H+2.6), (3.95, H+2.72), (4.0, H+2.95), (3.7, H+3.05)], 32, pl); a = np.linspace(0, 2*np.pi, 17)[:-1]
    for q in a: m = MB(); archwin(m, 0, 3.72, H+1.05, .62, 1.3, 1, 0, False); [m.box((v, 3.80, H+1.6), (.03, .03, 1.0), I["white"]) for v in (-.15, .15)]; m.box((.73, 3.74, H+1.75), (.16, .16, 1.7), pl); put(mb, m, 0, 0, q)
    dome(mb, 0, 0, H+3.0, 3.72, 5.0, 20)
    y1 = W/2+2.9; n = 5; bw = W/n                                                                           # arcade in front
    for i in range(n+1): x = -W/2+bw*i; mb.box((x, y1, .3), (.62, .62, .6), I["conc"]); mb.lathe([(.27, .6), (.22, .7), (.20, 2.5), (.30, 2.72), (.32, 2.85)], 12, pl, (x, y1, 0)); mb.box((x, y1, 2.92), (.62, .56, .16), pl)
    for i in range(n):
        A = arch(bw-.62, 1.25, 9); x0 = -W/2+bw*(i+.5); T_ = 4.65
        for o in (-.22, .22): P0 = [(x0+u, y1+o, 3.0+v) for u, v in A]; P1 = [(x0 + bw/2*np.sign(u)*(1 if abs(u) > .01 else 0) if j in (0, len(A)-1) else x0+u*(bw/(bw-.62)), y1+o, T_) for j, (u, v) in enumerate(A)]; mb.grid(np.stack([P0, P1], 1), pl, flip=o < 0, smooth=False)
        mb.grid(np.stack([[(x0+u, y1-.22, 3.0+v) for u, v in A], [(x0+u, y1+.22, 3.0+v) for u, v in A]], 1), pl); mb.tube([(x0+u, y1+.24, 3.0+v+.10) for u, v in arch(bw-.5, 1.3, 9)], .045, 5, I["tile"])
    [mb.box((-W/2+bw*i, y1, 3.8), (.62, .44, 1.7), pl) for i in range(n+1)]; mb.box((0, (W/2+y1)/2, 4.72), (W+.5, y1-W/2+.9, .18), pl); mb.box((0, y1+.35, 5.05), (W+.5, .16, .5), pl); [mb.box((q, y1+.35, 5.42), (.5, .16, .3), pl) for q in np.arange(-W/2+.4, W/2, .95)]; [dome(mb, x, (W/2+y1)/2, 4.8, .95, 1.3, 12, seg=4) for x in (-3.6, 0, 3.6)]; mb.box((0, (W/2+y1)/2, .2), (W+.4, y1-W/2+.8, .4), I["conc"]); [mb.box((0, y1+.75+.35*k, .24-.12*k), (5, .4, .24-.06*k), I["conc"]) for k in range(2)]
    [archwin(mb, q, W/2, .42, w, h, 1, 0, True, dr) for q, w, h, dr in ((-4.4, 1.2, 2.5, 0), (-2.2, 1.2, 2.5, 0), (0, 2.0, 3.4, 1), (2.2, 1.2, 2.5, 0), (4.4, 1.2, 2.5, 0))]
    mx, my = 8.4, 8.2; mb.box((mx, my, 2.6), (2.9, 2.9, 5.2), pl); mb.box((mx, my, .3), (3.2, 3.2, .6), I["conc"]); mb.box((mx, my, 5.25), (3.2, 3.2, .22), pl); [archwin(mb, mx, my+s_*1.45, 1.6, .9, 2.4, s_) for s_ in (-1, 1)]; [archwin(mb, mx+s_*1.45, my, 1.6, .9, 2.4, s_, 1) for s_ in (-1, 1)]                          # minaret
    def balcony(z, r): mb.lathe([(r-.72, z-1.0), (r-.55, z-.80), (r-.55, z-.70), (r-.30, z-.48), (r-.30, z-.38), (r, z-.14), (r+.05, z), (0, z+.02)], 24, pl, (mx, my, 0)); q_ = np.linspace(0, 2*np.pi, 33); [mb.tube(np.stack([mx+(r-.08)*np.cos(q_), my+(r-.08)*np.sin(q_), 0*q_+z+h], 1), .04, 5, I["steel"]) for h in (.12, .55, 1.0)]; [mb.tube([(mx+(r-.08)*math.cos(q), my+(r-.08)*math.sin(q), z), (mx+(r-.08)*math.cos(q), my+(r-.08)*math.sin(q), z+1.05)], .022, 4, I["steel"]) for q in q_[:-1]]
    mb.lathe([(1.62, 5.3), (1.22, 6.6), (1.16, 9.0), (1.30, 9.1), (1.30, 9.35), (1.14, 9.45), (1.06, 13.2)], 8, pl, (mx, my, 0), smooth=False); [mb.lathe([(1.20, z), (1.24, z+.05), (1.24, z+.32), (1.20, z+.37)], 8, I["tile"], (mx, my, 0), smooth=False) for z in (8.4, 12.2)]; [mb.box((mx+1.12*math.cos(q), my+1.12*math.sin(q), z), (.24, .24, 1.0), I["dark"], q) for q in (.39, 1.96, 3.53, 5.1) for z in (7.4, 10.8)]; balcony(13.6, 1.95); mb.lathe([(.86, 13.6), (.82, 17.2)], 8, pl, (mx, my, 0), smooth=False); m = MB(); archwin(m, 0, .84, 13.65, .6, 1.9, 1, 0, False, True); put(mb, m, mx, my, 0); balcony(17.6, 1.45)
    [mb.lathe([(.10, 17.6), (.08, 17.8), (.08, 19.3), (.13, 19.5)], 7, pl, (mx+.68*math.cos(q), my+.68*math.sin(q), 0)) for q in a[::2]]; mb.lathe([(.34, 17.6), (.32, 19.5)], 8, I["dark"], (mx, my, 0)); mb.lathe([(.80, 19.45), (.98, 19.6), (.98, 19.8), (.78, 19.9)], 16, pl, (mx, my, 0)); dome(mb, mx, my, 19.85, .78, 1.9, 12, seg=4); [mb.tube([(mx+1.0*math.cos(q), my+1.0*math.sin(q), 18.9), (mx+1.5*math.cos(q), my+1.5*math.sin(q), 18.9)], [.07, .24], 10, I["steel"]) for q in (.78, 2.35, 3.92, 5.5)]
    for a_, b_ in (((-10, -9), (12.5, -9)), ((12.5, -9), (12.5, 13.5)), ((-10, -9), (-10, 13.5)), ((-10, 13.5), (-2, 13.5)), ((2, 13.5), (12.5, 13.5))): mb.beam((*a_, .85), (*b_, .85), .24, 1.7, pl); mb.beam((*a_, 1.75), (*b_, 1.75), .40, .12, I["tile"]); L_ = math.dist(a_, b_); [mb.box((a_[0]+(b_[0]-a_[0])*q, a_[1]+(b_[1]-a_[1])*q, .95), (.42, .42, 1.95), pl) for q in np.linspace(0, 1, int(L_/3)+1)]                          # court wall with piers, gate, wash place, mats
    [mb.box((x, 13.5, 1.6), (.7, .7, 3.2), pl) for x in (-2.1, 2.1)]; mb.tube([(u, 13.5, 2.6+v) for u, v in arch(4.2, 1.7)], .16, 8, pl); mb.box((-8.2, 10.2, .4), (1.0, 4.6, .8), I["conc"]); [mb.tube([(-7.65, y, .75), (-7.45, y, .72)], .03, 5, I["brass"]) for y in np.arange(8.3, 12.3, .7)]; [mb.box((-7.0, y, .16), (.35, .35, .32), I["conc"]) for y in np.arange(8.3, 12.3, .7)]; mb.raw([(-9.6, 7.6, 2.9), (-6.4, 7.6, 2.6), (-6.4, 12.8, 2.6), (-9.6, 12.8, 2.9)], [(0, 1, 2, 3), (3, 2, 1, 0)], I["tin"], [(0, 0), (3, 0), (3, 5), (0, 5)]); [mb.beam((x, y, 0), (x, y, 2.7), .1, .1, I["wood"]) for x in (-9.4, -6.6) for y in (7.8, 12.6)]
    [mb.box((x, y, .02), (1.0, 1.7, .02), int(g.choice([2, 1, I["cloth"], 7, 3]))) for x in np.arange(-4.5, 5, 1.4) for y in (10.2, 12.1)]; [mb.box((-5.4+.28*i, 9.35, .46+.02), (.10, .26, .07), int(g.choice([I["dark"], I["white"], I["wood"]]))) for i in range(24)]; return mb
def school(g):
    """two class room rows, flag, dusty football pitch with goals"""
    mb = MB()
    for x, y, r in ((-16, 0, math.pi/2), (0, 20, 0)): m = MB(); m.box((0, 0, 1.6), (26, 6.5, 3.2), 0); m.box((0, 0, .6), (26.06, 6.56, 1.2), 4); gable(m, -13, 13, -3.25, 3.25, 3.2, 1.5, I["tin"], .9, wall=0); [m.box((q, -3.28, 1.95), (1.5, .06, 1.0), I["glass"]) for q in np.arange(-11, 12, 2.7)]; [m.box((q, -3.28, 1.1), (.95, .07, 2.1), I["wood"]) for q in (-8.4, 0, 8.4)]; put(mb, m, x, y, r)
    mb.tube([(-6, 8, 0), (-6, 8, 8)], .05, 6, I["steel"]); mb.raw([(-6, 8, 7.8), (-4.4, 8.3, 7.7), (-4.4, 8.3, 6.8), (-6, 8, 6.8)], [(0, 1, 2, 3)], I["sign2"]); mb.raw([(-6, 8.01, 7.8), (-4.4, 8.31, 7.7), (-4.4, 8.31, 6.8), (-6, 8.01, 6.8)], [(3, 2, 1, 0)], 1)
    for y in (-24, 16-4): [mb.tube([(12+x, y, 0), (12+x, y, 2.3)], .06, 6, I["white"]) for x in (-3.2, 3.2)]; mb.tube([(12-3.2, y, 2.3), (12+3.2, y, 2.3)], .06, 6, I["white"])
    for a, b in (((0, -25), (24, -25)), ((24, -25), (24, 13)), ((24, 13), (0, 13)), ((0, 13), (0, -25)), ((0, -6), (24, -6))): mb.beam((*a, .02), (*b, .02), .12, .02, I["chalk"])
    return mb
def pole(g): mb = MB(); mb.tube([(0, 0, 0), (0, 0, 8.6)], [.13, .09], 7, I["wood"]); mb.beam((-.9, 0, 8.1), (.9, 0, 8.1), .1, .1, I["wood"]); [mb.lathe([(.05, 8.15), (.07, 8.25), (.03, 8.35)], 6, I["white"], (x, 0, 0)) for x in (-.8, 0, .8)]; return mb
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); M = mats(); r = bpy.context.scene.collection; g = np.random.default_rng(12)
    for i, k in enumerate("abcdef"): o = row(np.random.default_rng(40+i)).ob("ke_shops_"+k, coll("ke_shops_"+k, r), M); print("TOWN tris", o.name, tris(o.data))
    for i, k in enumerate("abcd"): o = yards(np.random.default_rng(60+i)).ob("ke_yards_"+k, coll("ke_yards_"+k, r), M); print("TOWN tris", o.name, tris(o.data))
    for k, fn in dict(market=market, fuel=fuel, church=church, mosque=mosque, school=school, pole=pole).items(): o = fn(g).ob("ke_"+k, coll("ke_"+k, r), M); print("TOWN tris", o.name, tris(o.data))
    ws.save("countries/ke/assets/town.blend")
