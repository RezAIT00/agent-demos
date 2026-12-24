import sys; sys.path.insert(0,'core')
from common import *
import samurai, cam
s=reset(); c=samurai.load('A','CLASH'); D0=samurai.solve(samurai.POSES['A_CLASH'])
o=next(o for o in c.all_objects if 'kusazuri_6' in o.name); print('P',o.name,'axis',list(o.get('hang_axis') or []),'noswing',o.get('noswing'),'par',o.parent_bone)
def slope(tag):
    dg=bpy.context.evaluated_depsgraph_get(); a,_=samurai._wm(o,dg); pv=o.matrix_world@o.matrix_basis.inverted()@Vector(o['pivot']); d=a.mean(0)-np.array(pv); r=samurai.rig_of(c).pose.bones; t=r['thigh.R']; v=(t.tail-t.head).normalized(); print('P',tag,'panel dir',(d/np.linalg.norm(d)).round(2),'thigh dir',[round(x,2) for x in samurai.rig_of(c).matrix_world.to_3x3()@v])
import numpy as np
slope('rest'); samurai.animate(c,'S05')
for f in (1,24):
    s.frame_set(f); slope(f); p=samurai.pose_at('A','S05',f,'CLASH',cam); D=samurai.solve(p); rel=lambda X:(X['pelvis'].inverted()@X['thigh.R']).to_3x3(); q=(rel(D)@rel(D0).inverted()).to_quaternion(); print('P q',[round(x,3) for x in q],'thigh D angle',round(math.degrees(q.angle),1),'fcurves',bool(o.animation_data),[round(x,2) for x in o.rotation_quaternion])
