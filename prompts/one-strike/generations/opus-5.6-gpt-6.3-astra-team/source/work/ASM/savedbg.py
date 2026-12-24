import sys, collections; sys.path.insert(0, "core")
import shot; from common import *
def snap(tag):
    dg = bpy.context.evaluated_depsgraph_get(); r = {}
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'CURVES') and not o.hide_render:
            e = o.evaluated_get(dg); n = len(e.data.polygons) if o.type == 'MESH' and e.data else len(o.data.points) if o.type == 'CURVES' else 0
            r[o.name] = (n, tuple(round(x, 3) for x in o.matrix_world.translation), len(bpy.context.scene.collection.all_objects), o.visible_get())
    print(f"SNAP {tag}: {len(r)} objects, {sum(v[0] for v in r.values())/1e6:.2f} M faces, collections {len(bpy.data.collections)}, linked {sum(1 for i in bpy.data.user_map() if i.library)}", flush=True); return r
sid = args()[0]; S = shot.build(sid); shot.settings(S, 48, 1, final=True)
if hasattr(S, "finish"): S.finish()
a = snap("built"); S.scene.frame_set(38); a = snap("built f38")
out = shot.save_scene(S, sid + "_dbg"); b = snap("after save, same process")
bpy.ops.wm.open_mainfile(filepath=P("render/scenes", sid + "_dbg.blend")); bpy.context.scene.frame_set(38); c = snap("opened")
for nm, x in (("after save", b), ("opened", c)):
    miss = [k for k in a if k not in x]; diff = [(k, a[k][:2], x[k][:2]) for k in a if k in x and (a[k][0] != x[k][0] or max(abs(p - q) for p, q in zip(a[k][1], x[k][1])) > .002)]
    print(f"SNAP {nm}: missing {len(miss)} {miss[:12]} | changed {len(diff)} {diff[:10]}")
