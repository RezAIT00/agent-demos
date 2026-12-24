import sys; sys.path.insert(0,'core')
from common import *
import wet
s=reset(); c=append_collection('publish/SAM_B_CLASH.blend','SAM_B_CLASH'); cam=camera((.1,-1.6,1.3),(.7,0,1.15),50); s.frame_end=48
n=0; wet.apply(c,camera=cam,slow=8,frames=48,tag='lnk'); M={}
for o in c.all_objects:
    for sl in o.material_slots:
        if sl.material: M[sl.material.name]=(bool(sl.material.library),bool(sl.material.get('wet_film')),sl.link,wet.guess(o,sl.material))
for k,v in sorted(M.items()): print('M',k,v)
