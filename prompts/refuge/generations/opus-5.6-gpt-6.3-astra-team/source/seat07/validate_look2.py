"""No render, no save. Check the published surface against the real rebuild."""
import os,sys,ctypes
from pathlib import Path
if sys.platform=='win32':
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
import bpy,numpy as np,feather2
src=here.parent/'seat09/out/bird2.blend'
if '--staged' in sys.argv and src.with_name('.bird2.new.blend').exists():
    src=src.with_name('.bird2.new.blend')
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False)
print("ON-DISK VERSION",[(g.name,g.get('look2'),g.get('revision')) for g in bpy.data.node_groups if g.name.startswith('S7')])
g=bpy.data.node_groups['S7_feather'] if '--embedded' in sys.argv else feather2.apply_look2()
assert g.get('look2')==1 and g.get('revision')==2
args=[(i.name,i.in_out,i.socket_type) for i in g.interface.items_tree]
with bpy.data.libraries.load(str(here/'out/feather.blend'),link=False) as (src,dst):
    dst.node_groups=['S7_feather']
v2=dst.node_groups[0]
assert args==[(i.name,i.in_out,i.socket_type) for i in v2.interface.items_tree]
print('INTERFACE OK',args)
for m in bpy.data.materials:
    if m.name.startswith(('S9_Wing','S9_Contours','S9_Tail','S9_Underplumage','S9_Crest','S9_Cornea','S9_Iris','S9_Orbital')):
        nt=m.node_tree
        assert all(l.is_valid for l in nt.links)
        out=next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL')
        source=out.inputs[0].links[0].from_node
        print(m.name,source.name)
        if 'short barbs' in m.name:
            assert source.type=='BSDF_DIFFUSE' and not any(n.type in ('BUMP','TEX_NOISE') for n in nt.nodes)
        elif m.name.startswith(('S9_Cornea','S9_Iris','S9_Orbital')):
            assert source.name=='S7_wet_eye'
        else:
            assert source.node_tree==g and not nt.nodes.get('Jay markings')
for ob in bpy.data.objects:
    if ob.name in ('BIRD_A_crest','BIRD_A_contours'):
        attr=ob.data.attributes['S9_bar']
        a=np.empty(3*len(attr.data),np.float32)
        attr.data.foreach_get('vector',a)
        assert np.min(a)<-.75 and np.max(a)<.01
        print('CROWN',ob.name,np.count_nonzero(a),len(attr.data))
    if ob.name.endswith(('_fuzz','_wing.R','_tail')):
        assert ob.data.attributes.get('pigment') and ob.data.attributes.get('quill')
print('PASS')
