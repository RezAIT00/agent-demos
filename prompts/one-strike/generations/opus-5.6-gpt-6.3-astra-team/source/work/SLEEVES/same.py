import bpy,sys
def rd(p):
    bpy.ops.wm.read_homefile(use_empty=True)
    with bpy.data.libraries.load(p) as (a,b): b.objects=a.objects; b.collections=a.collections
    d={}
    for o in bpy.data.objects:
        k=o.data.shape_keys.key_blocks.keys() if getattr(o.data,'shape_keys',None) else []
        d[o.name]=(o.type,tuple(g.name for g in o.vertex_groups),str(o.get('bone')),tuple(round(x,4) for x in o.get('pivot',())),tuple(k),len(o.data.vertices) if o.type=='MESH' else 0,tuple(m.name for m in o.modifiers),str(o.get('wet')))
    return d,sorted(c.name for c in bpy.data.collections)
r='{{FOLDER}}/'
a,ca=rd(r+'work/SLEEVES/SLEEVES_1012.blend'); b,cb=rd(r+'publish/SLEEVES.blend')
print('CMP objects',len(a),len(b),'only old',set(a)-set(b),'only new',set(b)-set(a),'collections same',ca==cb)
for n in a:
    if n in b and a[n]!=b[n]: print('CMP diff',n,[ (x,y) for x,y in zip(a[n],b[n]) if x!=y])
