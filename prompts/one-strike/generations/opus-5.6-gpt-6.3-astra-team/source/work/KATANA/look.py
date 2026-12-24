"""look.py -- view,view,... [tag] [studio]"""
import sys; sys.path[:0]=['core']
from common import *
a=args(); views=a[0].split(','); tag=a[1] if len(a)>1 else 'v1'
reset(); s=setup_render(w=960,h=540,spp=48)
C={n:append_collection('publish/KATANA_LITE.blend' if tag.endswith('L') else 'publish/KATANA.blend',n) for n in ('KATANA_A','KATANA_B','SAYA_A','SAYA_B')}
def show(*n):
    for k,c in C.items(): c.hide_render=k not in n
V={'edgeA':(['KATANA_A'],(.13,-.065,.36),(.001,.015,.36),100,22,(0,0,.36),.35,0),'edgeB':(['KATANA_B'],(.13,-.055,.43),(.001,.022,.43),100,22,(0,0,.43),.35,0),
 'midB':(['KATANA_B'],(1.0,-.45,.36),(0,.015,.36),60,8,(0,0,.36),.5,0),'habA':(['KATANA_A'],(.17,-.10,.09),(0,0,.018),75,11,(0,0,0),.3,0),'habB':(['KATANA_B'],(.17,-.10,.09),(0,0,.018),75,11,(0,0,0),.3,0),'sayaB':(['SAYA_B'],(.35,-.10,-.10),(0,0,.10),60,16,(0,0,.1),.35,0),'gripN':(['KATANA_B'],(.24,-.12,-.06),(0,0,-.08),70,11,(0,0,-.1),.3,0), # name: (collections, loc, target, lens, fstop, studio centre, r, neutral)
 'gripA':(['KATANA_A'],(.34,-.16,-.06),(0,0,-.10),70,11,(0,0,-.1),.35,1),'gripB':(['KATANA_B'],(.34,-.16,-.06),(0,0,-.10),70,11,(0,0,-.1),.35,1),
 'allA':(['KATANA_A','SAYA_A'],(1.6,-.5,.25),(0,.02,.22),50,0,(0,0,.2),.9,1),'fullA':(['KATANA_A'],(1.7,-.2,.22),(0,.02,.22),50,0,(0,0,.2),.9,1),'fullB':(['KATANA_B'],(1.7,-.2,.22),(0,.02,.22),50,0,(0,0,.2),.9,1),
 'bladeA':(['KATANA_A'],(.20,-.05,.36),(0,.012,.36),60,8,(0,0,.36),.35,0),'bladeB':(['KATANA_B'],(.20,-.05,.36),(0,.012,.36),60,8,(0,0,.36),.35,0),
 'tipA':(['KATANA_A'],(.26,-.03,.68),(0,.06,.68),80,11,(0,0,.68),.35,0),'tipB':(['KATANA_B'],(.26,-.03,.68),(0,.06,.68),80,11,(0,0,.68),.35,0),
 'mouthA':(['SAYA_A','KATANA_A'],(.22,-.12,.09),(0,0,.04),60,11,(0,0,.05),.3,1),'mouthB':(['SAYA_B','KATANA_B'],(.22,-.12,.09),(0,0,.04),60,11,(0,0,.05),.3,1),
 'tsubaA':(['KATANA_A'],(.10,-.09,.26),(0,0,0),70,11,(0,0,0),.25,1),'tsubaB':(['KATANA_B'],(.10,-.09,.26),(0,0,0),70,11,(0,0,0),.25,1),
 'sayaA':(['SAYA_A'],(.35,-.10,-.10),(0,0,.10),60,16,(0,0,.1),.35,1),
}
for v in views:
    cs,loc,tg,lens,f,ce,r,neu=V[v]; show(*cs)
    for o in list(bpy.data.objects):
        if o.type in('LIGHT','CAMERA'): bpy.data.objects.remove(o)
    c=camera(loc,tg,lens,f or None); up=Vector((0,-1,0)) if 0 else None
    # sword lies horizontally in frame: camera up = -Y side (edge down)
    import mathutils
    f_=(Vector(tg)-Vector(loc)).normalized(); upv=Vector((0,1,0)); x=f_.cross(upv).normalized(); y=x.cross(f_); c.matrix_world=Matrix((( x.x,y.x,-f_.x,loc[0]),(x.y,y.y,-f_.y,loc[1]),(x.z,y.z,-f_.z,loc[2]),(0,0,0,1)))
    night_studio(ce,r,bool(neu)); render(f'stills/KATANA/{tag}_{v}.png')
