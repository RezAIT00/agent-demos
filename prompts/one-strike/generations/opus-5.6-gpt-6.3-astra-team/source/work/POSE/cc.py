import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, numpy as np
for w in 'AB':
    c=S.load(w,'CLASH')
    for o in c.all_objects:
        if 'chincord' in o.name or 'back_tassel' in o.name or 'shinobi' in o.name: 
            dg=bpy.context.evaluated_depsgraph_get(); a,_=S._wm(o,dg); print('CC',o.name,'pivot',list(o.get('pivot') or []),'free',o.get('free'),'axis',list(o.get('axis') or []),'bone',o.parent_bone,'mods',[m.type for m in o.modifiers],'rot',[round(math.degrees(x)) for x in o.matrix_basis.to_euler()],'rest box',[[round(v,3) for v in o.bound_box[i]] for i in (0,6)],'custom',[k for k in o.keys()][:12])
