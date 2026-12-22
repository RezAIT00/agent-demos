"""Stage 1 (venv python): trace scanned leaves -> work/TREES/data/leaves.npz-like json (outline, veins, base, axis, uv) + a check picture.
Units: 'leaf space' = blade base at (0,0), +Y to main tip, main lobe length = 1."""
import cv2, numpy as np, json, os, sys
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); A=os.path.join(R,"assets","other")
SETS=dict(L010=("LeafSet010","4K-JPG"),L027=("LeafSet027","2K-JPG"),L024=("LeafSet024","2K-JPG"))
W=1024
def trace(col,op,name):
    H0,W0=op.shape; k=W/W0; m=(cv2.resize(op,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)>128).astype(np.uint8); c=cv2.resize(col,(m.shape[1],m.shape[0]),interpolation=cv2.INTER_AREA)
    n,lab,st,_=cv2.connectedComponentsWithStats(m); out=[]
    ids=[i for i in range(1,n) if st[i,4]>4000]; ids.sort(key=lambda i:(round((st[i,1]+st[i,3]/2)/(m.shape[0]/4)),st[i,0]))
    for i in ids:
        q=(lab==i).astype(np.uint8); size=np.sqrt(st[i,4]); r=max(4,int(size*0.035)); se=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)); o=cv2.morphologyEx(q,cv2.MORPH_OPEN,se)
        d=q-o; nn,l2,s2,_=cv2.connectedComponentsWithStats(d); pet=None
        if nn>1:   # petiole = thin leftover reaching lowest
            cand=[a for a in range(1,nn) if s2[a,4]>size*0.3]
            if cand:
                a=max(cand,key=lambda a:s2[a,1]+s2[a,3]); bb=s2[a]
                if bb[3]>size*0.10: pet=(l2==a)
        if pet is not None:
            touch=cv2.dilate(o,np.ones((3,3),np.uint8)).astype(bool)&pet; ys,xs=np.nonzero(touch) if touch.any() else np.nonzero(pet); base=np.array([xs.mean(),ys.mean()]); blade=q.copy(); blade[pet]=0
        else: ys,xs=np.nonzero(q); y=ys.max(); base=np.array([xs[ys>y-3].mean(),y-1.]); blade=q
        n3,l3,s3,_=cv2.connectedComponentsWithStats(blade); blade=(l3==1+np.argmax(s3[1:,4])).astype(np.uint8)
        big=cv2.resize(blade,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC); ct=max(cv2.findContours(big,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0,:].astype(float)/4
        # radial maxima = lobe tips
        v=ct-base; rad=np.hypot(*v.T); ang=np.degrees(np.arctan2(-v[:,1],v[:,0])); N=len(ct); tips=[]
        for j in np.argsort(-rad):
            if rad[j]<rad.max()*0.42: break
            w=int(N*0.018)
            idx=np.arange(j-w,j+w+1)%N
            if rad[j]<rad[idx].max(): continue
            if all(abs((ang[j]-ang[t]+180)%360-180)>20 for t in tips): tips.append(j)
        out.append(dict(whole=q,set=name,base=base,ct=ct,tips=[ct[t] for t in tips],rad=rad.max(),blade=blade,c=c,pet=pet))
    return out,c,k
K=1024/859.
HAND={  # L010 leaves by hand: base, petiole end, centre tip, other tips (trace.jpg display pixels)
 0:((229,292),(178,393),(163,42),[(60,133),(316,50),(401,199),(78,298)]),1:((633,274),(640,385),(635,40),[(745,90),(773,214),(520,117),(489,222)]),
 2:((238,705),(242,840),(163,433),[(66,518),(315,472),(379,612),(85,658)]),3:((640,702),(609,830),(614,430),[(725,487),(773,637),(517,553),(546,675)])}
def hand(L):
    n=min(HAND,key=lambda n:np.hypot(*(np.array(HAND[n][0])*K-L["base"]))); b,e,t,o=HAND[n]; b,e,t=[np.array(a)*K for a in (b,e,t)]; q=L["whole"].copy(); d=(e-b)/np.linalg.norm(e-b)
    se=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,19)); op=cv2.morphologyEx(q,cv2.MORPH_OPEN,se); nn,l2,s2,ce=cv2.connectedComponentsWithStats(q-op)
    ys,xs=np.nonzero(q); al=(xs-b[0])*d[0]+(ys-b[1])*d[1]; ac=np.abs((xs-b[0])*-d[1]+(ys-b[1])*d[0]); kill=(al>3)&(ac<4+al*.35); q[ys[kill],xs[kill]]=0
    n3,l3,s3,_=cv2.connectedComponentsWithStats(q); q=(l3==1+np.argmax(s3[1:,4])).astype(np.uint8); big=cv2.resize(q,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
    L["ct"]=max(cv2.findContours(big,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=len)[:,0,:].astype(float)/4; L["base"]=b; near=lambda p:L["ct"][np.argmin(np.hypot(*(L["ct"]-np.array(p)*K).T))]
    L["mid"]=near(HAND[n][2]); L["tips"]=[L["mid"]]+[near(p) for p in o]; L["hand"]=n; L["blade"]=q; return L
def straight(L):
    out=[]
    for t in L["tips"]:
        u=np.linspace(0,1,14)[:,None]; p=L["base"]*(1-u)+t*u; m=L["mid"]-L["base"]; s=np.array([t-L["base"]])[0]; bow=np.array([-s[1],s[0]])*np.sign(s[0]*m[1]-s[1]*m[0])*-.012; out.append(p+bow*(u*(1-u)*4))
    return out
def veins(L,max_n):
    b=L["blade"]; c=L["c"]; g=c.astype(np.float32); f=g[...,2]*.7+g[...,1]+g[...,0]*.3; hp=f-cv2.GaussianBlur(f,(0,0),7); hp=cv2.GaussianBlur(hp,(0,0),.8)
    ys,xs=np.nonzero(b); x0,x1,y0,y1=xs.min()-1,xs.max()+2,ys.min()-1,ys.max()+2; x0=max(x0,0);y0=max(y0,0); s=np.std(hp[b>0]); cost=np.exp(-np.clip(hp/s,-2,3.)*.9)+.12; dt=cv2.distanceTransform(b,cv2.DIST_L2,3); cost+=3*np.exp(-dt/3.); cost[b==0]=40; C=cost[y0:y1,x0:x1]; h,w=C.shape; I=np.arange(h*w).reshape(h,w); rr=[];cc=[];vv=[]
    for dy,dx in ((0,1),(1,0),(1,1),(1,-1)):
        a=I[:h-dy,max(0,-dx):w-max(0,dx)]; e=I[dy:,max(0,dx):w+min(0,dx)]; rr.append(a.ravel());cc.append(e.ravel());vv.append((C.ravel()[a.ravel()]+C.ravel()[e.ravel()])*np.hypot(dy,dx)/2)
    G=coo_matrix((np.concatenate(vv),(np.concatenate(rr),np.concatenate(cc))),shape=(h*w,h*w)).tocsr(); B=L["base"]; s0=I[int(np.clip(round(B[1])-y0,0,h-1)),int(np.clip(round(B[0])-x0,0,w-1))]
    D,P=dijkstra(G,directed=False,indices=s0,return_predecessors=True); res=[]
    for t in L["tips"][:max_n]:
        j=I[int(np.clip(round(t[1])-y0,0,h-1)),int(np.clip(round(t[0])-x0,0,w-1))]; path=[]
        while j!=s0 and j>=0: path.append((j%w+x0,j//w+y0)); j=P[j]
        path.append(tuple(B)); p=np.array(path[::-1],float); u=np.linspace(0,len(p)-1,14); p=np.stack([np.interp(u,np.arange(len(p)),cv2.GaussianBlur(p[:,a].reshape(-1,1),(1,9),0).ravel()) for a in (0,1)],1); p[0]=B; res.append(p)
    return res
if __name__=="__main__":
    data=[]; pics=[]
    for key,(s,v) in SETS.items():
        col=cv2.imread(os.path.join(A,s,f"{s}_{v}_Color.jpg")); op=cv2.imread(os.path.join(A,s,f"{s}_{v}_Opacity.jpg"),0)
        Ls,c,k=trace(col,op,key); pic=c.copy(); H,Wd=c.shape[:2]
        for n,L in enumerate(Ls):
            if key=="L010": hand(L)
            B=L["base"]; T=L["tips"]
            if key=="L010": mid=L["mid"]
            elif key=="L024": T=[max(L["ct"],key=lambda p:np.hypot(*(p-B)))]; L["tips"]=T; mid=T[0]
            else:
                T=sorted(T,key=lambda t:-np.hypot(*(t-B)))[:5]; T.sort(key=lambda t:np.arctan2(-(t-B)[1],(t-B)[0])%(2*np.pi) if (t-B)[1]<0 or (t-B)[0]<0 else np.arctan2(-(t-B)[1],(t-B)[0])); L["tips"]=T
                up=B-np.argwhere(L["pet"]).mean(0)[::-1]; up/=np.linalg.norm(up); mid=max(T,key=lambda t:np.dot((t-B)/np.linalg.norm(t-B),up)*.6+np.linalg.norm(t-B)/L["rad"])
            L['mid']=mid; V=straight(L) if key!='L027' else veins(L,5); ax=mid-B; ln=np.linalg.norm(ax); ax/=ln; side=np.array([-ax[1],ax[0]])   # image y down -> this is +X right when tip is up
            f=lambda p:np.stack([((p-B)@side)/ln,((p-B)@ax)/ln],-1)
            ct=cv2.approxPolyDP(L["ct"].astype(np.float32).reshape(-1,1,2),ln*0.0022,True)[:,0,:]; lo=cv2.approxPolyDP(L["ct"].astype(np.float32).reshape(-1,1,2),ln*0.011,True)[:,0,:]
            data.append(dict(id=f"{key}_{n}",set=key,ln_px=ln/k,base_uv=[B[0]/Wd,1-B[1]/H],ax_uv=[ax[0]*ln/Wd,-ax[1]*ln/H],side_uv=[side[0]*ln/Wd,-side[1]*ln/H],hi=f(ct).round(5).tolist(),lo=f(lo).round(5).tolist(),veins=[f(p).round(5).tolist() for p in V]))
            print(data[-1]["id"],"len px",round(ln/k),"hi",len(ct),"lo",len(lo),"width",round(float(np.ptp(f(L["ct"])[:,0])),2),"tips",len(T))
            cv2.polylines(pic,[np.round(L["ct"]).astype(np.int32)],True,(255,0,255),1)
            for p in V: cv2.polylines(pic,[np.round(p).astype(np.int32)],False,(255,80,0),1,cv2.LINE_AA)
            cv2.line(pic,tuple(int(a) for a in B),tuple(int(a) for a in mid),(0,0,255),1); cv2.putText(pic,data[-1]["id"],(int(B[0])+8,int(B[1])+14),0,.45,(255,255,255),1)
        pics.append(cv2.resize(pic,(1024,1024*H//Wd)))
    json.dump(data,open(os.path.join(R,"work","TREES","data","leaves.json"),"w")); cv2.imwrite(os.path.join(R,"work","TREES","data","trace.jpg"),np.hstack([p for p in pics]))
