import sys; sys.path[:0]=['core']
from common import *; import numpy as np
a=args(); w,p=a[0],a[1]; reset(); c=append_collection(f'publish/SAM_{w}_{p}.blend',f'SAM_{w}_{p}'); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
J=json.load(open(P('core',f'pose_{w}_{p}.json'))); hd={b:np.array(J[b])[:3,3] for b in J}; f=1 if w=='A' else -1
R={}
for side in 'LR':
    s=hd['upperarm.'+side]; e=hd['forearm.'+side]; print('side',side,'shoulder',s.round(3),'elbow',e.round(3),'hand',hd['hand.'+side].round(3))
for o in c.all_objects:
    if o.type!='MESH' or 'sode' in o.name and 0: continue
    ev=o.evaluated_get(dg); m=ev.to_mesh(); n=len(m.vertices)
    if not n: ev.to_mesh_clear(); continue
    v=np.empty(n*3,'f'); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); W=np.array(o.matrix_world); v=v@W[:3,:3].T+W[:3,3]; ev.to_mesh_clear()
    for side in 'LR':
        s=hd['upperarm.'+side]; k=np.linalg.norm(v-s,axis=1)<.26
        if k.sum()>200: R[side+'|'+o.name]=v[k]; print('near',side,o.name,int(k.sum()),'wt',[g.name for g in o.vertex_groups][:6],o.get('bone'))
np.savez(P(f'work/SLEEVES/lump_{w}_{p}.npz'),**R,**{'S_'+s:np.array([hd['upperarm.'+s],hd['forearm.'+s]]) for s in 'LR'})
