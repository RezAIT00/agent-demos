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

from mathutils import Vector
import numpy as np, time
from wear import bake_wear
scene=rc.reset("S7 audit")
for path,name in [('seat06/out/robot.blend','ROBOT'),('seat02/out/cavity.blend','CAVITY')]:
    src=HERE.parent/path
    if not src.exists() and name=='ROBOT':
        src=src.with_name('robot_next.blend')
    c=rc.append_collection(str(src),name)
    scene.frame_set(181)
    meshes=[o for o in c.all_objects if o.type=='MESH' and any(m and m.name.startswith('M_') for m in o.data.materials)]
    withwear=[o for o in meshes if o.data.color_attributes.get('wear')]
    print(name,src,'wear',len(withwear),'/',len(meshes))
    for o in meshes:
        if o.name.startswith(('PELVIS_Bent_spar','PELVIS_Fracture','SHOULDER_REFUGE','SHOULDER_Safety_stripe','HEAD_Eye_1_dome')):
            print('S7 real slot',o.name,list(o.data.materials.keys()))
        if o.name.startswith(('SHOULDER_Armour_bolt','HEAD_Guard_lock','RIB_Clevis_pin','RIB_1','RIB_2','RIB_3','RIB_4','S2_collar','S2_backwall','CONNECTOR','ARM_Guard_pin')):
            ctr=o.matrix_world @ (sum((Vector(p) for p in o.bound_box),Vector())/8)
            print(o.name,' '.join('%.5f'%x for x in ctr))
    if name=='CAVITY':
        tick=time.perf_counter()
        for o in meshes:
            attr=bake_wear(o)
            if not attr: continue
            d=np.empty(len(attr.data)*4,dtype=np.float32)
            attr.data.foreach_get('color',d)
            print(o.name,'useful corners',len(attr.data),'exposed / recessed %',((d.reshape(-1,4)[:,:2]>.6).mean(axis=0)*100).round(3))
        print("CAVITY wear ms",(time.perf_counter()-tick)*1000)
