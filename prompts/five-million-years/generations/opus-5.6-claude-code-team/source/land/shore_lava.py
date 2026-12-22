"""Lets the main streams on the camera's side run on down the real slope into the sea (map time 3.0 .. 6.0 s).
   Works on the packed lava layer only: lava<tag>.bin -> lava<tag>s.bin, then meta.json points to it."""
import json, os, numpy as np, landpack as P
from scipy import ndimage as ndi
D="maps/"; M=json.load(open(D+"meta.json")); ml, mh = M["layers"]["lava"], M["layers"]["height"]; tag=M["tag"]
Lr=P.Reader(D+"lava"+tag+".bin"); Hr=P.Reader(D+mh["file"]); TL=np.array(ml["times"]); TH=np.array(mh["times"])
lava=lambda k: Lr[k].astype(np.float32)/255
def height(k): u=Hr[k].astype(np.float32)/32767; return 1600*u*np.abs(u)
n=2048; a=-4096+(np.arange(n)+.5)*4; X,Y=np.meshgrid(a,a); R=np.hypot(X,Y); az=np.degrees(np.arctan2(Y,X))%360; side=(az>158)&(az<318)
kt=lambda T,t:int(np.argmin(np.abs(T-t)))
# toes of the streams, looked for at several moments
toes=[]
for t in (3.1,3.5,3.9,4.3,4.7,5.1,5.5):
    k=kt(TL,t); L=lava(k); H=height(kt(TH,t)); lab,m=ndi.label((L>.38)&side&(H>4),np.ones((3,3)))
    if not m: continue
    sz=ndi.sum(np.ones_like(L),lab,np.arange(1,m+1))
    for q in np.flatnonzero(sz>60):
        c=np.flatnonzero(lab.ravel()==q+1); z=H.ravel()[c]; i=c[np.argmin(z)]; toes.append((float(z.min()),t,int(i),float(sz[q]),float(az.ravel()[i])))
print(len(toes),"stream ends found; height above the sea:",[(round(z),t,round(w)) for z,t,_,_,w in toes])
REF=ndi.gaussian_filter(height(kt(TH,5.6)),2.0)                              # the slope they run down
def trace(i,turn=0.,at=None):
    j,q=divmod(i,n); p=[(q*1.,j*1.)]; gy,gx=np.gradient(REF,4.); v=np.array([X.ravel()[i],Y.ravel()[i]]); d=v/np.linalg.norm(v)
    if at is not None: p=[tuple(at[0])]; c,s_=np.cos(turn),np.sin(turn); d=np.array([c*at[1][0]-s_*at[1][1],s_*at[1][0]+c*at[1][1]])
    for _ in range(420):
        x,y=p[-1]; c=[[y],[x]]; g=-np.array([ndi.map_coordinates(gx,c,order=1)[0],ndi.map_coordinates(gy,c,order=1)[0]]); g/=np.linalg.norm(g)+1e-6
        d=.78*d+.22*g; d/=np.linalg.norm(d); p.append((x+d[0]*.75,y+d[1]*.75))                 # 3 m steps, heavy fluid: turns slowly
        if ndi.map_coordinates(REF,[[p[-1][1]],[p[-1][0]]],order=1)[0]<-1.2: break
    return np.array(p)
SUM=np.zeros((n,n),np.float32)
for t in np.arange(3.0,5.71,.1): SUM+=lava(kt(TL,t))**2
SUM=ndi.gaussian_filter(np.log(SUM+.02),5.0)                                   # where the lava ran most of the time
def upward(p0):                                                                # from the stream's end back up its own channel to the crater
    gy,gx=np.gradient(SUM,4.); p=[tuple(p0)]; d=None
    for _ in range(600):
        x,y=p[-1]; v=np.array([(x+.5)*4-4096,(y+.5)*4-4096]); rr=np.linalg.norm(v)
        if rr<300: break
        c=[[y],[x]]; g=np.array([ndi.map_coordinates(gx,c,order=1)[0],ndi.map_coordinates(gy,c,order=1)[0]]); u=-v/rr+np.clip(g*55,-1.1,1.1); u/=np.linalg.norm(u)
        d=u if d is None else .85*d+.15*u; d/=np.linalg.norm(d); p.append((x+d[0]*.75,y+d[1]*.75))
    return np.array(p[:0:-1]).reshape(-1,2)
paths=[]; cand=[]; HT={t:height(kt(TH,t)) for t in np.arange(3.1,6.01,.1).round(2)}
FV=680.
def arrive(p,t0):                                                              # first moment its front (560 m per film second) meets the waterline of that moment
    for t in HT:
        if t<t0: continue
        q=p[:max(1,min(len(p),int((t-t0)*FV/3)))]
        if ndi.map_coordinates(HT[t],[q[:,1],q[:,0]],order=1).min()<1.5: return t
    return 9.
for z,t,i,sz,w in toes:
    if z<420 and 188<w<310: p=trace(i); cand.append((arrive(p,t)-.0002*min(sz,1500),t,z,w,p))
