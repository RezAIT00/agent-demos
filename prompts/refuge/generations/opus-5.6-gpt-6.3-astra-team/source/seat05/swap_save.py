"""no render: put out/light_end.blend into my assembled master the way the assembler does (append LIGHT + world, then grade() of the approved light.py), then dump"""
import bpy, sys
sys.path[:0] = [r"{{FOLDER}}/common", r"{{FOLDER}}/seat05"]
import light
s = bpy.context.scene; light.strip_haze()
for o in list(bpy.data.collections["LIGHT"].all_objects): bpy.data.objects.remove(o)
bpy.data.collections.remove(bpy.data.collections["LIGHT"]); bpy.data.worlds.remove(bpy.data.worlds["W_refuge"])
for g in [g for g in bpy.data.node_groups if g.name.startswith("S5_")]: bpy.data.node_groups.remove(g)
for m in [m for m in bpy.data.materials if m.name.startswith("S5_")]: bpy.data.materials.remove(m)
with bpy.data.libraries.load(r"{{FOLDER}}/seat05/out/light_end.blend") as (a, b): b.collections = ["LIGHT"]; b.worlds = ["W_refuge"]
s.collection.children.link(bpy.data.collections["LIGHT"]); s.world = bpy.data.worlds["W_refuge"]
ct = bpy.data.objects.get("CTRL"); print("S5D CTRL copies", [o.name for o in bpy.data.objects if o.name.startswith("CTRL")])
for tree in [x for x in list(bpy.data.lights) + [n for n in bpy.data.node_groups] + [w.node_tree for w in bpy.data.worlds] + list(bpy.data.collections["LIGHT"].all_objects)] :
    ad = tree.animation_data
    for fc in (ad.drivers if ad else ()):
        for v in fc.driver.variables:
            if v.targets[0].id and v.targets[0].id.name.startswith("CTRL"): v.targets[0].id = ct
light.grade(s); s["S5"] = 1
bpy.ops.wm.save_as_mainfile(filepath=r"{{FOLDER}}/seat05/tests/m/end_master.blend", compress=False); print("S5D saved")
