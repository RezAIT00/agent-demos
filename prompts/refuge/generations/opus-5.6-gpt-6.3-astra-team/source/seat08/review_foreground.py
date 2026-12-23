"""Estimate foreground branch coverage in both versions, ignoring lens blur."""
from pathlib import Path
import numbers,sys,ctypes,json
import bpy
import numpy as np
k=ctypes.windll.kernel32
k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
here=Path(__file__).resolve().parent
reports=here/'tests'/'review'
for version,path,camera in [('v1',here/'tests/world_v1.blend',here.parent/'seat10/out/v1/camera.json'),('v2',here/'out/world.blend',here.parent/'seat01/out/camera.json')]:
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False)
    s=bpy.context.scene
    poses=json.loads(camera.read_text())['frames']
    projected=[]
    for f in range(353,406):
        s.frame_set(f)
        dg=bpy.context.evaluated_depsgraph_get()
        cam=np.array(poses[f-1]['matrix'])
        for item in dg.object_instances:
            if not item.is_instance or not item.parent or item.parent.name!='FG_leaves': continue
            M=np.array(item.matrix_world); me=item.object.data
            if not projected:
                p=np.empty((len(me.vertices),3),np.float32); me.vertices.foreach_get('co',p.ravel())
                tris=np.empty((len(me.loop_triangles),3),np.int32); me.loop_triangles.foreach_get('vertices',tris.ravel())
            q=(p@M[:3,:3].T+M[:3,3]-cam[:3,3])@cam[:3,:3]
            assert q[:,2].max()<0
            xy=[960,540]+q[:,:2]/q[:,2,None]*[-1920/.72,1920/.72]
            projected.append(xy)
            break
    assert len(projected)==53
    np.savez_compressed(reports/(version+'_branch.npz'),pts=projected,tris=tris)
    print(version,len(projected),len(tris))
