import bpy
for f in (30,35,37,39,50):
    bpy.context.scene.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get()
    for nm in("LOOK_KEY","LOOK_KEY_WATER"):
        nt=bpy.data.objects[nm].evaluated_get(dg).data.node_tree;print('CK',f,nm,[round(n.inputs[1].default_value+1,3) for n in nt.nodes if n.type=='MATH' and n.operation=='MULTIPLY_ADD' and n.inputs[0].links and n.inputs[0].links[0].from_node.type=='LIGHT_PATH'])
print('CK frames',len([o for o in bpy.data.objects if 'foam' in o.name]))
