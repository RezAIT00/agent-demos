"""moustache/beard/brow tufts: returns (co(1,N,M,3), radius, rnd, sub, drop pts)"""
import numpy as np, json, os
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FALL={'A_moustache_L':[[.005,-.183,1.584,.1,-1,-.3],[.022,-.180,1.579,.25,-1,-.3],[.040,-.165,1.568,.5,-.85,-.3]]}
FALL['A_moustache_R']=[[-p[0],p[1],p[2],-p[3],p[4],p[5]] for p in FALL['A_moustache_L']]
def attach():
    for f in ('core/mask_attach.json','work/MASK/attach.json'):
        f=os.path.join(R,f)
        if os.path.exists(f): return json.load(open(f))
    return FALL
def tufts(line,ntuft,nhair,length,out,side,droop,rng,spread=.0022,wav=.0012,r=(.00005,.00009),M=16,point=.0004):
    """line (K,6) root polyline. out: how far it stands off, side: sideways sweep vector (3), droop: gravity turn rate"""
    line=np.asarray(line,'f8'); P,Nn=line[:,:3],line[:,3:6] if line.shape[1]>=6 else np.tile([0,-1.,-.2],(len(line),1)); Nn=Nn/np.linalg.norm(Nn,axis=1)[:,None]
    cum=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; s=np.linspace(0,1,M); CO=[];RA=[];SU=[]
    for t in range(ntuft):
        u=(t+rng.uniform(.1,.9))/ntuft*cum[-1]; p=np.array([np.interp(u,cum,P[:,k]) for k in range(3)]); n=np.array([np.interp(u,cum,Nn[:,k]) for k in range(3)])
        L=length*rng.uniform(.55,1.15); d=n*out+np.asarray(side)*rng.uniform(.6,1.3)+rng.normal(size=3)*.16; d/=np.linalg.norm(d); g=np.array([0,0,-1.]); c=[p-n*.002]; 
        for i in range(1,M): d=d+g*droop*rng.uniform(.8,1.2)/M; d/=np.linalg.norm(d); c.append(c[-1]+d*L/(M-1))
        c=np.array(c); k=max(5,int(nhair*rng.uniform(.5,1.5))); a=np.cross(d,[.3,.8,.1]); a/=np.linalg.norm(a); b=np.cross(d,a)
        q=rng.normal(size=(k,2))*.6; st=rng.random(k)<.16; pr=np.interp(s,[0,.25,.8,1],[spread*.55,spread,spread*.35,point])[None]*np.where(st,2.6,1)[:,None]
        ph=rng.uniform(0,6.28,(2,2)); wob=np.stack([np.sin(s*5+ph[0,0])-np.sin(ph[0,0]),np.sin(s*6+ph[1,0])-np.sin(ph[1,0])],1)*wav
        ph=rng.uniform(0,6.28,(k,1,2)); hw=(np.sin(s[None,:,None]*rng.uniform(4,11,(k,1,2))+ph)-np.sin(ph))*wav*np.where(st,1.6,.35)[:,None,None]
        o=q[:,None]*pr[...,None]+wob[None]+hw; ln=np.where(st,rng.uniform(.5,1.1,k),1-.3*rng.random(k)**2)[:,None]
        x=ln*(M-1)*s[None]; i=np.clip(x.astype(int),0,M-2); f=(x-i)[...,None]; base=c[i]*(1-f)+c[i+1]*f; CO.append(base+o[...,:1]*a+o[...,1:]*b); RA.append(rng.uniform(*r,k)[:,None]*np.interp(s,[0,.7,1],[1,.85,.3])[None]); SU.append(np.full(k,rng.random()))
    return np.concatenate(CO),np.concatenate(RA),np.concatenate(SU)
def build(who):
    rng=np.random.default_rng(5); A=attach(); C=[];Ra=[];Su=[]
    def add(*a,**k): c,r,s=tufts(*a,rng=rng,**k); C.append(c);Ra.append(r);Su.append(s)
    def halves(l):
        l=np.array(l,'f8'); return [h for h in (l[l[:,0]>=0],l[l[:,0]<0]) if len(h)>1]
    if who=='A':
        for key in A:
            if key.startswith('A_moust'):
                for l in halves(A[key]):
                    sg=np.sign(l[:,0].mean()); l=l[np.argsort(np.abs(l[:,0]))]; q0=l[:1].copy(); q0[0]=l[0]+(l[1]-l[0])*.55; l=np.r_[q0,l[1:]]   # gap at the philtrum
                    add(l,13,24,.036,.55,[sg*1.1,0,-.15],2.3,spread=.0013,wav=.0020); add(l,8,5,.030,.7,[sg*.8,0,-.1],1.6,spread=.0024,wav=.0026)
            elif key.startswith('A_') : add(A[key],6,17,.030,.55,[0,0,-.4],2.2,spread=.0014,wav=.002)
    else:
        for key in A:
            if key.startswith('B_brow'): l=np.array(A[key]); sg=np.sign(l[:,0].mean()); add(l,9,11,.019,.8,[sg*.8,0,.4],.8,spread=.0016,wav=.0018)
            elif key.startswith('B_chin'): add(A[key],12,34,.042,.7,[0,0,-.4],1.8)
    if not C: return None
    c=np.concatenate(C); s=np.concatenate(Su); return c[None],np.concatenate(Ra),rng.random(len(c)),s
