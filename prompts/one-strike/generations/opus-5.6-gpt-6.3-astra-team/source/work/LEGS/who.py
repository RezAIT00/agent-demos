# which object draws the orange dashes? rays through those pixels of the v4 stills (960x540)
import sys,time,collections; sys.path.insert(0,'core')
from common import *
import bpy, shot
S=shot.build('S10',{'mdrip':1}); getattr(S,'finish',None) and S.finish(); s=S.scene
print('OBJS',[(o.name,o.type) for o in s.objects if o.name.startswith(('WET','RAIN','S10','SPLASH'))])
for f,spots in ((72,((906,284),(882,319))),(96,((885,346),(868,394),(945,327),(905,420),(850,440),(840,475)))):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); M=c.matrix_world; k=c.data.lens/36*960
    for x,y in spots:
        hit=collections.Counter(); ex={}
        for i in range(-50,51):
            for j in range(-12,13):
                px,py=x+i*.5,y+j*.5; d=(M.to_3x3()@Vector(((px-480)/k,-(py-270)/k,-1))).normalized(); o=M.translation.copy()
                for _ in range(6):
                    ok,l,n,ix,ob,mm=s.ray_cast(dg,o,d)
                    if not ok: break
                    q=M.inverted()@l; dist=-q.z
                    if dist>1.6: break
                    if ob.name.split('.')[0] not in ('COURT_WATER','S10_rings'): hit[ob.name]+=1; ex.setdefault(ob.name,(tuple(round(v,4) for v in l),round(dist,3)))
                    o=l+d*1e-4
        print('WHO f',f,(x,y),[(a,b,ex[a]) for a,b in hit.most_common(5)])
