# builds S10 without rendering, checks the crack/slip numbers and lists blue materials on A
import sys,time; sys.path.insert(0,'core')
from common import *
import bpy, shot, colorsys
t=time.time(); S=shot.build('S10',{}); s=S.scene; print('BUILT',round(time.time()-t,1))
from bpy_extras.object_utils import world_to_camera_view as w2c
for n in ('MASK_B_shell','MASK_B_half1','MASK_B_half2'):
    o=next(o for o in s.objects if o.name.split('.')[0]==n)
    for f in (40,45,47,50,53,55,56,57,60):
        s.frame_set(f); c=o.matrix_world@Vector((0,-.12,1.6)); q=w2c(s,s.camera,c); print('POS',n,f,'hidden' if o.hide_render else 'shown',round(q.x*1920,1),round((1-q.y)*1080,1))
seen=set()
for o in s.objects:
    if o.name.startswith(('CLOTH_A','CUI_A','SLEEVES_A','LEGS_A','HANDS_A','KATANA_A','SAYA_A','KABUTO_A')):
        for sl in o.material_slots:
            m=sl.material
            if not m or m in seen or not m.use_nodes: continue
            seen.add(m)
            for nd in list(m.node_tree.nodes):
                cs=[i.default_value[:3] for i in nd.inputs if i.type=='RGBA' and not i.is_linked]+([e.color[:3] for e in nd.color_ramp.elements] if nd.type=='VALTORGB' else [])
                for c in cs:
                    h,sa,v=colorsys.rgb_to_hsv(*c)
                    if .5<h<.75 and sa>.3 and v>.012: print('BLUE',m.name,o.name,nd.type,[round(x,4) for x in c])
