"""still.py -- FILE COLLS view[,view] tag [spp] [neutral]"""
import sys; sys.path.insert(0,'core'); from common import *
f,cs,vs,tag,*r=args(); reset(); spp=int(r[0]) if r else 48; neu=len(r)>1
for c in cs.split(','): append_collection(f'publish/{f}.blend',c)
s=setup_render(w=960,h=1080 if not neu else 1080,spp=spp); C=Vector((0,-.14,1.59)); night_studio(C,.5,neutral=neu)
V={'front':((0,-.95,.0),(0,0,-.01),85),'q':((-.62,-.68,.03),(0,0,-.01),85),'q2':((.62,-.66,-.03),(0,0,-.01),85),'eye':((-.14,-.5,.05),(-.02,0,.045),200),'mouth':((-.18,-.5,-.02),(0,0,-.05),190),'nose':((-.12,-.5,-.2),(0,0,.0),160),'yo':((-.2,-.7,-.1),(0,0,-.13),120)}
for v in vs.split(','): l,t,mm=V[v]; camera(C+Vector(l),C+Vector(t),mm,4 if not neu else None); render(f'stills/MASK/{tag}_{v}.png')
