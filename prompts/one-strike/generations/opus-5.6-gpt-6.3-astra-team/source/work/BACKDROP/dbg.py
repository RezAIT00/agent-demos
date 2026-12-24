import sys,os; sys.path.insert(0,'core'); import shot; from common import *; import numpy as np, time
S=shot.build("S09",dict(nodrops=1,wet=0)); s=S.scene
for f in (84,85):
    t=time.time(); s.frame_set(f); print("frame_set",f,round(time.time()-t,2))
dg=bpy.context.evaluated_depsgraph_get(); seen={}
for i in dg.object_instances:
    o=i.object
    if o.type not in('MESH','CURVES') or i.is_instance: continue
    if o.original.name.startswith(('BD_','LOOK_')): continue
    B=np.array([o.matrix_world@Vector(c) for c in o.bound_box]); lo,hi=B.min(0),B.max(0); e=hi-lo
    if e.max()>2.5 and lo[2]<2.5 and hi[2]>1.2 and lo[1]<3 and hi[1]>-3: print("BIG",o.original.name,lo.round(2),hi.round(2),len(o.data.vertices) if o.type=='MESH' else '')
an=[o.name for o in s.objects if o.type=='MESH' and (o.data.shape_keys and o.data.shape_keys.animation_data)]; print("animated keys",an)
