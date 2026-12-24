import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
f=P('assets/human/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend')
with bpy.data.libraries.load(f) as (a,b): b.objects=['Hand  - Realistic']
o=b.objects[0]; s=bpy.context.scene
for x in list(s.objects): bpy.data.objects.remove(x)
s.collection.objects.link(o); o.parent=None; o.matrix_world=Matrix(); o.constraints.clear(); m=o.modifiers[0]; print('levels',m.levels,m.render_levels,m.total_levels)
out={}
fs=np.zeros(len(o.data.polygons),'i'); o.data.attributes['.sculpt_face_set'].data.foreach_get('value',fs); out['fs']=fs
for L in range(0,min(m.total_levels,4)+1):
    m.levels=L; dg=bpy.context.evaluated_depsgraph_get(); dg.update(); e=o.evaluated_get(dg); me=e.to_mesh()
    v=np.zeros(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',v)
    lv=np.zeros(len(me.loops),'i'); me.loops.foreach_get('vertex_index',lv); ls=np.zeros(len(me.polygons),'i'); me.polygons.foreach_get('loop_start',ls)
    uv=np.zeros(len(me.loops)*2,'f'); me.uv_layers[0].data.foreach_get('uv',uv)
    f_=np.zeros(len(me.polygons),'i'); 
    at=me.attributes.get('.sculpt_face_set'); 
    if at: at.data.foreach_get('value',f_)
    print(L,len(me.vertices),len(me.polygons),len(me.loops),bool(at))
    out[f'v{L}']=v.reshape(-1,3); out[f'lv{L}']=lv; out[f'ls{L}']=ls; out[f'uv{L}']=uv.reshape(-1,2); out[f'fs{L}']=f_
np.savez(P('work/HANDS/hand.npz'),**out)
m.levels=3; m.render_levels=3
# colour by faceset
ca=o.data.color_attributes.new('C','BYTE_COLOR','CORNER') if False else None
at=o.data.attributes.new('fsf','FLOAT','FACE'); u=np.unique(fs); print(u,[int((fs==k).sum()) for k in u]); at.data.foreach_set('value',np.searchsorted(u,fs).astype('f'))
ma=bpy.data.materials.new('x'); ma.use_nodes=True; nt=ma.node_tree; bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value=.5
a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name='fsf'; w=nt.nodes.new('ShaderNodeTexWhiteNoise'); w.noise_dimensions='1D'; nt.links.new(a.outputs['Fac'],w.inputs['W']); nt.links.new(w.outputs['Color'],bs.inputs['Base Color'])
o.data.materials.clear(); o.data.materials.append(ma)
for p in o.data.polygons: p.use_smooth=True
night_studio((0,0,-.07),.2,neutral=True); setup_render(None,500,700,24)
for n,l in dict(front=(0,-.6,-.07),back=(0,.6,-.07),left=(-.6,0,-.07),right=(.6,0,-.07)).items():
    camera(l,(0.01,0,-.07),70,name=n); render(f'stills/HANDS/raw_{n}.png')
