"""Growth integrity test. Measure the first projected height for newly selected instances."""
import os,sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import json, math
import bpy, numpy as np
ROOT=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.open_mainfile(filepath=str(ROOT/(args[0] if args else 'out/world.blend')))
cams=json.loads((ROOT.parent/'seat01'/'out'/'camera.json').read_text())['frames']
seen=set(); sizes={}; proto={}; bottom=2000.
scene=bpy.context.scene
def verts(obj):
    if obj.name not in proto:
        p=np.empty(3*len(obj.data.vertices),'f'); obj.data.vertices.foreach_get('co',p)
        proto[obj.name]=p.reshape(-1,3)
    return proto[obj.name]
for fr in range(288,318):
    scene.frame_set(fr)
    camera=np.asarray(cams[fr-1]['matrix'])
    dg=bpy.context.evaluated_depsgraph_get()
    visible=set()
    for item in dg.object_instances:
        if not item.is_instance or not item.parent: continue
        name=item.parent.name
        if not name.startswith(('COVER_','FG_')): continue
        M=np.asarray(item.matrix_world)
        key=(name,tuple(M[:3,3]))
        visible.add(key)
        if key in seen: continue
        p=verts(item.object)
        p=p@M[:3,:3].T+M[:3,3]
        q=(p-camera[:3,3])@camera[:3,:3]
        ndc=.5+q[:,:2]/q[:,2:]/np.array([-.72,.405])
        if not np.any(np.all((ndc>=0)&(ndc<=1),axis=1)): continue
        span=np.ptp(ndc,axis=0)*[1920,1080]
        sizes.setdefault(name,[]).append((span.max(),fr))
    if fr==288: assert not visible
    assert not seen-visible
    if fr in (288,289,294,300,306,310,317): print(fr,'root positions active',len(visible))
    seen.update(visible)
for name,s in sizes.items():
    print(name,'faintest shoot median / peak extent on first frame, px',round(np.median([v for v,fr in s]),2),round(max(s)[0],2),'at',max(s)[1])
