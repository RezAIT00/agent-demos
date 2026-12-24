"""armour parts (rest pose) -> work/CLOTH/data/arm_A.npz : evaluated vertices + bone weights"""
import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
bones=[str(b) for b in np.load('work/CLOTH/data/body.npz')['bones']]
for F in 'AB':
    reset(); PV=[];PW=[];NM=[]
    for part in ('CUIRASS','LEGS','SLEEVES'):
        try: c=append_collection(f'publish/{part}.blend',f'{part}_{F}')
        except Exception as e: print('skip',part,e); continue
        for o in c.all_objects:
            if o.type!='MESH': continue
            n=len(o.data.vertices); v=np.zeros(n*3,np.float32); o.data.vertices.foreach_get('co',v); mw=np.array(o.matrix_world); v=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]; W=np.zeros((n,len(bones)),np.float32); b=o.get('bone')
            if b in bones: W[:,bones.index(b)]=1
            else:
                gn={g.index:g.name for g in o.vertex_groups}
                st=max(1,n//30000); 
                for i in range(0,n,st):
                    for g in o.data.vertices[i].groups:
                        if gn[g.group] in bones: W[i,bones.index(gn[g.group])]=g.weight
            print(F,part,o.name,n,b,v.min(0).round(2),v.max(0).round(2)); ok=W.sum(1)>0; v,W=v[ok],W[ok]; s=max(1,len(v)//20000); PV.append(v[::s]); PW.append(W[::s]); NM+= [f'{part}/{o.name}']*len(v[::s])
    np.savez(f'work/CLOTH/data/arm_{F}.npz',v=np.concatenate(PV),W=np.concatenate(PW),n=np.array(NM))
