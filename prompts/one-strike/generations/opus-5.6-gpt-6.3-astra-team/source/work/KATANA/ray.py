"""which object / lamp does a pixel see?  blender -b render/scenes/S07.blend --python work/KATANA/ray.py -- f,x,y ..."""
import bpy,sys
from mathutils import Vector
sc=bpy.context.scene
for a in sys.argv[sys.argv.index('--')+1:]:
    f,x,y=[float(q) for q in a.split(',')]; sc.frame_set(int(f)); dg=bpy.context.evaluated_depsgraph_get(); cam=sc.camera.evaluated_get(dg); fr=cam.data.view_frame(scene=sc)
    tr,br,bl,tl=fr[0],fr[1],fr[2],fr[3]; p=tl+(tr-tl)*(x/960)+(bl-tl)*(y/540); M=cam.matrix_world; o=M.translation.copy(); d=((M@p)-o).normalized(); print('PIX',a)
    for k in range(4):
        hit,loc,n,i,ob,_=sc.ray_cast(dg,o+d*1e-4,d)
        near=sorted((round(d.angle(l.matrix_world.translation-o)*57.3,1),l.name,round(l.data.energy,2)) for l in sc.objects if l.type=='LIGHT')[:3]
        print('  ',k,'dir',tuple(round(q,2) for q in d),'lamps',near,'HIT',hit and (ob.name,tuple(round(q,3) for q in loc),ob.visible_glossy))
        if not hit: break
        if n.dot(d)>0: n=-n
        o=loc; d=d-2*d.dot(n)*n
