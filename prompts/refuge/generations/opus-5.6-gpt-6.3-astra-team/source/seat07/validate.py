import os, sys
if sys.platform == 'win32':
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'common')]
import bpy
import refuge_common as rc

from build_materials import FINISHES
import time
path=HERE/('tests/candidate.blend' if '--candidate' in sys.argv else 'out/materials.blend')
if '--draft' in sys.argv:
    path=HERE/'tests/tuning.blend'
bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False)
assert set(bpy.data.materials.keys()) == {'M_'+k for k in FINISHES}
assert len(bpy.data.objects)==1 and bpy.data.objects.get('CTRL')
s=bpy.context.scene
for group in bpy.data.node_groups:
    assert group.name.startswith('S7_')
    assert all(l.is_valid for l in group.links)
    assert not any(n.type in {'BEVEL','AMBIENT_OCCLUSION','TEX_IMAGE'} for n in group.nodes)
    print('S7 GROUP',group.name,len(group.nodes), 'nodes')
for name,m in bpy.data.materials.items():
    assert m.use_fake_user
    nt=m.node_tree
    assert len(nt.animation_data.drivers)==1
    drv=nt.animation_data.drivers[0].driver
    assert drv.variables[0].targets[0].id == bpy.data.objects['CTRL']
    assert drv.variables[0].targets[0].data_path=='["ageing"]'
    assert not any(n.type in {'BEVEL','AMBIENT_OCCLUSION','TEX_IMAGE'} for n in nt.nodes)
    assert len([n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'])==1
    b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    if not name.startswith('M_decal'):
        assert not b.inputs['Alpha'].is_linked and b.inputs['Alpha'].default_value==1.0
    if not name.startswith('M_glass'):
        assert not b.inputs['Transmission Weight'].is_linked and b.inputs['Transmission Weight'].default_value==0.0
    assert all(l.is_valid for l in nt.links)
    # Material users for the evaluation check only. Fake-user-only materials
    # are not part of Blender's active view layer and their drivers can sleep.
    rc.box('S7_test_'+name,(0,0,0),(.1,.1,.1),mat=m)
bpy.context.view_layer.update()
start=time.perf_counter()
for fr in (1,56,181,260,288,300,317,380,600,720):
    s.frame_set(fr)
    ctrl=bpy.data.objects['CTRL']['ageing']
    for m in bpy.data.materials:
        node=m.node_tree.nodes['S7_ageing']
        assert abs(node.outputs[0].default_value-ctrl)<1.e-5,m.name
    print("S7 AGE",fr,round(ctrl,4))
print('S7 VERIFIED',len(bpy.data.materials),'materials',round((time.perf_counter()-start)*100,3),'ms/frame incl. 16 boxes and CTRL')
