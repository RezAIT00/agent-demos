"""are the parked library objects at the origin really invisible to the render?"""
import bpy, sys
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
s = bpy.context.scene; s.frame_set(1000); vl = s.view_layers[0]
def lc(c, out):
    for q in c.children: out[q.collection.name] = (q.exclude, q.collection.hide_render, q.holdout); lc(q, out)
    return out
L = lc(vl.layer_collection, {})
for o in s.objects:
    if o.type == "MESH" and o.matrix_world.translation.length < 1e-4 and not o.parent and o.name.startswith(("FR_burst", "FR_spl", "FR_drop", "FR_rs", "FR_lo", "FR_big")): print("PARKED", o.name, "hide_render", o.hide_render, [(c.name, L.get(c.name)) for c in o.users_collection])
im = [(i.name, i.source, bool(i.packed_file)) for i in bpy.data.images if i.source in ("FILE", "SEQUENCE", "MOVIE") and not i.packed_file]; print("PARKED unpacked images:", im)
print("PARKED unused props:", [o.name for o in bpy.data.objects if any(w in o.name for w in ("trash", "cardboard"))])
