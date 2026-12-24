import sys; sys.path.insert(0,'core'); import shot as H, bpy, numpy as np
N=None
S=H.build('S04',dict(env=0,rain=0)); S.finish(); s=S.scene
N=[m for k,m in sys.modules.items() if k.startswith('shot_S04')][0].nearest if any(k.startswith('shot_S04') for k in sys.modules) else None
if N is None:
    import importlib.util as u; q=u.spec_from_file_location('x','shots/S04.py'); m=u.module_from_spec(q); q.loader.exec_module(m); N=m.nearest
def ev(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=e.to_mesh(); v=np.empty(len(m.vertices)*3,'f'); m.vertices.foreach_get('co',v); M=np.array(e.matrix_world); e.to_mesh_clear(); return v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
for f in (1,9,13,24,40,56):
    s.frame_set(f); r=[]
    for t,h in (('S04_2','SAYA_L'),('S04_3','R')):
        P=np.concatenate([ev(o) for o in bpy.data.objects if o.get('hand')==h and o.type=='MESH']); 
        for w in [o for o in bpy.data.objects if o.name.startswith('WET_beads_'+t)]: d=N(P,ev(w)[::7])[0]*1e3; r.append(f'{h} p50 {np.median(d):.2f} p99 {np.percentile(d,99):.2f} max {d.max():.2f}')
    print('GAP mm f',f,r)
print('OBJ',[o.name for o in bpy.data.objects if o.name.startswith(('WET_','S04_')) and 'drop' not in o.name])
for o in bpy.data.objects:
    if o.type=='LIGHT' and o.name.startswith(('LOOK_K','LOOK_S','LOOK_T','S04')): c=o.light_linking.receiver_collection; print('LAMP',o.name,round(o.data.energy,2),c and (c.name,[q.name for q in c.objects if 'HABAKI' in q.name or 'BLADE' in q.name or 'glove' in q.name],{x.light_linking.link_state for x in c.collection_objects}))
