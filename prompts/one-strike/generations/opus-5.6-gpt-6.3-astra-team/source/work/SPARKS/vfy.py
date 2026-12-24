"""compare saved scene with its backup: everything but the spark attributes must be equal. args: SHOT"""
import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
sh=args()[0]
def snap(path,fs):
    bpy.ops.wm.open_mainfile(filepath=path); s=bpy.context.scene; d={}
    for f in fs:
        s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
        for o in s.objects: d[f'{f}|{o.name}']=(np.array(o.matrix_world).round(6).tobytes(),o.hide_render,(o.data.energy,tuple(o.data.color)) if o.type=='LIGHT' else len(o.data.vertices) if o.type=='MESH' else 0)
    for n in ('objects','materials','meshes','lights','images','collections','node_groups'): d['N|'+n]=tuple(sorted(x.name for x in getattr(bpy.data,n)))
    r=s.render; d['R']=(r.resolution_x,r.resolution_y,r.resolution_percentage,r.use_border,s.cycles.samples,s.frame_start,s.frame_end,s.frame_current,r.filepath,r.image_settings.file_format,s.camera.name)
    o=next(o for o in s.objects if o.name.startswith('SPARKS_Filaments')); a=np.zeros(len(o.data.vertices),np.float32); o.data.attributes['frame'].data.foreach_get('value',a); return d,a
bk={'S08':'S08_rev1.blend','S09':'S09_rev2.blend'}[sh]; fs={'S08':(4,8,30,64),'S09':(1,20,90)}[sh]
A,a=snap(P('work','SPARKS',bk),fs); B,b=snap(P('render','scenes',sh+'.blend'),fs)
df=[k for k in sorted(set(A)|set(B)) if A.get(k)!=B.get(k)]; print('VFY',sh,'keys',len(A),'different',len(df),df[:20]); print('VFY frames with removed sparks',np.unique(a[a!=b]).astype(int).tolist(),'settings',B['R'])
