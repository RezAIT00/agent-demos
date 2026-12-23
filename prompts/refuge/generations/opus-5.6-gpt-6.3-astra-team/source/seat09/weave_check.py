"""Verify that the index-based weave samples the same strands throughout assembly."""
import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *
def coords(data):
    v=np.empty(len(data.vertices)*3,np.float32)
    data.vertices.foreach_get('co',v)
    return v.reshape(-1,3)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
passed=True
for fn in args or [OUT+'/nest.blend',rc.ROOT+'/seat03/out/birds.blend',rc.ROOT+'/master/master.blend']:
    bpy.ops.wm.open_mainfile(filepath=fn,load_ui=False)
    scene=bpy.context.scene
    scene.frame_set(600);bpy.context.view_layer.update()
    o=bpy.data.objects['NEST']; ctrl=bpy.data.objects['CTRL']
    me=o.data
    print(fn,ctrl['nest_build'],o,o.modifiers[:],len(me.vertices),o.parent.matrix_world)
    orig=coords(me)
    ids=np.empty(len(me.vertices)*3,np.float32)
    me.attributes['loom_index'].data.foreach_get('vector',ids);idx=ids.reshape(-1,3)
    same=idx[:,0]+idx[:,1]*idx[:,2]==np.arange(len(me.vertices))
    print('index changes',len(same)-same.sum(),'bounds',orig.min(0),orig.max(0))
    # Validate intermediate, animated lengths as well as the fully woven cup.
    prev=0
    for f in [288,289,294,299,304,309,315,316]:
        scene.frame_set(f);bpy.context.view_layer.update()
        data=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;v=coords(data)
        assert len(v)>=prev and (f>289 or not len(v)),(fn,f,prev,len(v))
        prev=len(v)
        if not len(v):continue
        assert np.isfinite(v).all()
        ed=np.empty(len(data.edges)*2,np.int32);data.edges.foreach_get('vertices',ed)
        largest=np.linalg.norm(v[ed[::2]]-v[ed[1::2]],axis=1).max()
        print('weave',f,len(v),'max mm',largest*1000)
        passed=passed and largest<.04
    assert prev==len(orig)
    for f in [600,690]:
        scene.frame_set(f);bpy.context.view_layer.update()
        data=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;v=coords(data)
        print('eval',len(v),'change',np.linalg.norm(orig-v,axis=1).max() if len(orig)==len(v) else '-',v.min(0),v.max(0))
        edges=np.empty(len(data.edges)*2,np.int32)
        data.edges.foreach_get('vertices',edges)
        ll=np.linalg.norm(v[edges[::2]]-v[edges[1::2]],axis=1)
        print('longest edge mm',1000*ll.max(),(ll>.04).sum())
        passed=passed and bool(same.all()) and ll.max()<.04 and np.max(np.abs(orig-v))<1e-6
assert passed,'Nest strand remapping error: check loom_index after trim_nest()'
print('All strands correspond to their source geometry')
