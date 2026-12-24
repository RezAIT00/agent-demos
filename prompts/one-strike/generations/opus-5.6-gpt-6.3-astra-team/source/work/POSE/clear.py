"""clear.py: smallest distance of each fighter's blade to their own helmet/crest/mask/shoulder meshes, S08 wind-up"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai, cam, numpy as np
from mathutils.bvhtree import BVHTree
s=reset()
for w in 'AB':
    c=samurai.load(w,'CLASH'); 
    for o in list(c.objects):
        if o.get('part') in ('HAIR','CLOTH','LEGS'): bpy.data.objects.remove(o)
    samurai.animate(c,'S08',swing=False)
    for f in (0,1,3,5,7,9,10):
        s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); p=samurai.pose_at(w,'S08',f,'CLASH',cam); S=samurai.place_matrix(p)@samurai.solve(p)['sword']; pts=[S@Vector((0,.0155+3.94-math.sqrt(3.94**2-z*z),z)) for z in np.linspace(.05,.70,27)]; best=[]
        for o in c.all_objects:
            if o.type!='MESH' or o.hide_render or not len(o.data.polygons) or o.get('part') not in ('KABUTO','MASK','SLEEVES','CUIRASS'): continue
            e=o.evaluated_get(dg); M=e.matrix_world.inverted()
            try: e.closest_point_on_mesh(Vector((0,0,0)))
            except RuntimeError: continue
            d=min((((q-(M@x)).length) if (q:=e.closest_point_on_mesh(M@x)[1]) else 9) for x in pts); best.append((round(d*1000),o.name))
        print('CL',w,f,sorted(best)[:3])
