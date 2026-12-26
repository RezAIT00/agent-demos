"""CC0 street and facade props (Poly Haven), plus own drain pipes and cable bundles: the dirt that makes it a photographed city"""
import bpy, os, math, numpy as np
import fr_motion as M
from fr_mats import DL
FX = 21.
def load(d, names):
    with bpy.data.libraries.load(os.path.join(DL, "models", d, d+".blend"), link=False) as (a, b): b.objects = [n for n in a.objects if n in names]
    out = [o.data for o in b.objects if o]
    for o in list(b.objects):
        if o: o.data.name = "FR_prop_"+o.data.name; bpy.data.objects.remove(o)
    for me in out:
        for m in me.materials:
            if m and not m.name.startswith("FR_"): m.name = "FR_"+m.name
    return out
def props(E, coll, obj, slots, q, log):
    from fr_build import Mesh; from fr_neon import sweep
    c = coll("FR_props"); r = np.random.default_rng(31); n = 0
    ac = load("exterior_aircon_unit", ["exterior_aircon_unit", "exterior_aircon_unit_rusted"]); hyd = load("fire_hydrant", ["fire_hydrant", "fire_hydrant_chain", "fire_hydrant_cap_01", "fire_hydrant_cap_02", "fire_hydrant_cap_03"]); u1 = load("utility_box_01", ["utility_box_01_box_low"]); u2 = load("utility_box_02", ["utility_box_02"]); pb = load("power_box_01", ["power_box_01_box", "power_box_01_door"]); car = load("covered_car", ["covered_car"])
    # air conditioners on the piers
    FH = dict(brick=3.35, deco=3.75, ribbon=3.6); BW = dict(brick=2.55, deco=2.9, ribbon=3.6)
    for b in q:
        s0 = M.SLABS[b["slab"]]; o = bpy.data.objects.get("FR_b%02d_%d%s" % (b["slab"], b["row"], "r" if b["side"] > 0 else "l"))
        if b["row"] or o is None or not -30 < s0 < 130: continue
        sty, W, H = o["sty"], o["W"], min(o["H"], 60); rot = 0 if b["side"] > 0 else math.pi; fl = 1 if b["side"] > 0 else -1; wx = lambda x, y: (b["side"]*FX+fl*x, M.L/2+fl*y)
        g = Mesh()                                      # drain pipes with brackets, one crooked
        for y in (-W/2+.30, W/2-.30, r.uniform(-W*.3, W*.3)): g.cyl((-.16, y), .065, .065, .2, H*.86 if b["tall"] else H-1.5, 5, 10, False); [g.box((-.25, y-.09, z), (0, y+.09, z+.07), 5) for z in np.arange(1., H*.84, 3.3)]
        obj("FR_pipes", g.mesh("FR_pipes", slots), c, E[b["slab"]], (b["side"]*FX, M.L/2, .16), (0, 0, rot)); n += 1
        if sty not in FH: continue
        nb = max(2, int(round(W/BW[sty]))); bb = W/nb
        for fi in range(int((min(H, 46)-6)/FH[sty])):
            for i in range(1, nb):
                if r.random() < .20: x, y = wx(-.21, -W/2+i*bb+r.uniform(-.2, .2)); obj("FR_ac", ac[int(r.random() < .4)], c, E[b["slab"]], (x, y, 5.1+.16+fi*FH[sty]+r.uniform(.0, .10)), (0, 0, -math.pi/2 if b["side"] > 0 else math.pi/2)); n += 1
    # cable bundles along the facades
    for v in range(4):
        g = Mesh()
        for i in range(7): z = r.uniform(5.2, 6.2); y = np.linspace(0, M.L, 22); g.raw(sweep(np.c_[np.full(22, -.10-.03*i), y, z-r.uniform(.05, .5)*np.sin(y/M.L*np.pi*r.integers(1, 4))**2], r.choice([.012, .02, .03]), False, 5), 5)
        me = g.mesh("FR_cable%d" % v, slots)
        for k in range(M.NS):
            if k % 4 == v and M.SLABS[k] < 200 and k not in (7, 13, 19): [obj("FR_cable", me, c, E[k], (sd*FX, 0, 0)).scale.__setitem__(0, sd) for sd in (-1, 1)]
    # paper lanterns strung across the sidewalk we fly along
    from fr_neon import tube; g = Mesh(); a = np.arange(15)/14*2*np.pi; cols = [(1., .22, .02), (1., .01, .30), (1., .42, .04), (0., .5, 1.), (.55, .02, 1.)]; rl = np.random.default_rng(6)
    def lantern(x, y, z, R, col):
        h = np.linspace(-1, 1, 15); rr = R*np.sqrt(np.clip(1-(h*.93)**2, 0, 1))*(1+.05*np.cos(np.arange(15)*np.pi)); Q = [[(x+rr[i]*math.cos(a[j]), y+rr[i]*math.sin(a[j]), z+h[i]*R*.92), (x+rr[i]*math.cos(a[j+1]), y+rr[i]*math.sin(a[j+1]), z+h[i]*R*.92), (x+rr[i+1]*math.cos(a[j+1]), y+rr[i+1]*math.sin(a[j+1]), z+h[i+1]*R*.92), (x+rr[i+1]*math.cos(a[j]), y+rr[i+1]*math.sin(a[j]), z+h[i+1]*R*.92)] for i in range(14) for j in range(14)]
        g.raw(Q, 9, np.repeat(np.array([[*col, (.42+.30*(1-abs(q)))*(1. if i_ % 2 else .72)] for i_, q in enumerate((h[:-1]+h[1:])/2)]), 14, 0)); [g.box((x-.035, y-.035, z+s*R*.90-.015), (x+.035, y+.035, z+s*R*.90+.015), 5) for s in (1,)]
    for y0 in np.arange(7.4, 18.5, 1.55):          # the camera rises past z 3 from y 20 on: no string may hang there
        y1 = y0+rl.uniform(.5, 1.1); xs = np.linspace(-20.7, -14.4, 22); zs = 3.95-.55*np.sin((xs+20.7)/6.3*np.pi)+(xs+20.7)*.05; ys = y0+(y1-y0)*(xs+20.7)/6.3; g.raw(sweep(np.c_[xs, ys, zs], .010, False, 5), 5)
        for i in (2, 6, 10, 14, 18): lantern(xs[i], ys[i], zs[i]-.27, rl.uniform(.15, .22), cols[int(rl.integers(5))])
    import fr_mats as X, fr_neon as Z; fm = bpy.data.meshes.new("FR_flood"); fm.from_pydata([(0, 0, 0), (7.4, 0, 0), (7.4, 30, 0), (0, 30, 0)], [], [(0, 1, 2, 3)]); fm.materials.append(X.flood()); obj("FR_flood", fm, c, E[12], (-20.98, 0, .178))
    for i, y in enumerate((7.6, 10.4, 13.1, 15.9, 18.6, 21.3, 24.)):                     # small neon pictures in the shop windows
        fs, col = Z.flat_sign(140+i, Z.COOL if i % 2 else Z.HOT, 1.); o_ = obj("FR_winsign", fs.mesh("FR_winsign%d" % i, slots), c, E[12], (-20.78, y, 1.95), (0, 0, math.pi), (.62, .62, .62)); ld = bpy.data.lights.new("FR_winl", "AREA"); ld.size = 1.2; ld.energy = 160; ld.color = col; lo = obj("FR_winl", ld, c, E[12], (-20.3, y, 1.9), (0, -math.pi/2, 0)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    obj("FR_lanterns", g.mesh("FR_lanterns", slots), c, E[12])
    for y, col in ((10, (1, .35, .08)), (15, (1, .10, .35)), (20, (1, .45, .12)), (25, (.35, .25, 1))): ld = bpy.data.lights.new("FR_lantl", "AREA"); ld.size = 5; ld.energy = 420; ld.color = col; lo = obj("FR_lantl", ld, c, E[12], (-17.6, y, 3.3)); lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    def put(mes, k, x, y, z=.16, rz=0., s=1.):
        for me in mes: obj("FR_prop", me, c, E[k], (x, y, z), (0, 0, rz), (s, s, s))
    # the sidewalk we rush along (slab 12, left) and the ones we see from above
    put(hyd, 12, -14.3, 8.3, rz=1.2, s=1.25);
    put(car, 12, 12.4, 19.5, .02, math.pi); put(car, 14, -12.4, 8., .02); put(car, 14, 12.35, 17., .02, math.pi)
    for y in (10.8, 17.4, 24.2): put(pb, 12, -20.93, y, 1.5, math.pi/2)
    for k in (10, 11, 12, 14, 15, 16):
        for sd in (-1, 1):
            if (k, sd) == (12, -1): continue
            for _ in range(5): w = int(r.integers(2)); put((u1, hyd)[w], k, sd*r.uniform(14.2, 14.9), r.uniform(1, 25), rz=r.uniform(0, 6))
    log("props", n)
