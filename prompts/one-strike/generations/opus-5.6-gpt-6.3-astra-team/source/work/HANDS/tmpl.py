import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
d=np.load(P('work/HANDS/hand.npz')); reset()
def mk(L):
    me=bpy.data.meshes.new('t'); v=d[f'v{L}']; lv=d[f'lv{L}']; ls=d[f'ls{L}']; ends=np.append(ls[1:],len(lv))
    me.from_pydata(v.tolist(),[],[lv[a:b].tolist() for a,b in zip(ls,ends)]); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',d[f'uv{L}'].ravel())
    a=me.attributes.new('fs','INT','FACE'); a.data.foreach_set('value',d[f'fs{L}']); return me
me=mk(1); o=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(o)
out={}
for L in (0,1,2):
    o.modifiers.clear(); 
    if L: m=o.modifiers.new('s','SUBSURF'); m.levels=L; m.uv_smooth='PRESERVE_BOUNDARIES'
    dg=bpy.context.evaluated_depsgraph_get(); dg.update(); e=o.evaluated_get(dg).to_mesh()
    v=np.zeros(len(e.vertices)*3,'f'); e.vertices.foreach_get('co',v); n=v*0; e.vertices.foreach_get('normal',n)
    lv=np.zeros(len(e.loops),'i'); e.loops.foreach_get('vertex_index',lv); uv=np.zeros(len(lv)*2,'f'); e.uv_layers[0].data.foreach_get('uv',uv)
    lt=np.zeros(len(e.polygons),'i'); e.polygons.foreach_get('loop_total',lt); f_=lt*0; e.attributes['fs'].data.foreach_get('value',f_)
    print(L+1,len(v)//3,lt.min(),lt.max(),n.reshape(-1,3)[0])
    out.update({f'v{L+1}':v.reshape(-1,3),f'n{L+1}':n.reshape(-1,3),f'lv{L+1}':lv,f'lt{L+1}':lt,f'uv{L+1}':uv.reshape(-1,2),f'fs{L+1}':f_})
np.savez(P('work/HANDS/tmpl.npz'),**out)
