import sys; sys.path.insert(0,'core')
from common import *
import wet, numpy as np
from mathutils.bvhtree import BVHTree
src=open('work/WET/tusk.py').read().split("setup_render")[0]; sys.argv.append('dry'); exec(compile(src,'t','exec'))
for o in c.all_objects:
    for sl in o.material_slots:
        m=sl.material; out=[n for n in m.node_tree.nodes if n.type=='OUTPUT_MATERIAL']; print('MAT',o.name,m.name,wet.guess(o,m),m.displacement_method,[bool(n.inputs['Displacement'].is_linked) for n in out], [x.type for x in o.modifiers], len(o.data.polygons), o.hide_render)
b=[o for o in bpy.data.objects if o.name.startswith('WET_')]
for o in b:
    co=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); print('BEAD',o.name,len(co),co.min(0).round(3),co.max(0).round(3),'parent',o.parent and o.parent.name,'world origin',list(o.matrix_world.translation))
dg=bpy.context.evaluated_depsgraph_get(); V=[];F=[];N=[];n=0
for o in c.all_objects:
    if o.type!='MESH' or o.hide_render: continue
    me=o.evaluated_get(dg).data; me.calc_loop_triangles(); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); t=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t); V.append(co.reshape(-1,3)); F.append(t.reshape(-1,3)+n); n+=len(me.vertices); N+= [o.name]*len(me.loop_triangles)
T=np.concatenate(V)[np.concatenate(F)]; bv=BVHTree.FromPolygons(T.reshape(-1,3).tolist(),np.arange(len(T)*3).reshape(-1,3).tolist(),all_triangles=True)
from collections import Counter
org=cam.matrix_world.translation; fwd=cam.matrix_world.to_3x3()
hit=Counter(); 
for i in range(40):
    for j in range(24):
        d=(fwd@Vector(((i/40-.5)*.36,(j/24-.5)*.2025,-1))).normalized(); h=bv.ray_cast(org,d); hit[N[h[2]] if h[0] else None]+=1
print('SEEN',hit)
bd=next(o for o in b if 'beads' in o.name); co=np.empty(len(bd.data.vertices)*3,np.float32); bd.data.vertices.foreach_get('co',co); co=co.reshape(-1,3); vis=0; own=Counter()
for p in co[np.random.default_rng(0).integers(0,len(co),3000)]:
    p=Vector(p); d=p-org; h=bv.ray_cast(org,d.normalized(),d.length); near=bv.find_nearest(p); own[(N[near[2]],h[0] is None)]+=1
print('WHERE',own)
