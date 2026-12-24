"""S05 frame 14 large, three variants: as animated, no sode motion"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai
s=reset(); c=samurai.load('A','CLASH'); samurai.animate(c,'S05')
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=1000; s.render.resolution_y=900; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4)
cols=dict(CUIRASS=(.55,.6,.75,1),LEGS=(.75,.6,.45,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.8,.75,.5,1),KATANA=(.9,.9,.95,1),HAIR=(.8,.8,.75,1))
for o in c.all_objects: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
for i,f in enumerate((1,24)):
    s.frame_set(f); t=math.radians(10); camera((-.7+2.6*math.sin(t),-2.6*math.cos(t),1.1),(-.7,0,1.0),50); render(f'work/POSE/v/s05_{i}.png')
    for o in c.all_objects:
        if o.get('part')=='CLOTH' and o.type=='MESH' and o.data.shape_keys: k=o.data.shape_keys; print('K',f,o.name,k.eval_time,k.use_relative,[(b.name,b.frame) for b in k.key_blocks][:12])
