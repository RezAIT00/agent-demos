import sys; sys.path[:0]=['core','work/SLEEVES']
from common import *
reset()
for s in 'AB': append_collection(f'work/SLEEVES/build_{s}.blend','SLEEVES_'+s)
print([ (c.name,len(c.objects),sum(len(o.data.polygons) for o in c.objects)) for c in bpy.context.scene.collection.children])
bpy.ops.outliner.orphans_purge(do_recursive=True)
publish('SLEEVES')
