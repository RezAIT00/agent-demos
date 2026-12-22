"""Where does direct sun land for several sun directions, with the real published house, tree and neighbours? Ray casts only, no GPU.  q.py cpu -- blender ... --python work/LIGHT/suncast.py"""
import sys, os, math, json, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "core"))
import bpy, assemble as A, layout as L, ground
from mathutils import Vector
t0 = time.time(); sc, cam = A.build(["SHELL", "EXTERIOR", "DOOR", "TREES", "HORIZON", "YARD"], grey=False); f0 = 330
def grid(x0, x1, y0, y1, z, n=14, m=14): return [Vector((x0 + (x1 - x0) * (i + .5) / n, y0 + (y1 - y0) * (j + .5) / m, z(x0 + (x1 - x0) * (i + .5) / n, y0 + (y1 - y0) * (j + .5) / m) if callable(z) else z)) for i in range(n) for j in range(m)]
G = dict(floor_living=grid(-2.9, .3, -3.4, -.4, .02, 24, 22), table=grid(-2.31, -1.81, -3.18, -2.18, .43, 8, 16), feet=grid(-1.95, -1.3, -3.75, -3.2, .1, 8, 8), floor_door=grid(-.45, 1.3, -2.6, -.2, .02, 14, 18), patio=grid(-1.2, 1.0, .3, 3.4, -.14, 12, 16), lawn_path=grid(-1.6, 0, 3.8, 7.4, lambda x, y: ground.z(x, y) + .06, 8, 16), wall=[Vector((x, .06, z)) for x in (-3.4, -2.8, -1.2, -.8, .8, 1.4, 2.0) for z in (.4, .9, 1.4, 1.9)])
def run(dirs, f, gs):
    sc.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); out = {}
    for az, el in dirs:
        a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); r = {}
        for n in gs:
            hit = 0
            for p in G[n]:
                o = p + d * .004
                for _ in range(10):
                    ok, loc, no, ix, ob, m = sc.ray_cast(dg, o, d)
                    if not ok: hit += 1; break
                    if any(s.material and "glass" in s.material.name.lower() for s in ob.material_slots) and "leaf" not in ob.name.lower(): o = loc + d * .002; continue
                    break
            r[n] = round(hit / len(G[n]), 2)
        for ff in (766, 811, 847, 880):
            if "eye" in gs: r[f"eye{ff}"] = int(not sc.ray_cast(dg, Vector(cam[ff - 1][:3]), d)[0])
        out[(az, el)] = r; print("CAST", f, (az, el), r, f"{time.time() - t0:.0f}s", flush=True)
D = [(35, 38), (32, 35), (30, 32), (28, 30), (26, 28)]
run(D, 60, ["floor_living", "table", "feet"]); run(D, 420, ["floor_door", "patio", "wall"]); run(D, 600, ["lawn_path"]); sys.stdout.flush(); os._exit(0)
