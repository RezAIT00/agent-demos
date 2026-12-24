"""motion check without rendering:  q.py scene -- --python work/SLEEVES/geomqa.py -- S09 [lo-hi] [k=v,..]
steps every frame, follows sample points of every object on screen (1920 px), saves work/SLEEVES/qa_<shot>.npz + report"""
import sys, os, time, json; sys.path[:0]=['core','work/SLEEVES']
import bpy, numpy as np, shot
from mathutils import Vector
a=[x for x in sys.argv[sys.argv.index('--')+1:]]; sid=a[0]; opt={}
for kv in (a[2].split(',') if len(a)>2 else []): k,_,v=kv.partition('='); opt[k]=json.loads(v) if v.replace('.','').isdigit() else v
if 'who' in opt:                          # light: one fighter + the real camera, nothing else
    import samurai, cam; shot.reset(); S=shot.Shot(sid,opt); w=opt['who']; ps={'S10':'AFTER','S02':'STANCE'}.get(sid,'CLASH'); c=samurai.load(w,ps); samurai.animate(c,sid); cam.apply(sid)
else:
    S=shot.build(sid,opt)
    if hasattr(S,'finish'): S.finish()
s=S.scene; lo,hi=map(int,a[1].split('-')) if len(a)>1 and '-' in a[1] else (1,S.n); s.render.use_simplify=False
def animated(o):
    return bool(o.animation_data or o.parent or any(m.type in('ARMATURE','MESH_CACHE','HOOK','NODES') for m in o.modifiers) or (getattr(o.data,'shape_keys',None)) or o.constraints)
obs=[o for o in s.objects if o.type in('MESH','CURVES','CURVE','EMPTY') and not o.hide_render]; rng=np.random.default_rng(1); samp={}
def ptn(o,dg):
    e=o.evaluated_get(dg); d=e.data
    if o.type=='MESH': return d.vertices,len(d.vertices),'co'
    if o.type=='CURVES': return d.points,len(d.points),'position'
    return None,0,''
s.frame_set(lo); dg=bpy.context.evaluated_depsgraph_get(); use=[]
for o in obs:
    if not animated(o): continue
    v,n,_=ptn(o,dg)
    if n>3: samp[o.name]=np.unique(rng.choice(n,min(n,48),replace=False)); use.append((o.name,n))
print('QA',sid,'objects followed',len(use),'of',len(obs)); F=list(range(lo,hi+1)); XY={k:np.full((len(F),len(samp[k]),3),np.nan,'f') for k in samp}; NV={k:[] for k in samp}; VIS={}; cam=[]; near=[]; t0=time.time(); al=[]
for i,f in enumerate(F):
    s.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); c=s.camera.evaluated_get(dg); Mi=np.array(c.matrix_world.inverted()); W2=c.data.lens/c.data.sensor_width*1920; cam.append(list(c.matrix_world.translation)+list(c.matrix_world.to_quaternion())+[c.data.lens,c.data.dof.focus_distance,c.data.dof.aperture_fstop])
    for l in s.objects:
        if l.type=='LIGHT': al.append((f,l.name,l.evaluated_get(dg).data.energy))
    for k in samp:
        o=bpy.data.objects[k]; h=o.evaluated_get(dg).hide_render; VIS.setdefault(k,[]).append(not h); v,n,at=ptn(o,dg); NV[k].append(n)
        if n!=NV[k][0] or n==0: continue
        M=np.array(o.evaluated_get(dg).matrix_world); p=np.array([getattr(v[int(j)],at)[:] for j in samp[k]]); p=p@M[:3,:3].T+M[:3,3]; q=p@Mi[:3,:3].T+Mi[:3,3]; z=-q[:,2]; zz=np.where(np.abs(z)<1e-3,1e-3,z); XY[k][i]=np.stack([960+q[:,0]/zz*W2,540-q[:,1]/zz*W2,z],-1)
    if i in(0,5): print('QA frame time',round((time.time()-t0)/(i+1),2),flush=True)
np.savez(os.path.join('work','SLEEVES',f'qa_{sid}_{opt.get("who","")}{lo}.npz'),F=F,cam=np.array(cam),**{'xy_'+k:v for k,v in XY.items()}); cam=np.array(cam)
# ---- report
ac=lambda x:np.linalg.norm(x[2:]-2*x[1:-1]+x[:-2],axis=-1)
for nm,x,un in (('camera position mm',cam[:,:3]*1000,1),('camera rotation mrad',cam[:,3:7]*2000,1),('focus mm',cam[:,8:9]*1000,1),('lens mm',cam[:,7:8],1)):
    d=ac(x); m=np.median(d); i=np.argsort(-d)[:3]; print('QA CAM',nm,'median accel',round(float(m),3),'worst',[(F[j+1],round(float(d[j]),2)) for j in i])
ev=[]
for k in samp:
    if len(set(VIS[k]))>1: print('QA VIS',k,'switches at',[F[j] for j in range(1,len(F)) if VIS[k][j]!=VIS[k][j-1]])
    if len(set(NV[k]))>1: print('QA COUNT',k,'vertex count changes at',[F[j] for j in range(1,len(F)) if NV[k][j]!=NV[k][j-1]][:12])
    x=XY[k]; on=(x[...,2]>.02)&(x[...,0]>-100)&(x[...,0]<2020)&(x[...,1]>-100)&(x[...,1]<1180); vis=np.array(VIS[k])[:,None]; on=on&vis
    nr=(x[...,2]>0)&(x[...,2]<.12)&(np.abs(x[...,0]-960)<1100)&(np.abs(x[...,1]-540)<700)&vis
    if nr.any(): j=np.nonzero(nr.any(1))[0]; print('QA LENS',k,'closer than 12 cm in frame at',F[j[0]],'-',F[j[-1]],'min cm',round(float(np.nanmin(np.where(nr,x[...,2],9)))*100,1))
    d=np.linalg.norm(x[2:,:,:2]-2*x[1:-1,:,:2]+x[:-2,:,:2],axis=-1); o3=on[2:]&on[1:-1]&on[:-2]; d=np.where(o3,d,np.nan)
    if not np.isfinite(d).any(): continue
    pf=np.array([np.nan if not np.isfinite(r).any() else np.nanmedian(np.sort(r[np.isfinite(r)])[-max(1,int(np.isfinite(r).sum()/3)):]) for r in d]); m=np.nanmedian(pf); 
    for j in np.nonzero(pf>max(4,5*m+2))[0]: ev.append((float(pf[j]),k,F[j+1],float(m)))
    q=np.nanpercentile(pf,75)
    if q>3: print('QA JITTER',k,'typical jerk px/frame^2',round(float(q),1))
by={}
for e,k,f,m in ev: by.setdefault(k,[]).append((f,round(e,1)))
for k,v in sorted(by.items(),key=lambda t:-max(x[1] for x in t[1]))[:45]: print('QA JUMP',k,'median',round(next(m for e,q,f,m in ev if q==k),1),'frames',v[:10])
E=np.array([x[2] for x in al]).reshape(len(F),-1); nm=[x[1] for x in al[:E.shape[1]]]
for j,n in enumerate(nm):
    e=E[:,j]; d=np.abs(np.diff(e))/max(1e-9,e.max())
    if d.max()>.25: print('QA LIGHT',n,'steps',[(F[i+1],round(float(e[i]),1),round(float(e[i+1]),1)) for i in np.argsort(-d)[:4] if d[i]>.25])
import ctypes,qmem
print('QA peak GB',qmem.peak(),'done',round(time.time()-t0),'s')
