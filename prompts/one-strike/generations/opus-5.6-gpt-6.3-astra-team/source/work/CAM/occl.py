# who covers what in the assembled shot: rays through screen points
import sys; sys.path.insert(0,'core')
import shot, bpy
from mathutils import Vector
S=shot.build('S01',{'mode':'plate'}); s=S.scene; s.frame_set(104); dg=bpy.context.evaluated_depsgraph_get()
c=s.camera.evaluated_get(dg); M=c.matrix_world; L=c.data.lens
print('RAY lens',L,'loc',[round(v,3) for v in M.translation],'shift',c.data.shift_y)
for px in (720,480,100):
    last=None
    for py in range(5,150,4):
        d=(M.to_3x3()@Vector(((px-480)/960*36/L,(270-py)/960*36/L,-1))).normalized(); org=M.translation+d*.02; hits=[]
        for _ in range(4):
            ok,p,n,i,o,m=s.ray_cast(dg,org,d)
            if not ok: break
            hits.append((o.name,round((p-M.translation).length,2),round(p.z,2))); org=p+d*.01
        k=[h[0] for h in hits]
        if k!=last: print('RAY',px,py,hits); last=k
