import bpy,sys
from mathutils import Vector
with bpy.data.libraries.load('publish/COURT.blend') as (a,b): print(a.collections); b.collections=a.collections
for c in b.collections:
    print("##",c.name, [k.name for k in c.children])
    for o in c.objects:
        n=len(o.data.polygons) if o.type=='MESH' else 0
        bb=[o.matrix_world@Vector(v) for v in o.bound_box]; print("  ",o.name,o.type,n,[round(min(v[i] for v in bb),1) for i in range(3)],[round(max(v[i] for v in bb),1) for i in range(3)], o.parent and o.parent.name, "H" if o.hide_render else "")
