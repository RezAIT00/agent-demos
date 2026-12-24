import bpy
s=bpy.context.scene
def fc(id):
    a=id.animation_data
    if not a: return []
    r=[("DRV",d.data_path) for d in a.drivers]
    if a.action:
        for l in a.action.layers:
            for st in l.strips:
                for cb in st.channelbags:
                    r+=[(f.data_path,[(round(k.co.x,1),round(k.co.y,3)) for k in f.keyframe_points][:6]) for f in cb.fcurves if cb.slot==a.action_slot]
    return r
for l in bpy.data.lights:
    n=l.node_tree
    if n: print("LT",l.name,l.energy,[x.type for x in n.nodes],"A",fc(n),fc(l))
for f in (30,36,41,49):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get()
    for l in bpy.data.lights:
        if l.node_tree and fc(l.node_tree):
            e=l.evaluated_get(dg); print("EV",f,l.name,[(x.name,[round(i.default_value,3) for i in x.inputs if i.type=='VALUE'],x.outputs[0].default_value if x.type=='VALUE' else '') for x in e.node_tree.nodes if x.type in('VALUE','MATH','MIX','EMISSION')])
