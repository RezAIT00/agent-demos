import sys; sys.path.insert(0,'core')
from common import *
import samurai as S
s=reset(); cols=dict(CUIRASS=(.55,.6,.75,1),LEGS=(.75,.6,.45,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.85,.8,.45,1),KATANA=(.9,.9,.95,1),HAIR=(.8,.8,.75,1),CLOTH_UNDER=(.95,.55,.1,1)); P_=args()[0]; A=json.load(open('core/anchors.json')); V=[]
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=760; s.render.resolution_y=640; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4)
for w in 'AB':
    c=S.load(w,P_)
    for o in c.all_objects: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
    V+=[(*A[w+'_'+P_]['chest'],az) for az in ((25,-40) if w=='A' else (-25,40))]
for i,(x,y,z,az) in enumerate(V): t=math.radians(az); camera((x+2.0*math.sin(t),y-2.0*math.cos(t),z+.1),(x,y,z-.1),50); render(f'work/POSE/v/near_{P_}_{i}.png')
