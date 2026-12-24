import sys; sys.path.insert(0,'core'); from common import *
bpy.ops.wm.open_mainfile(filepath=P('render','scenes','S08.blend'))
from bpy_extras import anim_utils
for n in ('KATANA_B_BLADE','KATANA_B_BLADE_TIP'):
    o=bpy.data.objects[n]; a=o.animation_data; print('KEYS',n,'parent',o.parent and o.parent.name)
    for c in anim_utils.action_get_channelbag_for_slot(a.action,a.action_slot).fcurves:
        k=[(round(x.co[0],3),round(x.co[1],4),x.interpolation[:3]) for x in c.keyframe_points]; print('KEYS',c.data_path,c.array_index,len(k),k if 'hide' in c.data_path else k[:3]+k[-3:])
    for m in o.data.materials: print('KEYS mat',m and m.name)
