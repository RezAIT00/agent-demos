# re-lay the panels of an already assembled SAM file with the current skirt.py: fresh meshes from CUIRASS.blend, no extra swing. -- A_CLASH az,az dist z
import sys; sys.path[:0]=['core','work/CUIRASS']; src=open('work/CUIRASS/wbs.py').read()
pre='''
import bpy as _b
from mathutils.bvhtree import BVHTree as _T
def _fresh(c):
    P=[o for o in c.all_objects if 'kusazuri' in o.name]; n=[o.name.split('.')[0] for o in P]
    with _b.data.libraries.load(__import__('os').path.abspath('publish/CUIRASS.blend').replace(chr(92),'/')) as (a,b): b.objects=[x for x in n if x in a.objects]
    by={o.name.split('.')[0]:o for o in b.objects if o}
    for o,k in zip(P,n):
        if k in by: o.data=by[k].data
def _cut(c):
    dg=_b.context.evaluated_depsgraph_get(); import skirt
    H=skirt._bvh([o for o in c.all_objects if o.type=='MESH' and 'haidate' in o.name],dg)
    return {o.name:len(H.overlap(skirt._bvh([o],dg))) for o in c.all_objects if 'kusazuri' in o.name}
'''
src=src.replace("import skirt; skirt.settle(c);","import skirt; print('CUT as published',_cut(c)); _fresh(c); skirt.settle(c, back=0.); print('CUT now',_cut(c));"); assert '_fresh(c)' in src
i=src.index('\n')+1; exec(compile(src[:i]+pre+src[i:],'wbr','exec'))
