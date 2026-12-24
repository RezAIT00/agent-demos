import bpy,sys
sys.path.insert(0,'core')
from common import *
f=args()[0]
with bpy.data.libraries.load(P(f)) as (a,b): b.collections=a.collections; print(a.collections)
for i in bpy.data.images: print('IMG',i.name,i.source,tuple(i.size),bool(i.packed_file),i.filepath)
for c in b.collections:
    print('COLL',c.name,len(c.all_objects),sum(len(o.data.polygons) for o in c.all_objects if o.type=='MESH'))
    for o in c.all_objects: print(' ',o.name,o.type,len(o.data.polygons) if o.type=='MESH' else '',o.get('bone'),'piv' if o.get('pivot') is not None else '',[m.type for m in o.modifiers],[g.name for g in o.vertex_groups][:6],o.parent and o.parent.name)
