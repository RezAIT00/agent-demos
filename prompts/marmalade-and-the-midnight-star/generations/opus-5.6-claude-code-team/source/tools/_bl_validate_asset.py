"""Inside Blender: check built asset files. argv: result file, then one or more .blend files."""
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

from core import registry, rig_core

out, files = Path(sys.argv[1]), sys.argv[2:]
P = []


def check(f):
    aid, q = Path(f).stem.split("__")
    a = registry.ASSETS[aid]

    def report(kind, text, level="error"):
        P.append(dict(check=kind, shot=None, frame=None, last=None, owner=a.owner, text=f"{aid} ({q}): {text}", level=level))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        with bpy.data.libraries.load(f, link=False) as (src, dst):
            dst.collections = [c for c in src.collections if c == aid]
    except Exception as e:
        return report("file", f"cannot be loaded: {e}")
    if not dst.collections:
        return report("naming", f"no collection called {aid}")
    col = dst.collections[0]
    bpy.context.scene.collection.children.link(col)
    bpy.context.view_layer.update()
    obs = list(col.all_objects)
    odd = [o.name for o in obs if not o.name.startswith((aid, "CTRL_", "LGT_", "ATT_"))]
    if odd:
        report("naming", f"{len(odd)} objects without the prefix {aid}: {', '.join(odd[:5])}")
    for o in obs:
        v = [*o.location, *o.rotation_euler, *o.scale]
        if not all(math.isfinite(x) for x in v) or max(abs(x) for x in v) > 20000:
            report("transform", f"{o.name} has an impossible transform")
        if o.type != "MESH" or not len(o.data.vertices):
            continue
        co = np.empty(len(o.data.vertices) * 3, "f")
        o.data.vertices.foreach_get("co", co)
        if not np.isfinite(co).all():
            report("transform", f"{o.name} has vertices that are not numbers")
        if o.hide_render or not len(o.data.polygons):
            continue
        mats = [s.material for s in o.material_slots]
        if (not mats or None in mats) and not any(m.type == "NODES" for m in o.modifiers):
            report("material", f"{o.name} has " + ("no material" if not mats else "an empty material slot"))
        for m in mats:
            if m is None or not m.node_tree:
                continue
            p = next((n for n in m.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"), None)
            plain = (p and len(m.node_tree.nodes) <= 3 and not p.inputs["Base Color"].is_linked and all(abs(x - 0.8) < 1e-4 for x in list(p.inputs["Base Color"].default_value)[:3])
                     and p.inputs["Emission Strength"].default_value == 0 and p.inputs["Transmission Weight"].default_value == 0)
            if m.name.split(".")[0] == "Material" or plain:
                report("material", f"{o.name} uses the default grey material '{m.name}'")
                break
    for im in bpy.data.images:
        if im.source == "FILE" and not im.packed_file and not Path(bpy.path.abspath(im.filepath)).exists():
            report("missing_file", f"picture {im.name} is missing on disk: {im.filepath}")
        elif max(im.size) > 8192:
            report("budget", f"picture {im.name} is {im.size[0]} x {im.size[1]}; the limit is 4096, or 8192 for a surface that fills the frame")
        elif max(im.size) > 4096:
            report("budget", f"picture {im.name} is {im.size[0]} x {im.size[1]}; only right for a surface that fills the frame", "warning")
    if registry.CONTROLS.get(aid) and aid != "PRP_lamp":
        c = next((o for o in obs if o.name == f"CTRL_{aid}"), None)
        if c is None:
            report("controls", f"the empty CTRL_{aid} is missing")
        else:
            miss = [k for k in registry.CONTROLS[aid] if k not in c]
            if miss:
                report("controls", f"CTRL_{aid} has no property {', '.join(miss)}")
    if not a.is_character:
        return None
    strands = 0
    for o in obs:
        if o.type == "CURVES":
            strands += len(o.data.curves)
        for ps in getattr(o, "particle_systems", []):
            s = ps.settings
            if s.type == "HAIR":
                strands += s.count * (max(1, s.rendered_child_count) if s.child_type != "NONE" else 1)
    # contract section 11, loose wool of the clothes included: (close to the lens, further away)
    near, wide = (400000, 80000) if aid == "CHR_marmalade" else (36000, 12000) if aid.startswith("CRD_") else (210000, 46000)
    limit = near if q == "hero" else wide
    if strands > limit * 1.05:
        report("budget", f"{strands:,} hair strands, the limit is {limit:,}")
    rig = next((o for o in obs if o.type == "ARMATURE"), None)
    if rig is None:
        return report("skeleton", "has no armature")
    miss = rig_core.missing_bones(rig)
    if miss:
        report("skeleton", f"{len(miss)} contract bones are missing: {', '.join(miss[:8])}")
    no_ik = [b.name for b in rig.pose.bones if b.name.startswith("ik_") and "ik" not in b]
    if no_ik:
        report("skeleton", f"no 'ik' property on {', '.join(no_ik)}")
    if a.kind == "biped":
        have = {k.name for o in obs if o.type == "MESH" and o.data.shape_keys for k in o.data.shape_keys.key_blocks}
        want = [k for k in rig_core.FACE_KEYS if q != "light" or k.startswith(("blink", "smile", "mouth_open", "brow_up"))]      # light: only what one can see from 10 m (10 and 04, 22 Dec)
        miss = [k for k in want if k not in have]
        if miss:
            report("face", f"{len(miss)} face shapes are missing: {', '.join(miss[:8])}")
        moves = set()
        for o in obs:
            if o.type == "MESH" and o.data.shape_keys:
                kb = o.data.shape_keys.key_blocks
                base = np.empty(len(o.data.vertices) * 3, "f")
                kb[0].data.foreach_get("co", base)
                for k in kb[1:]:
                    v = np.empty_like(base)
                    k.data.foreach_get("co", v)
                    if np.abs(v - base).max() > 1e-4 * a.height:
                        moves.add(k.name)
        dead = [k for k in rig_core.FACE_KEYS if k in have and k not in moves]
        if dead and aid != "CHR_example":
            report("face", f"{len(dead)} face shapes exist but move nothing: {', '.join(dead[:8])}{' ...' if len(dead) > 8 else ''}", "error" if q == "hero" else "warning")
        top = rig.data.bones["head"].tail_local.z if "head" in rig.data.bones else a.height
        if not 0.88 * a.height < top < 1.15 * a.height:
            report("size", f"the head bone ends at {top:.2f} m, the contract height is {a.height:.2f} m")
    z = [(o.matrix_world @ Vector(c)).z for o in obs if o.type == "MESH" and not o.hide_render for c in o.bound_box]
    if z and not -0.03 * a.height < min(z) < 0.05 * a.height:
        report("size", f"its lowest point is at Z = {min(z):.3f} m; feet belong on Z = 0")
    return None


for path in files:
    check(path)
out.write_text(json.dumps({"problems": P}), "utf-8")
print(f"[film] checked {len(files)} asset files")
