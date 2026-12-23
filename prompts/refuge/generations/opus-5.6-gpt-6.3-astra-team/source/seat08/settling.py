"""Numerical contact test on the rendered mineral instances, after all transforms."""
import os,sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
sys.dont_write_bytecode=True
from pathlib import Path
import bpy, numpy as np, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.open_mainfile(filepath=str(ROOT/(args[0] if args else 'out/world.blend')))
S=bpy.context.scene
S.frame_set(380)
dg=bpy.context.evaluated_depsgraph_get()
bottom=Vector((0,0,-1))
earth=[BVHTree.FromObject(bpy.data.objects[n],dg) for n in ('GROUND_near','SOIL_heap')]
hills={key:BVHTree.FromObject(bpy.data.objects[key],dg) for key in ('HILLS_00','HILLS_01','HILLS_02')}
cache={}
def pieces(m):
    if m.name not in cache:
        parent=list(range(len(m.vertices)))
        def head(i):
            while parent[i]!=i:
                i=parent[i]
            return i
        for e in m.edges:
            a,b=e.vertices
            parent[head(a)]=head(b)
        out={}
        for i,v in enumerate(m.vertices): out.setdefault(head(i),[]).append(v.co.copy())
        cache[m.name]=[vs for vs in out.values() if len(vs)>8]
    return cache[m.name]
stats={}
start=time.perf_counter()
for it in dg.object_instances:
    if not it.is_instance or not it.parent: continue
    name=it.parent.name
    if not name.startswith('HILLS_') and name not in ('GROUND_slate','GROUND_gravel','SOIL_shale','SOIL_clods','COVER_litter','GROUND_mine_scrap'): continue
    M=it.matrix_world
    grid=hills[name[:8]] if name.startswith('HILLS_') else earth[int(name.startswith('SOIL'))]
    heights=[]
    for piece in pieces(it.object.data):
        lo=100.
        for v in piece:
            p=M@v
            pt=grid.ray_cast((p.x,p.y,8.0),bottom,10.2)[0]
            if pt: lo=min(lo,p.z-pt.z)
            if lo<-.0001: break
        if lo!=100.: heights.append(lo*1000)
    if heights:
        stats.setdefault(name,[]).append((max(heights),min(heights),tuple(M.translation)))
    else:
        print('No hit:',name,tuple(round(t,4) for t in M.translation))
for n,vals in stats.items():
    d=np.asarray([x[0] for x in vals])
    print(n,len(d),'groups. Off bed > 0, 1, 3, 6 mm',*(sum(d>a) for a in (0,1,3,6)), 'max gap',round(max(d),1),'mm',tuple(round(c,3) for c in max(vals)[2]))
print('Done',time.perf_counter()-start)
