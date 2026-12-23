"""Which images cost the most video memory: blender -b countries/<cc>/<cc>.blend --python shared/gen/texmem.py -- <cc>   (MAIN+FAR against NEAR+CUT, 4 bytes a pixel, 2 a grey 16 bit one)"""
import bpy, sys
cc = sys.argv[sys.argv.index("--") + 1]; seen = {}
def imgs(t, out, done):
    if t is None or t in done: return
    done.add(t)
    for n in t.nodes:
        if getattr(n, "image", None): out.add(n.image)
        if getattr(n, "node_tree", None): imgs(n.node_tree, out, done)
def walk(c, out, done):
    if c in done: return
    done.add(c)
    for o in c.all_objects:
        for s in o.material_slots: s.material and imgs(s.material.node_tree, out, done)
        if o.instance_collection: walk(o.instance_collection, out, done)
        for m in o.modifiers:
            if m.type == "NODES":
                try:
                    for i in m.node_group.interface.items_tree:
                        v = getattr(getattr(m.properties.inputs, i.identifier, None), "value", None) if i.item_type == "SOCKET" and i.in_out == "INPUT" else None; isinstance(v, bpy.types.Collection) and walk(v, out, done)
                except AttributeError: pass
                for n in (m.node_group.nodes if m.node_group else []):
                    for q in n.inputs:
                        v = getattr(q, "default_value", None); isinstance(v, bpy.types.Collection) and walk(v, out, done); isinstance(v, bpy.types.Object) and [s.material and imgs(s.material.node_tree, out, done) for s in v.material_slots]
R = {}
for k in (("MAIN", "FAR"), ("NEAR", "CUT")):
    out, done = set(), set(); [walk(bpy.data.collections[f"{cc}_{q}"], out, done) for q in k if f"{cc}_{q}" in bpy.data.collections]; R[k] = out
size = lambda i: i.size[0] * i.size[1] * (2 if i.colorspace_settings.name == "Non-Color" and i.depth <= 16 else 4) * (2 if i.is_float and i.depth > 32 else 1) / 1e6
A, B = R[("MAIN", "FAR")], R[("NEAR", "CUT")] - R[("MAIN", "FAR")]
import os
def uniq(X): d = {(os.path.normcase(os.path.normpath(bpy.path.abspath(i.filepath, library=i.library))), i.colorspace_settings.name): i for i in X}; return set(d.values())
print(f"TEX {cc} files counted once: MAIN+FAR {sum(map(size, uniq(A))):.0f} MB in {len(uniq(A))}, extra in NEAR+CUT {sum(map(size, uniq(A | B))) - sum(map(size, uniq(A))):.0f} MB")
print(f"TEX {cc} MAIN+FAR {sum(map(size, A)):.0f} MB in {len(A)} images, extra in NEAR+CUT {sum(map(size, B)):.0f} MB in {len(B)}")
for n, S in (("MAIN", A), ("NEAR", B)):
    for i in sorted(S, key=size, reverse=True)[:28]: print(f"TEX {n} {size(i):6.1f} MB {i.size[0]}x{i.size[1]} {bpy.path.abspath(i.filepath).replace(chr(92), '/').split('world slices xl/')[-1]}")
