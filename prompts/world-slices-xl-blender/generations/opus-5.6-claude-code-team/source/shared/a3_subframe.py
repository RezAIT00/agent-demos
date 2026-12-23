"""Does everything move between whole frames? ws.py cpu -- blender -b countries/br/br.blend --python shared/a3_subframe.py -- 641 622
Compares frame f, f+0.5 and f+1: MOVES (follows the line between them) / STEPS (stands still at .5) / static."""
import bpy, sys, numpy as np
FR = [int(v) for v in sys.argv[sys.argv.index("--") + 1:]]; sc = bpy.context.scene
def snap(f, s):
    sc.frame_set(f, subframe=s); dg = bpy.context.evaluated_depsgraph_get(); inst, mesh, drv = {}, {}, {}
    for i in dg.object_instances:
        if i.is_instance:
            top = i.parent.name if i.parent else "?"; inst.setdefault(top, []).append(np.array(i.matrix_world).ravel())
    for o in bpy.context.view_layer.objects:
        if o.type == "MESH" and o.modifiers and len(o.data.polygons):
            e = o.evaluated_get(dg).data; v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get("co", v); mesh[o.name] = v
        elif o.animation_data: mesh[o.name + " (object)"] = np.array(o.evaluated_get(dg).matrix_world, np.float32).ravel()
    for m in bpy.data.materials:
        if m.node_tree and m.node_tree.animation_data:
            nt = m.evaluated_get(dg).node_tree; d = [nt.nodes[x.data_path.split('"')[1]].outputs[0].default_value for x in m.node_tree.animation_data.drivers if x.driver.expression == "frame"]
            if d: drv[m.name] = np.array(d)
    return {k: np.array(v) for k, v in inst.items()}, mesh, drv
for f in FR:
    A, B, C = snap(f, 0.0), snap(f, 0.5), snap(f, 1.0 - 1e-6)
    for t, a, b, c in zip(("instances", "meshes", "material clocks"), A, B, C):
        mv, st, other = [], [], []
        for k in a:
            if k not in b or a[k].shape != b[k].shape or a[k].shape != c.get(k, np.zeros(0)).shape: other.append(k); continue
            d = np.abs(c[k] - a[k]).max() if a[k].size else 0
            if d < 1e-5: continue
            h = np.abs(b[k] - a[k]).max(); (st if h < .1 * d else mv).append((k, round(float(h / d), 2)))
        print("SUB", f, t, "| MOVES", mv[:60], "| STEPS", st, "| count changes", other)
