import bpy,os,numpy as np
bpy.ops.wm.open_mainfile(filepath='render/scenes/S02.blend'); s=bpy.context.scene
miss=[(o.name,m.filepath) for o in s.objects for m in o.modifiers if m.type=='MESH_CACHE' and not os.path.exists(bpy.path.abspath(m.filepath))]; print('CHK missing caches',miss)
P=np.array([(-1.302,.025,1.191),(-1.308,.018,1.183)])
for f in (1,20,38,43,60,72):
    s.frame_set(f); d=bpy.context.evaluated_depsgraph_get(); r=[]
    for o in s.objects:
        if o.type=='MESH' and o.name.startswith('WET_') and not o.hide_render:
            e=o.evaluated_get(d); me=e.data; n=len(me.vertices)
            if not n: continue
            co=np.empty(n*3,'f'); me.vertices.foreach_get('co',co); W=np.array(e.matrix_world); co=co.reshape(-1,3)@W[:3,:3].T+W[:3,3]; q=min(np.linalg.norm(co-p,axis=1).min() for p in P)
            if q<.02: r.append((o.name,round(float(q)*1000,1)))
            if o.name=='WET_run_S02_0_0': c=n
    print('CHK',f,'run verts',c,'water within 20 mm of the spots:',r)
o=s.objects['WET_run_S02_0_0']; print('CHK mods',[(m.name,m.type,m.show_render) for m in o.modifiers]); g=o.vertex_groups['hide'].index
I=[v.index for v in o.data.vertices if any(x.group==g for x in v.groups)]; s.frame_set(43); o.modifiers['hide'].show_viewport=False; e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); W=e.matrix_world; k=np.array([(W@e.data.vertices[i].co)[:] for i in I]); print('CHK hidden part bounds',k.min(0).round(3),k.max(0).round(3))
