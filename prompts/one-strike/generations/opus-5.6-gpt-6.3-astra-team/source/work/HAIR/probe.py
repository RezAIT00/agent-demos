import bpy,sys; sys.path[:0]=['work/HAIR']; import hairlib as H, numpy as np
o=H.curves('x',np.zeros((4,2,4,3)),np.ones((2,4)),H.hair_mat('a')); m=o.modifiers[0]
print('PROPS',[p.identifier for p in m.bl_rna.properties])
for a in ('properties',):
    p=getattr(m,a,None); print('P',p, p and [x.identifier for x in p.bl_rna.properties])
    if p:
        i=getattr(p,'inputs',None); print('I',i, i and dir(i)[-12:], i and [x.identifier for x in i.bl_rna.properties])
        for x in i.bl_rna.properties:
            q=getattr(i,x.identifier); print(x.identifier,q,dir(q)[-8:])
