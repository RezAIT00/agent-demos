"""light vehicles for everything beyond about 100 m, own models. blender -b --python shared/gen/litecars.py -> shared/traffic_lite.blend
collections: lite_<kind> one vehicle each; LITE_CARS, LITE_KENYA, LITE_AUSTRALIA, LITE_ASIA = ready mixes for flow.traffic (children = models). front = +Y, origin on the ground, paint varies per instance.
materials lv_head and lv_tail are the lamps: drive their emission strength with your night value (append, don't link, if you want that)."""
import sys, os, math; R = r"{{FOLDER}}"; sys.path.insert(0, os.path.join(R, "countries", "ke", "src"))
from a5 import *
PAINT, GLASS, TYRE, DARK, HEAD, TAIL, TRIM, CARGO, SKIN, CLOTH = range(10)
def body(mb, st, W, paint=PAINT, glass=GLASS, zb=.28):
    """st: (y, belt z, roof z, belt half width factor, roof half width factor)"""
    S = []
    for y, b, r, wb, wr in st: h = W/2; S.append([(0, y, zb), (h*wb*.94, y, zb), (h*wb, y, zb+.22), (h*wb, y, b), (h*wr, y, r), (h*wr*.8, y, r+.035), (0, y, r+.05)])
    S = np.array(S); n = len(S)
    for sg in (1, -1):
        V = S*[sg, 1, 1]; 
        for i in range(n-1):
            for j in range(6):
                q = [V[i, j], V[i+1, j], V[i+1, j+1], V[i, j+1]]; q = q[::-1] if sg > 0 else q; h0, h1 = st[i][2]-st[i][1], st[i+1][2]-st[i+1][1]; m = paint
                if j == 3 and max(h0, h1) > .25: m = glass
                if j >= 4 and abs(st[i][2]-st[i+1][2]) > .28 and min(h0, h1) < .2: m = glass
                mb.raw(q, [(0, 1, 2, 3)], m)
        for i, f in ((0, 1), (n-1, -1)): p = [V[i, j] for j in range(7)]; mb.poly(p if (f*sg > 0) == (True) else p[::-1], paint)
def wheels(mb, W, ys, r=.33, w=.22, dbl=False):
    for y in ys:
        for s in (-1, 1): a = np.linspace(0, 2*np.pi, 13)[:-1]; x0, x1 = s*(W/2 - w), s*(W/2+.01); V = [(x, y + r*math.cos(t), r + r*math.sin(t)) for x in (x0, x1) for t in a]; F = [(i, (i+1) % 12, 12+(i+1) % 12, 12+i) for i in range(12)]; F = F if s < 0 else [f[::-1] for f in F]; mb.raw(V, F + [tuple(range(12, 24)) if s > 0 else tuple(range(12, 24))[::-1]], TYRE); a2 = a; mb.raw([(x1 + s*.005, y + r*.58*math.cos(t), r + r*.58*math.sin(t)) for t in a], [tuple(range(12)) if s > 0 else tuple(range(12))[::-1]], TRIM)
def lamps(mb, W, y0, y1, z=.68, w=.30):
    for s in (-1, 1): mb.box((s*(W/2-.25), y1+.01, z), (w, .06, .14), HEAD); mb.box((s*(W/2-.22), y0-.01, z+.08), (w*.8, .06, .16), TAIL)
def pillars(mb, st, W, ys, r=.05):
    for y in ys: b = np.interp(y, [s[0] for s in st], [s[1] for s in st]); r1 = np.interp(y, [s[0] for s in st], [s[2] for s in st]); wb = np.interp(y, [s[0] for s in st], [s[3] for s in st]); wr = np.interp(y, [s[0] for s in st], [s[4] for s in st]); [mb.beam((s*W/2*wb, y, b), (s*W/2*wr, y, r1), .035, .10, PAINT) for s in (-1, 1)]
