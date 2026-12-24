"""Fast preview without Blender: path traces water + blade meshes against the baked panorama (warp). Same camera maths as shots/S06.py (cam_at).
python pv.py out.png seq '{"yaw":-50,...}|{...}' frames width spp"""
import sys,json,math,os,numpy as np,warp as wp; sys.path.insert(0,'work/SPLIT')
import timing as tm; from rig import *
from PIL import Image
wp.config.quiet=True; wp.init(); D="cuda:0"
def exr(p):
    import OpenEXR; f=OpenEXR.File(p); c=f.channels(); k=[x for x in("RGB","RGBA","Combined.RGB","Combined.RGBA") if x in c]
    a=c[k[0]].pixels[...,:3] if k else np.stack([c[x].pixels for x in "RGB"],-1); return a.astype(np.float32)
@wp.func
def env(a:wp.array2d(dtype=wp.vec3),d:wp.vec3):
    u=0.5+wp.atan2(d[0],d[1])/6.2831853; v=0.5-wp.asin(wp.clamp(d[2],-1.0,1.0))/3.14159265; h=a.shape[0]; w=a.shape[1]
    return a[wp.clamp(int(v*float(h)),0,h-1),wp.clamp(int(u*float(w)),0,w-1)]
@wp.kernel
def trace(wm:wp.uint64,bm:wp.uint64,wn:wp.array(dtype=wp.vec3),pan:wp.array2d(dtype=wp.vec3),pant:wp.array2d(dtype=wp.vec3),pit:float,plate:wp.array2d(dtype=wp.vec3),lc:wp.array(dtype=wp.vec3),lx:wp.array(dtype=wp.vec3),ly:wp.array(dtype=wp.vec3),le:wp.array(dtype=wp.vec3),nl:int,
          c:wp.vec3,rx:wp.vec3,ry:wp.vec3,rz:wp.vec3,R:wp.mat33,O:wp.vec3,W:int,H:int,tanh:float,foc:float,ap:float,spp:int,pg:float,hz:float,img:wp.array2d(dtype=wp.vec3)):
    j,i=wp.tid(); s=wp.rand_init(7,j*W+i); tot=wp.vec3(0.0,0.0,0.0); Rt=wp.transpose(R); wi=wp.mesh_get(wm).indices
    for k in range(spp):
        px=((float(i)+wp.randf(s))/float(W)*2.0-1.0)*tanh; py=(1.0-(float(j)+wp.randf(s))/float(H)*2.0)*tanh*float(H)/float(W)
        r=ap*wp.sqrt(wp.randf(s)); a=6.2831853*wp.randf(s); lo=rx*(r*wp.cos(a))+ry*(r*wp.sin(a)); o=c+lo; d=wp.normalize((rx*px+ry*py+rz)*foc-lo)
        o=Rt*(o-O); d=Rt*d; T=wp.vec3(1.0,1.0,1.0); L=wp.vec3(0.0,0.0,0.0); first=int(1); tr=int(0)
        for b in range(16):
            q=wp.mesh_query_ray(wm,o,d,2000.0); g=wp.mesh_query_ray(bm,o,d,2000.0); tb=float(1e9)
            if g.result: tb=g.t
            if q.result and q.t<tb:
                i0=wi[q.face*3]; i1=wi[q.face*3+1]; i2=wi[q.face*3+2]
                n=wp.normalize(wn[i0]*q.u+wn[i1]*q.v+wn[i2]*(1.0-q.u-q.v)); gn=q.normal
                if wp.dot(n,gn)<0.0: n=-n
                ci=wp.dot(d,n); eta=1.0/1.333
                if wp.dot(d,gn)>0.0: n=-n; eta=1.333
                ci=wp.clamp(-wp.dot(d,n),0.001,1.0); s2=eta*eta*(1.0-ci*ci); F=1.0; ct=0.0
                if s2<1.0:
                    ct=wp.sqrt(1.0-s2); r1=(eta*ci-ct)/(eta*ci+ct); r2=(ci-eta*ct)/(ci+eta*ct); F=0.5*(r1*r1+r2*r2)
                p=o+d*q.t
                if wp.randf(s)<F:
                    d=wp.normalize(d+n*(2.0*ci)); tr=0
                else:
                    d=wp.normalize(d*eta+n*(eta*ci-ct)); tr=1
                o=p+d*0.004; first=0
            elif g.result:
                p=o+d*g.t; n=g.normal
                if wp.dot(d,n)>0.0: n=-n
                dd=-p[0]; hl=hz+1.3*wp.sin(p[1]*0.55)+0.7*wp.sin(p[1]*1.37+1.0); m=wp.smoothstep(hl+0.5,hl-0.5,dd); ro=0.05+0.16*m; al=0.42+0.16*m
                d=wp.normalize(d-n*(2.0*wp.dot(d,n))+wp.vec3(wp.randn(s),wp.randn(s),wp.randn(s))*ro); 
                if wp.dot(d,n)<0.0: d=d-n*(2.0*wp.dot(d,n))
                T=T*al; o=p+n*0.004; first=0; tr=0
            else:
                w=R*d
                if first==1: L+=env(plate,w)
                else:
                    e=env(pan,w)*pg
                    if tr==1: e=env(pant,wp.vec3(w[0],w[1]*wp.cos(pit)-w[2]*wp.sin(pit),w[1]*wp.sin(pit)+w[2]*wp.cos(pit)))
                    wo=R*o+O
                    for l in range(nl):
                        nn=wp.cross(lx[l],ly[l]); den=wp.dot(w,nn)
                        if wp.abs(den)>1e-9:
                            t=wp.dot(lc[l]-wo,nn)/den
                            if t>0.0:
                                hp=wo+w*t-lc[l]; ux=wp.dot(hp,lx[l])/wp.dot(lx[l],lx[l]); uy=wp.dot(hp,ly[l])/wp.dot(ly[l],ly[l])
                                if wp.abs(ux)<1.0 and wp.abs(uy)<1.0: e+=le[l]*(wp.smoothstep(1.0,0.3,wp.abs(ux))*wp.smoothstep(1.0,0.3,wp.abs(uy)))
                    L+=wp.cw_mul(T,e)
                break
        tot+=wp.vec3(wp.min(L[0],25.0),wp.min(L[1],25.0),wp.min(L[2],25.0))
    img[j,i]=tot/float(spp)
