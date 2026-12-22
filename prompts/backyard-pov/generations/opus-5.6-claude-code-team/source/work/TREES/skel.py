"""Grows a tree (venv python, numpy/scipy). python skel.py hero|birch  -> work/TREES/data/<name>.npz
Space colonisation inside a lumpy crown envelope from hand-seeded trunk + limbs, pipe-model radii, then botanically placed shoots, leaves, buds, dead twigs.
wood nodes: pos, parent, rad, limb id, w1..w3 sway weights + phases.  leaves: pos, yaw, tilt, normal, size, proto, tint, age, ..."""
import numpy as np, sys, os, math, json
from scipy.spatial import cKDTree
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0,os.path.join(R,"core")); import layout as L, ground
nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
UP=np.array([0,0,1.])
SUNV=np.array([-math.sin(math.radians(L.SUN["azimuth_deg_left_of_Y"]))*math.cos(math.radians(L.SUN["elevation_deg"])),math.cos(math.radians(L.SUN["azimuth_deg_left_of_Y"]))*math.cos(math.radians(L.SUN["elevation_deg"])),math.sin(math.radians(L.SUN["elevation_deg"]))])
CAM=np.array([r[:3] for r in json.load(open(os.path.join(R,"core","camera.json")))["data"]])
def catmull(P,step):
    P=np.asarray(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        a,b,c,d=Q[i-1:i+3]; n=max(2,int(np.linalg.norm(c-b)/step)); u=np.linspace(0,1,n,endpoint=False)[:,None]
        o.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u**2+(-a+3*b-3*c+d)*u**3))
    return np.vstack([np.vstack(o),P[-1:]])
def noise3(p,seed,f):   # cheap smooth noise, sum of random plane waves, about -1..1
    r=np.random.default_rng(seed); k=r.normal(size=(24,3)); k=nrm(k)*r.uniform(.6,1.4,(24,1))*f; ph=r.uniform(0,6.28,24); return np.sin(p@k.T*6.28+ph).sum(1)/4.9
class Tree:
    def __init__(s): s.pos=[]; s.par=[]; s.tag=[]
    def add(s,p,par,tag): s.pos.append(np.asarray(p,float)); s.par.append(par); s.tag.append(tag); return len(s.pos)-1
    def chain(s,P,par,tag,step=.08):
        Q=catmull(P,step)[1:]; ids=[]
        for q in Q: par=s.add(q,par,tag); ids.append(par)
        return ids
def grow(T,A,di,dk,step,tropism,inertia,iters,maxkids=3,seed=0,block=()):
    rng=np.random.default_rng(seed); A=A.copy(); kids=np.zeros(200000,int)
    for i,p in enumerate(T.par):
        if p>=0: kids[p]+=1
    kids[list(block)]=99; d0=cKDTree(np.array(T.pos)).query(A)[0]; A=A[d0>dk*.6]
    for it in range(iters):
        P=np.array(T.pos); t=cKDTree(P); d,j=t.query(A,distance_upper_bound=di); ok=np.isfinite(d)
        if not ok.any(): break
        acc=np.zeros_like(P); np.add.at(acc,j[ok],nrm(A[ok]-P[j[ok]])); act=np.unique(j[ok]); act=act[kids[act]<maxkids]
        if len(act)==0: break
        par=np.array(T.par); prev=np.where((par[act]>=0)[:,None],P[act]-P[np.maximum(par[act],0)],UP); lone=kids[act]==0
        v=nrm(acc[act]); v=nrm(v+nrm(prev)*np.where(lone,inertia,.15)[:,None]+tropism+rng.normal(0,.17,(len(act),3))); Q=P[act]+v*step
        dd,_=t.query(Q); good=dd>step*.55; new=0
        for a,q in zip(act[good],Q[good]): T.add(q,int(a),T.tag[a]); kids[a]+=1; new+=1
        kids[act[~good]]=maxkids
        if new==0: break
        dn,_=cKDTree(Q[good]).query(A); A=A[dn>dk]
    print("  grown",len(T.pos),"nodes after",it+1,"steps, points left",len(A))