def car(kind):
    mb = MB(); hw = lambda st, W, ys, r=.33: (body(mb, st, W), pillars(mb, st, W, ys), lamps(mb, W, st[0][0], st[-1][0]))
    if kind == "sedan": W = 1.8; st = [(-2.3, .82, .84, .9, .86), (-2.2, .95, .97, .97, .9), (-1.5, .97, 1.0, 1, .88), (-.95, .95, 1.42, 1, .74), (.25, .93, 1.45, 1, .74), (1.0, .92, .97, 1, .88), (2.0, .80, .82, .96, .86), (2.28, .62, .64, .86, .8)]; hw(st, W, (-.45,)); wheels(mb, W, (-1.4, 1.42))
    elif kind == "hatch": W = 1.74; st = [(-1.98, .85, .9, .92, .86), (-1.85, .95, 1.1, 1, .8), (-1.45, .95, 1.46, 1, .76), (.15, .93, 1.5, 1, .76), (.95, .92, .98, 1, .88), (1.75, .80, .83, .96, .86), (2.0, .62, .64, .86, .8)]; hw(st, W, (-.9, -.2)); wheels(mb, W, (-1.25, 1.25))
    elif kind == "suv": W = 1.9; st = [(-2.3, .98, 1.02, .94, .88), (-2.25, 1.05, 1.72, .98, .84), (-1.5, 1.05, 1.82, 1, .84), (.35, 1.05, 1.82, 1, .84), (.95, 1.04, 1.12, 1, .92), (2.05, 1.0, 1.04, .98, .9), (2.3, .72, .74, .92, .86)]; hw(st, W, (-1.3, -.4)); wheels(mb, W, (-1.4, 1.45), .39, .26); mb.box((0, -2.36, .95), (.6, .18, .62), TYRE)
    elif kind in ("ute", "pickup"):
        W = 1.85; st = [(-.35, 1.0, 1.02, 1, .84), (-.3, 1.0, 1.7, 1, .82), (.5, 1.0, 1.74, 1, .82), (1.05, .98, 1.06, 1, .9), (2.25, .92, .95, .97, .88), (2.5, .68, .7, .9, .85)]; hw(st, W, (.1,)); wheels(mb, W, (-1.6, 1.6), .37, .25); mb.box((0, -1.45, .62), (1.8, 2.3, .16), DARK); [mb.box((s*.89, -1.45, .88), (.06, 2.3, .40), PAINT) for s in (-1, 1)]; mb.box((0, -2.6, .88), (1.8, .06, .40), PAINT); mb.box((0, -.32, .88), (1.8, .06, .40), PAINT)
        for s in (-1, 1): mb.box((s*.7, -2.65, .8), (.25, .05, .14), TAIL)
        g = np.random.default_rng(3); [mb.box((g.uniform(-.5, .5), g.uniform(-2.2, -.8), .95 + .22*(i % 3)), (g.uniform(.4, .8), g.uniform(.4, .8), .34), CARGO, g.uniform(0, 1)) for i in range(6)]
    elif kind in ("van", "matatu"):
        W = 1.92; st = [(-2.65, 1.15, 2.05, .95, .84), (-2.55, 1.15, 2.2, 1, .86), (.9, 1.15, 2.24, 1, .86), (1.55, 1.12, 2.1, 1, .82), (2.15, 1.08, 1.16, 1, .9), (2.55, .92, .95, .96, .88), (2.68, .66, .68, .9, .86)]; hw(st, W, (-1.7, -.8, .1, .95)); wheels(mb, W, (-1.75, 1.75), .35, .24)
        if kind == "matatu":                                             # painted sides, luggage on the roof, conductor's rail
            for s in (-1, 1): mb.box((s*.965, -.6, .92), (.02, 3.6, .26), CLOTH); mb.box((s*.968, -.6, .68), (.02, 3.6, .10), TRIM); mb.box((s*.92, -.5, 2.16), (.02, 2.6, .16), CARGO)
            g = np.random.default_rng(5); [mb.beam((s*.7, -2.3, 2.42), (s*.7, .5, 2.42), .04, .04, DARK) for s in (-1, 1)]; [mb.box((g.uniform(-.45, .45), -2.1 + .42*i, 2.45), (g.uniform(.4, .8), g.uniform(.35, .5), g.uniform(.2, .4)), CARGO if i % 2 else CLOTH, g.uniform(-.3, .3)) for i in range(6)]
    elif kind in ("bus", "coach"):
        W = 2.5; st = [(-5.6, 1.35, 2.95, .97, .9), (-5.5, 1.35, 3.1, 1, .93), (5.1, 1.35, 3.1, 1, .93), (5.6, 1.2, 2.9, .98, .88), (5.75, 1.0, 1.1, .95, .9)]; body(mb, st, W, zb=.36); [mb.beam((s*1.25, y, 1.35), (s*1.17, y, 3.08), .04, .13, PAINT) for s in (-1, 1) for y in np.arange(-5.2, 5.2, 1.5)]; lamps(mb, W, -5.62, 5.76, .8, .4); wheels(mb, W, (-3.3, 3.5), .5, .32); [mb.box((s*1.255, 0, .95), (.02, 10.4, .26), CLOTH) for s in (-1, 1)]; mb.box((0, -1.5, 3.25), (1.6, 2.4, .22), DARK)
    elif kind == "truck":
        W = 2.4; st = [(2.0, 1.55, 1.6, .96, .9), (2.05, 1.55, 2.75, 1, .9), (3.35, 1.55, 2.8, 1, .9), (3.75, 1.45, 1.6, 1, .94), (3.85, .9, .95, .97, .94)]; body(mb, st, W, zb=.5); lamps(mb, W, -4.6, 3.86, .9, .4); wheels(mb, W, (-3.2, -2.1, 2.9), .5, .34); mb.box((0, -1.4, 1.05), (.9, 6.4, .25), DARK); mb.box((0, -1.4, 1.28), (2.4, 6.4, .14), DARK); mb.grid(np.array([[(1.18*math.cos(t)*(1 if abs(math.cos(t)) < .8 else 1), y, 1.35 + 1.75*max(0, math.sin(t))**.55) for t in np.linspace(0, np.pi, 11)] for y in np.linspace(-4.55, 1.75, 10)]) + np.random.default_rng(1).normal(0, .012, (10, 11, 3)), CLOTH); [mb.poly([(1.18*math.cos(t), y, 1.35 + 1.75*max(0, math.sin(t))**.55) for t in np.linspace(0, np.pi, 11)][::(1 if y > 0 else -1)], CLOTH) for y in (-4.55, 1.75)]
    elif kind == "lorry":                                                 # box body
        W = 2.4; st = [(2.0, 1.55, 1.6, .96, .9), (2.05, 1.55, 2.75, 1, .9), (3.35, 1.55, 2.8, 1, .9), (3.75, 1.45, 1.6, 1, .94), (3.85, .9, .95, .97, .94)]; body(mb, st, W, zb=.5); lamps(mb, W, -4.6, 3.86, .9, .4); wheels(mb, W, (-3.0, 2.9), .5, .34); mb.box((0, -1.4, 1.05), (.9, 6.4, .25), DARK); mb.box((0, -1.4, 2.35), (2.45, 6.4, 2.3), TRIM); [mb.box((s*1.235, -1.4, 2.4), (.012, 5.2, 1.1), PAINT) for s in (-1, 1)]
    elif kind in ("boda", "scooter"):                                      # motorbike, rider and passenger
        for y in (-.62, .62): a = np.linspace(0, 2*np.pi, 15); mb.tube(np.stack([0*a, y + .27*np.cos(a), .30 + .27*np.sin(a)], 1), .045, 5, TYRE, cap=False)
        mb.box((0, -.2, .72), (.24, .85, .12), DARK); mb.tube([(0, -.1, .62), (0, .3, .80), (0, .36, .70)], [.10, .14, .06], 7, PAINT); mb.tube([(0, .62, .3), (0, .40, .98)], .03, 5, DARK); mb.tube([(-.32, .34, 1.02), (.32, .34, 1.02)], .018, 4, DARK); mb.box((0, .02, .40), (.22, .4, .3), DARK); mb.box((0, .52, .82), (.16, .08, .16), HEAD); mb.box((0, -.66, .7), (.12, .04, .07), TAIL)
        for y, cl in ((.02, CLOTH), (-.38, CARGO)): mb.tube([(0, y-.05, .80), (0, y, 1.1), (0, y+.03, 1.36)], [.15, .17, .13], 7, cl); mb.lathe([(0, 1.42), (.10, 1.47), (.115, 1.57), (.08, 1.67), (0, 1.70)], 8, SKIN if y < 0 else TRIM, (0, y+.05, 0)); [mb.tube([(s*.10, y, .82), (s*.20, y+.38, .74), (s*.18, y+.30, .36)], [.085, .07, .05], 6, DARK) for s in (-1, 1)]; [mb.tube([(s*.17, y+.03, 1.30), (s*.24, y+.18, 1.12), (s*.22, y+.34, 1.04)], [.05, .042, .035], 5, cl) for s in (-1, 1)]
    return mb
