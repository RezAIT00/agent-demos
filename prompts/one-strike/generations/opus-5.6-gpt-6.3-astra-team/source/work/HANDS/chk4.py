import bpy,sys,os; import numpy as np
from mathutils import Matrix
G=np.load('work/HANDS/glove.npz'); C=G['R_v']; O=G['R_k1']+G['R_k2']-C
def fit(a,b):
    ac,bc=a.mean(0),b.mean(0); u,_,vt=np.linalg.svd((a-ac).T@(b-bc)); d=np.sign(np.linalg.det(vt.T@u.T)); r=vt.T@np.diag([1,1,d])@u.T; return np.abs((a-ac)@r.T-(b-bc)).max()*1e3
for S,p in [(s,q) for s in 'AB' for q in ('STANCE','CLASH','AFTER')]:
    f=os.path.abspath(f'publish/SAM_{S}_{p}.blend'); bpy.ops.wm.open_mainfile(filepath=f); hit=0
    for o in bpy.data.objects:
        if 'HANDS' in o.name and 'glove' in o.name:
            v=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype(float); k=o.data.shape_keys; hit=1
            t='' if len(v)!=len(C) or '_R_' not in o.name else 'mm vs closed %.1f / vs bad open %.1f'%(fit(C,v),fit(O,v))
            print('SAM',S,p,o.name,len(v),t,[(b.name,b.value) for b in k.key_blocks] if k else 'no keys')
    if not hit: print('SAM',S,p,'no glove; HANDS objs:',[o.name for o in bpy.data.objects if 'HANDS' in o.name][:4],'libs',[l.filepath for l in bpy.data.libraries])