_m={}
def arr2(a): return wp.array(a,dtype=wp.vec3,device=D)
def wmesh(v,f): return wp.Mesh(wp.array(v,dtype=wp.vec3,device=D),wp.array(f.ravel().astype(np.int32),dtype=int,device=D))
def tone(x):   # rough AgX-like shoulder
    x=np.maximum(x,0); y=x/(x+.6)*1.25; g=y.mean(-1,keepdims=True); return np.clip(np.clip(y,0,1)**(1/1.9),0,1)
def plate_grade(a,c):
    if not c.get("pg",0): return a
    lu=a.mean(-1,keepdims=True); wm=np.clip((a[...,:1]/(a[...,2:3]+1e-4)-1.3)/1.2,0,1); return (a*(lu/(lu+.12))**1.0*(wm*np.array([1.5,1.05,.6])+(1-wm)*np.array([.42,.55,.76]))*c.get("plate",1)).astype(np.float32)
def main():
    out,seq,cfgs,frames,W,spp=sys.argv[1:7]; W=int(W); H=W*9//16; cfgs=[json.loads(x) for x in cfgs.split("|")]; frames=[int(x) for x in frames.split(",")]
    pan=arr2(exr('work/SPLIT/pano_s.exr')); pant=arr2(exr('work/SPLIT/pano_t.exr')*cfgs[0].get('tg',1.)); pl=arr2(plate_grade(exr('work/SPLIT/plate_blur.exr'),cfgs[0])); meta=json.load(open(seq+"/blade.json")); V,F=blade_mesh(meta)[:2]; F=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); bm=wmesh(V.astype(np.float32),F)
    g0=cfgs[0].get('ground',.5); q=exr('work/SPLIT/pano_s.exr'); el=np.linspace(1,-1,len(q))[:,None,None]; w=np.clip(-el/.12,0,1)*(1-g0); lq=q.mean(-1,keepdims=True); pan=arr2(((q*(1-w*.8)+lq*w*.8)*(1-w)).astype(np.float32)); rows=[]; BV,BF=beads(meta)
    for cfg in cfgs:
        o=lambda k,d:cfg.get(k,d); R=frame_R(o); row=[]
        for f in frames:
            z=np.load(f"{seq}/f{f:04d}.npz"); sh=R.T@(water_pos(f,R)-edge_pos(f,o,R)); v=np.concatenate([z["v"]+sh,BV]).astype(np.float32); fc=np.concatenate([z["f"],BF+len(z["v"])]); fn=np.cross(v[fc[:,1]]-v[fc[:,0]],v[fc[:,2]]-v[fc[:,0]]); vn=np.stack([np.bincount(fc.ravel(),np.repeat(fn[:,c],3),len(v)) for c in range(3)],-1); vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-20
            wm=wmesh(v,fc); vn=arr2(vn.astype(np.float32)); c,t,foc,lens,N=cam_at(f,o,R); rz=(t-c)/np.linalg.norm(t-c); rx=np.cross(rz,[0,0,1]); rx/=np.linalg.norm(rx); ry=np.cross(rx,rz)
            Ls=lights(o); lc,lx,ly,le=[],[],[],[]
            for nm,off,sx,sy,pw,col in Ls:
                off=np.array(off,float); z=off/np.linalg.norm(off); x=np.cross([0,0,1],z); x/=np.linalg.norm(x); y=np.cross(z,x); lc.append(off*1e3); lx.append(x*sx*500); ly.append(y*sy*500); le.append(np.array(col)*pw/(math.pi*sx*sy)*2)   # soft box gain ~2
            img=wp.zeros((H,W),dtype=wp.vec3,device=D); O=edge_pos(f,o,R); a2=lambda q:arr2(np.array(q,np.float32))
            wp.launch(trace,(H,W),[wm.id,bm.id,vn,pan,pant,math.radians(pitch(f,o)),pl,a2(lc),a2(lx),a2(ly),a2(le),len(Ls),wp.vec3(*c),wp.vec3(*rx),wp.vec3(*ry),wp.vec3(*rz),wp.mat33(*R.ravel().tolist()),wp.vec3(*O),W,H,18/lens,foc,lens/N/2,int(spp),o("pano",.9),o("ham",7.0),img],device=D)
            row.append((img.numpy()*o("expo",.8)).astype(np.float16))
        rows+=row
    import OpenEXR,subprocess,tempfile,cv2; T=tempfile.mkdtemp(); E=[f"{T}/{i}.exr" for i in range(len(rows))]; G=[e[:-3]+"png" for e in E]
    for e,a in zip(E,rows): OpenEXR.File({"compression":OpenEXR.ZIP_COMPRESSION,"type":OpenEXR.scanlineimage},{"RGB":a.astype(np.float32)}).write(e)
    n0=len(E); del rows; FR=frames*len(cfgs)
    for t in range(6):
        I=[i for i in range(n0) if not os.path.exists(G[i])]
        for k in range(0,len(I),18): J=I[k:k+18]; r=subprocess.run([sys.executable,"post/grade.py","--shot","S06","--frames",",".join(str(FR[i]) for i in J),"--jobs","1","--in",*[E[i] for i in J],"--out",*[G[i] for i in J]],capture_output=True,text=True); r.returncode and print(r.stderr[-200:])
    print("missing",sum(not os.path.exists(g) for g in G))
    if out.endswith('.mp4'): subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',f'{T}/%d.png','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',out]); return
    im=[cv2.imread(g) for g in G]; n=len(frames); c=int(cfgs[0].get("cols",n)); im+= [im[0]*0]*(-len(im)%c); cv2.imwrite(out,np.vstack([np.hstack(im[i:i+c]) for i in range(0,len(im),c)]))
main()
