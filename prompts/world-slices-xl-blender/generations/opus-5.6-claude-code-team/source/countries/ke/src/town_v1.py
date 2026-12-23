"""market town: shop rows with painted fronts, kiosks, market, fuel station, church, mosque, school with pitch, poles with wires. assets/town.blend
collections ke_shops_a..f (30 m row, front line y=0 facing +Y, buildings behind), ke_yards_a..d (tin houses and yards 26 x 22 m), ke_market, ke_fuel, ke_church, ke_mosque, ke_school, ke_pole"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *; import mats as MT
WALL = [(.62, .56, .44), (.055, .22, .10), (.50, .10, .05), (.64, .44, .10), (.10, .24, .46), (.60, .58, .54), (.52, .25, .20), (.18, .38, .40)]
NM = [f"w{i}" for i in range(8)] + ["tin", "tinr", "dark", "glass", "wood", "conc", "sign", "sign2", "cloth", "cloth2", "goods", "tank", "steel", "white", "lamp", "dirt", "chalk"]; I = {k: i for i, k in enumerate(NM)}
def mats():
    for i, c in enumerate(WALL):
        n = mat(f"ke_tw_w{i}"); p = n.pos(); z = n.sep(p)[2]; a, b = n.noise(p, .8, 6, .65), n.noise(n.scale(p, (3, 3, .4)), 1, 5, .65); q = n.mix(n.mul(n.ss(b, .55, .7), .45), c, (.20, .16, .12)); q = n.mix(n.mul(n.ss(n.add(z, n.mul(a, 1.6)), 6.4, 5.0), .55), q, (.32, .16, .09)); q = n.mix(n.mul(n.ss(a, .62, .70), .5), q, (.45, .42, .37)); n.out(n.bsdf(q, .85, normal=n.bump(a, .02)))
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
    if g.random() < .45: mb.box((x+w/2, (y0+y1)/2, h+.25), (w-.1, d, .10), I["conc"]); [mb.box((x+w/2, q, h+.4), (w, .16, .7), wl) for q in (y0+.1, y1-.1)]; [mb.box((q, (y0+y1)/2, h+.4), (.16, d, .7), wl) for q in (x+.12, x+w-.12)]; mb.lathe([(0, h+.3), (.75, h+.3), (.78, h+1.9), (.55, h+2.15), (.2, h+2.25), (0, h+2.25)], 12, I["tank"], (x+w*.3, y0+d*.4, 0)); [mb.tube([(x+w*q, y0+1+q, h+.3), (x+w*q, y0+1+q, h+1.6)], .03, 4, I["steel"]) for q in (.15, .5, .85)]; mb.tube([(x+w*.15, y0+1.15, h+1.5), (x+w*.85, y0+1.85, h+1.5)], .01, 3, I["steel"]); [mb.box((x+w*(.2+.12*i), y0+1.2+.12*i, h+1.15), (.55, .02, .7), int(g.choice([I["cloth"], I["cloth2"], I["white"], 2]))) for i in range(5)]
    else: gable(mb, x, x+w, y0, y1, h, d*.17, I["tin"] if g.random() < .7 else I["tinr"], .3, wall=wl); mb.tube([(x+w*.2, y0+d*.5, h+d*.17), (x+w*.2, y0+d*.5, h+d*.17+1.8)], .02, 4, I["steel"]); [mb.beam((x+w*.2-.5+.1*q, y0+d*.5, h+d*.17+1.2+.2*q), (x+w*.2+.5-.1*q, y0+d*.5, h+d*.17+1.2+.2*q), .02, .02, I["steel"]) for q in range(4)]
def row(g, W=30):
    mb = MB(); x = 0
    while x < W-3.5: w = min(g.uniform(4.2, 9.5), W-x); shop(mb, g, x, w-.15, g.uniform(7, 11), int(g.choice([1, 1, 2, 2, 3])) if w > 5.5 else 1, int(g.integers(8))); x += w
    for i in range(3): yard_bits(mb, g, g.uniform(3, W-3), -17 - g.uniform(0, 3))
    return mb
def yard_bits(mb, g, x, y):
    mb.lathe([(0, 0), (.6, 0), (.62, 1.3), (.4, 1.5), (0, 1.55)], 10, I["tank"], (x, y, 0)); mb.box((x+1.6, y+.3, .3), (1.4, .7, .6), I["wood"], g.uniform(0, 3)); mb.tube([(x-3, y, 0), (x-3, y, 1.9)], .04, 4, I["wood"]); mb.tube([(x-.8, y+.4, 0), (x-.8, y+.4, 1.9)], .04, 4, I["wood"]); mb.tube([(x-3, y, 1.85), (x-.8, y+.4, 1.85)], .012, 3, I["steel"]); [mb.box((x-2.7+.45*i, y+.08*i, 1.5), (.38, .02, .62), int(g.choice([I["cloth"], I["cloth2"], I["white"], 2, 3]))) for i in range(5)]
def kiosk(mb, g, x, y, rz=0):
    m = MB(); c = int(g.integers(8)); w = g.uniform(1.8, 3); m.box((0, 0, 1.1), (w, 1.7, 2.2), c); m.box((0, .87, 1.35), (w*.7, .06, .8), I["dark"]); m.box((0, 1.05, .92), (w*.8, .4, .06), I["wood"]); m.box((0, 1.05, 1.02), (w*.6, .3, .16), I["goods"]); m.raw([(-w/2-.2, 1.5, 2.15), (w/2+.2, 1.5, 2.15), (w/2+.2, -1.05, 2.5), (-w/2-.2, -1.05, 2.5)], [(0, 1, 2, 3)], I["tin"], [(0, 0), (w, 0), (w, 2.5), (0, 2.5)]); put(mb, m, x, y, rz)
def put(mb, m, x, y, rz, z=0):
    k, q = math.cos(rz), math.sin(rz); V = np.concatenate(m.v) @ np.array([[k, q, 0], [-q, k, 0], [0, 0, 1]]) + [x, y, z]; b = mb.n; mb.v.append(V); mb.uv.append(np.concatenate(m.uv)); mb.f += [tuple(i+b for i in p) for p in m.f]; mb.mi += m.mi; mb.sm += m.sm; mb.n += len(V)
def stall(mb, g, x, y, rz):
    m = MB(); w = 2.6; [m.beam((sx*w/2, sy*.9, 0), (sx*w/2, sy*.9, 2.1+.25*(sy < 0)), .05, .05, I["wood"]) for sx in (-1, 1) for sy in (-1, 1)]; m.box((0, .1, .75), (w-.1, 1.2, .08), I["wood"]); m.box((0, .1, .87), (w-.25, 1.05, .17), I["goods"]); c = int(g.choice([I["cloth"], I["cloth2"], I["white"], I["sign2"], 1, 3])); u = np.linspace(-1, 1, 5); m.grid(np.array([[(a*(w/2+.35), b*1.35, 2.2 - .12*b - .10*(1-a*a) + g.normal(0, .02)) for b in u] for a in u]), c); [m.box((g.uniform(-1.2, 1.2), 1.1, .2), (.5, .4, .35), I["goods"]) for _ in range(2)]; put(mb, m, x, y, rz)
def house(mb, g, x, y, rz, w=None, d=None):
    m = MB(); w, d = w or g.uniform(5, 8), d or g.uniform(4, 5.5); c = int(g.choice([0, 5, 6, 3, 7, I["tin"], I["tin"]])); m.box((0, 0, 1.25), (w, d, 2.5), c); gable(m, -w/2, w/2, -d/2, d/2, 2.5, d*.2, I["tin"] if g.random() < .72 else I["tinr"], .35, wall=c); m.box((w*.1, d/2+.02, 1.02), (.9, .05, 2.0), int(g.integers(8))); [m.box((q*w, d/2+.02, 1.45), (.8, .05, .8), I["glass"]) for q in (-.28, .35)]; m.box((0, d/2+.6, .06), (w*.8, 1.1, .12), I["conc"]); put(mb, m, x, y, rz)
def yards(g):
    mb = MB()
    for i in range(5): house(mb, g, (-8 + 8*(i % 3)) + g.uniform(-1, 1), (5.5 if i < 3 else -6) + g.uniform(-1, 1), g.choice([0, math.pi/2, math.pi]) + g.normal(0, .06))
    [yard_bits(mb, g, g.uniform(-8, 10), g.uniform(-2, 1)) for _ in range(2)]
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
def mosque(g):
    mb = MB(); mb.box((0, 0, 2.5), (12, 12, 5), I["white"]); mb.box((0, 0, 5.2), (12.4, 12.4, .4), 7); t = np.linspace(0, np.pi/2, 9); mb.lathe([(3.3, 5.3), (3.3, 6.0)] + [(3.4*math.cos(a), 6.0 + 3.6*math.sin(a)) for a in t], 20, 1); mb.tube([(0, 0, 9.5), (0, 0, 11)], .05, 5, I["steel"]); mb.lathe([(1.0, 0), (.95, 12), (1.5, 12.3), (1.5, 13.2), (.9, 13.3), (.85, 15.2), (1.1, 15.4), (.7, 16.4), (0, 18)], 12, I["white"], (7.6, 7.6, 0)); mb.lathe([(1.12, 15.3), (.8, 16.3), (0, 18.1)], 12, 1, (7.6, 7.6, 0)); [mb.box((x, 6.02, 2.1), (1.4, .06, 3), I["dark"]) for x in (-4, 0, 4)]; [mb.box((s*6.02, y, 2.8), (.06, 1.1, 2), I["glass"]) for s in (-1, 1) for y in (-4, 0, 4)]; return mb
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
