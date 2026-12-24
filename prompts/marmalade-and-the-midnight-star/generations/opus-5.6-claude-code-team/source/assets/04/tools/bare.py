"""Is the back of an eyeball bare? Rays from the side and from behind (80 to 160 degrees, both sides, level and 20 above) to every point of the white of the near eye; face and body skin may cover it (hair not counted).
Counts the points that are seen although they lie behind the corner of the lids (more than 95 degrees off the way the eye looks)."""
import json, math, sys
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from core import assets, registry
where, q = sys.argv[1], sys.argv[2]
ids = sys.argv[3].split(",") if len(sys.argv) > 3 else [k for k, a in registry.ASSETS.items() if a.is_character and a.owner == 4]
for aid in ids:
    with bpy.data.libraries.load(str(assets.ROOT / where / f"{aid}__{q}.blend")) as (a, b):
        b.objects = [n for n in a.objects if n.endswith(("_face", "_body")) or n == aid]
    V, F, M = [], [], []
    for o in [o for o in b.objects if o.type == "MESH"]:
        n0, names = len(V), [m.name.lower() for m in o.data.materials]
        V += [v.co.copy() for v in o.data.vertices]
        for f in o.data.polygons:
            nm = names[f.material_index] if names else ""
            if "cornea" in nm or "glint" in nm:
                continue
            F.append(tuple(n0 + i for i in f.vertices)); M.append("eye_white" in nm)
    face = next(o for o in b.objects if o.name.endswith("_face"))
    rig = next((o for o in b.objects if o.type == "ARMATURE"), None) or face.parent
    er = json.loads(rig["film_layout"])["eye_radius"]
    T = BVHTree.FromPolygons(V, F)
    res = {}
    for s, side in (("L", 1), ("R", -1)):
        h = rig.data.bones[f"eye.{s}"].head_local
        W = [V[i] for i in {i for f, m in zip(F, M) if m for i in f} if (V[i] - h).length < 1.3 * er]
        for yaw in (80, 100, 120, 140, 160):
            for up in (0, 20):
                y, e = math.radians(yaw) * side, math.radians(up)
                d = Vector((math.sin(y) * math.cos(e), -math.cos(y) * math.cos(e), math.sin(e)))       # towards the camera
                n = 0
                for p in W:
                    r = (p - h).normalized()
                    if -r.y > -0.09 or r.dot(d) < 0.1:                       # not behind, or turned away
                        continue
                    n += T.ray_cast(p + d * 0.02 * er, d)[0] is None
                res[yaw] = max(res.get(yaw, 0), n)
    print(f"[film] {aid}: " + " ".join(f"{k}deg:{v}" for k, v in res.items()), "  <-- LOOK" if max(res.values()) > 3 else "")
