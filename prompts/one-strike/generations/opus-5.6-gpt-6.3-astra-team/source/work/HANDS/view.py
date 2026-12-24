# quick clay view: args = npz with arrays <name>_v, <name>_f ; out png ; optional center z
import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
a=args(); d=np.load(a[0]); out=a[1]; reset(); 
cols=[(.55,.38,.3,1),(.35,.4,.5,1),(.5,.5,.3,1),(.3,.5,.4,1)]
names=[k[:-2] for k in d.files if k.endswith('_v')]; ctr=np.array(eval(a[2])) if len(a)>2 else None; rad=float(a[3]) if len(a)>3 else .17
for i,n in enumerate(names):
    me=bpy.data.meshes.new(n); me.from_pydata(d[n+'_v'].tolist(),[],d[n+'_f'].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o)
    ma=bpy.data.materials.new(n); b=next(q for q in ma.node_tree.nodes if q.type=='BSDF_PRINCIPLED') if ma.node_tree else None
    if b is None: ma.use_nodes=True; b=next(q for q in ma.node_tree.nodes if q.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=(.02,.02,.02,1) if n=='grip' else cols[i%4]; b.inputs['Roughness'].default_value=.45; me.materials.append(ma)
if ctr is None: ctr=np.concatenate([d[n+'_v'] for n in names if n!='grip']).mean(0)
c=Vector(ctr); night_studio(c,rad*1.3,neutral=True); area('k2',c+Vector((3,2,1))*rad,c,rad*2,3*rad*rad*20); setup_render(None,520,520,20)
ps=[]
for i,(n,l) in enumerate(dict(right=(-1,-.1,.1),back=(-.15,1,.1),left=(1,-.1,.1),front=(.1,-1,.1),quart=(-.8,.7,.6),tip=(-.1,.3,1)).items()):
    camera(c+Vector(l).normalized()*rad*3.6,c,70,name=n); p=P(f'stills/HANDS/_v{i}.png'); render(p); ps.append(p)
