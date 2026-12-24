"""workbench posed views: wb.py -- KEY az,az dist z [only]"""
import sys; sys.path[:0]=['core']; from common import *; import samurai
a=args(); k=a[0]; azs=[float(x) for x in a[1].split(',')]; d=float(a[2]); z=float(a[3]); s=reset(); c=samurai.load(*k.split('_')); import skirt; skirt.settle(c); an=json.load(open(P('core/anchors.json')))[k]['pelvis']; x,y=an[0],an[1]
if len(a)>4:
    for o in c.all_objects: o.hide_render=o.type=='MESH' and not any(o.name.startswith(q) for q in a[4].split(','))
pre={}
for o in c.all_objects: pre[o.name.split('_')[0]]=pre.get(o.name.split('_')[0],0)+1
print('PARTS',pre)
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=s.render.resolution_y=800; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='RANDOM'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4)
for az in azs: t=math.radians(az); camera((x+d*math.sin(t),y-d*math.cos(t),z+.15*d),(x,y,z),55); render(f'stills/CUIRASS/ws_{k}_{int(az)}.png')
