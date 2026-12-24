import bpy, os
f="assets/human/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend"
with bpy.data.libraries.load(os.path.abspath(f)) as (a,b):
    print([c for c in a.collections]); print([o for o in a.objects])
    b.objects=[o for o in a.objects if 'realistic' in o.lower() and 'male' in o.lower() and 'female' not in o.lower()]
for o in b.objects:
    bpy.context.collection.objects.link(o)
bpy.context.view_layer.update()
for o in b.objects:
    print(o.name,o.type,o.dimensions[:],o.location[:],[ (m.name,m.type) for m in o.modifiers], len(o.data.vertices) if o.type=='MESH' else '')
    if o.type=='MESH':
        vs=[o.matrix_world@v.co for v in o.data.vertices]
        print('  bb',[ (min(v[i] for v in vs),max(v[i] for v in vs)) for i in range(3)], [g.name for g in o.vertex_groups][:10], o.parent)
