"""Which objects and instances stand near a point? blender -b X.blend --python shared/a4near.py -- x,y,z,r ..."""
import sys,bpy,collections
from mathutils import Vector
dg=bpy.context.evaluated_depsgraph_get();P=[tuple(float(v) for v in a.split(',')) for a in sys.argv[sys.argv.index('--')+1:]];C=[collections.Counter() for _ in P];Z=[{} for _ in P]
for i in dg.object_instances:
    o=i.object
    if o.type!='MESH': continue
    M=i.matrix_world;bb=o.bound_box;c=M@((Vector(bb[0])+Vector(bb[6]))/2);h=((M@Vector(bb[6]))-(M@Vector(bb[0]))).length/2
    for k,(x,y,z,r) in enumerate(P):
        if (c-Vector((x,y,z))).length<r+min(h,25.) and h<60: n=o.data.name;C[k][n]+=1;Z[k][n]=(round(c.x,1),round(c.y,1),round(c.z,1),round(2*h,1))
for k,p in enumerate(P):
    print('NEAR',p)
    for n,v in C[k].most_common(70): print('  NEAR',v,n,Z[k][n])
