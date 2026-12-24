"""posed view: pv.py -- A_CLASH az,az dist z light"""
import sys; sys.path[:0]=['core']; from common import *; import samurai
a=args(); k=a[0]; azs=[float(x) for x in a[1].split(',')]; d=float(a[2]); z=float(a[3]); light=a[4]
reset(); c=samurai.load(*k.split('_')); an=json.load(open(P('core/anchors.json')))[k]['pelvis']; x,y=an[0],an[1]
print('PARTS',sorted({o.name.split('_')[0] for o in c.all_objects}), sum(len(o.data.polygons) for o in c.all_objects if o.type=='MESH'))
setup_render(w=800,h=800,spp=32); night_studio((x,y,1),1.1,neutral=light=='neutral')
for az in azs:
    t=math.radians(az); camera((x+d*math.sin(t),y-d*math.cos(t),z+.12*d),(x,y,z),60); render(f'stills/CUIRASS/pose_{k}_{int(az)}_{light}.png')
