import bpy,sys
print(sys.version)
sys.path.append('venv/Lib/site-packages')
try:
    import scipy.spatial; print('scipy ok',scipy.__version__)
except Exception as e: print('no',e)
import numpy; print(numpy.__version__, numpy.__file__)
m=bpy.data.meshes.new('a'); o=bpy.data.objects.new('a',m); md=o.modifiers.new('c','MESH_CACHE')
for p in md.bl_rna.properties: print(p.identifier, getattr(md,p.identifier,None), [e.identifier for e in p.enum_items] if p.type=='ENUM' else '')
mt=bpy.data.materials.new('m'); mt.use_nodes=True
b=next(n for n in mt.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); print([i.name for i in b.inputs])
for t in ('ShaderNodeBump','ShaderNodeTexNoise','ShaderNodeTexVoronoi','ShaderNodeAttribute','ShaderNodeMix'):
    n=mt.node_tree.nodes.new(t); print(t,[(i.name,i.identifier) for i in n.inputs],[(i.name,i.identifier) for i in n.outputs])
