"""Which lamps of a shot light or spare my assets (light linking), as the shot file says.   python tools/bl.py --label 05link assets/05/tools/linkstate05.py -- SH030"""
import sys
import bpy
from core import assets
for shot in sys.argv[1].split(","):
    bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
    for o in bpy.context.scene.objects:
        if o.type != "LIGHT" and not o.light_linking.receiver_collection:
            continue
        for kind in ("receiver_collection", "blocker_collection"):
            c = getattr(o.light_linking, kind)
            if c is None:
                continue
            ch = {q.name: s.light_linking.link_state for q, s in zip(c.children, c.collection_children)}
            ob = {q.name: s.light_linking.link_state for q, s in zip(c.objects, c.collection_objects)}
            mine = {k: v for k, v in {**ch, **ob}.items() if k.startswith(("ENV_", "SET_", "V05"))}
            e = f"{o.data.energy:.3g} colour {[round(v, 2) for v in o.data.color]}" if o.type == "LIGHT" else ""
            print(f"[film] {shot} {o.name} {kind[:8]}: {e} | mine {mine} | {len(ch)} collections, {len(ob)} objects, excluded {sum(v == 'EXCLUDE' for v in [*ch.values(), *ob.values()])}")
    seen = set()
    for o in bpy.context.scene.objects:
        c = o.light_linking.receiver_collection if o.type == "LIGHT" else None
        for q in (c.children if c else []):
            if q.name not in seen:
                seen.add(q.name)
                print(f"[film] {shot} set {q.name}: collections {[k.name for k in q.children]}, {len(q.objects)} objects, of mine {sorted(k.name for k in q.objects if k.name.startswith('ENV_'))[:400]}")
