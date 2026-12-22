"""Layout of the whole-shoot prototypes (numpy only), shared by build.py and prev.py. Local frame: origin = foot of the twig, twig runs along +X at a slope, +Z = world up. Metres."""
import numpy as np, math
nrm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9); UP=np.array([0,0,1.]); SLOPES=(-.38,.24,.95); N=24
SP=dict(maple=dict(pairs=(2,3,3,4),step=.062,blade=.122,pet=(.45,.8,1.15),pk=1.,miss=.08,rep=.125,wild=.26,rad=.0017),birch=dict(pairs=(4,5,6,7),step=.040,blade=.056,pet=(.45,.8,1.15),pk=.45,miss=.12,rep=.05,wild=.5,rad=.0010))
def proto(species,v):
    o=SP[species]; g=np.random.default_rng(4000+v+(500 if species=="birch" else 0)); sl=SLOPES[v//8]; pr=o["pairs"][v%4]; ln=pr*o["step"]*g.uniform(.85,1.25); n=pr*2+1; d=np.array([math.cos(sl),0,math.sin(sl)]); P=[np.zeros(3)]
    for i in range(n-1): d=nrm(d+UP*(.05 if species=="maple" else -.10)+g.normal(0,.07,3)); P.append(P[-1]+d*ln/(n-1))
    P=np.array(P); b=g.uniform(0,3.14); L=[]
    for k in range(pr):
        i=2*(k+1); t=nrm(P[i]-P[i-1]); a=nrm(np.cross(t,UP)); u=np.cross(a,t); last=k==pr-1; ph=k*math.pi/2+b
        for s in ((0,math.pi) if species=="maple" else ((k%2)*math.pi+g.normal(0,.5),)):
            if g.random()<o["miss"]: continue
            e=a*math.cos(ph+s)+u*math.sin(ph+s) if species=="maple" else a*math.cos(s)+u*math.sin(s)*.3; out=e*.8+t*(.45+.5*last)+g.normal(0,.16,3)
            if abs(t[2])<.75 and abs(e[2])>.6: out=t*.8+a*g.choice([-1,1])*g.uniform(.3,.8)
            L.append([P[i],math.atan2(out[1],out[0])+g.normal(0,.2),o["blade"]*(.72+.28*(k+1)/pr)*g.uniform(.75,1.12)*(1.06 if e[2]<0 else .92),int(g.choice(3,p=(.45,.42,.13) if last else (.1,.4,.5)))])
    p=np.array([l[0] for l in L]); y=np.array([l[1] for l in L]); z=np.array([l[2] for l in L]); c=np.array([l[3] for l in L]); pet=np.array(o["pet"])[c]*o["pk"]; m=len(L)
    for _ in range(25):       # mosaic: blades avoid each other
        f=np.stack([np.cos(y),np.sin(y)],1); q=p[:,:2]+f*(z*(pet*.85+.42))[:,None]; D=q[:,None]-q[None]; l=np.linalg.norm(D,axis=2)+1e-4; F=(D/l[...,None]*np.clip(o["rep"]-l,0,None)[...,None]).sum(1); y+=np.clip((f[:,0]*F[:,1]-f[:,1]*F[:,0])*6,-.3,.3)
    f=np.stack([np.cos(y),np.sin(y),np.zeros(m)],1); up=nrm(np.tile(UP,(m,1))+f*g.uniform(-.1,.7,(m,1))+g.normal(0,1,(m,3))*o["wild"])
    if species=="birch": up=nrm(f*g.uniform(.4,1.6,(m,1))+UP*.7+g.normal(0,.3,(m,3)))
    f=nrm(f-up*(f*up).sum(1)[:,None]); M=np.stack([np.cross(f,up),f,up],2); return dict(P=P,rad=o["rad"],pos=p,M=M,size=z,cls=c,leaf=g.integers(0,8,m)+8*c,tint=g.normal(0,.13,m),phase=g.uniform(0,6.28,m),slope=sl,pairs=pr)
def rot(a,ax):
    m=np.zeros((len(a),3,3)); i,j=[(1,2),(2,0),(0,1)][ax]; m[:,ax,ax]=1; m[:,i,i]=m[:,j,j]=np.cos(a); m[:,j,i]=np.sin(a); m[:,i,j]=-np.sin(a); return m
def pick(species,S):
    """prototype index and rotation matrices for the instances; zone 0 = upwind half of the crown, 1 = downwind half (gust arrives later)"""
    n=len(S["yaw"]); g=np.random.default_rng(12); sl=np.array(SLOPES); c=np.argmin(np.abs(S["slope"][:,None]-sl),1); x=S["pos"][:,0]*.94-S["pos"][:,1]*.34; zone=(x>np.median(x)).astype(int); pp=np.array(SP[species]["pairs"])
    if species=="maple": w=np.exp(-np.abs(S["pairs"][:,None]-pp)*1.1); w/=w.sum(1,keepdims=True); v=(w.cumsum(1)>g.random((n,1))).argmax(1)
    else: v=g.integers(0,4,n)
    r=rot(S["yaw"],2)@rot(-np.clip(S["slope"]-sl[c],-.45,.45)*.8+g.normal(0,.1,n),1)@rot(g.normal(0,.10,n),0); return c*8+zone*4+v,r
