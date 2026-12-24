"""posed armour of every SAM file -> data/armp_<F>_<PO>.npz (world points, name)   args: F_PO ..."""
import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
for k in args():
    reset(); c=append_collection(f'publish/SAM_{k}.blend',f'SAM_{k}'); dg=bpy.context.evaluated_depsgraph_get(); V=[];Nm=[]
    for o in c.all_objects:
        if o.type!='MESH' or not any(w in o.name for w in('kusazuri','haidate','suneate','CUI_%s_sash'%k[0],'CUI_%s_do'%k[0])) or 'lacing' in o.name: continue
        for m in o.modifiers:
            if m.type not in('ARMATURE',): m.show_viewport=False
        dg.update(); e=o.evaluated_get(dg); me=e.to_mesh(); n=len(me.vertices); v=np.zeros(n*3,np.float32); me.vertices.foreach_get('co',v); mw=np.array(o.matrix_world); v=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]; e.to_mesh_clear(); s=max(1,n//16000); V.append(v[::s]); Nm+=[o.name]*len(v[::s])
    v=np.concatenate(V).astype(np.float32); np.savez(P(f'work/CLOTH/data/armp_{k}.npz'),v=v,n=np.array(Nm)); print('ARM',k,v.shape,sorted(set(Nm)))
