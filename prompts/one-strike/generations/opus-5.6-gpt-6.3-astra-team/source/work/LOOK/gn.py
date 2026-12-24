import sys; sys.path.insert(0,'core')
from common import *
reset(); append_collection('publish/COURT.blend','COURT')
for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type=='NODES' and m.node_group:
            ids=[i for i in m.node_group.interface.items_tree if i.item_type=='SOCKET' and i.in_out=='INPUT' and i.name=='Slow']
            if ids:
                i=ids[0]; print('GN',o.name,i.identifier,[a for a in dir(m) if not a.startswith('_') and ('prop' in a or 'input' in a)])
                pr=getattr(m,'properties',None); print('GN props',[a for a in dir(pr) if not a.startswith('_')][:20])
                inp=getattr(pr,'inputs',None); print('GN inputs',[a for a in dir(inp) if not a.startswith('_')][:20])
                t=getattr(inp,i.identifier,None); print('GN sock',t,[a for a in dir(t) if not a.startswith('_')][:12],getattr(t,'value',None)); raise SystemExit
