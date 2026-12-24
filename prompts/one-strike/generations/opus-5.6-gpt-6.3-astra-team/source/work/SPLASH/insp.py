import bpy
with bpy.data.libraries.load(__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__import__('sys').argv[__import__('sys').argv.index('--python')+1]),'..','..','publish','COURT.blend'))) as (a,b): b.materials=[m for m in a.materials if 'water' in m]
for m in b.materials:
    print('MAT',m.name,m.displacement_method)
    for l in m.node_tree.links:
        if l.to_node.type in('OUTPUT_MATERIAL','DISPLACEMENT','VECTOR_DISPLACEMENT','BSDF_PRINCIPLED','BSDF_GLASS','MIX_SHADER'): print('MAT  ',l.from_node.name,l.from_socket.name,'->',l.to_node.name,l.to_socket.name)
    for n in m.node_tree.nodes:
        if n.type=='DISPLACEMENT': print('MAT D',[(i.name,getattr(i,'default_value',None)) for i in n.inputs],n.space)
