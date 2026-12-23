"""What lies behind given pixels of a film frame, in one country's own file (read only): object, material, place in the country's metres, all hits along the ray.
blender -b countries/br/br.blend --python flight/gap_ray.py -- cc=br f=648 px=385,768;385,745;385,790"""
import bpy, sys, os, json, math, numpy as np
from mathutils import Vector, Quaternion
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); F = json.load(open(R + "/flight/flight.json")); F = F["frames"] if isinstance(F, dict) else F
cc = A["cc"]; k = ("jp", "eg", "is", "br", "us", "in", "au", "ke").index(cc); S = bpy.context.scene
for part in A["f"].split("+"):
    f = int(part); e = F[f - 1]; S.frame_set(int(e["scene_frame"])); dg = bpy.context.evaluated_depsgraph_get(); g = e["wedges"][k]; W = Quaternion(g[3:7]).to_matrix().to_4x4(); W.translation = Vector(g[:3]); C = Quaternion(e["cam"][3:7]).to_matrix(); L = e["cam"][7] / 36 * 1920; I = W.inverted(); IR = I.to_3x3()
    print(f"FILM {f} scene {e['scene_frame']:.1f}, camera in {cc}: {tuple(round(v, 1) for v in I @ Vector(e['cam'][:3]))}")
    for p in A["px"].split(";"):
        x, y = map(float, p.split(",")); d = (IR @ (C @ Vector(((x - 960) / L, -(y - 540) / L, -1)))).normalized(); o = I @ Vector(e["cam"][:3]); o0 = o.copy(); print("  pixel", p)
        for h in range(7):
            ok, loc, nor, idx, ob, _ = S.ray_cast(dg, o, d, distance=3000)
            if not ok: print("     -> nothing more behind"); break
            try: m = ob.evaluated_get(dg).data; mt = m.materials[m.polygons[idx].material_index].name
            except Exception: mt = "?"
            print(f"     {(loc - o0).length:7.1f} m  {ob.name[:34]:34s} {mt[:24]:24s} at ({loc.x:.1f}, {loc.y:.1f}, {loc.z:.1f}) normal ({nor.x:.2f}, {nor.y:.2f}, {nor.z:.2f})"); o = loc + d * .02
