"""Nonrendering geometry check of the shared robot anchoring."""
import os,sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT=Path(__file__).resolve().parent
sys.path[:0]=[str(ROOT.parent/'common')]
import refuge_common as rc
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.open_mainfile(filepath=str(ROOT/(args[0] if args else 'out/world.blend')))
S=bpy.context.scene
r=rc.append_collection(str(ROOT.parent/'seat06'/'out'/'robot.blend'),'ROBOT')
c=rc.append_collection(str(ROOT.parent/'seat02'/'out'/'cavity.blend'),'CAVITY')
S.frame_set(230)
dg=bpy.context.evaluated_depsgraph_get()
bottom=Vector((0,0,-1))
earth=[BVHTree.FromObject(bpy.data.objects[n],dg) for n in ('GROUND_near','SOIL_heap')]
def check(v,grid):
    cp=grid.ray_cast(Vector((v.x,v.y,1.2)),bottom,2.)
    return v.z-cp[0].z if cp[0] else 1.e5
for obj in [*r.all_objects,*c.all_objects]:
    if obj.type not in ('MESH','CURVE') or obj.hide_render: continue
    ev=obj.evaluated_get(dg)
    if min((ev.matrix_world@Vector(p)).z for p in ev.bound_box)>.625: continue
    scene_mesh=ev.to_mesh()
    verts=[ev.matrix_world@v.co for v in scene_mesh.vertices]
    if not verts: continue
    lowest=min(verts,key=lambda v:v.z)
    gaps=np.array([[check(v,g) for g in earth] for v in verts])
    meas=np.min(gaps,axis=1)
    if meas.min()<.103 or obj.name.startswith(('RIB_','ARM_','PELVIS_','HOSE','CABLE')):
        print('%-34s min z %6.3f @(%5.2f,%5.2f), soil gap mm %6d, vertices buried %5.1f%%'%(
               obj.name,lowest.z,lowest.x,lowest.y,round(1000*meas.min()),(meas<0.).mean()*100))
    ev.to_mesh_clear()
