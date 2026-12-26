"""light copy of the whale for the far leap: blender -b -P whale_lo.py"""
import sys, os; HD = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HD)); sys.path.insert(0, r"{{FOLDER}}\shared")
import ramgate; ramgate.enter(heavy=False)
from swlib import *
bpy.ops.wm.read_factory_settings(use_empty=True); o = append(HD+r"\whale.blend", lambda a: a == "SW_whale")[0]; bpy.context.scene.collection.objects.link(o); o.name = "SW_whale2"; [o.modifiers.remove(q) for q in list(o.modifiers)]; m = o.modifiers.new("d", "DECIMATE"); m.ratio = .10; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.clear(); o.data = me; me.name = "SW_whale2"; print("LO", len(me.vertices), [a.name for a in me.attributes], len(o.vertex_groups))
bpy.data.libraries.write(HD+r"\whale_lo.blend", {o}, compress=False)
