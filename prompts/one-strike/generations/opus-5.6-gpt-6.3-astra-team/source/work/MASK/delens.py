import bpy,os,sys,bmesh,time,json,numpy as np
SAVE='save' in sys.argv; SRC='render/scenes/S02.blend'
bpy.ops.wm.open_mainfile(filepath=SRC); s=bpy.context.scene; f0=s.frame_current; ren0=(s.render.resolution_x,s.render.resolution_y)
shell=next(o for o in s.objects if o.name.startswith('MASK_A_shell'))
def snap(f):
    s.frame_set(int(f//1),subframe=f%1); dg=bpy.context.evaluated_depsgraph_get(); ce=s.camera.evaluated_get(dg); cd=ce.data; M=np.array(ce.matrix_world.inverted()); out={}
    e=shell.evaluated_get(dg); n=len(e.data.vertices); co=np.empty(n*3,'f'); e.data.vertices.foreach_get('co',co); W=M@np.array(e.matrix_world); zz=-(co.reshape(-1,3)[::50]@W[:3,:3].T+W[:3,3])[:,2]
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name.startswith('RAIN_') and i.parent.name.split('_')[1].split('.')[0] in('near','mid','far'):
            t=i.matrix_world; out.setdefault(i.parent.name,[]).append((i.persistent_id[0],*t.translation,max(t.to_scale())))
    F=cd.dof.focus_distance
    if cd.dof.focus_object: F=-(M@np.array([*cd.dof.focus_object.evaluated_get(dg).matrix_world.translation,1]))[2]
    return {k:np.array(v) for k,v in out.items()},M,cd.lens/cd.sensor_width,cd.lens/1000,cd.dof.aperture_fstop,F,cd.sensor_width/1000,(float(zz.min()),float(zz.max())),(cd.shift_x,cd.shift_y)
def near(sn,name):
    P,M,L,f,N,F,sw,z,sh=sn; a=P.get(name)
    if a is None: return []
    q=a[:,1:4]@M[:3,:3].T+M[:3,3]; d=-q[:,2]; far=(z[0]+z[1])/2; d_=np.maximum(d,1e-3); coc=(f/N)*f/max(F-f,1e-3)*abs(d_-F)/d_/sw/2 if s.camera.data.dof.use_dof else 0
    m=coc+.03+.012/d_*L; x=q[:,0]/d_*L-sh[0]; y=q[:,1]/d_*L-sh[1]; h=.5*ren0[1]/ren0[0]
    k=(d>0)&(d<far)&(abs(x)<.5+m)&(abs(y)<h+m); return [(int(a[i,0]),round(float(d[i]),3),round(float(x[i]),2),round(float(y[i]),2),round(float(np.broadcast_to(coc,d.shape)[i]),2)) for i in np.nonzero(k)[0]]
FR=(16,17,18,29,30,31,67,68,69); SUB=(-.25,-.12,0,.12,.25); kill={}
print('DL file',time.strftime('%H:%M',time.localtime(os.path.getmtime(SRC))),'frame',f0,'shutter',s.render.motion_blur_shutter)
base={}; names=None
for f in FR:
    for u in SUB:
        sn=snap(f+u); names=list(sn[0])
        if u==0: base[f]=sn[0]; print('DL f',f,{k:len(v) for k,v in sn[0].items()},'focus',round(sn[5],3),'f/',sn[4],'mask depth',[round(q,3) for q in sn[7]])
        for n in names:
            r=near(sn,n)
            for t in r: kill.setdefault(n,{}).setdefault(t[0],[]).append((f+u,)+t[1:])
for n,k in kill.items():
    print('DL near',n,len(k))
    for i,h in list(k.items())[:40]: print('DL   ',i,h[0],h[-1],len(h))
for f in (17,30,68):
    sn=snap(f); P,M,L=sn[:3]
    for n,k in kill.items():
        for r in P[n]:
            if int(r[0]) in k: q=M[:3,:3]@r[1:4]+M[:3,3]; print('DL deleted point in f',f,n,int(r[0]),'depth',round(float(-q[2]),2),'x',round(float(-q[0]/q[2]*L),2),'y',round(float(-q[1]/q[2]*L),2))
if SAVE:
    for n,k in kill.items():
        o=bpy.data.objects[n]; b=bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); c=len(b.verts); assert max(k)<c and min(k)>=0
        bmesh.ops.delete(b,geom=[b.verts[j] for j in k],context='VERTS'); b.to_mesh(o.data); b.free(); print('DL deleted',n,len(k),'of',c)
    left=0; bad=0; gone=0
    for f in FR:
        for u in SUB:
            sn=snap(f+u); left+=sum(len(near(sn,n)) for n in names)
            if u==0:
                for n in names:
                    A=base[f][n]; keep=A[~np.isin(A[:,0],list(kill.get(n,{})))]; B=sn[0].get(n,np.zeros((0,5))); same=len(keep)==len(B) and np.abs(keep[:,1:]-B[:,1:]).max(initial=0)<1e-6; bad+=not same
    print('DL left in front of the mask',left,'| layers whose other drops moved',bad)
    if left==0 and bad==0:
        s.frame_set(f0); tmp='render/scenes/S02_tmp.blend'; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(tmp),compress=True,copy=True); os.replace(tmp,SRC); print('DL SAVED',os.path.getsize(SRC)//2**20,'MB')
    else: print('DL NOT SAVED')
