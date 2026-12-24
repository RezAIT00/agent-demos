import sys,json; sys.path.insert(0,'core')
from common import *; import shot as SH
a=args(); S=SH.build(a[0],json.loads(a[1])); s=S.scene; f=int(a[2]); s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); M=c.matrix_world
s.render.resolution_x,s.render.resolution_y=1920,1080
fr=[M@v for v in c.data.view_frame(scene=s)]  # tr, br, bl, tl
for p in a[3].split(';'):
    x,y=map(float,p.split(',')); q=fr[3].lerp(fr[0],x).lerp(fr[2].lerp(fr[1],x),y); o=M.translation.copy(); d=(q-o).normalized(); out=[]
    for i in range(7):
        h,l,n,ix,ob,mx=s.ray_cast(dg,o,d)
        if not h: break
        out.append(f"{ob.name}[{ob.data.materials[0].name if ob.type=='MESH' and len(ob.data.materials) and ob.data.materials[0] else '-'}]@({l.x:.1f},{l.y:.1f},{l.z:.1f}){'' if not ob.hide_render else ' HIDDEN'}"); o=l+d*.01
    print('RAY',a[0],p,' > '.join(out),flush=True)
