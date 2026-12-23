"""Headless append check of the published shader and embedded copies."""
import os, sys, ctypes
from pathlib import Path
if sys.platform=='win32':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import bpy, feather

def describe(g):
    assert all(l.is_valid for l in g.links)
    n=next(n for n in g.nodes if n.label=='Tangerine')
    rgb=tuple(round(float(c),5) for c in n.inputs[1].default_value)
    print('S7',g.name,rgb)
    return rgb

group=feather.group_from_library()
assert describe(group)==(.77,.208,.0018)
for key in ['Contours','Crest','Underplumage','Wing','Tail']:
    mat=bpy.data.materials.new('S9_'+key)
    mat.use_nodes=True
    for _ in range(2): feather.apply_feather(mat)
    nodes=mat.node_tree.nodes
    assert len([n for n in nodes if n.type=='GROUP' and n.node_tree==group])==1
    assert next(n for n in nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface'].links[0].from_node.node_tree==group
for rel in ['seat09/out/bird.blend','seat03/out/birds.blend']:
    with bpy.data.libraries.load(str(here.parent/rel),link=False) as (src,dst):
        dst.node_groups=[g for g in src.node_groups if g.startswith('S7_feather')]
    print(rel,[describe(g) for g in dst.node_groups])
print('S7 feather append verified')
