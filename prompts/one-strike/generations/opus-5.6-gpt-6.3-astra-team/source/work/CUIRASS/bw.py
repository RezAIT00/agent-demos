"""build in memory + render, no publish:  bv.py -- A q,back night [tag]"""
import sys; sys.path[:0]=['core','work/CUIRASS']; from common import *; import build as BB
a=args(); suits=a[0]; views=a[1].split(','); light=a[2] if len(a)>2 else 'night'; tag=a[3] if len(a)>3 else ''
V={'knot':((.42,-.72,1.08),(.075,-.16,1.0),75),'sback':((-.5,1.0,1.1),(0,.1,1.05),75),'front':((0,-3.1,1.25),(0,0,1.08),75),'q':((1.55,-2.6,1.35),(0,0,1.08),75),'back':((-1.0,2.9,1.4),(0,0,1.12),75),'left':((3,-.3,1.2),(0,0,1.08),75),'right':((-3,-.5,1.3),(0,0,1.08),75),
   'chest':((.55,-1.25,1.45),(.03,-.1,1.3),75),'skirt':((-.6,-1.3,.95),(0,-.1,.9),75),'agem':((-.45,1.4,1.45),(0,.1,1.27),75),'macro':((.28,-.62,1.28),(.05,-.17,1.2),85),'top':((.7,-1.0,2.0),(0,0,1.42),80),'kmacro':((-.15,-.75,.92),(0.02,-.2,.86),85)}
reset(); append_collection('publish/BODY.blend','BODY')
g=bpy.data.materials.new('g'); g.use_nodes=True; next(n for n in g.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs[0].default_value=(.02,.02,.022,1)
for o in bpy.data.objects:
    if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(g)
for s in suits: BB.build(s)
s=bpy.context.scene; s.render.engine='BLENDER_WORKBENCH'; s.render.resolution_x=s.render.resolution_y=800; sh=s.display.shading; sh.light='STUDIO'; sh.color_type='RANDOM'; sh.show_cavity=True; sh.background_type='VIEWPORT'; sh.background_color=(.35,.37,.4); light='wb'
for s in suits:
    for q in suits: bpy.data.collections['CUIRASS_'+q].hide_render=q!=s
    for v in views: p,t,l=V[v]; camera(p,t,l); render(f'stills/CUIRASS/{tag}{s}_{v}_{light}.png')
