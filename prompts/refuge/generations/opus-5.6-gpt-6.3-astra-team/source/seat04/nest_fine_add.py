"""add(scene): append NEST_fine to an open master. Parents it to the live NEST_ctrl and puts it in every collection NEST is in (light linking)."""
import bpy
def add(scene=None, path=r"{{FOLDER}}/seat04/out/nest_fine.blend"):
    nest, ctrl = bpy.data.objects["NEST"], bpy.data.objects["NEST_ctrl"]
    with bpy.data.libraries.load(path, link=False) as (src, dst): dst.objects = ["NEST_fine"]
    o = dst.objects[0]; old = o.parent; o.parent = ctrl; o.matrix_parent_inverse = nest.matrix_parent_inverse.copy()
    if old and old is not ctrl and old.get("refuge_ext"): bpy.data.objects.remove(old)
    for c in nest.users_collection:
        if o.name not in c.objects: c.objects.link(o)
    print("NEST_fine added:", [c.name for c in o.users_collection], "parent", o.parent.name); return o