def finish(T,n_exp,tip_r,base_r,smooth=2):
    """order children after parents, smooth, radii by pipe model with the exponent solved so that the trunk base has base_r"""
    P=np.array(T.pos); par=np.array(T.par); N=len(P); tag=np.array(T.tag)
    for _ in range(smooth):
        kid=np.zeros((N,3)); c=np.zeros(N); np.add.at(kid,par[1:],P[1:]); np.add.at(c,par[1:],1); m=(c>0)&(par>=0)&(tag!=0); P2=P.copy(); P2[m]=P[m]*.5+.25*P[par[m]]+.25*kid[m]/c[m][:,None]; P=P2
    lo,hi=1.2,3.5
    for _ in range(40):
        e=(lo+hi)/2; a=np.zeros(N)
        for i in range(N-1,0,-1):
            if a[i]==0: a[i]=tip_r**e
            a[par[i]]+=a[i]+ (0.004*tip_r)**e*0
        r=a**(1/e)
        if r[0]>base_r: lo=e
        else: hi=e
    far=np.zeros(N); sg=np.zeros(N); sg[1:]=np.linalg.norm(P[1:]-P[par[1:]],axis=1)
    for i in range(N-1,0,-1): far[par[i]]=max(far[par[i]],far[i]+sg[i])
    r=np.maximum(r,np.where(tag==1,.0016+.0068*far,.0014+.0040*far)*min(1,base_r/.12)); r[tag==0]=np.minimum(r[tag==0],base_r*np.clip(1.06-.115*(P[tag==0][:,2]-P[0,2]),.12,1)); r[0]=base_r
    print("  pipe exponent",round(e,3),"base r",round(r[0],3)); return P,par,r,tag
def topo(par):
    N=len(par); kids=[[] for _ in range(N)]
    for i in range(1,N): kids[par[i]].append(i)
    return kids
def prune(D,prob,guard=()):
    """takes whole twigs off (up to their fork), so thin places are really thin and not full of bare sticks"""
    P,par,r,tag=D["P"],D["par"],D["r"],D["tag"]; kids=np.bincount(par[1:],minlength=len(P)); rng=np.random.default_rng(6); kill=np.zeros(len(P),bool); G_=np.zeros(len(P),bool); G_[D["tr"]]=True; G_[D["limbs"][0]]=True
    for g in guard:
        i=int(np.argmin(np.linalg.norm(P-np.array(g),axis=1)))
        while i>0: G_[i]=True; i=par[i]
    for rnd in range(2):
        for t in np.nonzero(kids==0)[0]:
            if kill[t] or rng.random()>prob[t]*(1 if rnd==0 else .6): continue
            i=t
            while i>0 and kids[i]<2 and not G_[i] and r[i]<.012: kill[i]=True; kids[i]=-1; j=par[i]; i=j; 
            if i>0: kids[i]-=1
    k=~kill; mp=np.cumsum(k)-1; pr=par[k]; D["par"]=np.where(pr>=0,mp[np.maximum(pr,0)],-1); D["P"],D["r"],D["tag"]=P[k],r[k],tag[k]; D["limbs"]=[[int(mp[i]) for i in l if k[i]] for l in D["limbs"]]; D["tr"]=[int(mp[i]) for i in D["tr"]]; c=np.bincount(D["par"][1:],minlength=int(k.sum())); D["term"]=c==0; print("  pruned",int(kill.sum()),"of",len(P),"nodes"); return D
def shellness(P,C,o): return np.sqrt((np.hypot(P[:,0]-C[0],P[:,1]-C[1])/o["R"])**2+((P[:,2]-C[2])/o["H"])**2)
def sway(P,par,r,tag,rng,lens,amps):
    """hierarchical weights. level by radius of the branch: limbs, branches, twigs. Each weight starts at 0 where its level starts, grows with path length, and is inherited unchanged by thinner levels."""
    N=len(P); seg=np.zeros(N); seg[1:]=np.linalg.norm(P[1:]-P[par[1:]],axis=1); d=np.zeros((N,3)); W=np.zeros((N,3)); PH=np.zeros((N,3)); lv=np.zeros(N,int); kids=topo(par)
    main=np.full(N,-1)
    for i in range(N):
        if kids[i]: main[i]=max(kids[i],key=lambda k:r[k])
    for i in range(1,N):
        p=par[i]; d[i]=d[p]; PH[i]=PH[p]; lv[i]=lv[p]; start=main[p]!=i
        l=0 if (tag[i]==0) else 1 if (r[i]>.018) else 2 if r[i]>.0055 else 3
        if l>lv[i]:
            for q in range(lv[i],l): PH[i,q]=rng.uniform(0,6.28); d[i,q]=0
            lv[i]=l
        elif start and l==lv[i] and l>=2: pass      # keeps the parent's phase, so nothing tears at the joint
        for q in range(lv[i]): d[i,q]+=seg[i]
    for q in range(3): W[:,q]=amps[q]*np.minimum(1.5,d[:,q]/lens[q])**1.6
    return W,PH
def save(name,**k): np.savez_compressed(os.path.join(R,"work","TREES","data",name+".npz"),**k); print("saved",name,{a:np.shape(b) for a,b in k.items() if np.ndim(b)})

