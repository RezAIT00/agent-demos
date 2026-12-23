"""green and gold Sydney ferries (own models): the 70 m double-ended Manly boat and the small harbour boat. Origin on the waterline, bow +Y"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
GREEN, CREAM, GOLD, GLASS, DECK, DARK, WOOD, WHITE, ORANGE, WARM = range(10)
def mats():
    simple("au_fe_green", (.012, .085, .045), .28, 0, .15, .6, coat=.4); simple("au_fe_cream", (.74, .64, .42), .38, 0, .10, .5, coat=.2); simple("au_fe_gold", (.70, .40, .045), .35, 0, .1, 1)
    n = mat("au_fe_glass"); w = n.bump(n.noise(n.obj(), 1.2, 1), .01); fr = n.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.5; n.set(fr.inputs["Normal"], w); n.out(n.mixs(n.add(fr.outputs[0], .06), n.shader("BsdfTransparent", Color=(.42, .48, .47)), n.shader("BsdfGlossy", Roughness=.03, Normal=w)))
    simple("au_fe_deck", (.10, .16, .13), .7, 0, .2, 1.5); simple("au_fe_dark", (.02, .02, .02), .5); simple("au_fe_wood", (.24, .12, .055), .45, 0, .3, 5); simple("au_fe_white", (.78, .78, .74), .4); simple("au_fe_orange", (.75, .13, .02), .5)
    n = mat("au_fe_warm"); n.out(n.shader("Emission", Color=(1, .72, .42), Strength=3.0)); return [bpy.data.materials["au_fe_"+k] for k in ("green", "cream", "gold", "glass", "deck", "dark", "wood", "white", "orange", "warm")]

def ferry(name, c, M, L, B, fb, dk, decks, dbl=True, funnels=2):
    """L length, B beam, fb freeboard, dk draft, decks [(length frac, width frac, height)]"""
    mb = MB(); ny = 61; y = np.linspace(-1, 1, ny); hb = lambda e: B/2*np.maximum(1 - np.abs(e)**(3.0 if dbl else 2.6), 0)**.62; sheer = lambda e: fb + .9*np.abs(e)**3*(L/70)**.5
    lev = np.array([-1, -.72, -.35, 0, .28, .60, .82, 1.0]); V = np.zeros((len(lev), ny*2, 3)); 
    for i, q in enumerate(lev):
        z = np.where(q < 0, q*dk, q*sheer(y)); k = np.where(q < 0, (1+q*.96)**.45, 1 + .05*q); e = y*(1 - .10*(1-q)*.5*(1)); b = hb(y)*k*np.clip(1 - (1-q)*.25*np.abs(y)**2, 0, 1); V[i, :ny] = np.stack([b + .02, e*L/2, z], 1); V[i, ny:] = np.stack([-b - .02, e*L/2, z], 1)[::-1]
    for a, b, m in ((0, 3, DARK), (3, 5, GREEN), (5, 6, GOLD), (6, 7, GREEN)): mb.grid(V[a:b+1], m, close=True, flip=False)
    zt = sheer(y); mb.grid(np.stack([np.stack([-hb(y)*1.04, y*L/2, zt-.05], 1), np.stack([hb(y)*1.04, y*L/2, zt-.05], 1)]), DECK, flip=True)
    for sg in (-1, 1): mb.tube(np.stack([sg*(hb(y)*1.05+.05), y*L/2, zt-.02], 1)[1:-1], .13, 6, WOOD); mb.tube(np.stack([sg*(hb(y)*1.03+.06), y*L/2*.995, zt*.62], 1)[1:-1], .16, 6, DARK)
    z0 = fb; prev = None; seats = []
    for di, (lf, wf, h) in enumerate(decks):
        n = 72; a = np.linspace(0, 2*np.pi, n, endpoint=False); ex = .28; sx = np.sign(np.cos(a))*np.abs(np.cos(a))**ex*B/2*wf; sy = np.sign(np.sin(a))*np.abs(np.sin(a))**(ex*1.6)*L/2*lf; O = np.stack([sx, sy], 1); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([O, O[:1]]), axis=0), axis=1))]
        m = max(24, int(s[-1]/1.25)); u = np.linspace(0, s[-1], m, endpoint=False); O = np.stack([np.interp(u, s, np.r_[sx, sx[0]]), np.interp(u, s, np.r_[sy, sy[0]])], 1); ring = lambda k, z: np.c_[O*k, np.full(m, z)]
        w0, w1 = z0 + .95, z0 + h - .55; mb.grid(np.stack([ring(1, z0), ring(1, w0)]), CREAM if di or L < 40 else GREEN, close=True, smooth=False); mb.grid(np.stack([ring(.995, w0), ring(.995, w1)]), GLASS, close=True, smooth=False); mb.grid(np.stack([ring(1, w1), ring(1, z0+h)]), CREAM, close=True, smooth=False)
        for i in range(m): p, q = O[i], O[(i+1) % m]; mb.beam((*p, w0), (*p, w1), .13, .13, CREAM); mb.beam((*p, w0), (*q, w0), .10, .08, WOOD); mb.beam((*p, w1), (*q, w1), .10, .08, CREAM)
        ov = 1.04; zt = z0 + h; mb.grid(np.stack([ring(ov, zt), ring(ov, zt+.16)]), GOLD if di == 0 else CREAM, close=True, smooth=False); mb.poly(ring(ov, zt+.16), DECK if di < len(decks)-1 else WHITE); mb.poly(ring(ov, zt)[::-1], WHITE)
        mb.box((0, 0, z0 + h - .10), (B*wf*.5, L*lf*.8, .03), WARM); mb.box((0, 0, z0+1.3), (B*wf*.16, L*lf*.5, 2.4), WOOD)                         # ceiling light, central stair core
        for yy in np.arange(-L*lf*.40, L*lf*.40, 1.7):
            for sg in (-1, 1): mb.box((sg*B*wf*.27, yy, z0+.45), (B*wf*.26, .5, .5), WOOD); mb.box((sg*B*wf*.27, yy+.22, z0+.85), (B*wf*.26, .07, .55), WOOD)
        if di < len(decks)-1 or L > 40:                                 # open deck rail
            lo = ring(ov*.985, zt+.16)
            for hh in (.5, 1.05): 
                for i in range(0, m): a_, b_ = lo[i] + [0, 0, hh], lo[(i+1) % m] + [0, 0, hh]; mb.beam(a_, b_, .045, .045, WHITE)
            for i in range(0, m, 1): mb.beam(lo[i], lo[i]+[0, 0, 1.05], .05, .05, WHITE)
        z0 = zt + .16
    e = decks[-1][0]*L/2; k = L/70
    for sg in ((1, -1) if dbl else (1,)):                               # wheelhouses
        y0 = sg*e*(.80 if L > 40 else .55); ww, wl, wh = B*.30, 3.4*max(k, .7), 2.5; mb.box((0, y0, z0+.45), (ww, wl, .9), CREAM); mb.box((0, y0, z0+.9+.55), (ww-.1, wl-.1, 1.1), GLASS); mb.box((0, y0, z0+2.1), (ww+.5, wl+.6, .18), CREAM)
        for a_ in (-1, -.33, .33, 1):
            for b_ in (-1, 1): mb.box((a_*ww/2, y0+b_*wl/2, z0+1.45), (.1, .1, 1.2), CREAM)
        mb.tube([(0, y0 - sg*1.5, z0+2.1), (0, y0 - sg*1.8, z0+2.1+6*max(k, .6))], [.09, .05], 6, WHITE); mb.beam((-1.2, y0-sg*1.7, z0+5.2), (1.2, y0-sg*1.7, z0+5.2), .07, .07, WHITE); mb.box((0, y0-sg*1.5, z0+3.1), (1.6, .22, .16), WHITE)
    for i in range(funnels):
        y0 = (i - (funnels-1)/2)*L*.16; t = np.linspace(0, 2*np.pi, 28, endpoint=False); fr = lambda s, z, d: np.stack([np.cos(t)*1.25*k**.5*s, np.sin(t)*2.1*k**.5*s + y0 + d, np.full(28, z)], 1); H = 5.4*k**.6; mb.grid(np.stack([fr(1, z0, 0), fr(.97, z0+H*.66, 0)]), GREEN, close=True); mb.grid(np.stack([fr(.97, z0+H*.66, 0), fr(.96, z0+H*.8, 0)]), GOLD, close=True); mb.grid(np.stack([fr(.96, z0+H*.8, 0), fr(.95, z0+H, 0), fr(.8, z0+H, 0), fr(.8, z0+H-.8, 0)]), DARK, close=True)
    for sg in (-1, 1):
        for yy in np.linspace(-.55, .55, 7 if L > 40 else 4): mb.lathe([(.38, 0), (.45, .07), (.38, .14), (.31, .07), (.38, 0)], 14, ORANGE, (0, 0, 0)); q = mb.v[-1]; mb.v[-1] = np.stack([q[:, 2]*sg + sg*(B/2*decks[0][1]*1.02), q[:, 0] + yy*L*decks[0][0]*.5*1.3, q[:, 1] + fb + 1.9 - .4], 1)
        for yy in np.linspace(-.3, .3, 4 if L > 40 else 0): mb.tube([(sg*B*.30, yy*L-1.2, z0+.5), (sg*B*.30, yy*L+1.2, z0+.5)], .42, 10, WHITE)
    return mb.ob(name, c, M)

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); M = mats(); sc = bpy.context.scene.collection; tot = 0
    for nm, a in (("au_ferry_manly", (70.4, 13.0, 3.2, 3.2, [(.86, .97, 3.0), (.78, .93, 2.8)], True, 2)), ("au_ferry_inner", (27.0, 9.0, 1.7, 1.3, [(.84, .95, 2.6), (.60, .84, 2.5)], False, 0))):
        c = coll(nm, sc); o = ferry(nm, c, M, *a); tot += tris(o.data)
        if "-prev" in sys.argv and nm.endswith("inner"): o.location = (22, 6, 0)
    print("FERRY tris", tot); ws.save("countries/au/assets/ferry.blend")
