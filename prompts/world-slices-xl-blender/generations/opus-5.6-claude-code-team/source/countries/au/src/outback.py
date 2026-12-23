"""outback station: Southern Cross style windmill and tank, tin homestead, yards, campfire with logs, stock trailers for the road train. collections au_station (centred 0,0), au_rt_trailer, au_rt_dust, au_climber_rail"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
GALV, RUST, WOOD, DARK, WHITE, EMBER, CANVAS, GLASS, TYRE, YEL = range(10)
def mats():
    def tin(name, a, b, rust):
        n = mat(name); u, v, _ = n.sep(n.uv()); p = n.obj(); co = n.m("SINE", n.mul(u, 2*math.pi/.076)); f = n.noise(p, .8, 6, .65); st = n.noise(n.scale(p, (3, 3, .35)), 1, 5, .65); r = n.ss(n.add(n.mul(f, .6), n.mul(st, .4)), .60-rust, .68-rust); sh = n.ss(n.m("PINGPONG", n.m("DIVIDE", v, 1.8), .5), .008, .004); c = n.mix(n.noise(p, 9, 4, .6), a, b); c = n.mix(r, c, n.mix(n.noise(p, 14, 4, .7), (.16, .055, .022), (.33, .13, .05))); c = n.mix(sh, c, (.05, .045, .04)); return n.out(n.bsdf(c, n.mixf(r, .38, .9), n.mixf(r, .75, 0), n.bump(co, .012)))
    tin("au_ob_galv", (.42, .43, .43), (.55, .56, .55), .02); tin("au_ob_rust", (.36, .33, .30), (.42, .38, .34), .16); simple("au_ob_wood", (.21, .165, .125), .85, 0, .35, 5, .01); simple("au_ob_dark", (.02, .018, .016), .8); simple("au_ob_white", (.62, .60, .55), .55, 0, .2, 1.2)
    n = mat("au_ob_ember"); f = n.noise(n.obj(), 12, 4, .6); n.out(n.bsdf((.02, .015, .012), .9, emit=n.ramp(f, [(.42, (.4, .02, 0)), (.55, (1, .25, .03)), (.72, (1, .65, .22))]), estr=n.mul(n.ss(f, .40, .7), 18))); simple("au_ob_canvas", (.30, .27, .19), .9, 0, .2, 2); simple("au_ob_glass", (.03, .035, .04), .06); simple("au_ob_tyre", (.022, .021, .021), .85, 0, .2, 6); simple("au_ob_yellow", (.62, .36, .02), .35, 0, .1, 2)
    return [bpy.data.materials["au_ob_"+k] for k in ("galv", "rust", "wood", "dark", "white", "ember", "canvas", "glass", "tyre", "yellow")]

def windmill(c, M, x, y, H=11.5, R=2.3):
    mb = MB(); f = [(-1.25, -1.25), (1.25, -1.25), (1.25, 1.25), (-1.25, 1.25)]; P_ = lambda i, t: np.array([x + f[i][0]*(1-t*.9), y + f[i][1]*(1-t*.9), H*t])
    for i in range(4):
        mb.beam(P_(i, 0), P_(i, 1), .07, .07, GALV); ts = np.linspace(0, 1, 7)
        for a, b in zip(ts[:-1], ts[1:]): j = (i+1) % 4; mb.beam(P_(i, a), P_(j, b), .035, .02, GALV); mb.beam(P_(j, a), P_(i, b), .035, .02, GALV); mb.beam(P_(i, b), P_(j, b), .05, .04, GALV)
    mb.box((x, y, H*.93), (1.1, 1.1, .05), WOOD); mb.tube([(x, y, 0), (x, y, H)], .03, 6, GALV); mb.ob("au_mill_tower", c, M); m2 = MB(); nb = 20            # wheel turns about local Y
    for i in range(nb):
        a = 2*np.pi*i/nb; rr = np.linspace(R*.36, R, 4); w = np.interp(rr, [R*.36, R], [.16, .42]); row = []
        for s in (-1, 1): row.append(np.stack([rr*np.cos(a) - s*w/2*np.sin(a)*.86, np.full(4, s*.09), rr*np.sin(a) + s*w/2*np.cos(a)*.86], 1))
        m2.grid(np.stack(row), GALV); m2.beam((0, 0, 0), (R*.98*math.cos(a), .02, R*.98*math.sin(a)), .02, .02, GALV)
    for r in (R*.40, R*.93): a = np.linspace(0, 2*np.pi, 41); m2.tube(np.stack([r*np.cos(a), 0*a + .05, r*np.sin(a)], 1), .018, 5, GALV, cap=False)
    m2.tube([(0, -.25, 0), (0, .2, 0)], .12, 10, RUST); w = m2.ob("au_mill_wheel", c, M); w.location = (x, y + .75, H + .35); d = w.driver_add("rotation_euler", 1).driver; d.expression = "frame*0.0698131701"      # 20 turns in 1800 frames
    m3 = MB(); m3.box((0, .2, 0), (.35, .9, .4), RUST); m3.beam((0, -.2, 0), (0, -2.2, .1), .05, .05, GALV); m3.raw([(0, -1.5, -.05), (0, -2.9, -.45), (0, -2.9, .75), (0, -1.5, .3)], [(0, 1, 2, 3), (3, 2, 1, 0)], WHITE, [(0, 0), (1.4, 0), (1.4, 1.2), (0, 1)]); t = m3.ob("au_mill_tail", c, M); t.location = (x, y, H + .35)

def station(c, M):
    g = np.random.default_rng(2); mb = MB(); windmill(c, M, 12, 6); T = (17, 3); mb.lathe([(2.6, 0), (2.6, 2.3), (2.62, 2.32), (0, 2.75)], 40, RUST, (*T, 1.2)); [mb.box((T[0]+a, T[1], .6), (.25, 4.6, 1.2), WOOD) for a in (-2, -.7, .7, 2)]
    mb.box((0, 0, 1.55), (13, 7, 2.5), GALV); mb.box((0, 0, .15), (17, 11.5, .3), WOOD)                                                       # homestead: tin walls, wide veranda, hipped roof
    for z0, z1, a, b, c_, d in ((3.0, 5.0, 7.0, 4.1, 3.6, .3), (2.55, 3.05, 8.9, 6.1, 6.9, 4.0)): 
        A_ = [(-a, -b, z0), (a, -b, z0), (a, b, z0), (-a, b, z0)]; B_ = [(-c_, -d, z1), (c_, -d, z1), (c_, d, z1), (-c_, d, z1)]
        for i in range(4): j = (i+1) % 4; L = math.dist(A_[i], A_[j]); mb.raw([A_[i], A_[j], B_[j], B_[i]], [(0, 1, 2, 3)], RUST if z0 < 2.9 else GALV, [(0, 0), (L, 0), (L*.8, 3), (L*.2, 3)])
        mb.poly(B_, GALV)
    for x in np.linspace(-8.3, 8.3, 8):
        for y in (-5.6, 5.6): mb.box((x, y, 1.4), (.12, .12, 2.4), WOOD)
    for x in (-4.4, -1.6, 4.2): mb.box((x, -3.52, 1.8), (1.1, .06, 1.2), GLASS); mb.box((x, -3.55, 1.8), (1.25, .03, .06), WHITE)
    mb.box((1.4, -3.52, 1.35), (.95, .06, 2.05), WOOD); mb.box((-14, 9, 2.2), (9, 6, 4.4), RUST); mb.raw([(-18.8, 5.7, 4.4), (-9.2, 5.7, 4.4), (-9.2, 12.3, 5.4), (-18.8, 12.3, 5.4)], [(0, 1, 2, 3)], GALV, [(0, 0), (9.6, 0), (9.6, 6.6), (0, 6.6)]); mb.box((-14, 5.97, 1.7), (4.2, .06, 3.4), DARK)
    yard = [(20, -12), (46, -12), (46, 14), (24, 14)]                                                                                        # cattle yards
    for (a, b) in zip(yard, yard[1:] + yard[:1]):
        a, b = np.array(a, float), np.array(b, float); n = int(np.linalg.norm(b-a)/2.6)
        for i in range(n+1): p = a + (b-a)*i/n; mb.box((*p, .8), (.18, .18, 1.75), WOOD, rz=g.uniform(0, 1))
        for z in (.4, .85, 1.3): mb.beam((*a, z), (*b, z + g.uniform(-.04, .04)), .05, .15, WOOD)
    fx, fy = -8, -15                                                                                                                          # campfire
    for k in range(9): a = 6.28*k/9; mb.lathe([(0, 0), (.16, .02), (.18, .12), (.08, .2), (0, .21)], 8, DARK, (fx+.62*math.cos(a), fy+.62*math.sin(a), 0))
    mb.lathe([(0, .16), (.35, .1), (.5, 0)], 16, EMBER, (fx, fy, 0)); [mb.tube([(fx+.65*math.cos(a), fy+.65*math.sin(a), .06), (fx+.04*math.cos(a), fy+.04*math.sin(a), .38)], .05, 7, WOOD) for a in g.uniform(0, 6.28, 7)]; [mb.tube([(fx+math.cos(a)*2.1-math.sin(a)*.9, fy+math.sin(a)*2.1+math.cos(a)*.9, .22), (fx+math.cos(a)*2.1+math.sin(a)*.9, fy+math.sin(a)*2.1-math.cos(a)*.9, .22)], .22, 10, WOOD) for a in (.4, 2.2, 4.1)]; [mb.tube([(fx+3.6+i*1.1, fy-1, .14), (fx+3.8+i*1.1, fy+.9, .14)], .20, 10, CANVAS) for i in range(2)]
    mb.ob("au_station_mesh", c, M); li = bpy.data.objects.new("au_campfire", bpy.data.lights.new("au_campfire", "POINT")); li.data.energy, li.data.color, li.data.shadow_soft_size = 160, (1, .45, .13), .2; li.location = (fx, fy, .8); c.objects.link(li)

def trailer(c, M):
    """three-axle cattle crate, 12.5 m, two decks"""
    mb = MB(); L, W = 12.4, 2.45; mb.box((0, 0, 1.25), (W, L, .22), DARK)
    for z in np.arange(1.45, 4.2, .19): [mb.box((s*W/2, 0, z), (.05, L, .10), GALV) for s in (-1, 1)]; [mb.box((0, s*L/2, z), (W, .05, .10), GALV) for s in (-1, 1)]
    for y in np.linspace(-L/2, L/2, 11): [mb.box((s*W/2, y, 2.8), (.09, .09, 2.9), WHITE) for s in (-1, 1)]
    mb.box((0, 0, 2.75), (W-.1, L, .08), DARK); mb.box((0, 0, 4.25), (W+.05, L+.05, .06), WHITE)
    for y in (-4.9, -3.65, -2.4, 4.6, 3.35):
        for s in (-1, 1): t = [(s*(W/2-.34), y, .52), (s*(W/2+.0), y, .52)]; mb.tube(t, .52, 22, TYRE); mb.tube([(s*(W/2-.36), y, .52), (s*(W/2+.01), y, .52)], .27, 14, WHITE)
    for s in (-1, 1): mb.box((s*.9, -L/2-.02, 1.2), (.35, .03, .14), EMBER)
    return mb.ob("au_trailer_mesh", c, M)

def train(c, M, end):
    """double-deck suburban car, 20 m, front +Y"""
    mb = MB(); W = 3.04; sec = [(-W/2, .95), (-W/2, 3.9), (-1.15, 4.32), (1.15, 4.32), (W/2, 3.9), (W/2, .95)]; ys = [-9.9, 9.0 if end else 9.9]
    for (x0, z0), (x1, z1) in zip(sec, sec[1:]): L = ys[1]-ys[0]; mb.raw([(x0, ys[0], z0), (x0, ys[1], z0), (x1, ys[1], z1), (x1, ys[0], z1)], [(3, 2, 1, 0)], GALV, [(0, 0), (L, 0), (L, 1), (0, 1)])
    for s_ in (-1, 1):
        for z in (1.62, 3.12): [mb.box((s_*W/2, y, z), (.05, 1.75, .80), GLASS) for y in np.arange(-5.4, 5.5, 1.98)]
        for y in (-7.6, 7.4): mb.box((s_*W/2, y, 2.35), (.06, 1.5, 2.3), YEL); mb.box((s_*W/2, y, 2.8), (.08, 1.0, 1.0), GLASS)
    mb.box((0, -9.9, 2.4), (W-.1, .05, 2.9), DARK)
    if end: V = [(-W/2, 9.0, .95), (W/2, 9.0, .95), (W/2, 9.0, 3.9), (-W/2, 9.0, 3.9), (-W/2+.15, 9.9, .95), (W/2-.15, 9.9, .95), (W/2-.35, 9.55, 3.6), (-W/2+.35, 9.55, 3.6)]; mb.raw(V, [(4, 5, 6, 7), (0, 4, 7, 3), (5, 1, 2, 6), (7, 6, 2, 3)], YEL, [(0, 0)]*8); mb.box((0, 9.74, 2.75), (2.0, .25, 1.0), GLASS); [mb.box((s_*.95, 9.9, 1.35), (.35, .1, .2), EMBER) for s_ in (-1, 1)]
    else: mb.box((0, 9.9, 2.4), (W-.1, .05, 2.9), DARK)
    for y in (-7, 7):
        for d in (-1.2, 1.2): [mb.tube([(s_*.62, y+d, .46), (s_*.82, y+d, .46)], .46, 16, DARK) for s_ in (-1, 1)]
        mb.box((0, y, .6), (2.1, 3.6, .35), DARK)
    mb.box((0, 0, .75), (2.6, 9, .5), DARK); return mb.ob("au_train_" + c.name[-3:], c, M)

def plume(c):
    """dust behind the road train: one box of cheap volume in object space, thick at the wheels and spreading backwards"""
    n = mat("au_rt_plume"); p = n.obj(); x, y, z = n.sep(p); fr = n.new("ShaderNodeValue"); d = fr.outputs[0].driver_add("default_value").driver; d.expression = "(frame%1800)*0.62"; q = n.v("ADD", p, n.comb(0, fr.outputs[0], 0)); t = n.remap(y, 0, -62, 0, 1); a = n.noise(n.scale(q, (1, .8, 1.2)), .17, 4, .62); wd_ = n.add(1.6, n.mul(t, 5.4)); ht = n.add(1.2, n.mul(t, 6.0)); f = n.mul(n.ss(n.m("DIVIDE", n.m("ABSOLUTE", x), wd_), 1, .35), n.ss(n.m("DIVIDE", z, ht), 1, .15)); f = n.mul(n.mul(f, n.ss(a, .38, .68)), n.mul(n.ss(t, 1, .35), n.ss(t, 0, .04)))
    v = n.new("ShaderNodeVolumePrincipled"); n.set(v.inputs["Color"], (.80, .42, .22)); n.set(v.inputs["Density"], n.mul(f, .22)); o = n.new("ShaderNodeOutputMaterial"); n.set(o.inputs[1], v.outputs[0]); m = bpy.data.materials["au_rt_plume"]; m.cycles.volume_step_rate = 5; mb = MB(); mb.box((0, -31, 3.8), (14, 62, 7.8)); return mb.ob("au_plume_mesh", c, [m])

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); M = mats(); sc = bpy.context.scene.collection; C = {k: coll(k, sc) for k in ("au_station", "au_rt_trailer", "au_rt_dust", "au_train_end", "au_train_mid")}; station(C["au_station"], M); trailer(C["au_rt_trailer"], M); plume(C["au_rt_dust"]); train(C["au_train_end"], M, True); train(C["au_train_mid"], M, False); print("OUTBACK tris", sum(tris(o.data) for o in bpy.data.objects if o.type == "MESH")); ws.save("countries/au/assets/outback.blend")