PERCH=([-1.75,10.4,5.45],[-1.05,11.0,5.25])
def hero():
    H=L.HERO_TREE; rng=np.random.default_rng(11); x,y=H["x"],H["y"]; g=ground.z(x,y); top=g+H["h"]; T=Tree(); O=np.array([x,y,0.])
    pt=lambda az,rad,z:O+np.array([math.cos(math.radians(az))*rad,math.sin(math.radians(az))*rad,z])
    r0=T.add([x,y,g-.12],-1,0)
    tr=T.chain([(x,y,g-.12),(x+.01,y-.01,g+.35),(x+.05,y-.03,1.1),(x+.03,y+.02,1.75),(x-.05,y+.04,2.35),(x-.02,y-.06,3.1),(x+.10,y-.08,3.9),(x+.06,y+.08,4.7),(x-.12,y+.16,5.6),(x-.22,y+.12,6.5),(x-.20,y+.2,7.3)],r0,0)
    at=lambda z:min(tr,key=lambda i:abs(T.pos[i][2]-z))
    lb=np.array(H["low_branch"]); limbs=[]
    # azimuth deg (0=+X, 90=+Y), start height, [(radius,z)...]   direction to the camera is about -44 deg
    for az,z0,pts in [(-41.5,1.84,None),(20,2.35,[(.5,2.75),(1.3,3.3),(2.3,3.65),(3.1,3.75)]),(95,2.45,[(.45,2.95),(1.1,3.7),(1.8,4.3),(2.6,4.7)]),(168,2.25,[(.5,2.6),(1.4,3.1),(2.5,3.4),(3.2,3.35)]),
        (-118,2.5,[(.5,2.95),(1.3,3.6),(2.2,4.0),(3.0,4.05)]),(-58,3.0,[(.45,3.5),(1.1,4.2),(2.0,4.75),(2.9,5.0)]),(-18,3.35,[(.4,3.9),(.95,4.7),(1.6,5.4),(2.2,5.9)]),(-165,3.4,[(.4,3.9),(1.0,4.7),(1.7,5.3),(2.2,5.6)]),
        (55,3.8,[(.35,4.4),(.8,5.2),(1.3,5.9)]),(-90,4.2,[(.35,4.8),(.8,5.6),(1.2,6.3)]),(140,4.5,[(.35,5.1),(.75,5.9),(1.1,6.5)]),(5,5.2,[(.3,5.7),(.7,6.5),(.9,7.0)])]:
        k=at(z0); s=T.pos[k]
        if pts is None: P=[s,s+(.28,-.23,.20),(x+.74,y-.60,2.25),(x+1.25,y-1.06,2.27),(x+1.74,y-1.50,2.07),(-2.14,8.71,1.85),(-1.95,8.55,1.69),(-1.802,8.432,1.548)]
        else:
            P=[s]; a=az
            for rr,z in pts: a+=rng.normal(0,5); P.append(pt(a,rr,z+rng.normal(0,.06)))
        limbs.append(T.chain(P,k,len(limbs)+1))
    # crown envelope
    def inside(p,grow=0.):
        d=p-O; rad=np.hypot(d[:,0],d[:,1]); az=np.arctan2(d[:,1],d[:,0]); z=p[:,2]
        t=np.clip((z-1.95)/(top-1.95),0,1); prof=np.interp(t,[0,.06,.16,.32,.5,.68,.84,.95,1],[2.2,3.1,3.85,4.15,3.95,3.25,2.2,1.1,.3])
        lob=1+.13*np.sin(2*az+.8+z*.25)+.12*np.sin(3*az+2.1+z*.6)+.06*np.sin(5*az-z)+.10*np.cos(az+math.radians(44))*np.clip(1.3-t*1.6,0,1)
        lump=.60*noise3(p,3,.33)+.35*noise3(p,4,.7)
        return ((rad<prof*lob*(1+.45*lump*.5)+grow)|((np.abs((az-math.radians(12)+math.pi)%(2*math.pi)-math.pi)*rad<.55)&(np.abs(z-5.15-.25*(rad-3))<.45)&(rad>2.5)&(rad<4.75)))&(z>1.95+.25*np.sin(3*az+1)+.12*np.maximum(rad-2,0))&(z<top)
    A=rng.uniform([x-5.5,y-5.5,1.8],[x+5.5,y+5.5,top],(80000,3)); A=A[inside(A)]
    d=A-O; q=np.hypot(d[:,0],d[:,1]); depth=np.clip(1-np.sqrt((q/4.1)**2+((A[:,2]-4.6)/3.9)**2),0,1)   # 0 shell .. 1 core
    azA=np.arctan2(d[:,1],d[:,0]); thin=np.exp(-(((azA-math.radians(-12)+math.pi)%(2*math.pi)-math.pi)/.42)**2-((A[:,2]-6.6)/.9)**2); dens=np.clip(1.12-1.9*depth,.03,1)*np.clip(.55+1.15*noise3(A,8,.50),.0,1)*(1-.85*thin); A=A[rng.random(len(A))<dens]
    # keep his head and way free
    dc=cKDTree(CAM[400:1500:10]).query(A)[0]; A=A[dc>.95]
    A=A[~((A[:,0]>-2.6)&(A[:,1]<9.3)&(A[:,2]<2.35))][:11000]; A=np.vstack([A]+[np.array(q)+rng.normal(0,.03,(5,3)) for q in PERCH]); print("attraction points",len(A)); 
    np.random.default_rng(1).shuffle(A); grow(T,A,1.1,.225,.085,np.array([0,0,.07]),.75,140,seed=2,block=[i for i in limbs[0] if math.hypot(T.pos[i][0]-x,T.pos[i][1]-y)>.75])
    P,par,r,tag=finish(T,2.,.0021,.165); kids=topo(par); N=len(P); term=np.array([len(k)==0 for k in kids])
    low=np.zeros(N,bool); low[limbs[0]]=True       # low branch
    for i in range(1,N):
        if low[par[i]]: low[i]=True
    for q in PERCH:      # solid enough for a small bird
        i=int(np.argmin(np.linalg.norm(P-np.array(q),axis=1)+(r>.03)*9)); e=.0052
        while i>0 and r[i]<.012: r[i]=max(r[i],e); e+=.00025; i=par[i]
    return dict(T=T,P=P,par=par,r=r,tag=tag,term=term,limbs=limbs,center=O+[0,0,4.3],rng=rng,tr=tr)

