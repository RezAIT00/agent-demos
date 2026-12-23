"""objects and collections in a library: blender -b --python shared/a4ls.py -- file.blend [filter]"""
import bpy,sys
a=sys.argv[sys.argv.index('--')+1:];f=a[1] if len(a)>1 else ''
bpy.ops.wm.open_mainfile(filepath=a[0])
for c in bpy.data.collections: print('COL',c.name,len(c.objects),[o.name for o in c.objects][:4]) if f in c.name.lower() else None
for o in bpy.data.objects:
    if f in o.name.lower(): print('OBJ',o.name,o.type,len(o.data.vertices) if o.type=='MESH' else '',[m.type+':'+(m.node_group.name if m.type=='NODES' and m.node_group else '') for m in o.modifiers],bool(o.data and getattr(o.data,'shape_keys',None)),[round(v,2) for v in o.dimensions])
