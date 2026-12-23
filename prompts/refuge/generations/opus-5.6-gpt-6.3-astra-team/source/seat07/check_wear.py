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

from wear import bake_wear
import numpy as np, time
s = rc.reset()
o = rc.box("S7_box", (0, 0, 0), (0.35,0.22,0.12))
bpy.context.view_layer.objects.active = o
bevel = o.modifiers.new("bevel", "BEVEL")
bevel.width = .006
bevel.segments = 3
bpy.ops.object.modifier_apply(modifier=bevel.name)
def report(o):
    attr = bake_wear(o)
    c = np.empty(4 * len(attr.data), dtype=np.float32)
    attr.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    print(o.name, c.shape, 'min, mean, max', c.min(axis=0), c.mean(axis=0), c.max(axis=0))
    assert np.isfinite(c).all() and c[:,0].max() > .8
    return c
c = report(o)
assert np.max(c[:,1]) < .01
assert np.array_equal(c, report(o))
bpy.ops.mesh.primitive_torus_add(major_segments=24, minor_segments=16, major_radius=.02, minor_radius=.007)
t = bpy.context.object
d = bake_wear(t)
print('torus', max(a.color[1] for a in d.data))
assert max(a.color[1] for a in d.data) > .1
bpy.ops.mesh.primitive_torus_add(major_segments=128, minor_segments=16, major_radius=.02, minor_radius=.007)
t = bpy.context.object
start = time.perf_counter()
for i in range(100):
    bake_wear(t)
print('ms per torus',10 * (time.perf_counter() - start))
print('version',bpy.app.version)

# Explicit outer and inner 90-degree folds. Preserve shape keys and linked data.
profile=[(0,0),(.004,0),(.004,.002),(.002,.002),(.002,.004),(0,.004)]
pts=[(x,y,z) for y in (-.015,.015) for x,z in profile]
n=len(profile)
faces=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
# In XZ winding these side faces point inwards. Reverse to expose the four
# external corners and identify the re-entrant one at index 3.
faces=[tuple(reversed(f)) for f in faces]
faces.extend([tuple(range(n)),tuple(reversed(range(n,2*n)))])
me=bpy.data.meshes.new('S7_channel')
me.from_pydata(pts,[],faces)
ob=bpy.data.objects.new('S7_channel',me)
s.collection.objects.link(ob)
ob.shape_key_add(name='Basis')
key=ob.shape_key_add(name='flex')
key.data[2].co.x+=.002
before=np.array([tuple(v.co) for v in key.data])
topology=(len(me.vertices),len(me.edges),len(me.loops),len(me.polygons))
masks=report(ob)
assert masks[:,1].max()>.80 and masks[:,0].max()>.80
assert np.array_equal(before,np.array([tuple(v.co) for v in key.data]))
assert topology==(len(me.vertices),len(me.edges),len(me.loops),len(me.polygons))
assert np.array_equal(masks,report(ob))
assert bake_wear(bpy.data.objects['CTRL']) is None
print('Wear checks passed')