def shoots(D,o):
    """adds current-year shoots with opposite, decussate leaf pairs. returns wood arrays incl. shoots, and leaves"""
    P,par,r,tag,rng=[D[k] for k in ("P","par","r","tag","rng")]; P=list(P); par=list(par); r=list(r); tag=list(tag); N0=len(P); C=D["center"]; Lf=[]; dead=set(); Bd=[]; near=[0]; SH=[]
    PA=np.array(P); tree=cKDTree(PA); crowd=np.array([len(a) for a in tree.query_ball_point(PA,.55)])
    outward=nrm(PA-C); shell=np.sqrt((np.hypot(*(PA-C)[:,:2].T)/o["R"])**2+((PA[:,2]-C[2])/o["H"])**2)
    if o["species"]=="birch": shell[:]=1.
    def leafpair(i,t,b,k,last,sz,lit):
        a=nrm(np.cross(t,UP)+1e-4); u=np.cross(a,t); ph=k*math.pi/2+b
        for s in (0,math.pi):
            if rng.random()<o["miss"]: continue
            e=a*math.cos(ph+s)+u*math.sin(ph+s); out=e*.8+t*(.45+.5*last)+rng.normal(0,.18,3)
            if abs(t[2])<.75 and abs(e@UP)>.6: out=t*.8+a*rng.choice([-1,1])*rng.uniform(.3,.8)     # leaves above/below the twig swing round to the side
            yaw=math.atan2(out[1],out[0])+rng.normal(0,.22); Lf.append((i,yaw,sz*rng.uniform(.72,1.12)*(1.06 if e[2]<0 else .92),lit,e[2],last,near[0]))
    def shoot(i,d,length,pairs,sz,lit,rad=.0016,alive=True):
        d=nrm(d); d0=d.copy(); w0,l0=len(P),len(Lf); n=max(2,int(round(length/.035))) ; b=rng.uniform(0,3.14); p=np.array(P[i]); j=i; at=[int(round((q+1)*n/pairs)) for q in range(pairs)] if pairs else []
        for q in range(1,n+1):
            d=nrm(d+UP*o["shoot_up"]+rng.normal(0,.07,3)); p=p+d*length/n; P.append(p.copy()); par.append(j); r.append(max(.0009,rad*(1-.35*q/n))); tag.append(tag[i]); j=len(P)-1
            for a,z in enumerate(at):
                if z==q and alive: leafpair(j,d,b,a,1. if a==pairs-1 else 0.,sz*(.8+.2*(a+1)/pairs),lit); Bd.append((j,a==pairs-1,*d))
        SH.append((i,*d0,length,pairs if alive else 0,sz,lit,w0,len(P),l0,len(Lf),near[0])); return j
    if o["species"]=="maple":      # the low branch, by hand: opposite side twigs, alternately in the flat and the upright plane
        near[0]=1; ch=D["limbs"][0]; tip=ch[-1]; r[tip]=.0018; s_=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(PA[ch][::-1],axis=0),axis=1))]); rev=ch[::-1]
        for back,ln,up_,pr in ((.10,.13,0,2),(.22,.17,1,2),(.36,.24,0,3),(.52,.26,1,2),(.70,.34,0,3),(.90,.36,1,3),(1.12,.42,0,4),(1.36,.42,1,3),(1.62,.46,0,4),(1.9,.4,1,3)):
            i=rev[int(np.argmin(abs(s_-back)))]; t=nrm(PA[i]-PA[par[i]]); a=nrm(np.cross(t,UP)); u=np.cross(a,t); e=u if up_ else a
            for q in (-1,1):
                if up_ and q==-1 : 
                    if back in(.52,.90): dead.add(shoot(i,t*.6-e*.8,.035,0,0,0,.0018,False))
                    continue
                shoot(i,t*.62+e*q*.8+rng.normal(0,.12,3),ln*rng.uniform(.8,1.15),pr,.97,.55,.0021)
        near[0]=2; t=nrm(PA[tip]-PA[par[tip]]); shoot(tip,t*.9+np.array([.25,.35,-.1]),.045,1,.8,.5,.0016); near[0]=0
    for i in range(1,N0):
        if r[i]>.011 or tag[i]==0 or (o["species"]=="maple" and tag[i]==1 and np.linalg.norm(PA[i]-[-1.75,8.35,1.48])<1.75): continue
        d=nrm(PA[i]-PA[par[i]]); lit=float(np.clip((shell[i]-.45)/.5,0,1)); T_=D["term"][i]
        if not T_ and rng.random()>o["spur"]*(.25+.75*lit): continue
        if lit<.12 and rng.random()<.75:        # shaded interior: bare or dead twig
            if rng.random()<.3: q=shoot(i,d+rng.normal(0,.5,3),rng.uniform(.05,.22),0,0,0,.0013,False); dead.add(q)
            continue
        if T_:
            shoot(i,d+outward[i]*.15,rng.uniform(*o["term_len"]),rng.integers(*o["term_pairs"]),1.,lit)
            if rng.random()<o["side"]:
                a=nrm(np.cross(d,UP)+rng.normal(0,.3,3))
                for s in (-1,1):
                    if rng.random()<.8: shoot(i,d*.75+a*s,rng.uniform(.06,.2),rng.integers(1,4),.9,lit)
        else:
            a=nrm(np.cross(d,rng.normal(size=3))); shoot(i,d*.5+a*.8+UP*.2,rng.uniform(.03,.18),rng.integers(1,4),.88,lit)
            if rng.random()<.55*lit: shoot(i,d*.5-a*.8+UP*.2,rng.uniform(.03,.18),rng.integers(1,4),.88,lit)
    return np.array(P),np.array(par),np.array(r),np.array(tag),Lf,dead,Bd,N0,np.array(SH)

