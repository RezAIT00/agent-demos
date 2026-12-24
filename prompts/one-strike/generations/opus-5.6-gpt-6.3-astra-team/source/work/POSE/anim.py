"""anim.py -- SHOT frames KEYS cx,cy,cz,dist,az,el,lens [W,H]  workbench stills of the baked motion + continuity numbers"""
import sys,time; sys.path.insert(0,'core')
from common import *
import samurai, numpy as np
a=args(); shot=a[0]; fr=[int(x) for x in a[1].split(',')]; s=reset()
import cam
for k in a[2].split(','):
    c=samurai.load(*k.split('_')); t=time.time()
    for o in list(c.objects):
        if o.get('part')=='HAIR': bpy.data.objects.remove(o)
    samurai.animate(c,shot); rig=samurai.rig_of(c); print('AN',k,'bake s',round(time.time()-t,1)); prev=None
    for b in ('head','sword','foot.R','hand.R','pelvis'):
        P0=[]
        for f in range(1,cam.shots()[shot]['frames']+1):
            s.frame_set(f) if False else None
            p=samurai.pose_at(rig['who'],shot,f,rig['pose'],cam); D=samurai.solve(p); P0.append(np.array(samurai.place_matrix(p)@D[b]@(Vector((0,0,.3)) if b=='sword' else samurai.J[b][0])))
        v=np.linalg.norm(np.diff(P0,axis=0),axis=1)*1000; print('AN',k,b,'mm/frame max',v.max().round(1),'at',int(v.argmax())+1,'mean',v.mean().round(2),'total',round(float(np.linalg.norm(P0[-1]-P0[0])*1000)))
W,H=(int(x) for x in (a[4] if len(a)>4 else '640,420').split(',')); s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=W; s.render.resolution_y=H; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='MATERIAL'; sh.show_cavity=True; sh.show_shadows=False; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); s.display.render_aa='8'
bpy.ops.mesh.primitive_plane_add(size=12,location=(0,0,-.03)); bpy.context.object.data.materials.append(samurai.mat('gr',(.25,.25,.25)))
if a[3]=='cam': cam.apply(shot,dof=False)
else:
    cx,cy,cz,d,az,el,lens=(float(x) for x in a[3].split(',')); t=math.radians(az); e=math.radians(el); camera((cx+d*math.sin(t)*math.cos(e),cy-d*math.cos(t)*math.cos(e),cz+d*math.sin(e)),(cx,cy,cz),lens)
for i,f in enumerate(fr): s.frame_set(f); render(f'work/POSE/v/an_{shot}_{i:02d}.png')
