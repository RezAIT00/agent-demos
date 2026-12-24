"""feet.py POSE.. : height of the real sandal soles over the stone (-30 mm), split in heel / ball / toe thirds"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, numpy as np
for P_ in args():
    for w in 'AB':
        reset(); c=S.load(w,P_); rig=S.rig_of(c); dg=bpy.context.evaluated_depsgraph_get()
        for s in 'RL':
            obs=[o for o in c.all_objects if o.type=='MESH' and o.get('part')=='LEGS' and not o.hide_render and (o.parent_bone in ('foot.'+s,'toe.'+s) or any(x in o.name.lower() for x in ('sandal','waraji','foot','tabi')) and ('.'+s in o.name))]
            a=np.concatenate([S._wm(o,dg)[0] for o in obs]); fw=(rig.matrix_world.to_3x3()@((rig.pose.bones['toe.'+s].tail-rig.pose.bones['toe.'+s].head))); fw.z=0; fw.normalize(); t=a[:,:2]@np.array(fw)[:2]; t=(t-t.min())/(t.max()-t.min()); print('FT',w,P_,s,'heel/mid/ball/toe lowest mm',[round(float(a[(t>=l)&(t<h),2].min()*1000),1) for l,h in ((0,.2),(.2,.5),(.5,.8),(.8,1.01))],'objs',[o.name for o in obs][:6])