KINDS = ["sedan", "hatch", "suv", "ute", "van", "matatu", "bus", "truck", "lorry", "boda"]; MIX = dict(LITE_CARS=["sedan", "hatch", "suv", "van", "sedan", "ute"], LITE_KENYA=["matatu", "boda", "truck", "matatu", "ute", "hatch", "boda", "bus", "matatu", "suv"], LITE_AUSTRALIA=["hatch", "suv", "ute", "sedan", "bus", "van", "suv", "lorry", "hatch"], LITE_ASIA=["hatch", "van", "truck", "boda", "sedan", "bus", "boda", "truck"])
if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); r = bpy.context.scene.collection; pal = [(.55, .54, .52), (.045, .047, .05), (.20, .21, .22), (.42, .028, .022), (.035, .09, .22), (.58, .56, .50), (.33, .33, .33), (.60, .33, .03), (.03, .16, .12), (.48, .40, .27)]
    n = mat("lv_paint"); rd = n.rnd(); c = n.ramp(rd, [(i/len(pal), q) for i, q in enumerate(pal)], "CONSTANT"); d = n.noise(n.obj(), 1.6, 5, .6); z = n.sep(n.obj())[2]; c = n.mix(n.mul(n.ss(n.add(z, n.mul(d, .5)), 1.0, .5), .45), c, (.26, .19, .125)); n.out(n.bsdf(c, .32, .15, spec=.5, coat=.5)); simple("lv_glass", (.018, .022, .026), .08, 0, .2); simple("lv_tyre", (.022, .021, .02), .85); simple("lv_dark", (.035, .034, .033), .7)
    n = mat("lv_head"); n.out(n.bsdf((.7, .7, .68), .15, emit=(1, .90, .72), estr=.3)); n = mat("lv_tail"); n.out(n.bsdf((.35, .01, .01), .25, emit=(1, .03, .01), estr=.15)); simple("lv_trim", (.52, .52, .50), .4, .2)
    for nm, sh, cols in (("lv_cargo", 7.7, [(.10, .17, .36), (.45, .30, .09), (.50, .47, .38), (.36, .05, .04), (.09, .24, .10)]), ("lv_cloth", 3.3, [(.60, .06, .04), (.72, .45, .03), (.05, .22, .48), (.10, .34, .12), (.55, .10, .36), (.36, .33, .24)])): n = mat(nm); n.out(n.bsdf(n.ramp(n.m("FRACT", n.mul(n.rnd(), sh)), [(i/len(cols), q) for i, q in enumerate(cols)], "CONSTANT"), .75))
    simple("lv_skin", (.12, .065, .042), .6); M = [bpy.data.materials["lv_"+k] for k in ("paint", "glass", "tyre", "dark", "head", "tail", "trim", "cargo", "skin", "cloth")]; OB = {}
    for k in KINDS: c = coll("lite_" + k, r); OB[k] = car(k).ob("lite_" + k, c, M); print("CAR", k, tris(OB[k].data), [round(v, 2) for v in OB[k].dimensions])
    for k, l in MIX.items():
        c = coll(k, r); c.use_fake_user = True
        for i, q in enumerate(l): c.objects.link(bpy.data.objects.new(f"{k}_{i:02d}_{q}", OB[q].data))
    ws.save("shared/traffic_lite.blend")
