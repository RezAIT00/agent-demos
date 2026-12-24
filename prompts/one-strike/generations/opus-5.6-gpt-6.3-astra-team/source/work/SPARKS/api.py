import sys; sys.path.insert(0,'core'); from common import *
import sparks
s=reset(); bpy.ops.mesh.primitive_cube_add(); o=bpy.context.object; m=o.modifiers.new('RING','NODES'); m.node_group=sparks.ring_group()
print('A',[p.identifier for p in m.bl_rna.properties]); 
p=getattr(m,'properties',None); print('B',type(p),dir(p))
if p is not None:
    i=getattr(p,'inputs',None); print('C',type(i),[x for x in dir(i) if not x.startswith('__')])
    for x in dir(i):
        if x.startswith('Socket') or x in('M1','M2'): y=getattr(i,x); print('D',x,type(y),[z for z in dir(y) if not z.startswith('__')])