def agef(p,rng,o,C):
    """0 green .. 1 yellow: a few turning twigs that sit together, inner and lower crown; the rest hardly varies"""
    g=np.random.default_rng(77); q=cKDTree(p); a=np.clip(rng.beta(1.3,14,len(p)),0,.3); low=np.nonzero((p[:,2]<C[2]+.4)&(np.linalg.norm((p-C)*[1,1,1.2],axis=1)<o["R"]*.8))[0]
    for c in p[g.choice(low,o["ytw"])]: d,i=q.query(c,k=o["yn"]); a[i]=np.maximum(a[i],g.uniform(.35,.8)*np.clip(1.15-d/max(d[-1],1e-3)*.6,0,1)*rng.uniform(.6,1.1,len(i)))
    return np.clip(a,0,1)
PET=(.45,.8,1.15)      # petiole length / blade length of the three pose classes
def leaves(D,P,par,Lf,o,name):
    rng=D["rng"]; n=len(Lf); i=np.array([l[0] for l in Lf]); yaw=np.array([l[1] for l in Lf]); sz=np.array([l[2] for l in Lf]); lit=np.array([l[3] for l in Lf]); last=np.array([l[5] for l in Lf]); near=np.array([l[6] for l in Lf]); C=D["center"]; p=P[i]
    size=o["blade"]*sz*(1.06-.16*lit); cls=np.where(last>.5,rng.choice(3,n,p=(.5,.4,.1)),rng.choice(3,n,p=(.1,.4,.5))); pet=np.array(PET)[cls]
    if o["species"]=="maple":     # leaf mosaic: blades turn away from their neighbours
        for it in range(14):
            f=np.stack([np.cos(yaw),np.sin(yaw)],1); c=np.c_[p[:,:2]+f*(size*(pet*.85+.42))[:,None],p[:,2]]; q=cKDTree(c*[1,1,.8]).query_pairs(.115,output_type="ndarray"); d=c[q[:,0]]-c[q[:,1]]; l=np.linalg.norm(d[:,:2],axis=1)+1e-4; F=d[:,:2]/l[:,None]*(.115-np.minimum(l,.115))[:,None]
            A=np.zeros((n,2)); np.add.at(A,q[:,0],F); np.add.at(A,q[:,1],-F); yaw+=np.clip((f[:,0]*A[:,1]-f[:,1]*A[:,0])*9,-.35,.35)
    out=nrm((p-C)*[1,1,.35]); up=np.tile(UP,(n,1))+out*(.10+.35*lit)[:,None]+SUNV*(.25*lit)[:,None]+rng.normal(0,1,(n,3))*o["wild"]+np.stack([np.cos(yaw),np.sin(yaw),yaw*0],1)*np.where(near>0,rng.uniform(.5,1.7,n),rng.uniform(-.1,.6,n))[:,None]; up=nrm(up)     # wanted blade normal: shade leaves lie flat, sun leaves tilt out
    if o["species"]=="birch": up=nrm(np.stack([np.cos(yaw),np.sin(yaw),np.zeros(n)],1)*rng.uniform(.5,1.6,(n,1))+UP*.7+rng.normal(0,.3,(n,3)))
    f=np.stack([np.cos(yaw),np.sin(yaw),np.zeros(n)],1); f=nrm(f-up*(f*up).sum(1)[:,None]); s=np.cross(f,up); M=np.stack([s,f,up],2)      # columns x=side, y=forward, z=normal
    proto=(rng.integers(0,8,n)+8*cls); tint=np.clip(rng.normal(.5,.2,n)+.18*noise3(p,21,.8),0,1)
    age=agef(p,rng,o,C); age[near>0]*=.35
    c=p+M[:,:,1]*(size*(pet*.85+.45))[:,None]; keep=cKDTree(CAM[600:1500:3]).query(c)[0]>np.where(near>0,.42,.60)
    if o["species"]=="maple":
        lob=np.array([-1.75,8.35,1.48])+np.array([.035,.01,-.015]); h=np.array([-1.75,8.35,1.48]); eye=np.array([-1.55,7.89,1.47]); seg=lambda a,b:np.linalg.norm(c-(a+np.clip(((c-a)@(b-a))/((b-a)@(b-a)),0,1)[:,None]*(b-a)),axis=1)
        keep&=(seg(eye,h)>.115)&(np.linalg.norm(c-lob,axis=1)>.125)&(seg(np.array([-1.27,7.98,1.12]),np.array([-1.68,8.27,1.44]))>.135)
    print("  leaves dropped for clearance",(~keep).sum(),"near leaves",(near[keep]>0).sum()); keep&=(near>0)|(rng.random(n)<np.clip(o['keep']+.50*noise3(p,55,.5),.12,1))
    F=dict(node=i,pos=p,M=M,size=size,proto=proto,tint=tint,age=age,lit=lit,phase=rng.uniform(0,6.28,n),freq=rng.uniform(.8,1.25,n),near=near); return {k:v[keep] for k,v in F.items()}
