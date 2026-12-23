"""Project the true hill crests in the production framing, and measure their separation."""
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
obs=[o for o in bpy.data.objects if o.name.startswith('HILLS_') or o.name in ('GROUND_near','GROUND_far')]
from mathutils.bvhtree import BVHTree
from mathutils import Vector
dg=bpy.context.evaluated_depsgraph_get()
bvh={o.name:BVHTree.FromObject(o,dg) for o in obs}
for fr in (181,230):
    m=np.asarray(cams[fr-1]['matrix'])
    O=Vector(m[:3,3])
    def hit(x,y):
        d=Vector(m[:3,:3]@np.array([.72*(x-.5),.405*(.5-y),-1.]))
        hits=[]
        for name,tree in bvh.items():
            loc,normal,index,dist=tree.ray_cast(O,d)
            if loc: hits.append((dist,name))
        return min(hits)[1] if hits else 'sky'
    print('Actual nearest ray hits, f',fr)
    for x in (.04,.15,.27,.45,.6,.70,.81,.9,.97):
        prev=''; spans=[]
        for v in range(100,622,3):
            name=hit(x,v/1000)
            if name!=prev: spans.append('%s:%.1f'%(name.replace('HILLS_0','H').replace('GROUND_','G'),v/10))
            prev=name
        print(x,' '.join(spans))
