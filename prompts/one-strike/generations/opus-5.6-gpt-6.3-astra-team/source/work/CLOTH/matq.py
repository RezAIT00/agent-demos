import sys; sys.path.insert(0,'core'); from common import *
reset(); c=append_collection('publish/SAM_A_AFTER.blend','SAM_A_AFTER'); seen=set()
for o in c.all_objects:
    for sl in o.material_slots:
        m=sl.material
        if not m or m.name in seen or not m.node_tree: continue
        seen.add(m.name); cols=set()
        for n in m.node_tree.nodes:
            vals=[tuple(round(x,3) for x in i.default_value[:3]) for i in n.inputs if i.type=='RGBA' and not i.is_linked]
            if n.type=='VALTORGB': vals=[tuple(round(x,3) for x in e.color[:3]) for e in n.color_ramp.elements]
            cols|={v for v in vals if v[2]>v[0]*1.35 and v[2]>.012}
        if cols: print('BLUE',o.name,m.name,sorted(cols)[-4:])
