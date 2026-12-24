"""World triangles and rough colours of modules of the dev folder, for my own preview without the graphics card (build/tmp05/quick.py).

    python tools/bl.py --label 05dump assets/05/tools/dump05.py -- mid SET_windowsill build/tmp05/room.npz"""
import importlib
import re
import sys
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT / "assets" / "05" / "dev"), str(ROOT)]
q, mods, out = sys.argv[-3], sys.argv[-2].split(","), sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
for m in mods:
    importlib.import_module(m).build(q)
bpy.context.view_layer.update()


def colour(m):
    h = re.search(r"#([0-9A-Fa-f]{6})", m.name if m else "")
    if h:
        return [int(h[1][i:i + 2], 16) / 255 for i in (0, 2, 4)]
    if m and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                return [min(1, max(0, v)) ** 0.4545 for v in n.inputs["Base Color"].default_value[:3]]
    return (0.6, 0.6, 0.6)


T, C, N, seen, kinds = [], [], [], {}, {}
for i in bpy.context.evaluated_depsgraph_get().object_instances:
    o = i.object
    if o.type != "MESH":
        continue
    k = o.data.as_pointer()
    if k not in seen:
        me = o.data
        me.calc_loop_triangles()
        v, t, s = np.empty(len(me.vertices) * 3, "f"), np.empty(len(me.loop_triangles) * 3, "i"), np.empty(len(me.loop_triangles), "i")
        me.vertices.foreach_get("co", v), me.loop_triangles.foreach_get("vertices", t), me.loop_triangles.foreach_get("material_index", s)
        c = np.array([colour(m) for m in me.materials] or [(0.6, 0.6, 0.6)], "f")
        for m in me.materials:
            kinds[m.name if m else "none"] = 1
        col = c[np.clip(s, 0, len(c) - 1)]
        a = me.attributes.get("tint")
        if a is not None and a.domain == "POINT":                                      # the colour of my materials sits on the points, linear
            w = np.empty(len(me.vertices) * 4, "f")
            a.data.foreach_get("color", w)
            col = np.clip(w.reshape(-1, 4)[t.reshape(-1, 3)[:, 0], :3], 0, 1) ** 0.4545
        seen[k] = v.reshape(-1, 3)[t.reshape(-1, 3)], col
    t, c = seen[k]
    if len(t):
        m = np.array(i.matrix_world)
        T.append((t @ m[:3, :3].T + m[:3, 3]).astype("f"))
        C.append(c)
np.savez(ROOT / out, T=np.concatenate(T), C=np.concatenate(C).astype("f"))
print(f"[film] {out}: {sum(map(len, T)):,} triangles", sorted(kinds)[:60])
