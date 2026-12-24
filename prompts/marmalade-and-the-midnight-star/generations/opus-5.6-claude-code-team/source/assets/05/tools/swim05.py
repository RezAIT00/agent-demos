"""Gate B2: can a texture of mine swim? Asks every material (groups included) where its pattern gets its place from and what in it depends on time.

    python tools/bl.py assets/05/tools/swim05.py -- [--dev] [--quality hero]
Reported per asset: coordinates bound to the camera (always swim), world positions on something that moves (swim there), and every driver or key inside a material with the inputs it reaches."""
import importlib
import sys
from pathlib import Path

import bpy

from core import assets

ROOT = Path(__file__).resolve().parents[3]
NAMES = ["ENV_village", "ENV_mainstreet", "ENV_square", "ENV_bakery", "ENV_clocktower", "ENV_gate", "SET_windowsill"]
args = sys.argv[1:]
dev, args = "--dev" in args, [x for x in args if x != "--dev"]
q = args[args.index("--quality") + 1] if "--quality" in args else "hero"
sys.path.insert(0, str(ROOT / "assets" / "05" / ("dev" if dev else "")))


def nodes(tree, seen):
    if tree in seen:
        return
    seen.add(tree)
    for n in tree.nodes:
        yield tree, n
        if getattr(n, "node_tree", None):
            yield from nodes(n.node_tree, seen)


def moving(o):
    while o:
        if (o.animation_data and (o.animation_data.action or o.animation_data.drivers)) or o.constraints:
            return True
        o = o.parent
    return False


for name in [x for x in args if x in NAMES] or NAMES:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    importlib.import_module(name).build(q) if dev else assets.load(name, q, bpy.context.scene.collection)
    users = {}
    for o in bpy.context.scene.objects:
        for s in o.material_slots:
            users.setdefault(s.material, []).append(o)
    cam, world, timed = {}, {}, {}
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        for t, n in nodes(m.node_tree, set()):
            for s in n.outputs:
                if not s.is_linked:
                    continue
                k = f"{n.bl_idname[14:]}.{s.name}"
                to = sorted({l.to_node.bl_idname[14:] for l in s.links})
                if n.type == "TEX_COORD" and s.name in ("Camera", "Window", "Reflection") or n.type == "CAMERA" or n.type == "NEW_GEOMETRY" and s.name in ("Incoming", "Parametric"):
                    cam.setdefault((k, tuple(to)), set()).add(m.name)
                if n.type == "NEW_GEOMETRY" and s.name == "Position" or n.type == "VECT_TRANSFORM":
                    world.setdefault((k, tuple(to)), set()).add(m.name)
            ad = t.animation_data
            if ad and (ad.drivers or ad.action):
                for d in ad.drivers:
                    if n.name in d.data_path:
                        timed.setdefault((n.label or n.name, d.driver.expression, tuple(sorted({l.to_node.bl_idname[14:] for x in n.outputs for l in x.links}))), set()).add(m.name)
    mv = [o for o in bpy.context.scene.objects if o.type == "MESH" and moving(o)]
    print(f"{name}: {len(bpy.data.materials)} materials, {len(mv)} moving meshes: {', '.join(o.name for o in mv)[:200]}")
    for title, d in (("camera-bound", cam), ("world position", world), ("depends on time", timed)):
        for k, v in d.items():
            hit = sorted({o.name for m in v for o in users.get(bpy.data.materials[m], []) if o in mv}) if title == "world position" else ""
            print(f"    {title}: {k} in {len(v)}: {', '.join(sorted(v))[:170]}" + (f"  ON MOVING: {hit}" if hit else ""))