for c in sorted(cand,key=lambda c:c[0]):
    if c[0]>5.45: break
    e=c[4][-1]; b=c[4][0]
    if all(np.hypot(e[0]-q["p"][-1,0],e[1]-q["p"][-1,1])*4>95 for q in paths): paths.append(dict(p=c[4],t=c[1],az=c[3],z=c[2],arr=c[0]))
    if len(paths)==6: break
print("arrivals",[(round(float(c[0]),2),c[1],round(c[3])) for c in sorted(cand,key=lambda c:c[0])][:24])
print(len(paths),"streams reach the sea:",[(round(q["az"]),"from",round(q["z"]),"m, length",len(q["p"])*3) for q in paths])
rng=np.random.default_rng(4)
for q in paths:
    q["p0"]=q["p"][0]; up=upward(q["p"][0]); q["U"]=len(up)*3.; q["p"]=np.vstack([up,q["p"]]); print("channel up to the crater:",round(q["az"]),int(q["U"]),"m")
    p=q["p"]; m=len(p); q["end"]=rng.uniform(5.5,6.1); x0,x1=int(p[:,0].min())-14,int(p[:,0].max())+15; y0,y1=int(p[:,1].min())-14,int(p[:,1].max())+15; q["b"]=np.s_[y0:y1,x0:x1]
    gy,gx=np.mgrid[y0:y1,x0:x1]; d2=(gx[...,None]-p[:,0])**2+(gy[...,None]-p[:,1])**2; q["i"]=d2.argmin(-1); q["d"]=np.sqrt(d2.min(-1))*4
    w=11+5*np.interp(np.arange(m),np.linspace(0,m,9),rng.uniform(-1,1,9))+6*np.linspace(0,1,m); q["w"]=w[q["i"]]; q["glow"]=0.; q["front"]=0.;
f="lava"+tag+"s.bin"; W=P.Writer(D+f+".new",np.uint8,n,n); tp=0.; reach=[]
for k in range(len(Lr)):
    raw=Lr[k]; t=TL[k]; dt=t-tp; tp=t
    if t<2.6 or t>7.6: W.add(raw); continue
    L=raw.astype(np.float32)/255; H=height(kt(TH,t)); low=1e9
    for q in paths:
        x,y=q["p0"]; j,i=int(y),int(x); src=float(L[max(j-9,0):j+10,max(i-9,0):i+10].max()); q["on"]=q.get("on",False) or (t>=q["t"]-.05 and src>.3); on=q["on"] and t<q["end"]
        q["glow"]+=((min(1.,.62+.38*src) if on else 0.)-q["glow"])*(1-np.exp(-dt/(.16 if on else .42)))
        if on: q["front"]+=dt*FV                                                              # metres per film second
        if q["glow"]<.02: continue
        s=q["i"]*3.-q["U"]; e=np.clip((q["front"]-s)/60,0,1)*np.clip((s+q["U"])/220,0,1)*np.clip(1.25-q["d"]/q["w"],0,1)**.7*(1-.28*np.maximum(s,0)/(len(q["p"])*3-q["U"])); e*=np.clip((H[q["b"]]+3)/3,0,1)
        g=e*q["glow"]*.92; L[q["b"]]=np.maximum(L[q["b"]],g.astype(np.float32)); m=(g>.35)
        if m.any(): low=min(low,float(H[q["b"]][m].min())); q["seen"]=q.get("seen",[])+([t] if H[q["b"]][m].min()<2 else [])
    W.add((np.clip(L,0,1)*255+.5).astype(np.uint8))
W.close(); assert W.n==len(TL)
for q_ in range(240):                                                          # swap in one step, so that no render ever meets half a file
    try: os.replace(D+f+".new",D+f); break
    except PermissionError: import time; time.sleep(.5)
for q in paths: print("azimuth",round(q["az"]),"in the sea from",(min(q["seen"]),max(q["seen"])) if q.get("seen") else None)
ml["file"]=f; json.dump(M,open(D+"meta.tmp","w")); os.replace(D+"meta.tmp",D+"meta.json"); print("live:",f,os.path.getsize(D+f)//1000,"kB")

# where and when each stream enters the sea, in film time, for the steam:  {streams: [[t, x, y, glow 0..1], ...]}
import api
out=[]
for q in paths:
    row=[]
    for t in np.arange(3.0,7.01,.05):
        L=api.grid("lava",t); H=api.grid("height",t); p=q["p"][int(q["U"]/3):]; zz=ndi.map_coordinates(H,[p[:,1],p[:,0]],order=1); w=np.flatnonzero(zz<1.5)
        i=int(w[0]) if w.size else len(p)-1; k=p[max(0,i-14):i+1]; g=float(ndi.map_coordinates(L,[k[:,1],k[:,0]],order=1).max())
        if g>.12: row.append([round(float(t),2),round(float((p[i,0]+.5)*4-4096),1),round(float((p[i,1]+.5)*4-4096),1),round(g,2)])
    out.append(row); print("enters the sea, film time",row[0][:3],"to",row[-1][:3]) if row else None
json.dump({"streams":out},open(D+"lava_sea.json","w"))
