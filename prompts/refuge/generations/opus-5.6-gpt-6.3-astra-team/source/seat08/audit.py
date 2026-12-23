"""Load the same way as the master. Audit dependencies, timing and framing without rendering."""
import os,sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import bpy, time, numpy as np, json
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
sys.path[:0]=[str(ROOT.parent/'common')]
import refuge_common as rc
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
file=ROOT/(args[0] if args else 'out/world.blend')
scene=rc.reset('Assembly audit')
with bpy.data.libraries.load(str(file),link=False) as (source,dest):
    assert 'S8_sky' in source.node_groups
    dest.node_groups=['S8_sky']
group=dest.node_groups[0]
print('Sky',group.name,[s.name for s in group.interface.items_tree])
col=rc.append_collection(str(file),'WORLD')
assert len([o for o in bpy.data.objects if o.name.startswith('CTRL')])==1
for im in bpy.data.images:
    if im.name.startswith('S8_'): assert im.packed_file
def trinum(m): return len(m.loops)-2*len(m.polygons)
total=sum(trinum(m) for m in bpy.data.meshes)
print('Unique mesh tris',total,'objects',len(bpy.data.objects),'WORLD',sorted(o.name for o in col.all_objects))
assert total<=600000
times=[]; counts=[]; last_i=0
for fr in (1,56,150,230,*range(288,319),345,380,430,600,720):
    t0=time.perf_counter()
    scene.frame_set(fr)
    dg=bpy.context.evaluated_depsgraph_get()
    times.append(time.perf_counter()-t0)
    if fr in (1,230,288,289,293,297,301,305,310,316,317,345,380,430,600):
        count=0; polys=0
        for i in dg.object_instances:
            if i.is_instance and i.object.type=='MESH':
                count+=1; polys+=trinum(i.object.data)
        counts.append(count)
        assert count<=120000 and count>=last_i
        last_i=count
        print('Fr',fr, 'ms',round(1000*times[-1],2),'CTRL',round(bpy.data.objects['CTRL']['growth'],4),
              'instances',count,'expanded',polys,flush=True)
print('Eval max/mean (ms)',round(1000*max(times),2),round(1000*np.mean(times),2))
if 'FG_leaves' in bpy.data.objects:
    rc.append_collection(str(ROOT.parent/'seat01'/'out'/'camera.blend'),'CAMERA')
    cam=bpy.data.objects['CAM_main']
    scene.camera=cam
    closest=(100.,0)
    visited=[]; windows=[]
    for fr in range(288,431):
        scene.frame_set(fr)
        dg=bpy.context.evaluated_depsgraph_get()
        camera=np.array(cam.matrix_world)
        for item in dg.object_instances:
            if not item.is_instance or not item.parent or item.parent.name!='FG_leaves': continue
            mesh=item.object.data
            p=np.empty(len(mesh.vertices)*3,'f'); mesh.vertices.foreach_get('co',p)
            M=np.array(item.matrix_world)
            p=p.reshape(-1,3)@M[:3,:3].T+M[:3,3]
            q=(p-camera[:3,3])@camera[:3,:3]
            minrange=np.min(np.linalg.norm(q,axis=1))
            closest=min(closest,(minrange,fr))
            q=q[q[:,2]<-.01]
            w=cam.data.sensor_width/cam.data.lens
            ndc=.5+q[:,:2]/q[:,2:]/np.array([-w,w*9/16])
            ndc=ndc[np.all((ndc>=0)&(ndc<=1),axis=1)]
            if len(ndc):
                visited.append(fr)
                ext=np.min(ndc,axis=0)
                windows.append(ext)
                if fr in (366,375,380,385,390,396):
                    print(fr,'upper left of foreground branch bounding rectangle',np.round(ext,3))
    print('FG camera pass',round(closest[0],3),'metres at',closest[1],'visible',min(visited),'through',max(visited))
    print('FG outer bounds',np.min(windows,axis=0))
    assert closest[0]>.15
    assert max(visited)<430 and 380 in visited
    assert counts[0]==counts[2] and counts[3]>counts[0] and counts[-1]>counts[3]
