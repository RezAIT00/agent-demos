import bpy, sys, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
s=bpy.context.scene; a=sys.argv[sys.argv.index("--")+1:]; o=bpy.data.objects["BIRD_A_tail"]
for f in range(int(a[0]),int(a[1])+1,int(a[2])):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); r=[]
    e=o.evaluated_get(dg); P=[e.matrix_world@v.co for v in e.data.vertices]
    for hn in ("HOSE_main","HOSE_orange"):
        h=bpy.data.objects[hn].evaluated_get(dg); bv=BVHTree.FromPolygons([h.matrix_world@v.co for v in h.data.vertices],[tuple(p.vertices) for p in h.data.polygons]); m=99
        for p in P:
            q=bv.find_nearest(p,.05)
            if q[0]: d=q[3]*(1 if (p-q[0]).dot(q[1])>=0 else -1)*1000; m=min(m,d)
        r.append(m)
    print("GAP",f,"%.2f %.2f"%tuple(r))
