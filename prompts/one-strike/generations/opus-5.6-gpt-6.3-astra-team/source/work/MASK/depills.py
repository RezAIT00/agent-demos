import bpy,os,sys,bmesh,numpy as np
SAVE='save' in sys.argv; SRC='render/scenes/S01.blend'; KILL=(1351,5193)
bpy.ops.wm.open_mainfile(filepath=SRC); s=bpy.context.scene; f0=s.frame_current; CARD=.9
def snap(f):
    s.frame_set(int(f//1),subframe=f%1); dg=bpy.context.evaluated_depsgraph_get(); ce=s.camera.evaluated_get(dg); M=np.array(ce.matrix_world.inverted()); cd=ce.data; out={}
    for i in dg.object_instances:
        if i.is_instance and i.parent and i.parent.name.startswith('RAIN_'):
            t=i.matrix_world; out.setdefault(i.parent.name,[]).append((i.persistent_id[0],*t.translation,*t.to_scale()))
    return {k:np.array(v) for k,v in out.items()},M,1920*cd.lens/cd.sensor_width
def scr(a,M,K):
    q=a[:,1:4]@M[:3,:3].T+M[:3,3]; d=-q[:,2]; e=np.maximum(d,1e-3); r=a[:,4:].max(1)/e*K
    return d,960+q[:,0]/e*K,540-q[:,1]/e*K,r
def front(f,tell=None):      # rain between the lens and the plate card, by the shutter's sub-frames; box of the whole blurred streak
    B={}
    for u in (-.25,0,.25):
        P,M,K=snap(f+u)
        for n,a in [q for q in P.items() if q[0] in ('RAIN_mid','RAIN_far')]:
            d,x,y,r=scr(a,M,K)
            for j in np.nonzero((d>0)&(d<CARD+.02))[0]:
                b=B.setdefault((n,int(a[j,0])),[9e9,9e9,-9e9,-9e9,0,9e9]); b[0]=min(b[0],x[j]-r[j]); b[1]=min(b[1],y[j]-r[j]); b[2]=max(b[2],x[j]+r[j]); b[3]=max(b[3],y[j]+r[j]); b[4]=max(b[4],2*r[j]); b[5]=min(b[5],d[j])
    return {k:b for k,b in B.items() if b[2]>0 and b[0]<1920 and b[3]>0 and b[1]<1080}
if 'scan' in sys.argv:
    vis=[]; exist={k:[] for k in KILL}
    for f in range(1,109):
        F=front(f) if f>=78 else {}
        vis+=[(f,k[1]) for k in F if k[0]=='RAIN_mid' and k[1] in KILL]
        P,M,K=snap(f); a=P.get('RAIN_mid')
        if a is None: continue
        d,x,y,r=scr(a,M,K)
        for k in KILL:
            for j in np.nonzero(a[:,0]==k)[0]: exist[k].append((f,round(float(d[j]),2),int(x[j]),int(y[j])))
    print('DP in picture',vis); [print('DP exists',k,v) for k,v in exist.items()]; sys.exit()
FR=range(84,97); base={f:snap(f)[0] for f in FR}
for f in FR: print('DP before',f,[(k[0][5:],k[1],'box',[int(v) for v in b[:4]],'w',int(b[4]),'d',round(float(b[5]),2)) for k,b in front(f).items()])
o=bpy.data.objects['RAIN_mid']; print('DP rest coords',{k:[round(v,6) for v in o.data.vertices[k].co] for k in KILL})
b=bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); c=len(b.verts); bmesh.ops.delete(b,geom=[b.verts[j] for j in KILL],context='VERTS'); b.to_mesh(o.data); b.free(); print('DP deleted 2 of',c,'left',len(o.data.vertices))
bad=[]; wide=[]
for f in FR:
    P=snap(f)[0]
    for n in base[f]:
        A=base[f][n]; A=A[~np.isin(A[:,0],KILL)] if n=='RAIN_mid' else A; B=P.get(n,np.zeros((0,7)))
        if len(A)!=len(B) or np.abs(A[:,1:]-B[:,1:]).max(initial=0)>1e-6: bad.append((f,n,len(A),len(B)))
    F=front(f); wide+=[int(b[4]) for b in F.values()]; print('DP after',f,[(k[0][5:],k[1],'box',[int(v) for v in b[:4]],'w',int(b[4]),'d',round(float(b[5]),2)) for k,b in F.items()])
print('DP other drops moved',bad,'widest left in front of the plate',max(wide,default=0),'px')
if SAVE and not bad and max(wide,default=0)<20:
    s.frame_set(f0); tmp='render/scenes/S01_tmp.blend'; bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(tmp),compress=True,copy=True); os.replace(tmp,SRC); print('DP SAVED',os.path.getsize(SRC)//2**20,'MB')