def birch():
    H=L.TREE2; rng=np.random.default_rng(5); x,y=H["x"],H["y"]; g=ground.z(x,y); top=g+H["h"]; T=Tree(); O=np.array([x,y,0.])
    r0=T.add([x,y,g-.1],-1,0); tr=T.chain([(x,y,g-.1),(x+.02,y,g+.4),(x-.03,y+.02,1.0),(x+.03,y-.03,1.8),(x+.0,y+.04,2.7),(x+.06,y,3.5),(x+.02,y+.02,4.25),(x+.05,y+.01,4.7)],r0,0,.06)
    limbs=[]; az=20.
    for q in range(22):
        z0=.95+q*.165; az+=137.5+rng.normal(0,14); k=min(tr,key=lambda i:abs(T.pos[i][2]-z0)); s_=T.pos[k]; a=math.radians(az); u=np.array([math.cos(a),math.sin(a),0]); ln=(1.35-.24*max(0,z0-1.6))*rng.uniform(.75,1.1)*(.75 if q<2 else 1)
        limbs.append(T.chain([s_,s_+u*ln*.3+UP*ln*.34,s_+u*ln*.62+UP*ln*.55,s_+u*ln*.9+UP*ln*.52,s_+u*ln*1.06+UP*ln*.30],k,q+1,.06))
    A=rng.uniform([x-1.9,y-1.9,.8],[x+1.9,y+1.9,top],(26000,3)); d=np.hypot(*(A-O)[:,:2].T); t=(A[:,2]-g)/(top-g); pr=np.interp(t,[.2,.3,.45,.62,.8,.93,1],[.55,1.1,1.45,1.35,.95,.45,.1])*(1+.25*noise3(A,9,.6)); A=A[(d<pr)&(t>.2)&(rng.random(len(A))<np.clip(.35+d/np.maximum(pr,.1)*.6,0,1)*np.clip(.6+.7*noise3(A,10,.8),0,1))][:5200]
    print("attraction points",len(A)); grow(T,A,.6,.13,.05,np.array([0,0,-.16]),.8,120,seed=4)
    P,par,r,tag=finish(T,2.,.0011,.052); kids=topo(par)
    return dict(T=T,P=P,par=par,r=r,tag=tag,term=np.array([len(k)==0 for k in kids]),limbs=limbs,center=O+[0,0,2.7],rng=rng,tr=tr)
