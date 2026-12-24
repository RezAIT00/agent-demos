import sys;sys.path.insert(0,'core');from common import *
reset()
print('NODES',[n for n in dir(bpy.types) if 'GeometryNodeImport' in n or 'FormatString' in n or 'ImportPLY' in n or 'SceneTime' in n or 'MeshSequence' in n])
g=bpy.data.node_groups.new('t','GeometryNodeTree');
for t in ('GeometryNodeImportPLY','FunctionNodeFormatString'):
    n=g.nodes.new(t);print('N',t,[(i.name,i.type) for i in n.inputs],[(o.name,o.type) for o in n.outputs],[p.identifier for p in n.bl_rna.properties if not p.is_readonly][-6:])
