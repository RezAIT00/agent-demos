import sys; sys.path[:0]=['core','work/SLEEVES']
from common import *
a=args(); suit=a[0]; mode=a[1]; views=a[2].split(','); spp=int(a[3]) if len(a)>3 else 40
bpy.ops.wm.open_mainfile(filepath=P(f'work/SLEEVES/build_{suit}.blend')); s=bpy.context.scene
for c in list(s.collection.children):
    if c.name in('SLEEVES_A','SLEEVES_B') and c.name[-1]!=suit: s.collection.children.unlink(c)
with bpy.data.libraries.load(P('publish/BODY.blend')) as (x,b): b.objects=['BODY_mesh','RIG']
for o in b.objects: s.collection.objects.link(o)
rig=bpy.data.objects['RIG']; bd=bpy.data.objects['BODY_mesh']
gm=bpy.data.materials.new('g'); gm.use_nodes=True; next(n for n in gm.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.02,.02,.022,1); bd.data.materials.clear(); bd.data.materials.append(gm)
C=bpy.data.collections['SLEEVES_'+suit]
for o in C.objects:
    m=o.modifiers.get('Armature')
    if m: m.object=rig
if '--suit' in a:
    c=append_collection('publish/CUIRASS.blend','CUIRASS_'+suit)
    for o in c.objects:
        if o.type=='MESH' and not any(m.type=='ARMATURE' for m in o.modifiers) and len(o.vertex_groups): o.modifiers.new('Armature','ARMATURE').object=rig
if mode!='rest':
    import math
    el={'bend':80,'deep':120,'raise':95}[mode]; pb=rig.pose.bones
    def rot(n,axis,deg):   # world axis rotation about bone head
        p=pb[n]; bpy.context.view_layer.update(); M=p.matrix.copy(); h=M.to_translation(); p.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,axis)@Matrix.Translation(-h)@M; bpy.context.view_layer.update()
    ax=Vector((1,0,0))
    if mode=='raise':
        for sg,t in ((1,'.L'),(-1,'.R')): rot('upperarm'+t,ax,-100)
    if mode=='bend':
        for sg,t in ((1,'.L'),(-1,'.R')): rot('upperarm'+t,ax,-40)
    for sg,t in ((1,'.L'),(-1,'.R')):
        f=pb['forearm'+t]; d=(f.tail-f.head).normalized(); ax2=d.cross(Vector((0,-1,.35)) if mode!='raise' else Vector((0,.2,1))).normalized(); rot('forearm'+t,ax2,el)
    for o in C.objects:
        if 'bone' in o: 
            p=pb[o['bone']]; o.matrix_world=p.matrix@p.bone.matrix_local.inverted()
setup_render(w=960,h=720,spp=spp)
V=dict(full=((.75,-1.9,1.55),(.0,0,1.2),50,.7),arm=((1.05,-.75,1.25),(.30,0,1.2),60,.4),out=((1.35,.10,1.25),(.33,0,1.18),62,.4),fore=((.80,-.28,1.13),(.345,-.02,1.02),62,.25),elbow=((.75,.35,1.18),(.31,.01,1.12),70,.25),inner=((-.05,-.62,1.12),(.32,-.02,1.08),60,.3),sode=((.82,-.40,1.42),(.27,0,1.37),62,.3),sh=((.75,-.95,1.85),(.20,0,1.42),58,.35),mac=((.60,-.12,1.10),(.345,-.02,1.045),80,.15),R=((-1.35,.0,1.3),(-.33,0,1.2),62,.4),back=((.8,1.1,1.5),(.25,0,1.25),60,.4))
if '--neutral' in a: neutral=True
else: neutral=False
for v in views:
    loc,tg,lens,r=V[v]
    for o in list(s.collection.objects):
        if o.type in('LIGHT','CAMERA'): bpy.data.objects.remove(o)
    night_studio(tg,r,neutral); camera(loc,tg,lens); render(f'stills/SLEEVES/{suit}_{mode}_{v}.png')
