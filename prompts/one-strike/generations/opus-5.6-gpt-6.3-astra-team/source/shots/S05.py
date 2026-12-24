"""S05 THE STEP. Owner: SPLASH.  The crown is a GPU fluid sim (work/SPLASH/sph.py, mesh.py), one PLY per film frame, read by geometry nodes
from publish/splash/S05/mNNN.ply (NNN = film frame - 4), so any frame alone is right. --set mesh=tmp/splash/k1m to try another cache."""
import sys, os, math, json; sys.path.insert(0, 'core'); sys.path.insert(0, 'work/SPLASH')
from common import *
import numpy as np
from splash import *
CX, CY, PX, PY = -.275, -.14, .28, .19           # sim pool centre and half size in the world (toe -> +X)
def ss(a, b, x): x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)

def camera_file(o):
    k = []; az = math.radians(o.get("az", -19)); D = o.get("dist", .58)
    for f in range(0, 56):
        u = f / 54; a = az + math.radians(3.0) * (u - .5); up = ss(10, 54, f); d = D * (1 + .05 * up)
        jolt = .0022 * math.exp(-(f - 9) / 6) * math.sin((f - 9) * .95) if f >= 9 else 0
        t = Vector((CX + .02, CY + .02, 0)); loc = t + Vector((-math.sin(a) * d, -math.cos(a) * d, o.get("h", .038) + .030 * up))
        tgt = t + Vector((0, 0, o.get("tz", .155) + .030 * up + jolt)); foc = d - o.get("nearf", .10) - .03 * up
        k.append(dict(f=f, loc=list(loc), target=list(tgt), lens=o.get("lens", 23), fstop=o.get("fstop", 4.0), focus=foc))
    p = P("work", "SPLASH", "cam05.json"); json.dump(dict(sensor=36, keys=k), open(p, "w")); return p

def build(S):
    o = S.opt; import cam, samurai, step_rig
    S.env(backdrop=bool(o.get("backdrop", 0)), only=None if o.get("full") else ["COURT_GROUND", "COURT_WATERS", "COURT_GATE", "COURT_TORO", "COURT_PROPS", "COURT_MARKERS"] + (["BACKDROP"] if o.get("backdrop") else []))
    if o.get("near", 1):
        sys.path.insert(0, P('work', 'COURT')); import near
        for x in near.prepare(S) or []:
            if "foam" in x.name: bpy.data.objects.remove(x, do_unlink=True)      # one bubble near the lens is a blown white dot
    if not o.get("noleg"):
        step_rig.patch(samurai, cam); c = S.samurai("A", "CLASH"); keep = ("waraji", "tabi", "suneate", "haidate", "RIG", "CLOTH")
        samurai.animate(c, "S05", swing=False)
        for ob in list(c.all_objects):
            if not any(k in ob.name for k in keep): bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.orphans_purge(do_recursive=True)
        if not o.get("dry"): S.wet(c)
    fold = P(o.get('mesh', 'publish/splash/S05')); mt = json.load(open(fold + '/meta.json')) if os.path.exists(fold + '/meta.json') else dict(hx=PY, hy=PX); m = 0; PX_, PY_ = mt['hy'], mt['hx']      # sim x = world y
    w = [x for x in bpy.data.objects if x.get("water") and x.type == 'MESH' and "NEAR" not in x.name]
    for x in w: cut_hole(x, CX - PX_, CX + PX_, CY - PY_, CY + PY_)
    sp = ply_sequence(S, "SPLASH_crown", P(o.get("mesh", "publish/splash/S05")), int(o.get("first", 0)), int(o.get("last", 50)), int(o.get("off", -4)), water_material(), .001 * 24)
    sp.location = (CX, CY, 0); sp.rotation_euler = (0, 0, 0 if mt.get('world') else math.pi / 2); sp["water"] = 1; sp["wet"] = "none"
    drops = lambda n: fold + "/" + n + ".npz" if os.path.exists(fold + "/" + n + ".npz") else P("work", "SPLASH", n + ".npz"); mp = drops("mist05")
    if os.path.exists(mp):
        import rain; q = mist(S, "SPLASH_mist", mp, rain.water_glass("SPLASH_drop"), 4); q.location = sp.location; q.rotation_euler = (0, 0, 0 if 'world' in np.load(mp) else math.pi / 2); q["wet"] = "none"
    if not o.get("nogrit"):                                                          # dirt from between the stones and tiny air bubbles, carried by the lower sheet
        g1 = S.mat("SPLASH_grit", (.035, .026, .018), .6, 0.); g2 = S.mat("SPLASH_bubble", (1, 1, 1), 0., 0., IOR=1.18, **{'Transmission Weight': 1.})
        for nm, mt_ in (("grit", g1), ("bub", g2)): q = mist(S, "SPLASH_" + nm, drops(nm + "05"), mt_, 4); q.location = sp.location; q["wet"] = "none"
    S.camera(camera_file(o))
    if not o.get("norain"): S.rain(splash=(-6, 5, .25, 9), splash_density=o.get("spl", .42), splash_size=.8)
    S.look(c=(CX, CY, .16), r=.5, warm_kick=o.get("kick", 2.7))
    import keyfade; keyfade.split(o.get("left", keyfade.LEFT))
    S.opt["bounces"] = dict(max_bounces=18, transmission_bounces=16, transparent_max_bounces=24)
