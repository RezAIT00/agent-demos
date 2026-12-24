import sys; sys.path.insert(0,'core')
from common import *
s=reset(); c=append_collection('publish/CLOTH_A_CLASH.blend','CLOTH_A_CLASH')
import numpy as np
for o in c.all_objects:
    if o.type!='MESH': continue
    k=o.data.shape_keys; print('CO',o.name,len(o.data.vertices),[(m.type,getattr(m,'levels','')) for m in o.modifiers],'keys',list(o.data.get('keys_ms') or []),k and k.eval_time)
s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=900; s.render.resolution_y=640; sh=s.display.shading; sh.light='STUDIO'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); sh.color_type='OBJECT'
for o in c.all_objects:
    if o.type=='MESH': o.color=(.9,.4,.2,1) if 'fray' in o.name else (.55,.5,.65,1)
for i,(et,az,tz,d) in enumerate(((20,-20,1.0,2.3),(35,-20,1.0,2.3),(20,-70,1.25,1.3))):
    for o in c.all_objects:
        k=getattr(o.data,'shape_keys',None) if o.type=='MESH' else None
        if k: k.animation_data_clear(); k.eval_time=et
    t=math.radians(az); x=-.9 if i<2 else -.55; camera((x+d*math.sin(t),-d*math.cos(t),tz+.2),(x,0,tz),45); render(f'work/POSE/v/clo_{i}.png')