def carve(D,P,F,targets,name):
    """natural gap so that direct sun reaches the leaf in his hand"""
    keep=np.ones(len(F["pos"]),bool)
    for c,rad in targets:
        d=F["pos"]-c; a=d@SUNV; perp=np.linalg.norm(d-a[:,None]*SUNV,axis=1); hit=(a>.5)&(perp<rad); keep&=~hit; print("  gap carved:",hit.sum(),"leaves")
    return {k:v[keep] for k,v in F.items()}
def split(D,P,par,r,tag,F,SH,Bd,dead,N0,o,cut):
    """far shoots become instances of whole-shoot prototypes: drop their twig wood and single leaves"""
    rng=np.random.default_rng(9); sel=(SH[:,5]>0)&(SH[:,12]==0)
    if cut: sel&=cKDTree(CAM[690:1090:3]).query(P[SH[:,0].astype(int)])[0]>cut
    dw=np.zeros(len(P),bool); f=SH[sel]
    for q in f: dw[int(q[8]):int(q[9])]=True
    keep=~np.isin(F["node"],np.nonzero(dw)[0]); F={k:v[keep] for k,v in F.items()}; k_=rng.random(len(f))<np.clip(o["keep"]+.50*noise3(P[f[:,0].astype(int)],55,.5),.12,1); h=P[f[:,0].astype(int)]+f[:,1:4]*.12-np.array([-1.75,8.35,1.48]); al=h@SUNV; ray=(al>.5)&(np.linalg.norm(h-al[:,None]*SUNV,axis=1)<.24)&(o["species"]=="maple"); print("  shoots taken out of the sun gap",ray.sum()); f=f[k_&~ray]; mp=np.cumsum(~dw)-1; i=f[:,0].astype(int); p=P[i]
    S=dict(node=mp[i],pos=p,yaw=np.arctan2(f[:,2],f[:,1])+rng.normal(0,.15,len(f)),slope=np.arcsin(np.clip(f[:,3],-1,1)),size=f[:,6]*rng.uniform(.85,1.12,len(f))*(1.06-.16*f[:,7]),pairs=f[:,5],tint=np.clip(rng.normal(.5,.15,len(f))+.18*noise3(p,21,.8),0,1),age=agef(p,rng,dict(o,yn=max(6,o["yn"]//5)),D["center"]),phase=rng.uniform(0,6.28,len(f)),freq=rng.uniform(.8,1.25,len(f)),rnd=rng.random(len(f)))
    F["node"]=mp[F["node"]]; Bd=[(mp[int(b[0])],*b[1:]) for b in Bd if not dw[int(b[0])]]; dead={int(mp[q]) for q in dead if not dw[q]}; pr=par[~dw]; pr=np.where(pr>=0,mp[pr],-1); print("  far shoots",len(f),"single leaves",len(F["pos"]),"wood nodes",int((~dw).sum())); return P[~dw],pr,r[~dw],tag[~dw],F,S,Bd,dead
def pullw(D,P,par):
    ch=D["limbs"][0]; q=P[ch]; s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[::-1],axis=0),axis=1))][::-1]; w=np.zeros(len(P)); w[ch]=np.clip(1-s_/1.25,0,1)**1.8; on=np.zeros(len(P),bool); on[ch]=True
    for i in range(1,len(P)):
        if not on[i]: w[i]=w[par[i]]
    return w
