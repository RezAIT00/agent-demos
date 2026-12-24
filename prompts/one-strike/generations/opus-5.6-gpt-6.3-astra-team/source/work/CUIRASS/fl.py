"""film light test:  fl.py -- A view,view tag [wet]"""
import sys,subprocess; sys.path[:0]=['core','work/CUIRASS']; from common import *; import build as BB, look, wet, shot as SH
a=args(); suits=a[0]; views=a[1].split(','); tag=a[2]; dow=len(a)>3
V={'front':((.25,-2.6,1.3),(0,0,1.12),85,30),'q':((1.5,-1.9,1.35),(0,0,1.12),85,60),'back':((-1.2,2.0,1.45),(0,0,1.12),85,200),'side':((2.4,.5,1.3),(0,0,1.1),85,100),
   'cq':((.75,-.95,1.4),(.04,-.06,1.24),85,0),'cs':((-1.0,.35,1.35),(-.03,-.0,1.2),85,0),'cb':((.7,1.1,1.42),(0,.08,1.25),85,0),'ck':((.7,-.75,.95),(.04,-.1,.9),85,0),'mac':((.42,-.42,1.3),(.10,-.15,1.21),100,0)}
reset(); append_collection('publish/BODY.blend','BODY'); g=bpy.data.materials.new('skin_cloth'); g.use_nodes=True; b=next(n for n in g.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs[0].default_value=(.012,.012,.014,1); b.inputs['Roughness'].default_value=.5
for o in bpy.data.objects:
    if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(g)
s=setup_render(w=960,h=960,spp=64); s.frame_end=24; vl=s.view_layers[0]; vl.use_pass_mist=True
for x in suits: BB.build(x)
F=[]; first=True
for x in suits:
    for q in suits: bpy.data.collections['CUIRASS_'+q].hide_render=q!=x
    for v in views:
        p,t,l,_=V[v]; cam=camera(p,t,l,fstop=4)
        if first: look.apply(s,'S09',over=dict(c=(0,0,1.15),r=.8,at=None)); first=False
        s.camera=cam
        if dow: wet.apply([o for o in bpy.data.collections['CUIRASS_'+x].all_objects],camera=cam,tag=x+v,rivulets=0,frames=2)
        SH.fmt(s,'exr'); e=P(f'stills/CUIRASS/fl_{tag}{x}_{v}.exr'); s.render.filepath=e; s.frame_set(1); bpy.ops.render.render(write_still=True); F.append(e)
        for c in list(bpy.data.collections):
            if c.name.startswith('WET_'): c.hide_render=True
o=[e[:-4]+'.png' for e in F]; print(subprocess.run([P('venv/Scripts/python.exe'),P('post/grade.py'),'--shot','S09','--frames',','.join(['1']*len(F)),'--in',*F,'--out',*o]).returncode); [os.remove(e) for e in F]; print('DONE',o)
