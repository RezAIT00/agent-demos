"""Inside Blender: build one asset and write build/assets/<id>__<quality>.blend. Called by build.py."""
import importlib.util
import json
import os
import sys
import time
from pathlib import Path

import bpy

from core import registry, render
from tools import _deps

ROOT = Path(os.environ["FILM_ROOT"])


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    sys.modules[name] = m
    sys.path.insert(0, str(Path(path).parent))          # helper modules beside the asset import normally
    try:
        spec.loader.exec_module(m)
    finally:
        sys.path.remove(str(Path(path).parent))
    return m


def triangles(objects):
    """(unique triangles, triangles as placed) of the evaluated meshes."""
    dg = bpy.context.evaluated_depsgraph_get()
    seen, unique, total = {}, 0, 0
    for o in objects:
        if o.type not in {"MESH", "CURVE", "SURFACE", "FONT", "META"} or o.hide_render:
            continue
        key = (o.data.name, tuple((m.type, m.name) for m in o.modifiers if m.type != "ARMATURE"))
        if key not in seen:
            e = o.evaluated_get(dg)
            try:
                me = e.to_mesh()
                seen[key] = sum(len(p.vertices) - 2 for p in me.polygons) if me and len(me.polygons) < 20000 else (len(me.loop_triangles) or len(me.polygons) * 2 if me else 0)
                e.to_mesh_clear()
            except RuntimeError:
                seen[key] = 0
            unique += seen[key]
        total += seen[key]
    return unique, total


def main():
    aid, quality, out = sys.argv[1], sys.argv[2], sys.argv[3]
    a = registry.get(aid)
    src = a.source()
    if src is None:
        raise SystemExit(f"no module for {aid} in assets/{a.owner:02d}/ (looked for {', '.join(n + '.py' for n in a.family)})")
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    render.base(bpy.context.scene)
    mod = load_module(src, f"asset_{src.stem}")
    if not hasattr(mod, "build"):
        raise SystemExit(f"{src.relative_to(ROOT)} has no build(quality) function")
    made = registry.call_build(mod, quality, aid)
    col = bpy.data.collections.get(aid) or (made if isinstance(made, bpy.types.Collection) else None)
    if col is None:
        raise SystemExit(f"{src.relative_to(ROOT)}: build() ended without a collection named {aid} (found: {', '.join(c.name for c in bpy.data.collections) or 'none'})")
    col.name = aid
    objs = list(col.all_objects)
    if not objs:
        raise SystemExit(f"{src.relative_to(ROOT)}: the collection {aid} is empty")
    warn = []
    ok = (aid, f"CTRL_{aid}", "CTRL_", "LGT_", "ATT_")
    odd = [o.name for o in objs if not o.name.startswith(ok)]
    if odd:
        warn.append(f"names without the prefix {aid}: {', '.join(odd[:6])}{' ...' if len(odd) > 6 else ''}")
    # controls are found by name in the shot, so they have to be inside the collection
    for o in bpy.data.objects:
        if o.name.startswith("CTRL_") and o.name not in col.all_objects:
            col.objects.link(o)
    if aid in registry.CONTROLS and aid != "PRP_lamp":
        c = bpy.data.objects.get(f"CTRL_{aid}")
        miss = [p for p in registry.CONTROLS[aid] if c is None or p not in c]
        if miss:
            warn.append(f"CTRL_{aid} lacks {', '.join(miss)}")
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    blocks = {col}
    w = bpy.context.scene.world
    if w is not None and a.kind in ("sky", "set"):
        w.name = aid
        blocks.add(w)
    bpy.context.view_layer.update()
    # objects must be in the scene to be evaluated; link the collection for counting only
    if col.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col)
    bpy.context.view_layer.update()
    uniq, total = triangles(objs)
    bpy.data.libraries.write(str(out), blocks, fake_user=True, compress=True, path_remap="ABSOLUTE")
    # the registry and the render settings are loaded by this script, not by the asset; a new line there must not make every asset out of date
    deps = (_deps.imported() - {"core/registry.py", "core/render.py"}) | {src.relative_to(ROOT).as_posix()}
    info = dict(id=aid, quality=quality, owner=a.owner, source=src.relative_to(ROOT).as_posix(), seconds=round(time.time() - t0, 1), objects=len(objs), triangles=uniq, triangles_placed=total,
                materials=sorted({s.material.name for o in objs for s in o.material_slots if s.material}), mb=round(out.stat().st_size / 1048576, 1), warnings=warn, deps=_deps.stamps(deps))
    Path(str(out) + ".json").write_text(json.dumps(info, indent=1), "utf-8")
    print(f"[film] built {aid} {quality}: {len(objs)} objects, {uniq:,} triangles, {info['mb']} MB, {info['seconds']} s")
    for x in warn:
        print(f"[film] WARNING {aid}: {x}")


try:
    _deps.begin(_deps.WORLD_DATA)
    main()
except BaseException:                                       # what the failed attempt was made from, so that nobody repeats it before something has changed
    a = registry.get(sys.argv[1])
    if a.source():
        Path(sys.argv[3] + ".fail").write_text(json.dumps(dict(deps=_deps.stamps((_deps.imported() - {"core/registry.py", "core/render.py"}) | {a.source().relative_to(ROOT).as_posix()}))), "utf-8")
    raise