def points(P,par,r,tag,F,W,PH):
    """anchors for LIFE: release points, a fork pair for a spider thread, a perch"""
    c=F["pos"]; d=nrm(c-[-1.4,7.5,1.5]); m=(c[:,2]>2.5)&(c[:,2]<5)&(np.linalg.norm(c-[-1.4,7.5,3.],axis=1)<3.2)&(np.linalg.norm(c-[-1.4,7.5,1.5],axis=1)>1.4); q=c[m]; rng=np.random.default_rng(3); pick=[q[rng.integers(len(q))]]
    while len(pick)<8: pick.append(q[np.argmax(np.min([np.linalg.norm(q-a,axis=1) for a in pick],0)*rng.uniform(.6,1,len(q)))])
    i=np.nonzero((r>.006)&(r<.013)&(P[:,2]>3)&(P[:,2]<4.6)&(np.linalg.norm(P-[-1.4,7.5,3.6],axis=1)<3)&(par>0))[0]; dr=nrm(P[i]-P[par[i]]); lf=cKDTree(c).query(P[i],k=6)[0].mean(1); b=i[np.argmax(lf-1.*abs(dr[:,2]))]
    pe={}; mot={}
    import sway as SW
    for n,g_ in (("perch",P[b]),("hop_from",np.array([-1.75,10.4,5.45])),("hop_to",np.array([-1.05,11.0,5.25]))):
        c_=np.nonzero((r>.0048)&(r<.015)&(par>0))[0]; dr_=nrm(P[c_]-P[par[c_]]); q_=c_[np.argmin(np.linalg.norm(P[c_]-g_,axis=1)+.06*abs(dr_[:,2]))]; d_=nrm(P[q_]-P[par[q_]]); pe[n]=dict(point=(P[q_]+UP*r[q_]).round(4).tolist(),dir=d_.round(3).tolist(),radius=round(float(r[q_]),4),off_target=round(float(np.linalg.norm(P[q_]-g_)),3)); mot[n]=SW.sway(np.arange(1,1801)/30.,P[q_],W[q_],PH[q_]); print("  ",n,pe[n],"moves up to",round(float(np.abs(mot[n]).max()),3))
    np.savez_compressed(os.path.join(R,"work","TREES","perch_motion.npz"),**mot); low=np.nonzero(tag==1)[0]; a1=low[np.argmin(np.linalg.norm(P[low]-[-2.05,8.63,1.78],axis=1))]; cand=low[(P[low][:,2]<2.05)&(P[low][:,2]>1.35)]; e=np.linalg.norm(P[cand]-P[a1],axis=1); a2=cand[np.argmin(abs(e-.24))]
    json.dump(dict(note="resting pose, metres",loose_leaf_release=np.round(pick,3).tolist(),spider_thread=[P[a1].round(3).tolist(),P[a2].round(3).tolist()],spider_thread_note="moves < 2 cm in the lull, up to 5 cm in the gust",**pe),open(os.path.join(R,"work","TREES","points.json"),"w"),indent=1)
if __name__=="__main__":
    if sys.argv[1]=="hero":
        D=hero(); o=dict(species="maple",R=4.1,H=4.1,miss=.06,shoot_up=.08,spur=.95,term_len=(.12,.34),term_pairs=(2,5),side=.9,wild=.24,blade=.122,ytw=7,yn=60,keep=.80)
        q=np.clip(o['keep']+.55*noise3(D['P'],55,.5),.1,1); prune(D,np.where(shellness(D['P'],D['center'],o)<.52,.85,1-q),PERCH); o['keep']=1.
        P,par,r,tag,Lf,dead,Bd,N0,SH=shoots(D,o); F=leaves(D,P,par,Lf,o,"hero"); F=carve(D,P,F,[(np.array([-1.75,8.35,1.48]),.12)],"hero"); P,par,r,tag,F,S,Bd,dead=split(D,P,par,r,tag,F,SH,Bd,dead,N0,o,3.7); W,PH=sway(P,par,r,tag,D["rng"],(3.4,1.4,.35),(.085,.045,.018)); points(P,par,r,tag,F,W,PH)
    else:
        D=birch(); o=dict(species="birch",R=1.5,H=2.2,miss=.2,shoot_up=-.22,spur=1.6,term_len=(.10,.32),term_pairs=(4,7),side=.9,wild=.3,blade=.056,ytw=5,yn=40,keep=.62)
        q=np.clip(o['keep']+.45*noise3(D['P'],55,.9),.1,1); prune(D,1-q); o['keep']=1.
        P,par,r,tag,Lf,dead,Bd,N0,SH=shoots(D,o); F=leaves(D,P,par,Lf,o,"birch"); P,par,r,tag,F,S,Bd,dead=split(D,P,par,r,tag,F,SH,Bd,dead,N0,o,0); W,PH=sway(P,par,r,tag,D["rng"],(1.4,.7,.25),(.05,.04,.02))
    print("leaves",len(F["pos"]),"wood nodes",len(P),"extent",P.min(0).round(2),P.max(0).round(2),"leaf area m2",round((F["size"]**2*.62).sum(),1))
    save(sys.argv[1],pull=pullw(D,P,par) if sys.argv[1]=="hero" else np.zeros(len(P)),P=P,par=par,r=r,tag=tag,W=W,PH=PH,N0=N0,low=np.array(D["limbs"][0]),dead=np.array(sorted(dead)),buds=np.array(Bd),**{"L_"+k:v for k,v in F.items()},**{"S_"+k:v for k,v in S.items()})
