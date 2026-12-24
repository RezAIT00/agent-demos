"""one scene, many lights:  multi.py SHOT FRAME TAG SCALE SPP '{"opts"}' '[{"name":..,over..},..]' [crop]"""
import sys, json, time, importlib, subprocess; sys.path.insert(0,'core'); sys.path.insert(0,'.')
from common import *; import shot as SH
a=args(); sid,fr,tag,sc,spp=a[0],[int(x) for x in a[1].split('+')],a[2],float(a[3]),int(a[4]); opt=json.loads(a[5]); var=json.loads(a[6])
T0=time.time(); S=SH.build(sid,opt); s=S.scene; SH.settings(S,spp,sc); SH.fmt(s,'exr'); import look; E=[];O=[];F=[]
for o in s.objects:
    if o.name.startswith(('COURT','BD_','BACKDROP')): o['nolod']=1
if sc<.6 and hasattr(SH,'slim'): SH.slim(S,1.0,round(1920*sc),6.0)
if hasattr(S,'finish'): S.finish()
if len(a)>7 and ',' in a[7]:
    x0,y0,x1,y1=map(float,a[7].split(',')); r=s.render; r.use_border=r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0
if hasattr(SH,'gpu_slot'): SH.gpu_slot()
for v in var:
    n=v.pop('name'); base=dict(getattr(S,'look_kw',{}) or {}); look.apply(s,sid,over={**base,**v})
    for f in fr:
        t=time.time(); s.frame_set(f); e=P('work/LOOK',f'{tag}_{sid}_{n}_{f:04d}.exr'); s.render.filepath=e; bpy.ops.render.render(write_still=True); print('TIME',sid,n,f,round(time.time()-t,1),flush=True)
        E.append(e); O.append(P('stills/LOOK',f'{tag}_{sid}_{n}_{f:04d}.png')); F.append(f)
subprocess.run([SH.PY,P('post','grade.py'),'--shot',sid,'--frames',','.join(map(str,F)),'--jobs','2','--in',*E,'--out',*O])
print('DONE',sid)
