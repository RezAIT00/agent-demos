"""is there anything behind the cut face at one place while CUT and NEAR are off? -- cc face r z half"""
import bpy, sys, math
from mathutils import Vector
cc, face, r0, z0, h = sys.argv[-5], sys.argv[-4], *map(float, sys.argv[-3:]); A = math.pi/8; s = 1 if face == "out" else -1
def lc(l):
    yield l
    for c in l.children: yield from lc(c)
for l in lc(bpy.context.view_layer.layer_collection):
    if l.name in (f"{cc}_CUT", f"{cc}_NEAR"): l.exclude = True
    elif l.name in (f"{cc}_MAIN", f"{cc}_FAR"): l.exclude = False; l.hide_viewport = False; l.collection.hide_viewport = False
dg = bpy.context.evaluated_depsgraph_get(); al = Vector((s*math.sin(A), math.cos(A), 0)); inw = Vector((-s*math.cos(A), math.sin(A), 0)); D = []
n = int(h); hit = {}
for i in range(-60, 61):
    for k in range(-n, n+1):
        p = al*(r0+i*.01) + Vector((0, 0, z0+k)) - inw*6; ok, loc, _, _, o, _ = bpy.context.scene.ray_cast(dg, p, inw, distance=150); d = (loc-p).length-6 if ok else 999; D.append((d, r0+i*.01, z0+k)); hit[o.name if ok else "NOTHING"] = hit.get(o.name if ok else "NOTHING", 0)+1
print("HOLEFINE", cc, face, r0, z0, "rays", len(D), "nothing", sum(d[0] > 900 for d in D), "deepest", [tuple(round(v, 1) for v in d) for d in sorted(D)[-4:]], sorted(hit.items(), key=lambda v: -v[1])[:6])
print("SEAM columns without a hit", sorted({round(d[1], 2) for d in D if d[0] > 900}))
