import sys; sys.path[:0]=['core']
from common import *
reset()
for n in ('COURT_WATERS','COURT_NEAR'):
    c=append_collection('publish/COURT.blend',n)
    for o in c.all_objects: print('OBJ',o.name,[round(x,2) for x in o.dimensions],len(o.data.vertices),[m.name for m in o.data.materials],o.hide_render)
for m in bpy.data.materials:
    if 'water' in m.name.lower():
        print('MAT',m.name,m.displacement_method)
        for l in m.node_tree.links: print('   ',l.from_node.name,'.',l.from_socket.name,'->',l.to_node.name,'.',l.to_socket.name)
        for n in m.node_tree.nodes:
            v=[(i.name,round(i.default_value,4)) for i in n.inputs if i.type=='VALUE' and not i.is_linked]; print('   N',n.name,getattr(n,'operation',''),v)
