"""08. Dump the geometry of an assembled shot for previz.py: one .npz per asset, world space for places, root space for characters and props.
    python tools/bl.py assets/08/export_geo.py --blend build/shots/SH010.blend -- [only,these,ids]"""
import sys
from pathlib import Path

import bpy
import numpy as np

OUT = Path(__file__).resolve().parent / "cache" / "geo"
OUT.mkdir(parents=True, exist_ok=True)
only = set(sys.argv[1].split(",")) if len(sys.argv) > 1 and sys.argv[1] else None
sc = bpy.context.scene
for o in sc.objects:
    for m in o.modifiers:
        if m.type in {"SUBSURF", "PARTICLE_SYSTEM", "MULTIRES"}:
            m.show_viewport = False
sc.frame_set(sc.frame_start)
dg = bpy.context.evaluated_depsgraph_get()


def look(m):
    """colour (linear) and how much it glows"""
    if m is None:
        return (0.5, 0.5, 0.5), 0.0
    c, e = tuple(m.diffuse_color[:3]), 0.0
    p = next((n for n in (m.node_tree.nodes if m.node_tree else []) if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
    if p:
        s = p.inputs["Emission Strength"]
        driven = bool(m.node_tree.animation_data and m.node_tree.animation_data.drivers)
        if s.is_linked or s.default_value > 0.5 or driven and s.is_linked:
            e, c = 1.0, tuple(p.inputs["Emission Color"].default_value[:3])
        elif not p.inputs["Base Color"].is_linked:
            c = tuple(p.inputs["Base Color"].default_value[:3])
    return c, e


def owner(o):
    piv = None
    while o:
        if o.name.startswith("PRP_train_") and "pivot" in o.name:
            piv = o
        if o.get("film_root"):
            return o["film_root"], o, piv
        o = o.parent
    return None, None, None


bag = {}
for inst in dg.object_instances:
    ob = inst.object
    if ob.type != "MESH" or ob.original.hide_render and not inst.is_instance:
        continue
    src = inst.parent.original if inst.is_instance and inst.parent else ob.original
    aid, root, piv = owner(src)
    if not aid:
        aid, root, piv = owner(ob.original)
    if not aid or only and aid not in only:
        continue
    me = ob.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    if not n:
        continue
    idx = np.empty(n * 3, "i")
    me.loop_triangles.foreach_get("vertices", idx)
    mi = np.empty(n, "i")
    me.loop_triangles.foreach_get("material_index", mi)
    co = np.empty(len(me.vertices) * 3, "f")
    me.vertices.foreach_get("co", co)
    M = np.array(inst.matrix_world, "f")
    key = aid
    if aid.startswith(("CHR_", "CRD_", "PRP_")) and aid not in ("PRP_greattree", "PRP_lamp", "PRP_star", "PRP_snowglobe"):
        base = piv or root
        M = np.linalg.inv(np.array(base.evaluated_get(dg).matrix_world, "f")) @ M
        if piv:
            key = f"{aid}@{piv.name.split('_')[2]}"
    w = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
    looks = [look(s.material) for s in ob.material_slots] or [look(None)]
    c = np.array([q[0] for q in looks], "f")[np.clip(mi, 0, len(looks) - 1)]
    e = np.array([q[1] for q in looks], "f")[np.clip(mi, 0, len(looks) - 1)]
    bag.setdefault(key, []).append((w[idx].reshape(-1, 3, 3).astype("f"), c, e))
for k, v in bag.items():
    t, c, e = (np.concatenate([q[i] for q in v]) for i in range(3))
    np.savez(OUT / f"{k}.npz", t=t, c=c, e=e)
    print(f"[08] {k}: {len(t):,} triangles")
