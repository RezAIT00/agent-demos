"""Contact test for PROPS against house + furniture: gap under / depth into the support, for every object.  No eye path, so it takes seconds.
 q.py cpu -- blender -b -Y --factory-startup --python work/PROPS/contact.py -- --only SHELL,DOOR,LIVING,KITCHEN,PROPS --with PROPS=work/PROPS/test.blend"""
import bpy,sys,os,time,collections
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));sys.path.insert(0,os.path.join(R,"core"));import assemble as A
from mathutils import Vector
t0=time.time();sc,cam=A.build(grey=True);sc.frame_set(1);dg=bpy.context.evaluated_depsgraph_get()
O=[o for o in sc.collection.children["PROPS"].all_objects if o.type=="MESH" and not o.hide_render];print("objects",len(O),"scene ready",round(time.time()-t0),"s",flush=True)
D=Vector((0,0,-1));U=Vector((0,0,1));AX=[Vector(v) for v in ((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1))]
def cast(p,d,L,me):
    q=p.copy();left=L
    for _ in range(12):
        ok,h,n,_,o,_=sc.ray_cast(dg,q,d,distance=left)
        if not ok:return None
        if o.name_full!=me:return (h-p).length,n,o.name
        left-=(h-q).length+2e-5;q=h+d*2e-5
        if left<=0:return None
bad=collections.defaultdict(list);fine=0
for o in O:
    n=len(o.data.vertices);M=o.matrix_world;k=o.name_full;st=max(1,n//5000);V=sorted((M@o.data.vertices[i].co for i in range(0,n,st)),key=lambda v:v.z);low=V[:24]+V[24:max(25,len(V)//8):max(1,len(V)//160)];gap=9;sup="nothing";deep=0;into=""
    for v in low:
        h=cast(v+U*.02,D,.5,k)
        if h and h[0]-.02<gap:gap=h[0]-.02;sup=h[2]
        h=cast(v,U,.05,k)
        if h and h[1].z>.7 and h[0]>deep:deep=h[0];into=h[2]
    side=None
    if gap>.0015:
        for v in V[::max(1,len(V)//90)]:
            for d in AX:
                h=cast(v-d*.003,d,.009,k)
                if h:side=h[2];break
            if side:break
    if gap>.0015 and not side or deep>.004:bad[k.split(".")[0]].append((round(gap*1000,1) if gap<9 else 999,round(deep*1000,1),sup,into,tuple(round(x,2) for x in V[0])))
    else:fine+=1
print("FINE",fine,"PROBLEMS",sum(map(len,bad.values())))
for k,v in sorted(bad.items(),key=lambda x:-max(max(a[0] if a[0]<999 else 50,a[1]) for a in x[1])):w=max(v,key=lambda a:max(a[0] if a[0]<999 else 50,a[1]));print(f"  {k} x{len(v)}  gap {w[0]} mm over {w[2]} | sunk {w[1]} mm in {w[3]} | low {w[4]}")
print("CONTACT DONE",round(time.time()-t0),"s",flush=True);os._exit(0)
