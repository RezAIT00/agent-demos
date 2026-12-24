"""chin.py : chin, cord and throat of both fighters from the side and 45 deg, S08 f30"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, cam
s=reset(); cols=dict(CUIRASS=(.55,.6,.75,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.85,.8,.45,1),KATANA=(.9,.9,.95,1))
for w in 'AB':
    c=S.load(w,'CLASH')
    for o in list(c.objects):
        if o.get('part') in ('HAIR','LEGS'): bpy.data.objects.remove(o)
    S.animate(c,'S08')
    for o in c.all_objects: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=700; s.render.resolution_y=560; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); s.frame_set(30); A=json.load(open('core/anchors.json'))
for i,(w,az) in enumerate((('A',0),('A',55),('B',0),('B',-55))):
    x,y,z=A[w+'_CLASH']['face']; t=math.radians(az); camera((x+.75*math.sin(t),y-.75*math.cos(t),z-.08),(x,y,z-.12),50); render(f'work/POSE/v/chin_{i}.png')
