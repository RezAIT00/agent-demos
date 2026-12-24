"""fol.py SHOT frames : side view of both, does the cloth follow the body"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S
a=args(); s=reset(); cols=dict(CUIRASS=(.55,.6,.75,1),LEGS=(.75,.6,.45,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.85,.8,.45,1),KATANA=(.9,.9,.95,1))
for w in 'AB':
    c=S.load(w,'CLASH')
    for o in list(c.objects):
        if o.get('part')=='HAIR': bpy.data.objects.remove(o)
    S.animate(c,a[0])
    for o in c.all_objects: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=1000; s.render.resolution_y=560; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); camera((.3,-5.2,1.1),(0,0,.95),48)
for i,f in enumerate(a[1].split(',')): s.frame_set(int(f)); render(f'work/POSE/v/fol_{a[0]}_{i}.png')
