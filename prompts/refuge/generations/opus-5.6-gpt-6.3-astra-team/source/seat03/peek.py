import bpy, sys
f = sys.argv[-1]
with bpy.data.libraries.load(f) as (a, b): b.collections = a.collections
for c in b.collections:
    bpy.context.scene.collection.children.link(c)
bpy.context.view_layer.update()
for c in b.collections:
    print("COL", c.name, len(c.objects), "kids", [k.name for k in c.children])
    for o in list(c.objects)[:25]:
        sk = getattr(o.data, "shape_keys", None) if o.data else None
        print("  ", o.name, o.type, "loc", [round(v, 4) for v in o.matrix_world.translation], "dim", [round(v, 4) for v in o.dimensions], "parent", o.parent and o.parent.name, "mods", [(m.name, m.type) for m in o.modifiers], "keys", [k.name for k in sk.key_blocks] if sk else None, "verts", len(o.data.vertices) if o.type == "MESH" else "", "drv", [(d.data_path, d.array_index, d.driver.expression) for d in (o.animation_data.drivers if o.animation_data else [])][:6], "hide", o.hide_render)
