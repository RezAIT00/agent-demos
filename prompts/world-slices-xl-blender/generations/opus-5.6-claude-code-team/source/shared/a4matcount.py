"""triangles per material over objects whose name starts with a prefix. blender -b X.blend --python shared/a4matcount.py -- us_find_"""
import bpy,sys,numpy as np
from collections import Counter
pre=sys.argv[-1];C=Counter();N=Counter();G=Counter()
for o in bpy.data.objects:
    if o.type=='MESH' and o.name.startswith(pre):
        me=o.data;n=len(me.polygons);mi=np.zeros(n,'i');me.polygons.foreach_get('material_index',mi);lt=np.zeros(n,'i');me.polygons.foreach_get('loop_total',lt)
        for k in np.unique(mi): C[me.materials[k].name]+=int((lt[mi==k]-2).sum());N[me.materials[k].name]+=1
        G[o.name.split('_')[-1]]+=1
print('KINDS',dict(G))
for k,v in C.most_common(): print('MAT',k,v,'in',N[k])
