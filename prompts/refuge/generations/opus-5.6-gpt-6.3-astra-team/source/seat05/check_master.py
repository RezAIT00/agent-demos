"""no render: is seat 5's part right in a master file? usage: blender -b <master.blend> --enable-autoexec -P check_master.py"""
import bpy
ok = True
for n in ("SUN_rim", "SUN_rim_cool", "WATER_drop", "WATER_warm", "WATER_splash", "AMBER_light", "BURST_key", "BURST_fill", "BURST_rake", "AMBER_rim", "AMBER_nest", "AMBER_crest"):
    o = bpy.data.objects.get(n); r = o and o.light_linking.receiver_collection
    good = bool(o and not o.hide_render and r and len(r.objects)); ok &= good; print("S5M", n, "ok" if good else "WRONG", r and (r.name, len(r.objects)))
hz = [m.name for m in bpy.data.materials if m.users and m.node_tree and not m.name.startswith(("S5_", "S10_")) and not any(n.type == "GROUP" and n.node_tree and n.node_tree.name == "S5_haze" for n in m.node_tree.nodes)]
print("S5M materials without haze:", hz); s = bpy.context.scene
print("S5M world", s.world.name, "| view", s.view_settings.view_transform, s.view_settings.look, s.view_settings.exposure)
bad = [(o.name, d.data_path) for o in bpy.data.collections["LIGHT"].all_objects for x in (o, o.data) if x and x.animation_data for d in x.animation_data.drivers if not d.driver.is_valid]
print("S5M broken drivers", bad, "| drop objects", len(bpy.data.collections["DROP"].objects)); print("S5M RESULT", "OK" if ok and not bad else "PROBLEM")
