import sys; sys.path[:0]=['core','work/LEGS']
from common import *
import build_leg as B, build_foot as BF
reset()
for suit,sd in (('A',(1,2)),('B',(3,4))):
    c=coll('LEGS_'+suit)
    for side,s in zip('LR',sd): B.suneate(c,suit,side,s); B.haidate(c,suit,side,s); BF.foot(c,suit,side,s,'l')
    print('TOTAL',suit,sum(len(o.data.polygons) for o in c.objects))
c=coll('LEGS_A_HI'); n0=set(bpy.data.objects)
for side,s in zip('LR',(1,2)):
    for o in BF.foot(c,'A',side,s): o.name=o.name.split('.')[0]+'_hi.'+side
bpy.context.scene.collection.children.unlink(c); c.use_fake_user=True
publish('LEGS')
for s in 'AB':
    for o in bpy.data.collections['LEGS_'+s].objects: o.data.calc_loop_triangles(); print('TRIS',o.name,len(o.data.loop_triangles))
