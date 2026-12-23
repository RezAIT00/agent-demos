"""blender -b master --python bill.py -- f0 f1 : bird A's and B's bill against the nest: how much of the bill is past the first crossing, and is the crossing seen by the camera"""
import bpy, sys, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
S=bpy.context.scene; CAM=bpy.data.objects["CAM_main"]; a=sys.argv[sys.argv.index("--")+1:]
def geo(o,dg):
    e=o.evaluated_get(dg); me=e.data
    if e.hide_render or not len(me.polygons): return None
    co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get("co",co); A=np.array(e.matrix_world)
    return co.reshape(-1,3)@A[:3,:3].T+A[:3,3],[tuple(p.vertices) for p in me.polygons]
M=[o for o in S.objects if o.type=="MESH"]; N=[o for o in M if o.name.startswith("NEST")]
B=[o for o in M if o.name.startswith("BIRD_") and "bill" in o.name.lower()]; print("BILL objects",[o.name for o in B])
for f in range(int(a[0]),int(a[1])+1):
    S.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); vs,ps,ow,n=[],[],[],0
    for o in N:
        g=geo(o,dg)
        if g: ps+=[tuple(v+n for v in p) for p in g[1]]; ow+=[o.name]*len(g[1]); vs.append(g[0]); n+=len(g[0])
    T=BVHTree.FromPolygons(np.concatenate(vs).tolist(),ps); cam=CAM.matrix_world.translation
    for o in B:
        g=geo(o,dg)
        if not g: continue
        c,p=g; cen=c.mean(0); u=np.linalg.svd(c-cen,full_matrices=False)[2][0]; head=bpy.data.objects.get(o.name[:7]+"head")
        t=(c-cen)@u
        if abs(np.sort(t)[-20:].mean()-np.median(t))<abs(np.sort(t)[:20].mean()-np.median(t)): u=-u; t=-t       # the thin end is the tip
        tip=c[t.argmax()]; ov=T.overlap(BVHTree.FromPolygons(c.tolist(),p))
        def seen(q):
            d=cam-Vector(q.tolist()); return T.ray_cast(Vector(q.tolist())+d.normalized()*.0003,d.normalized(),d.length)[0] is None
        fr=[c[i] for i in range(len(c)) if t[i]>t.max()-.012]; hid=1-np.mean([seen(q) for q in fr[::3]])
        near=T.find_nearest(Vector(tip.tolist()))[3]
        if ov: x=np.array([t[p[j][0]] for _,j in ov]); print("BILL f%d %s crosses %d faces, reaches %.1f mm past first crossing, tip to nearest twig %.1f mm, last 12 mm hidden from camera %.0f%%, parts %s"%(f,o.name,len({j for _,j in ov}),(t.max()-x.min())*1000,near*1000,hid*100,sorted({ow[i] for i,_ in ov})[:4]))
        else: print("BILL f%d %s clear, tip to nearest twig %.1f mm, hidden %.0f%%"%(f,o.name,near*1000,hid*100))
