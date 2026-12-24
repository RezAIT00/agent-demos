import sys; sys.path[:0]=['core']
from common import *
a=args(); suit=a[0]; reset()
c=append_collection('publish/LEGS.blend','LEGS_'+suit); hi=suit=='A' and 'hi' in a
if hi:
    h=append_collection('publish/LEGS.blend','LEGS_A_HI')
    for o in list(c.objects):
        if 'tabi' in o.name or 'waraji' in o.name: o.hide_render=True
b=append_collection('publish/BODY.blend','BODY'); rig=bpy.data.objects['RIG']
for o in b.all_objects: o.hide_render=True
for o in list(bpy.data.objects):
    if o.name.startswith('LEGS_'):
        if o.get('bone'): v=o.vertex_groups.new(name=o['bone']); v.add(range(len(o.data.vertices)),1,'REPLACE')
        m=o.modifiers.new('A','ARMATURE'); m.object=rig
if 'bend' in a:    # push-off with the left foot: heel up, toes flat
    ax={'foot.L':-32,'toe.L':38,'thigh.R':-55,'shin.R':60}
    for n,d in ax.items():
        p=rig.pose.bones[n]; M=p.bone.matrix_local.to_3x3(); q=Quaternion(M.inverted()@Vector((1,0,0)),math.radians(d)); p.rotation_mode='QUATERNION'; p.rotation_quaternion=q
s=setup_render(w=640,h=640,spp=48); s.render.film_transparent=False
night_studio((.0,0,.35),.8); t='p'+suit
if 'bend' in a:
    camera((.75,-.55,.25),(.19,.0,.09),60); render(f'stills/LEGS/{t}_bend.png'); camera((1.6,-1.7,.75),(0,-.1,.45),45); render(f'stills/LEGS/{t}_step.png')
else:
    camera((-.9,-2.2,.7),(0,0,.52),50); render(f'stills/LEGS/{t}_pair.png'); camera((-.25,-.55,.16),(.2,-.02,.07),45,2.8); render(f'stills/LEGS/{t}_foot.png')
    camera((-.02,-.62,.42),(.16,0,.42),42); render(f'stills/LEGS/{t}_sun.png')
