"""what is in library files: blender -b --factory-startup --python shared/a4peeklib.py -- file.blend[:filter] ...   collections with their meshes, size, triangles, parents, modifiers"""
import bpy,sys,os
for a in sys.argv[sys.argv.index('--')+1:]:
    p,_,f=a.partition(':');
    with bpy.data.libraries.load(os.path.abspath(p),link=True) as (s,d): d.collections=[c for c in s.collections if f in c]
    for c in d.collections:
        print('LIB',os.path.basename(p),c.name,[(o.name,o.type,len(o.data.polygons) if o.type=='MESH' else '',[round(v,2) for v in o.dimensions],[round(v,2) for v in o.rotation_euler],[round(v,2) for v in o.scale],o.parent.name if o.parent else '',[m.type for m in o.modifiers]) for o in c.all_objects][:5])
