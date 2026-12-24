import sys; sys.path.insert(0,'core'); from common import *; import numpy as np
bpy.ops.wm.open_mainfile(filepath=P('publish/BODY.blend'))
for o in bpy.data.objects: print(o.name,o.type,[c.name for c in o.users_collection],o.matrix_world.translation[:], [m.type for m in o.modifiers], len(o.data.vertices) if o.type=='MESH' else '')
o=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices)); me=o.data
V=np.array([o.matrix_world@v.co for v in me.vertices]); g={g.index:g.name for g in o.vertex_groups}
arm=np.array([sum(q.weight for q in v.groups if any(k in g[q.group] for k in('upperarm','forearm','hand'))) for v in me.vertices])
F=[]; 
for p in me.polygons:
    a=list(p.vertices)
    for i in range(1,len(a)-1): F.append((a[0],a[i],a[i+1]))
np.savez('work/CUIRASS/body.npz',V=V,arm=arm,F=np.array(F))
for z in np.arange(.70,1.6,.05):
    m=(np.abs(V[:,2]-z)<.012)&(arm<.35); q=V[m]
    if len(q): print(round(z,2),'x',q[:,0].min().round(3),q[:,0].max().round(3),'y',q[:,1].min().round(3),q[:,1].max().round(3),len(q))
