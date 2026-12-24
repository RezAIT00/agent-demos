import sys; sys.path.insert(0,'core'); from common import *
bpy.ops.wm.open_mainfile(filepath=P('publish/BODY.blend'))
for o in bpy.data.objects: print(o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '', [m.name for m in o.modifiers], [g.name for g in o.vertex_groups][:40] if o.type=='MESH' else '')
b=max([o for o in bpy.data.objects if o.type=='MESH'],key=lambda o:len(o.data.vertices))
import numpy as np
v=np.array([ (b.matrix_world@x.co)[:] for x in b.data.vertices]); np.save(P('work/SLEEVES/body.npy'),v)
from mathutils.bvhtree import BVHTree
dg=bpy.context.evaluated_depsgraph_get(); t=BVHTree.FromObject(b,dg)
J=json.load(open(P('core/joints.json')))
for n in ('upperarm.L','forearm.L'):
    h,tl=map(Vector,J[n][:2]); d=(tl-h).normalized()
    out=Vector((0,-1,0)); u=(out-d*out.dot(d)).normalized(); w=d.cross(u)
    for s in (0,.15,.3,.45,.6,.75,.9,1):
        c=h.lerp(tl,s); r=[]
        for k in range(8):
            a=k*math.pi/4; dr=u*math.cos(a)+w*math.sin(a); q=t.ray_cast(c,dr,.3); r.append(round(q[3]*100,1) if q[3] else None)
        print(n,s,r, 'front(-Y) first, w=',tuple(round(x,2) for x in w))
