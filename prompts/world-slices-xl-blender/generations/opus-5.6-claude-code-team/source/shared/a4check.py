"""is a country file fit to hand over: libraries found and relative, night switch present and driving: blender -b X.blend --python shared/a4check.py"""
import bpy,os
cc=os.path.basename(bpy.data.filepath)[:2]
for l in bpy.data.libraries:
    p=bpy.path.abspath(l.filepath)
    if not os.path.exists(p) or not l.filepath.startswith('//'): print('CHECK LIB',l.filepath,os.path.exists(p))
mi=[i.name for i in bpy.data.images if i.source=='FILE' and not i.packed_file and not os.path.exists(bpy.path.abspath(i.filepath,library=i.library))]
o=bpy.data.objects.get(cc+'_NIGHT');ids=[]
for c in (bpy.data.materials,bpy.data.lights,bpy.data.node_groups,bpy.data.objects):
    for d in c:
        for t in (d,getattr(d,'node_tree',None)):
            a=getattr(t,'animation_data',None) if t else None
            if a:
                for v in a.drivers:
                    if any(g.id==o for w in v.driver.variables for g in w.targets): ids.append((t,v,d.name))
def val():
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();r=[]
    for t,v,n in ids:
        e=(t if hasattr(t,'evaluated_get') else t).evaluated_get(dg)
        try: x=e.path_resolve(v.data_path);x=x[v.array_index] if hasattr(x,'__len__') else x
        except Exception as q: x=str(q)
        r.append(x)
    return r
print('CHECK',cc,'libs',len(bpy.data.libraries),'missing images',mi,'night object',o and (o['night'],[c.name for c in o.users_collection]),'drivers',len(ids),'invalid',[n for t,v,n in ids if not v.driver.is_valid])
a=val();o['night']=1.0;o.update_tag();b=val();o['night']=0.0
for (t,v,n),x,y in zip(ids,a,b): print('CHECK DRV',n,x,'->',y)
