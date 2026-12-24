import sys,time; sys.path.insert(0,'core')
from common import *; import shot as SH, look, subprocess
reset(); S=SH.Shot('S01',{}); s=S.scene; S.env(); S.camera(); SH.settings(S,16,.4); SH.fmt(s,'exr'); SH.gpu_slot(); E=[];O=[]
s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=0,1,.6,1
def go(n):
    s.frame_set(100); s.render.filepath=P('work/LOOK',f'slab_{n}.exr'); t=time.time(); bpy.ops.render.render(write_still=True); print('TIME',n,round(time.time()-t,1),flush=True); E.append(s.render.filepath); O.append(P('stills/LOOK',f'slab_{n}.png'))
look.apply(s,'S01'); go('haze'); look.apply(s,'S01',haze=0); go('nohaze'); look.apply(s,'S01'); SH.slim(S,1.0,768,6.0); go('lod')
subprocess.run([SH.PY,P('post','grade.py'),'--shot','S01','--frames','100,100,100','--in',*E,'--out',*O])
