"""workbench contact sheets: view.py -- out KEY[,KEY] az,az,.. [dist] [z] [cx] [lens]"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai
a=args(); out=a[0]; keys=a[1].split(','); azs=[float(x) for x in a[2].split(',')]; dist=float(a[3]) if len(a)>3 else 6; z=float(a[4]) if len(a)>4 else 1.0; cx=float(a[5]) if len(a)>5 else 0; el=float(a[6]) if len(a)>6 else .1; W,H=(int(x) for x in (a[7] if len(a)>7 else '640,640').split(','))
s=reset()
for k in keys: samurai.load(*k.split('_'))
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=W; s.render.resolution_y=H; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='MATERIAL'; sh.show_cavity=True; sh.show_shadows=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); s.display.render_aa='8'
bpy.ops.mesh.primitive_plane_add(size=12,location=(0,0,-.03)); bpy.context.object.data.materials.append(samurai.mat('gr',(.25,.25,.25)))
for i,az in enumerate(azs):
    t=math.radians(az); c=camera((cx+dist*math.sin(t),(float(a[8]) if len(a)>8 else 0)-dist*math.cos(t),z+dist*el),(cx,(float(a[8]) if len(a)>8 else 0),z),50); render(f'work/POSE/v/{out}_{i}.png')
