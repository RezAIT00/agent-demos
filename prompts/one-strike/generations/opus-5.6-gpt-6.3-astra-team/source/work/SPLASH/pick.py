import bpy,sys
from mathutils import Vector
s=bpy.context.scene;s.frame_set(17);dg=bpy.context.evaluated_depsgraph_get();c=s.camera.evaluated_get(dg);d=c.data;fr=d.view_frame(scene=s);M=c.matrix_world;o=M.translation
tr,br,bl,tl=fr
for u,v in ((.7225,.953),(.720,.950),(.7265,.956)):
    p=tl+(tr-tl)*u+(bl-tl)*v;q=(M@p-o).normalized();a=o.copy()
    for k in range(5):
        ok,h,n,i,ob,mw=s.ray_cast(dg,a,q)
        if not ok: break
        print('PICK',u,v,k,ob.name,'dist %.3f'%(h-o).length,[round(x,3) for x in h]);a=h+q*1e-4
