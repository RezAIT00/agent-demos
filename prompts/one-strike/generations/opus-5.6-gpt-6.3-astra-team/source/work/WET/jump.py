"""-- S02 30 37 : per connected blob of every baked water mesh, per frame step: how far it moves and how much its size changes, world space vs its own object (= skin)"""
import sys; sys.path.insert(0,'core')
from common import *
import numpy as np
sid,a_,b_=args()[:3]; new=len(args())>3
if new:          # build the shot now with the test copy of wet.py
    sys.path.insert(0,'work/WET'); import shot, wet_p2; sys.modules['wet']=wet_p2; lp=shot.load_py; shot.load_py=lambda p,n: wet_p2 if n=='wet' else lp(p,n)
    S=shot.build(sid,{}); shot.settings(S,24,.4); S.finish(); s=S.scene
else: bpy.ops.wm.open_mainfile(filepath=P('render/scenes',sid+'.blend')); s=bpy.context.scene
W=[o for o in s.objects if o.type=='MESH' and o.name.startswith('WET_') and any(m.type=='MESH_CACHE' for m in o.modifiers)]
print('JUMP',sid,[ (o.name,len(o.data.vertices)) for o in W],flush=True)
for o in list(s.objects):
    if o.type=='MESH' and o not in W and not any(c in W for c in o.children_recursive): o.hide_viewport=True
lab={}
for o in W:
    n=len(o.data.vertices); e=np.empty(len(o.data.edges)*2,'i4'); o.data.edges.foreach_get('vertices',e); e=e.reshape(-1,2); l=np.arange(n)
    while True:
        m=l.copy(); np.minimum.at(m,e[:,0],l[e[:,1]]); np.minimum.at(m,e[:,1],l[e[:,0]]); m=m[m]
        if (m==l).all(): break
        l=m
    u,l=np.unique(l,return_inverse=True); lab[o.name]=(l,len(u),np.bincount(l))
prev={}; ST=[]
for f in range(int(a_),int(b_)+1):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for o in W:
        me=o.evaluated_get(dg).data; v=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype('f8'); R_=np.array(o.matrix_world)[:3,:3]; up=(v@R_.T)[:,2]; l,k,c=lab[o.name]
        C=np.stack([np.bincount(l,v[:,i],k)/c for i in range(3)],1); D=np.sqrt(np.bincount(l,((v-C[l])**2).sum(1),k)/c)
        if o.name in prev:
            v0,C0,D0,Z0=prev[o.name]; Zn=np.bincount(l,up,k)/c; vm=np.zeros(k); np.maximum.at(vm,l,np.linalg.norm(v-v0,axis=1)); ST+= [(vm[j]*1000,np.linalg.norm(C[j]-C0[j])*1000,(D[j]-D0[j])*1000,D[j]*1000,o.name,j,f,(Zn[j]-Z0[j])*1000,D0[j]*1000) for j in range(k)]
        Z=np.bincount(l,up,k)/c; prev[o.name]=(v,C,D,Z)
VIS=[x for x in ST if max(x[3],x[8])>.02]; UP=[x for x in VIS if x[7]>2 and x[1]>2]; SL=[x for x in VIS if x not in UP and x[7]>-3]      # visible at one end of the step; upward jump; sliding (not in free fall)
A=np.array([x[:4] for x in SL]); print('JUMP visible blob steps',len(VIS),'| going UP more than 2 mm:',len(UP),'| falling:',len(VIS)-len(UP)-len(SL))
print('JUMP sliding blobs: vertex step mm 50/95/99/max',np.percentile(A[:,0],[50,95,99,100]).round(3).tolist(),'| size change mm',np.percentile(np.abs(A[:,2]),[50,95,99,100]).round(3).tolist())
for x in UP[:5]: print('JUMP up: centre %.1f mm, size %.2f -> %.2f, %s blob %d into f%d'%(x[1],x[8],x[3],x[4],x[5],x[6]))
for x in sorted(SL,key=lambda x:-x[0])[:8]: print('JUMP slide worst: vertex %.2f centre %.2f size %.2f -> %.2f up %.2f %s blob %d into f%d'%(x[0],x[1],x[8],x[3],x[7],x[4],x[5],x[6]))
