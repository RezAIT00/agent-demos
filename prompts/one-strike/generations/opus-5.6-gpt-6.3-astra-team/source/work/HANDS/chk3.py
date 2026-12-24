import bpy,sys,os; import numpy as np
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('publish/HANDS.blend'))
G=np.load('work/HANDS/glove.npz')
for o in bpy.data.objects:
    if o.type=='MESH' and o.data.shape_keys: print('KEYS',o.name,[(k.name,round(k.value,3)) for k in o.data.shape_keys.key_blocks],o.show_only_shape_key,o.active_shape_key_index)
dg=bpy.context.evaluated_depsgraph_get()
for S in 'AB':
    o=bpy.data.objects[f'HANDS_{S}_R_glove']; e=o.evaluated_get(dg).data; v=np.empty(len(e.vertices)*3,'f'); e.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    if len(v)==len(G['R_v']): print('EVAL',S,'mm from closed %.3f'%(np.abs(v-G['R_v']).max()*1e3),'from open %.1f'%(np.abs(v-G['R_k1']).max()*1e3))
    else: print('EVAL',S,len(v),len(G['R_v']))
