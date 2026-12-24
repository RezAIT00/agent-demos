import sys; sys.path[:0]=['core']
from common import *; import numpy as np
from mathutils.bvhtree import BVHTree
s=args()[0]; reset(); a=append_collection(f'work/SLEEVES/build_{s}.blend','SLEEVES_'+s); b=append_collection('publish/CUIRASS.blend','CUIRASS_'+s)
T=lambda o:BVHTree.FromPolygons([v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
mine=[o for o in a.objects if any(k in o.name for k in('sode.L','upperplates.L','splints.L','cloth.L','sodecords.L'))]; oth=[o for o in b.objects if o.type=='MESH']
tm={o.name:T(o) for o in mine}; V={o.name:np.array([v.co for v in o.data.vertices]) for o in mine}
for k,v in V.items(): print('box',k,v.min(0).round(3),v.max(0).round(3))
bx=lambda o:np.array([v.co for v in o.data.vertices])
pairs=[(k,'SLEEVES_%s_sode.L'%s) for k in tm if 'sode.L' not in k and 'splints' not in k]
for k,q in pairs: print('own',k,'x sode overlaps',len(tm[k].overlap(tm[q])))
for o in oth:
    v=bx(o)
    if v[:,0].max()<.12 or v[:,2].max()<1.0: continue
    t=T(o)
    for k in tm:
        ov=tm[k].overlap(t)
        if ov: p=V[k][[a_.data.polygons[i].vertices[0] for a_ in [bpy.data.objects[k]] for i,_ in ov]]; print('hit',k,o.name,len(ov),'at',p.min(0).round(3),p.max(0).round(3))
