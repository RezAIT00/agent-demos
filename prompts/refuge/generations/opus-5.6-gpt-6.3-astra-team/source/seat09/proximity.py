import os, sys
if sys.platform=='win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else:os.nice(10)
sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.realpath(__file__)))
from avian import *

from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import integration as test
s=test.scene
def meshcoords(obj):
    ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());mat=ev.matrix_world
    return [mat@v.co for v in ev.data.vertices]
tuft=bpy.data.objects['TUFT']
def nearest(c1,c2):
    key=KDTree(len(c2))
    for i,p in enumerate(c2):key.insert(p,i)
    key.balance()
    return min(key.find(co)[2] for co in c1)*1000
for f in (577,600,615,616,617,618,619,620,621,622,623,624,625,626,627,630,642,651,666):
    s.frame_set(f);bpy.context.view_layer.update()
    points=meshcoords(tuft)
    bills=[meshcoords(bpy.data.objects['BIRD_'+ab+'_bill']) for ab in 'AB']
    grip=tuft.matrix_world.inverted()
    localtips=[grip@(bpy.data.objects['BIRD_'+ab+'_rig'].matrix_world@bpy.data.objects['BIRD_'+ab+'_rig'].pose.bones['beak_tip'].head) for ab in 'AB']
    gaps=[nearest(b,points) for b in bills]
    print(f,'gaps A,B,bills',tuple(round(x,2) for x in gaps+[nearest(*bills)]),'tips local',[[round(1000*x,1) for x in p] for p in localtips])
    if 617<=f<=626:
        def tree(ob,verts):return BVHTree.FromPolygons(verts,[tuple(poly.vertices) for poly in ob.data.polygons])
        tuftree=tree(tuft,points);dist=[]
        for ab,vertices in zip('AB',bills):
            m=tree(bpy.data.objects['BIRD_'+ab+'_bill'],vertices)
            count=len(m.overlap(tuftree))
            gap=0 if count else 1000*min(min(tuftree.find_nearest(p)[3] for p in vertices),min(m.find_nearest(p)[3] for p in points))
            dist.append((count,round(gap,3)))
        print('Handoff',f,'overlaps / nearest surface mm',dist)
