"""s9.py OUT SHOT frames [extra] : both fighters, colour by part, shot camera; 'extra' = wrist close-ups at the first frame"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai, cam
a=args(); s=reset(); shot=a[1]; pn=cam.shots()[shot]['pose']; cs=[samurai.load(w,pn) for w in 'AB']
cols=dict(CUIRASS=(.55,.6,.75,1),LEGS=(.75,.6,.45,1),SLEEVES=(.5,.7,.5,1),CLOTH=(.35,.3,.4,1),KABUTO=(.6,.6,.6,1),MASK=(.8,.35,.3,1),HANDS=(.85,.8,.45,1),KATANA=(.9,.9,.95,1),HAIR=(.8,.8,.75,1),CLOTH_UNDER=(.95,.55,.1,1))
for c in cs:
    samurai.animate(c,shot)
    for o in c.all_objects: o.color=cols.get(o.get('part'),(.9,.1,.9,1))
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=960; s.render.resolution_y=540; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); s.display.render_aa='8'
bpy.ops.mesh.primitive_plane_add(size=14,location=(0,0,-.03)); bpy.context.object.color=(.2,.22,.25,1); n=0
if 'extra' in a:
    s.frame_set(int(a[2].split(',')[-1]))
    for w,sg in (('A',-1),('B',1)):
        for az in ((-35,50) if w=='A' else (35,-50)):
            t=math.radians(az); camera((sg*.22+1.0*math.sin(t),-1.0*math.cos(t),1.12),(sg*.26,0,1.05),55); render(f'work/POSE/v/{a[0]}_{n}.png'); n+=1
cam.apply(shot,dof=False)
for f in a[2].split(','): s.frame_set(int(f)); render(f'work/POSE/v/{a[0]}_{n}.png'); n+=1
