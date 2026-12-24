"""-- S02 30 v7|p2 : water pieces of size > .3 mm that move more than 5 mm in the frame before/after f, with their place on screen (0..1 from top left), distance and pixel length of the step"""
import sys; sys.path[:0]=['core','work/WET']
import shot, importlib, numpy as np; from common import *; from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
sid,f,v=args()[:3]; f=int(f); wet=importlib.import_module('wet_'+v); sys.modules['wet']=wet; lp=shot.load_py; shot.load_py=lambda p,n: wet if n=='wet' else lp(p,n)
S=shot.build(sid,{}); shot.settings(S,24,.4); S.finish(); s=S.scene; cam=s.camera
W=[o for o in s.objects if o.type=='MESH' and any(m.type=='MESH_CACHE' for m in o.modifiers) and len(o.data.vertices)<400000]
print('PROJ moving meshes',[o.name for o in W][:20],'| other late objects',[o.name for o in s.objects if any(w in o.name.upper() for w in('RAIN','DROP','STREAK'))][:20])
P={}
for g in (f-1,f,f+1):
    s.frame_set(g); dg=bpy.context.evaluated_depsgraph_get()
    for o in W:
        if not o.name.startswith('WET_'): continue
        me=o.evaluated_get(dg).data; n=len(me.vertices)//270*270; q=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',q); q=q.reshape(-1,3); M=np.array(o.evaluated_get(dg).matrix_world); P[o.name,g]=q@M[:3,:3].T+M[:3,3]
for o in W:
    if (o.name,f) not in P: continue
    A,B=P[o.name,f],P[o.name,f+1]; d=np.linalg.norm(B-A,axis=1); hit=np.nonzero(d>.005)[0]; last=-999
    for i in hit:
        if i-last<270: continue
        last=i; a=w2c(s,cam,Vector(A[i])); b=w2c(s,cam,Vector(B[i])); blob=A[i:i+270]
        if -.1<a.x<1.1 and -.3<a.y<1.3: print(f'PROJ {o.name} step {d[i]*1000:.0f} mm at ({a.x:.2f},{1-a.y:.2f}) -> ({b.x:.2f},{1-b.y:.2f}) dist {a.z:.2f} m size {np.ptp(blob,axis=0).max()*1000:.1f} mm')
