import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
reset(); o_={}
def grab(objs,nm,cond=None):
    V=[];F=[];k=0; dg=bpy.context.evaluated_depsgraph_get()
    for o in objs:
        if o.type!='MESH': continue
        me=o.data; me.calc_loop_triangles(); v=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); t=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3); M=np.array(o.matrix_world); v=v@M[:3,:3].T+M[:3,3]
        if cond: t=t[cond(v[t].mean(1))]
        print(nm,o.name,len(v),len(t),v.min(0).round(3),v.max(0).round(3),[m.name for m in me.materials],{a:o[a] for a in ('bone','hand') if a in o}); u,i=np.unique(t,return_inverse=True); V.append(v[u]);F.append(i.reshape(-1,3)+k);k+=len(u)
    if V: o_[nm+'_v'],o_[nm+'_f']=np.concatenate(V),np.concatenate(F)
c=append_collection('publish/KATANA.blend','KATANA_A'); grab(c.all_objects,'sword',lambda p:(p[:,2]>-.10)&(p[:,2]<.25))
c=append_collection('publish/KATANA.blend','SAYA_A'); grab(c.all_objects,'saya',lambda p:p[:,2]<.22)
c=append_collection('publish/SLEEVES.blend','SLEEVES_A'); grab([o for o in c.all_objects if o.get('bone')=='forearm.L' or any(g.name=='forearm.L' for g in o.vertex_groups)],'sleeve')
np.savez(P('work/HANDS/kat.npz'),**o_)
for f in ('A_STANCE',):
    c=append_collection(f'publish/SAM_{f}.blend',f'SAM_{f}'); print('SAM',len(c.all_objects),[ (o.name,o.type) for o in c.all_objects][:80])
