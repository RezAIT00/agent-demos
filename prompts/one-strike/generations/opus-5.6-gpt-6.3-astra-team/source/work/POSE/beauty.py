"""cycles look: beauty.py -- out KEYS cx cy cz dist az el lens [w h spp neutral]  ; several cameras separated by +"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai
a=args(); s=reset(); keys=a[1].split(','); 
for k in keys: samurai.load(*k.split('_'))
W,H,spp=(int(x) for x in (a[3] if len(a)>3 else '900,900,32').split(','))
setup_render(w=W,h=H,spp=spp); neutral=len(a)>4
cams=[[float(x) for x in c.split(',')] for c in a[2].split('+')]; c0=cams[0]
night_studio((c0[0],c0[1],1.0),1.3,neutral=neutral)
bpy.ops.mesh.primitive_plane_add(size=30,location=(0,0,-.03)); m=samurai.mat('gr',(.02,.022,.025),.12); bpy.context.object.data.materials.append(m)
for i,(cx,cy,cz,d,az,el,lens) in enumerate(cams):
    t=math.radians(az); e=math.radians(el); camera((cx+d*math.sin(t)*math.cos(e),cy-d*math.cos(t)*math.cos(e),cz+d*math.sin(e)),(cx,cy,cz),lens); render(f'work/POSE/v/{a[0]}_{i}.png')
