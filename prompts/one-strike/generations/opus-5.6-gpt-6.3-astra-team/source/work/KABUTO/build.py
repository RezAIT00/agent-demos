import sys, time; sys.path[:0]=['core','work/KABUTO']
from common import *; import numpy as np, bpy
from geo import *; from mats import *; import mats
t0=time.time(); reset(); ARG=args(); FINAL='--publish' in ARG
CY=-.045; AX,AY=.1065,.126; ZA=1.808
zr=lambda az: 1.6815+.0135*np.cos(az)
def bowl(az,t):
    """az 0 = front (-Y), + = character's left (+X); t 0 rim .. 1 crown opening"""
    ph=np.asarray(t)*1.475; r=np.cos(ph)**.86; z=zr(az)+(ZA-zr(az))*np.sign(ph)*np.abs(np.sin(ph))**1.03
    return np.stack(np.broadcast_arrays(AX*r*np.sin(az),CY-AY*r*np.cos(az)+.006*np.sin(ph)**2,z),-1)
def bowln(az,t,e=1e-3):
    a=bowl(az+e,t)-bowl(az-e,t); b=bowl(az,np.asarray(t)+e)-bowl(az,np.asarray(t)-e); return nrm(np.cross(a,b))
# ---------------------------------------------------------------- parts
def make_bowl(V,rng,mt,col):
    NR=V['ribs']; T=np.r_[np.linspace(0,.94,74),np.linspace(.95,1,6)]; mm=np.array([-1.9,-1.25,-.85,-.62,-.52,-.34,-.12,.12,.34,.50,.60,.95,1.6])
    hh=np.array([0,.04,.16,.45,1.45,2.05,2.25,2.2,1.95,1.2,.10,-.35,-.50])/2.25; ee=np.array([.05,.12,.2,.35,.62,.88,1,1,.85,.5,.3,.15,.08])
    mid=np.linspace(0,1,7)[1:-1]; cols=[];eds=[]; daz=2*np.pi/NR; jit=rng.normal(0,.010,NR)*daz*1.6
    A=[];Hs=[];Es=[]
    for i in range(NR):
        a0=i*daz+jit[i]; a1=(i+1)*daz+(jit[(i+1)%NR])
        rad=np.linalg.norm(bowl(a0+1e-3,T)-bowl(a0-1e-3,T),axis=1)/2e-3
        k1=np.minimum(1,(a1-a0)*rad/ .0052)[:,None]  # squeeze ribs near the crown
        off=mm[None]*1e-3/rad[:,None]*k1; nx=rng.normal(0,1); rh=(.00245+rng.normal(0,.00012))*(1+.07*np.sin(T*rng.uniform(9,17)+rng.random()*6)+.04*np.sin(T*61+nx))
        rh=rh*ss(.075,.115,T)*(1-.55*ss(.72,.97,T)); lean=.00025*np.sin(T*5+nx)/rad
        A.append(a0+off+lean[:,None]); Hs.append(rh[:,None]*hh[None]); nick=ss(.55,.9,np.sin(T*rng.uniform(40,75)+nx*9)+rng.normal(0,.25,len(T)))*.22
        Es.append(ee[None]*(.80+nick[:,None]+.12*np.sin(T*13+nx)[:,None]))
        l=a0+off[:,-1]; r=a1+mm[0]*1e-3/rad*k1[:,0]; A.append(l[:,None]+(r-l)[:,None]*mid[None]); s=np.sin(np.pi*mid)
        Hs.append((-.00050*(1-mid)[None]-.00055*s[None]*ss(.02,.2,T)[:,None]*(1-ss(.7,1,T))[:,None])+0*T[:,None]); Es.append(np.tile(.04+0*mid[None],(len(T),1)))
    A=np.hstack(A);H=np.hstack(Hs);E=np.hstack(Es); TT=np.broadcast_to(T[:,None],A.shape)
    dent=.0007*np.sin(3*A+V['seed'])*np.sin(9*TT+2)+.0005*np.sin(7*A+1.3*V['seed'])*np.sin(5*TT); P=bowl(A,TT)+bowln(A,TT)*(H+dent)[...,None]
    mb=MB(); mb.loft(P,cv=True,uv=np.stack([A,TT],-1),edge=E,rnd=.5); o=mb.obj(V['n']+'_bowl',[mt['lac']],col)
    a=np.linspace(0,2*np.pi,96,endpoint=False)[None]; t=np.linspace(0,1,24)[:,None]; mb=MB(); mb.loft(bowl(a,t)-bowln(a,t)*.0032,cv=True); mb.obj(V['n']+'_bowl_lining',[mt['lining']],col)
    # rivets, one row beside each rib
    mb=MB()
    for i in range(NR):
        a0=i*daz+jit[i]
        for t in V['rivt']:
            t=t+rng.normal(0,.004); rad=np.linalg.norm(bowl(a0+1e-3,t)-bowl(a0-1e-3,t))/2e-3
            if daz*rad<.0075: continue
            az=a0+min(.0042/rad,daz*.40)+rng.normal(0,.0002)/rad; n=bowln(az,t); r=V['rivr']*rng.uniform(.88,1.1); dome(mb,bowl(az,t)-n*.0004,n,r,r*V['rivh']*rng.uniform(.85,1.1),10,3,edge=rng.uniform(.35,.8))
    for az in (.62,-.62,np.pi-.62,np.pi+.62):   # four large cord studs (shiten-no-byo) + holes
        n=bowln(az,.36); dome(mb,bowl(az+.03,.36)+n*.0005,n,.0040,.0042,18,6,edge=.7)
    mb.obj(V['n']+'_rivets',[mt['lac']],col)
    # waist plate (koshimaki) + beaded edge
    az=np.linspace(0,2*np.pi,300,endpoint=False); pr=np.array([(0,-.0045,0),(.0014,-.0050,.5),(.0021,-.0046,.9),(.0024,-.0036,.95),(.0019,-.002,.4),(.0016,.002,.05),(.0016,.008,.05),(.0017,.0135,.15),(.0017,.0152,.7),(.0012,.0158,.9),(.0004,.0157,.6),(-.0004,.014,.1),(-.0008,.005,0)])
    B=bowl(az,0.)[:,None]; N=nrm(bowln(az,.01)*[1,1,0])[:,None]; up=pr[None,:,1:2]*np.array([0,0,1]); 
    tt=np.clip(pr[:,1],0,None)/.127/1.475; S=bowl(az[:,None],tt[None]); S[...,2]=B[...,2]+pr[None,:,1]; wob=1+.12*np.sin(az*11+V['seed'])
    P=S+N*(pr[None,:,0]*wob[:,None])[...,None]; mb=MB(); mb.loft(P,cu=True,cv=True,edge=pr[None,:,2]*(.9+.15*np.sin(az*23))[:,None],rnd=.4)
    for a in np.arange(0,2*np.pi,2*np.pi/14)+.11: 
        t=.0085/.127/1.475; dome(mb,bowl(a,t)+[0,0,0]+nrm(bowln(a,t))*.0014,bowln(a,t),.0026,.0017,12,4,edge=.7)
    mb.obj(V['n']+'_koshimaki',[mt['lac']],col)
    mb=MB(); c=S[:,8]+N[:,0]*.0019; c[:,2]+=.0009; rope(mb,c,.00110,.0017,6,closed=True,step=.0005,squash=.70,edge=.45); mb.obj(V['n']+'_rope_edge',[mt['gold']],col)
def petal_disc(mb,c,z,R,r0,n,h,rng,cup=0.,thick=.0009,mat=0,seg=10):
    th=np.linspace(0,2*np.pi,n*seg,endpoint=False); f=(th*n/(2*np.pi))%1; q=np.linspace(0,1,8)[:,None]; pr=np.sin(np.pi*f)[None]; pid=(th*n/(2*np.pi)).astype(int); pj=rng.normal(0,.035,n)[pid]
    Rr=R*(1-.13*(1-pr[0]**.55)+pj*.35); r=r0+(Rr[None]-r0)*q; zz=z+h*(pr**.6)*np.sin(np.pi*np.clip(q*1.08,0,1))**.7*(.35+.65*q)+cup*q**2+pj*.002*q
    top=np.stack([c[0]+r*np.sin(th),c[1]-r*np.cos(th),zz],-1); bot=top[::-1].copy(); bot[...,2]-=thick; bot[:,:,2]=np.minimum(bot[:,:,2],top[::-1][:,:,2]-thick)
    E=np.vstack([(.2+.55*pr*q+.3*(q>.9)),np.zeros_like(top[...,0])]); mb.loft(np.vstack([top,bot]),cu=True,cv=True,edge=E,mat=mat)
def rope(mb,C,r,lay,ns=12,closed=False,step=None,strands=1,**k):
    """twisted wire / thread: visible diagonal strands"""
    C=np.asarray(C,float)
    if closed: C=np.vstack([C,C[:1]])
    C=resample(C,step=step or lay/6); C=C[:-1] if closed else C
    tube(mb,C,r,ns,closed=closed,ripple=lambda th,s:r*.26*(np.abs(np.sin(th*strands+s*np.pi/lay))**.7-.6),**k)
def rosette(mb,p,n,R,rng,petals=14,mat=0):
    """small chrysanthemum fitting: two petal tiers and a domed rivet, facing n"""
    t=MB(); petal_disc(t,(0,0),.0004,R,.0018,8,R*.09,rng,cup=-R*.08,seg=14); th=np.linspace(0,2*np.pi,120,endpoint=False)
    rope(t,np.stack([R*.52*np.cos(th),R*.52*np.sin(th),0*th+.0012],1),R*.085,R*.14,8,closed=True,edge=.6); dome(t,np.array([0,0,.0008]),(0,0,1),R*.42,R*.30,24,7,edge=.7)
    n=np.asarray(n,float)/np.linalg.norm(n); a=np.cross(n,(0,0,1)); a/=np.linalg.norm(a); b=np.cross(n,a); M=np.stack([a,b,n],0); an=rng.random()*6; c_,s_=np.cos(an),np.sin(an); M=np.array([[c_,s_,0],[-s_,c_,0],[0,0,1]])@M
    o=0
    for v,uv,e,r_,al in zip(t.v,t.uv,t.edge,t.rnd,t.along):
        q=[x[(x[:,0]>=o)&(x[:,0]<o+len(v))]-o for x in (np.vstack(t.q) if t.q else np.zeros((0,4),int),np.vstack(t.t) if t.t else np.zeros((0,3),int))]
        mb.add(np.asarray(p)+v@M,q[0],q[1],uv,e,r_,mat,al); o+=len(v)
def make_tehen(V,rng,mt,col):
    c0=bowl(0,1.); c1=bowl(np.pi,1.); c=np.array([0,(c0[1]+c1[1])/2]); z=(c0[2]+c1[2])/2-.0022; mb=MB()
    petal_disc(mb,c,z-.0008,.0285,.010,V['pet'],.0016,rng,cup=-.0034); petal_disc(mb,c,z+.0016,.0225,.010,16,.0020,rng,cup=-.0012)
    th=np.linspace(0,2*np.pi,240,endpoint=False); C=lambda r,zz:np.stack([c[0]+r*np.sin(th),c[1]-r*np.cos(th),zz+0*th],1)
    rope(mb,C(.0168,z+.0040),.0013,.0017,10,closed=True,squash=.75,edge=.5); petal_disc(mb,c,z+.0046,.0150,.008,12,.0024,rng,cup=.0016)
    rope(mb,C(.0104,z+.0075),.0009,.0013,9,closed=True,squash=.75,edge=.5)
    pr=np.array([(.0088,.003),(.0091,.0095),(.0099,.0108),(.0104,.0116),(.0101,.0124),(.0091,.0126),(.0083,.0120),(.0078,.0105),(.0076,-.004)]); pr=resample(np.c_[pr,0*pr[:,0]],26)[:,:2]
    P=np.stack([c[0]+pr[:,0:1]*np.sin(th),c[1]-pr[:,0:1]*np.cos(th),z+pr[:,1:2]+0*th],-1); mb.loft(P,cv=True,edge=ss(.008,.012,pr[:,1])[:,None]*.8); mb.obj(V['n']+'_tehen',[mt['gold']],col)
def sheet(P,Nn,th,roll,nr=7):
    """P [nu,nv,3] top surface, v runs to a free rolled lip. Returns closed section loops + index of the lip."""
    d=nrm(P[:,-1]-P[:,-2])[:,None]; n=Nn[:,-1][:,None]; a=np.linspace(0,np.pi*1.25,nr+2)[1:]; c=P[:,-1][:,None]-n*roll
    R=c+roll*(np.cos(a)[None,:,None]*n+np.sin(a)[None,:,None]*d); bot=(P-Nn*th)[:,::-1]; return np.concatenate([P,R,bot],1),P.shape[1],nr+1
def visor_surf(az,s,V):
    az=np.asarray(az);s=np.asarray(s); q=np.clip(np.abs(az)/1.17,0,1); L=.0125+.0525*(1-q**2.3)**.8+.0035*np.exp(-(az/.10)**2)*V['peak']
    root=bowl(az,0.); n=nrm(bowln(az,.01)*[1,1,0]); dr=nrm(n*[.80,1,0]); fl=np.clip(-s,0,1); o=np.clip(s,0,1)
    drop=.0205*(L/.068)**.7*(o**1.35)*(1+.10*np.cos(az*2)); hump=.0016*np.exp(-(az/.055)**2)*o*V['peak']+.0011*np.sin(np.pi*o)
    base=root+n*(.0030+.0022*(1-fl))[...,None]; base[...,2]+=.0025+fl*.0125
    base[...,0:2]-= (n*(fl*fl*.0006)[...,None])[...,0:2]
    P=base+dr*(L*o)[...,None]; P[...,2]+=hump-drop+.00045*np.sin(az*17+3*s+V['seed'])*o; return P
def make_visor(V,rng,mt,col):
    az=np.linspace(-1.17,1.17,221); s=np.r_[np.linspace(-1,-.12,7),np.linspace(-.05,.06,4),np.linspace(.09,1,28)]; A,S=np.meshgrid(az,s,indexing='ij'); P=visor_surf(A,S,V)
    e=1e-3; da=visor_surf(A+e,S,V)-visor_surf(A-e,S,V); ds=np.gradient(P,axis=1); N=nrm(np.cross(da,ds)); N*=np.sign(N[110,-5,2]); G,k,nr=sheet(P,N,.0015,.0017)
    ed=np.concatenate([.03+.5*np.exp(-(s+1)*14)+.42*np.exp(-((s-0)/.05)**2)+.55*ss(.955,1,s),np.linspace(1,.6,nr),np.zeros(len(s))])
    endw=.75*np.exp(-(1.17-np.abs(az))/.012); E=np.maximum(ed[None],endw[:,None])*(.93+.15*np.sin(az*31+V['seed']))[:,None]
    mb=MB(); mb.loft(G,cv=True,cap=(True,True),edge=E,uv=np.stack(np.broadcast_arrays(az[:,None],np.arange(G.shape[1])[None]/50.),-1),rnd=.5); o=mb.obj(V['n']+'_visor',[mt['lac'],mt['under']],col)
    nb=len(s); me=o.data; mi=np.zeros(len(me.polygons),'i'); nv=G.shape[1]; jj=np.arange(len(mi)); m=(jj<(len(az)-1)*nv)&((jj%nv)>k+nr-1); mi[m]=1; me.polygons.foreach_set('material_index',mi)
    mb=MB()
    for a in (-.80,-.34,.34,.80): p=visor_surf(a,-.45,V); dome(mb,p,nrm(bowln(a,.02)*[1,1,.0]),.0040,.0030,18,5,edge=.75)
    mb.obj(V['n']+'_visor_studs',[mt['gold'] if V['A'] else mt['lac']],col)
    if V['A']:  # thin gilt rim line sitting in the roll
        mb=MB(); tube(mb,resample(visor_surf(az*.995,1.,V)+N[:,-1]*.0003,900),.0008,7,edge=.5); mb.obj(V['n']+'_visor_rim',[mt['gold']],col)
PITCH=.0268; SL=.37
def lame_surf(k,az,h):
    """front surface of lame k at height h below its top edge"""
    o=.0062+k*(PITCH*SL+.0030)+SL*h+.0015*np.sin(np.pi*np.clip(h/.042,0,1)); fl=1+.10*(k/4)*np.sin(az)**2
    n=nrm(np.stack(np.broadcast_arrays(np.sin(az)/AX,-np.cos(az)/AY,0*az),-1)); r=bowl(az,0.)
    P=r+n*(o*fl)[...,None]; P[...,2]=zr(az)-.0015-k*PITCH-h+.0045*(k/4)*np.cos(az); return P
def lame_n(k,az,h,e=1e-3): 
    a=lame_surf(k,az+e,h)-lame_surf(k,az-e,h); b=lame_surf(k,az,h+e*.1)-lame_surf(k,az,h-e*.1); n=nrm(np.cross(b,a)); return n*np.where((n*np.stack(np.broadcast_arrays(np.sin(az),-np.cos(az),0*az),-1)).sum(-1)>0,1,-1)[...,None]
UF=np.array([-1,-.94,-.62,0,.62,.94,1.]); PF=np.array([0,.80,1.,.90,1.,.80,0])
def cord(mb,S,Nf,p0,p1,w,rng,off,mat,dive=.0024,nu=17,thick=.00115,rnd=None,cut=False,rel=None,m=0.,x0=None,atx=None):
    """flat braid p0 -> p1 on S(a,h). Pinched into a hole at each end. rel(x): relief it lies on, m: 0 loose .. 1 soaked and matted"""
    p0,p1=np.array(p0,float),np.array(p1,float); t=np.linspace(0,1,nu); t=(1-np.cos(np.pi*t))/2*.6+t*.4; nv=len(UF)
    L=np.linalg.norm(S(np.array(p1[0]),np.array(p1[1]))-S(np.array(p0[0]),np.array(p0[1]))); f=rng.random(4)*6.28
    wob=(rng.normal(0,.00020)*np.sin(np.pi*t)+rng.normal(0,.00012)*np.sin(2*np.pi*t+f[0]))/.13; a=p0[0]+(p1[0]-p0[0])*t+wob; h=p0[1]+(p1[1]-p0[1])*t
    C=S(a,h); N=Nf(a,h); T=nrm(np.gradient(C,axis=0)); B=nrm(np.cross(N,T)); end=(t*L if cut else np.minimum(t,1-t)*L); e=1-ss(.0002,.0030,end)
    ww=w*(1-.50*e)*(1+.03*np.sin(t*5+f[1])+.02*np.sin(t*13+f[2])); sl=(abs(rng.normal(0,.00030))+(rng.random()<.07)*rng.uniform(.0007,.0019))*(1-.8*m)
    tw=rng.normal(0,.055)+(rng.random()<.05)*rng.choice([-1,1])*rng.uniform(.35,.8)*np.sin(np.pi*t)**2+.05*np.sin(t*6+f[3]); th=thick*(1+.55*e)*(1-.18*m)
    if cut: ww=ww*(1-.80*ss(.45,1,t)); th=th*.8; sl=sl+0*t+.0035*t**3*rng.uniform(.4,1.4)
    base=np.zeros((nu,nv)) if rel is None else rel(x0+UF[None]*ww[:,None]/2*.96)
    if rel is not None: base=.55*base+.45*base.max(1,keepdims=True)
    dv=-dive*(1-ss(0,.0028,end)); side=UF[None]*ww[:,None]/2; tw=np.broadcast_to(tw,t.shape)
    lift=off+dv[:,None]+(sl*np.sin(np.pi*t)**2)[:,None]+base+PF[None]*th[:,None]+side*np.sin(tw)[:,None]
    P=C[:,None]+N[:,None]*lift[...,None]+B[:,None]*(side*np.cos(tw)[:,None])[...,None]
    mb.loft(P,uv=np.stack(np.broadcast_arrays((UF[None]+1)/2,(t*L)[:,None]),-1),edge=np.abs(UF)[None]**3*.6,mat=mat,rnd=np.clip(rng.normal(.5,.24),0,1) if rnd is None else rnd,along=m)
    return P[:,3],N,B
def fray(mb,p,d,n,rng,mat,count=5,L=.009):
    for _ in range(count):
        v=nrm(d+rng.normal(0,.35,3)+n*rng.uniform(.1,.6)); g=np.array([0,0,-1]); l=L*rng.uniform(.4,1.3); t=np.linspace(0,1,8)[:,None]; c=p+rng.normal(0,.0009,3)+v*t*l+g*(t**2)*l*rng.uniform(.2,.7)+np.sin(t*rng.uniform(4,9))*rng.normal(0,.0005,3)
        tube(mb,c,rng.uniform(.00007,.00013),4,mat=mat,cap=False,edge=.8)
def make_shikoro(V,rng,mt,col):
    for k in range(5):
        a0=np.radians(69+k*2.5); H=.041 if k<4 else .050; a=np.linspace(a0,2*np.pi-a0,800); c=lame_surf(k,a,np.full_like(a,.02)); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; at=lambda x:np.interp(x,d,a)
        n=int(round(d[-1]/V['scw'])); st=d[-1]/n; mb=MB(); nu,nh=8,10; u=np.linspace(0,1,nu)
        for i in range(n):
            w=st*1.42; x=(i+.5)*st+rng.normal(0,.00018); uu=(u-.5)*w; az=at(np.clip(x+uu,0,d[-1])); jt=rng.normal(0,.0004)
            top=.0010+.0042*np.clip(u-.12,0,1)**1.2+.0035*(np.clip(.16-u,0,1)/.16)**2+.0030*(np.clip(u-.86,0,1)/.14)**2+jt; bt=H-.0018*np.abs(2*u-1)**4+rng.normal(0,.0003)
            q=(np.linspace(0,1,nh)[:,None]); hh=top+(bt-top)*(q+.0*u); AZ=np.broadcast_to(az,hh.shape); S=lame_surf(k,AZ,hh); N=lame_n(k,AZ,hh)
            dome_=.00055*(1-(2*u-1)**2)+.0013*(1-u)*V['ovl']+rng.normal(0,.00012); rnde=-.0009*(1-ss(0,.09,q))-.0009*(ss(.93,1,q)); F=S+N*(dome_+rnde-.0009*np.abs(2*u-1)**8)[...,None]; Bk=S+N*(-.0012+.0013*(1-u)*V['ovl']-rnde)[...,None]
            G=np.concatenate([F,Bk[:,::-1]],1); ed=.05+.85*np.maximum(1-ss(0,.07,q),ss(.955,1,q))+.55*(np.abs(2*u-1)>.99); E=np.concatenate([np.clip(ed,0,1),np.zeros_like(ed)],1)
            mb.loft(G,cv=True,cap=(True,True),edge=E,mat=0,rnd=np.clip(rng.normal(.5,.2),0,1))
        Sf=lambda az,h:lame_surf(k,az,h); Nf=lambda az,h:lame_n(k,az,h); cw=V['cw']; pw=st*1.42
        def rel(x):                                                      # outer relief of the overlapping scales
            x=np.asarray(x); r=np.full(x.shape,-.0005); i0=np.floor(x/st)
            for q in (-1,0,1):
                uu=(x-(i0+q+.5)*st)/pw+.5; r=np.maximum(r,np.where((uu>=0)&(uu<=1),.00055*(1-(2*uu-1)**2)+.0013*(1-uu)*V['ovl'],-1))
            return r
        m=int((d[-1]-.008)/(cw*.885)); cs=(d[-1]-.008)/m; hb=.0372 if k<4 else .0262
        ph=rng.random(5)*6.28; xs=.004+(np.arange(m)+.5)*cs; mt_=ss(.15,.95,np.sin(xs*38+ph[0])*.6+np.sin(xs*97+ph[1])*.5+np.sin(xs*211+ph[2])*.35)   # soaked, matted stretches
        xs=xs+mt_*.0009*np.sin(xs*520+ph[3])+rng.normal(0,.00030,m); broken=set(rng.choice(m,V['broken'],replace=False).tolist()); hole=np.linspace(0,2*np.pi,8,endpoint=False)
        for i in range(m):
            x=float(xs[i]); z0=.0074+rng.normal(0,.00035); z1=hb+rng.normal(0,.0004); az=float(at(x)); az1=float(at(np.clip(x+rng.normal(0,.0005),0,d[-1]))); mm_=float(mt_[i])
            hc=Sf(np.array(az),np.array(z0+.0008)); hn=Nf(np.array(az),np.array(z0)); hb_=nrm(np.cross(hn,(0,0,1))); ht=np.cross(hb_,hn); hp=hc+hn*float(rel(np.array(x))+.00018)
            mb.add(np.vstack([hp+(np.cos(hole)[:,None]*hb_*.0011+np.sin(hole)[:,None]*ht*.0013),hp]),None,[(q,(q+1)%8,8) for q in range(8)],mat=3)
            if i in broken:
                zz=z0+(z1-z0)*rng.uniform(.4,.7); C,N,B=cord(mb,Sf,Nf,(az,z0),(az,zz),cw*.94,rng,.0002,1,nu=14,cut=True,rel=rel,x0=x); [fray(mb,C[j],nrm(C[-1]-C[-4]),N[-1],rng,1,c_,.008) for j,c_ in ((-6,5),(-4,9),(-2,14))]; continue
            C,N,B=cord(mb,Sf,Nf,(az,z0),(az1,z1),cw*rng.uniform(.93,1.07),rng,.0002+.00035*(i%2)*(1-mm_),1,rel=rel,x0=x,m=mm_)
            if rng.random()<.14+.18*mm_: j=rng.integers(4,13); fray(mb,C[j]+B[j]*cw*.4*rng.choice([-1,1]),B[j]*rng.choice([-1,1])-np.array([0,0,mm_]),N[j]*(1-mm_*.8),rng,1,rng.integers(1,4),.0055)
        if k==4:                                                        # hishinui: two rows of crossed knots
            mm=int((d[-1]-.012)/.0135); cc=(d[-1]-.012)/mm
            for r in range(2):
                for i in range(mm):
                    x=.006+(i+.5)*cc; za=.0302+r*.0085; rr=np.clip(rng.normal(.5,.2),0,1)
                    for sg in (1,-1):
                        cord(mb,Sf,Nf,(float(at(x-sg*.0050)),za+rng.normal(0,.0003)),(float(at(x+sg*.0050)),za+.0062+rng.normal(0,.0003)),.0032,rng,.0008+(sg<0)*.0007,2,nu=9,thick=.0008,rnd=rr)
        for sg,ae in ((1,a0),(-1,2*np.pi-a0)):                           # bound front edge
            h=np.linspace(.003,H-.002,60); c=lame_surf(k,np.full(60,ae),h); nn=lame_n(k,np.full(60,ae),h); tube(mb,resample(c+nn*.0006,140),.0016,8,edge=.7,mat=0,rnd=.4)
        mb.obj(f"{V['n']}_lame{k+1}",[mt['lac2'],mt['silk'],mt['hishi'],mt['hole']],col,pivot=(0,.03,1.684-k*PITCH))
def make_fukigaeshi(V,rng,mt,col):
    for sg,nm in ((1,'L'),(-1,'R')):
        na,nb=60,42; a=np.linspace(0,1,na); b=np.linspace(0,1,nb); A,B=np.meshgrid(a,b,indexing='ij'); W,Ht=V['fk']
        az=np.radians(69.); base=lame_surf(0,np.array(az),np.array(.010)); st=np.array([base[0]+.0015,base[1]-.001]); ln=A*(W+.018)
        # in plan: short tangent run forward, tight fold, then sweep outward and slightly back
        ang=np.radians(-100)+np.radians(V['fold'])*ss(.004,.021,ln)+np.radians(16)*A**2; dl=ln[1,0]-ln[0,0]; px=st[0]+np.cumsum(np.cos(ang)*dl,0)-np.cos(ang)*dl; py=st[1]+np.cumsum(np.sin(ang)*dl,0)-np.sin(ang)*dl
        cr=V['corner']; hi=.5+.5*ss(0,.55,A); rt=np.clip((A-(1-cr))/cr,0,1); shr=1-np.sqrt(np.clip(1-rt**2,0,1)); zt=1.694+(V['ftop']-1.694)*ss(0,.5,A)-shr*Ht*.40; zb=1.653-(1.653-V['fbot'])*ss(0,.5,A)+shr*Ht*.34; z=zb+(zt-zb)*B
        fl=(z-1.675)*.20*ss(.1,.6,A); P=np.stack([px+fl*.8,py+fl*-.35+.0012*np.sin(3*A+4*B+V['seed']),z],-1)
        n=nrm(np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1))); n*=np.sign(-n[na*2//3,nb//2,1]); P[...,0]*=sg; n[...,0]*=sg; th=.0022
        I=[(i,0) for i in range(na)]+[(na-1,j) for j in range(1,nb)]+[(i,nb-1) for i in range(na-2,-1,-1)]+[(0,j) for j in range(nb-2,0,-1)]
        mb=MB(); dE=np.minimum(np.minimum(A,1-A)*(W+.018),np.minimum(B,1-B)*(zt-zb)); ed=.75*(1-ss(0,.006,dE))+.25*np.exp(-((ln-.012)/.006)**2)
        uv=np.stack([ln/.075,z/.075],-1)+V['seed']*.13; mb.loft(P,edge=ed,mat=0,uv=uv,rnd=.5); mb.loft(P-n*th,edge=ed,mat=1,uv=uv,rnd=.5)
        rim=np.array([P[i]-n[i]*th*.5 for i in I]); rope(mb,rim,.00185,.0026,11,closed=True,step=.00045,mat=2,squash=.85,edge=.50)
        ins=[(4,3)]; q=[]; m=6
        for i in range(m,na-m): q.append(P[i,m]+n[i,m]*.0004)
        for j in range(m,nb-m): q.append(P[na-1-m,j]+n[na-1-m,j]*.0004)
        for i in range(na-m-1,m,-1): q.append(P[i,nb-1-m]+n[i,nb-1-m]*.0004)
        rope(mb,np.array(q),.00085,.0016,7,step=.00036,mat=3,squash=.75,edge=.4)      # twisted stitch line
        ci,cj=int(na*.62),nb//2; p,nn=P[ci,cj],n[ci,cj]; rosette(mb,p,nn,.0092,rng,9,2)
        for (i,j) in ((int(na*.42),9),(int(na*.42),nb-10),(na-12,12),(na-12,nb-14)): dome(mb,P[i,j],n[i,j],.0019,.0014,20,5,edge=.7,mat=2)
        mb.obj(f"{V['n']}_fukigaeshi_{nm}",[mt['leather'],mt['lac2'],mt['gold'],mt['stitch']],col,pivot=P[0,nb//2])
def make_crest(V,rng,mt,col):
    nu,nv=241,15; th=np.linspace(-1,1,nu); q=np.abs(th); tm=np.radians(97); a,b=.184,.262; zc=1.734+b; x=a*np.sin(th*tm); z=zc-b*np.cos(th*tm); C=np.stack([x,0*x,z],1); T=nrm(np.gradient(C,axis=0)); Nn=np.stack([-T[:,2],0*x,T[:,0]],1)
    w=.0445*(1-ss(0,1.02,q)*.86)*np.where(q>.985,np.sqrt(np.clip(1-((q-.985)/.0152)**2,0,1)),1)+.0004; w*=1+.012*np.sin(th*23+1)+.008*np.sin(th*61)
    v=np.linspace(-1,1,nv); hx=.0019*(1-.45*q); bev=(1-np.abs(v)**7*.72); F=C[:,None]+Nn[:,None]*(v[None]*w[:,None]/2)[...,None]; dent=.00035*np.sin(th*37)[:,None]*np.sin(v*4+th[:,None]*9)
    ey=np.array([0,1.,0]); f=F-ey*((hx[:,None]*bev[None])+dent)[...,None]; bk=F+ey*(hx[:,None]*bev[None])[...,None]; G=np.concatenate([f,bk[:,::-1]],1)
    ed=np.concatenate([np.tile(.08+.85*np.abs(v)**9,(nu,1)),np.tile(.08+.85*np.abs(v)**9,(nu,1))],1); y0=-.1945; lean=.10; G[...,1]=G[...,1]+y0-(G[...,2]-1.712)*lean+.045*(G[...,0]/a)**2*.55+.0025*np.sin(G[...,0]*14)
    G[...,2]+=.0022*np.sin(G[...,0]*8); mb=MB(); mb.loft(G,cv=True,cap=(True,True),edge=ed,rnd=.5); 
    mb.obj(V['n']+'_crest',[mt['leaf']],col,pivot=(0,y0,1.712))
    # fitting: forked socket (haraidate) riveted to visor + bowl, and a rosette holding the crescent
    mb=MB(); box=lambda c,hx,hy,hz,tz=0,mat=0:rbox(mb,np.array(c,float),hx,hy,hz,tz,mat)
    box((0,-.1865,1.7105),.0085,.0036,.0165); box((0,-.1935,1.7185),.0055,.0020,.0215); rosette(mb,np.array((0,-.1994,1.733)),(0,-1,-.10),.0108,rng,10)
    c=catmull([(0,-.1835,1.700),(0,-.1835,1.7155),(0,-.1765,1.7265),(0,-.1665,1.7330)],10); P=np.stack([np.stack([c[:,0]+sx,c[:,1]+oy,c[:,2]+oy],1) for sx,oy in ((-.0062,-.0008),(.0062,-.0008),(.0062,.0008),(-.0062,.0008))],1); mb.loft(P,cv=True,cap=(True,True),edge=.5); dome(mb,np.array((0,-.1675,1.7335)),(0,-.8,.6),.0028,.002,12,4,edge=.7)
    mb.obj(V['n']+'_crest_fitting',[mt['gold']],col)
def rbox(mb,c,hx,hy,hz,tz=0,mat=0,r=.0009):
    a=np.linspace(0,2*np.pi,24,endpoint=False)+np.pi/24; cx=np.sign(np.cos(a))*(hx-r)+r*np.cos(a)*1.0; cy=np.sign(np.sin(a))*(hy-r)+r*np.sin(a); ls=[]
    for z,s in ((-hz,.0),(-hz,.86),(-hz+r*.4,.97),(-hz+r,1),(0,1),(hz-r,1),(hz-r*.4,.97),(hz,.86),(hz,0)): ls.append(np.stack([c[0]+cx*s,c[1]+cy*s,np.full(24,c[2]+z)],1))
    mb.loft(np.array(ls),cv=True,edge=np.array([.1,.6,.95,.7,.15,.7,.95,.6,.1])[:,None],mat=mat)
def make_horns(V,rng,mt,col):
    for sg,nm in ((1,'L'),(-1,'R')):
        K=np.array([(.086,-.077,1.716),(.112,-.082,1.722),(.158,-.090,1.731),(.212,-.099,1.757),(.254,-.105,1.812),(.272,-.104,1.882),(.270,-.096,1.948),(.251,-.082,2.008),(.219,-.064,2.058)]); K[2:]+=rng.normal(0,.0022,(len(K)-2,3))
        C0=resample(catmull(K,40),4000); s=np.linspace(0,1,600)**1.30; C=np.stack([np.interp(s,np.linspace(0,1,4000),C0[:,i]) for i in range(3)],1); r=.0278*(1-s)**.52*(1-.16*s)+.0020; r*=1+.02*np.sin(s*17+sg)
        T,N,B=frames(C); th=np.linspace(0,2*np.pi,54,endpoint=False); tw=.9*s; g=np.zeros((len(s),len(th))); x=.045
        while x<.74:      # growth rings: wavy, irregular, strong on the outer face, dying out round the back, some only partial
            p1,p2,p3=rng.random(3)*6.28; wd=rng.uniform(.0040,.0130); lip=rng.uniform(.0010,.0026); arc=np.clip(.52+.48*np.cos(th-.6+rng.normal(0,.45)),0,1)**rng.uniform(.6,1.8)*(.75+.25*np.sin(3*th+p3))
            u=s[:,None]-x-.0065*np.sin(th+p1)[None]-.0022*np.sin(3*th+p2)[None]-.0009*np.sin(9*th+p3)[None]
            g=np.maximum(g,np.where(u<0,np.exp(np.minimum(u,0)/lip),np.exp(-np.maximum(u,0)/wd))*rng.uniform(.25,1.1)*arc[None]*(1-ss(.30,.78,s))[:,None]); x+=rng.uniform(.006,.030)*(1+.6*x)
        a=th[None]+tw[:,None]; sec=1+.10*np.cos(2*th)[None]+.045*np.cos(3*th+.5)[None]; ring=.0021*g; lon=.00022*np.sin(th*19+s[:,None]*9)*(1-s[:,None])+.00035*np.sin(th*11+s[:,None]*5)[...]*(1-s[:,None])
        chip=np.zeros((len(s),len(th)))
        for _ in range(9):
            cs_,ct=rng.uniform(.05,.55),rng.random()*6.28; ds=(s[:,None]-cs_)*.50/rng.uniform(.0035,.0080); dt=np.angle(np.exp(1j*(th[None]-ct)))*r[:,None]/rng.uniform(.0025,.0055); q=np.hypot(ds,dt)+.22*np.sin(np.arctan2(dt,ds)*5+ct*3); chip=np.maximum(chip,1-ss(.72,1.0,q))
        R=r[:,None]*sec+ring+lon-chip*rng.uniform(.0009,.0015); P=C[:,None]+R[...,None]*(np.cos(a)[...,None]*N[:,None]*1.12+np.sin(a)[...,None]*B[:,None]*.86); P[...,0]*=sg
        mb=MB(); mb.loft(P,cv=True,cap=(True,True),uv=np.stack(np.broadcast_arrays(th[None]/(2*np.pi),s[:,None]),-1),edge=np.maximum(np.clip(g,0,1)*.55,chip),along=s[:,None],rnd=.5); mb.obj(f"{V['n']}_horn_{nm}",[mt['horn']],col,pivot=K[0]*[sg,1,1])
        mb=MB(); k_=int(np.argmin(abs(s-.0825))); c=resample(C[:k_],52)-T[0]*.006; prof=np.array([(0,.0060),(2,.0066),(4,.0050),(8,.0034),(20,.0030),(34,.0030),(38,.0038),(41,.0052),(44,.0050),(46,.0030),(47,.0006)]); rr=np.interp(np.arange(52),prof[:,0],prof[:,1]); j=np.arange(48)   # gilt socket
        ix=np.linspace(0,k_-1,52); rs=np.interp(ix,np.arange(len(r)),r); N=N[ix.astype(int)]; B=B[ix.astype(int)]; a=a[ix.astype(int)]; R=rs[:48,None]*sec[:1]+rr[:48,None]; P=c[:48,None]+R[...,None]*(np.cos(a[:48])[...,None]*N[:48,None]*1.10+np.sin(a[:48])[...,None]*B[:48,None]*.89); P[...,0]*=sg
        mb.loft(P,cv=True,edge=np.interp(j,[0,3,8,36,41,47],[.4,.8,.15,.15,.85,.6])[:,None]); 
        for q in range(6): an=q*np.pi/3; i=20; d=np.cos(an)*N[i]+np.sin(an)*B[i]; p=c[i]+d*(rs[i]*1.0+.0058); p=p*[sg,1,1]; dome(mb,p,d*[sg,1,1],.0024,.0018,10,3,edge=.8)
        mb.obj(f"{V['n']}_horn_socket_{nm}",[mt['gold']],col,pivot=K[0]*[sg,1,1])
def make_chincord(V,rng,mt,col):
    r=.0033; mb=MB(); rip=lambda th,s:.00022*np.sin(s*2*np.pi/.0045+th*2)+.00022*np.sin(s*2*np.pi/.0045-th*2)+.00010*np.sin(s*170)
    kc=np.array([0,-.1815,1.486]); u=.0072
    for sg in (1,-1):
        z=lambda v:v*u*.55*sg    # reef knot half: standing part, bight round the other half, tail
        knot=[(-2.4,.42,.6),(-1.0,.42,.75),(.1,.72,.35 if sg>0 else .1),(1.0,.95,-.55),(1.75,.45,-.75),(1.75,-.45,-.75),(1.0,-.95,-.55),(.1,-.72,-.1 if sg>0 else -.35),(-1.0,-.42,.75),(-2.0,-.62,.9)]
        kn=[kc+np.array([-x*u*sg,(-h*u*.62*sg),y*u]) for x,y,h in knot]
        head=[(.097,-.060,1.690),(.0985,-.074,1.655),(.0955,-.090,1.600),(.0805,-.1125,1.547),(.055,-.143,1.507)]; head=[np.array(p)*[sg,1,1] for p in head]
        e=kn[-1]; dx=.012 if sg>0 else .016; L=.098 if sg>0 else .081; tail=[e+np.array([sg*dx*.5,-.004,-.010]),e+np.array([sg*dx*.8,-.007,-.034]),e+np.array([sg*dx*.55,-.005,-.034-L*.45]),e+np.array([sg*dx*.75,-.002,-.034-L])]
        G=np.array(json.load(open(P('work/KABUTO/guard.json')))['A' if V['A'] else 'B']); C=catmull(np.array(head+kn+tail),26); nt=len(C)-26*len(tail)-1; w=ss(0,30,np.arange(len(C))-nt); lim=np.minimum.accumulate(np.interp(C[::-1,2],G[:,0],G[:,1]))[::-1]*0+np.interp(C[:,2],G[:,0],G[:,1])-.0052; C[:,1]=C[:,1]*(1-w)+np.minimum(C[:,1],lim)*w; C+=np.stack([np.sin(np.linspace(0,30,len(C))+i*2)*.0004 for i in range(3)],1); C=resample(C,step=.00075)
        tube(mb,C,r,12,ripple=rip,squash=.92,edge=.25,rnd=.45+.1*sg,mat=0); p=C[-1]; dn=nrm(C[-1]-C[-12])
        tube(mb,resample(np.array([p-dn*.010,p+dn*.001]),40),.0040,14,ripple=lambda th,s:.00035*np.abs(np.sin(s*np.pi/.0011)),mat=1,edge=.3)       # whipping
        for _ in range(120):                                                                                                                         # silk tuft
            q=rng.normal(0,.0013,3); q-=dn*q.dot(dn); l=rng.uniform(.022,.033); t=np.linspace(0,1,7)[:,None]; c=p+q*(1+1.9*t**1.3)+dn*t*l+rng.normal(0,.0007,3)*np.sin(t*rng.uniform(3,7)); tube(mb,c,.00026,3,mat=0,cap=False,edge=.8)
    mb.obj(V['n']+'_chincord',[mt['cord'],mt['stitch']],col,pivot=(0,-.1815,1.486))
def make_back_ring(V,rng,mt,col):
    """ring on the back of the bowl with a cord bow and tassels"""
    az=np.pi; t=.17; n=bowln(az,t); p=bowl(az,t)+n*.0016; mb=MB(); dome(mb,p-n*.001,n,.0062,.0030,20,5,edge=.6,mat=2); th=np.linspace(0,2*np.pi,48,endpoint=False)
    c=p+n*.0045+np.array([0,.0012,-.0075]); tube(mb,np.stack([c[0]+.0082*np.cos(th),c[1]+0*th+.0015*np.sin(th),c[2]+.0082*np.sin(th)],1),.0011,9,closed=True,mat=2,edge=.5)
    k=c+np.array([0,.0065,-.0085]); r=.0021; rip=lambda th,s:.00015*np.sin(s*2*np.pi/.003+th*2)+.00015*np.sin(s*2*np.pi/.003-th*2)
    ol=lambda x,z:np.array([x,0,z])
    def out(P):   # drape on the outside of bowl / first lame
        P=np.array(P,float); y=np.array([lame_surf(0,np.array(np.pi),np.array(max(0.,1.668-.0015-q[2])))[1] if q[2]<1.668 else bowl(np.pi,np.clip((q[2]-1.668)/.2,0,1))[1] for q in P]); P[:,1]=np.maximum(P[:,1],y+.0050-9*P[:,0]**2*.45); return P
    for sg in (1,-1):
        lp=[k,k+ol(sg*.010,.006),k+ol(sg*.026,.004),k+ol(sg*.033,-.010),k+ol(sg*.022,-.019),k+ol(sg*.008,-.007),k+ol(0,.0015)]
        C=out(catmull(np.array(lp),20)); C[:,1]+=.0015*sg*np.sin(np.linspace(0,np.pi,len(C)))+.001; tube(mb,resample(C,step=.0009),r,9,ripple=rip,mat=0,edge=.25)
        L=.050 if sg>0 else .058; tl=out(catmull(np.array([k+ol(0,.001),k+ol(sg*.006,-.012),k+ol(sg*.009,-.030),k+ol(sg*.008,-L)]),24)); tl[:,1]+=.0015; C=resample(tl,step=.0009); tube(mb,C,r,9,ripple=rip,mat=0,edge=.25); e=C[-1]
        tube(mb,e+np.linspace(-.004,.005,16)[:,None]*np.array([0,0,-1]),.0030,12,ripple=lambda th,s:.0003*np.abs(np.sin(s*np.pi/.0011)),mat=1,edge=.3)
        for _ in range(90):
            q=rng.normal(0,.0010,3)*[1,1,0]; l=rng.uniform(.018,.026); u=np.linspace(0,1,8)[:,None]; tube(mb,e+[0,0,-.004]+q*(1+2.2*u**1.3)+np.array([0,.25,-1])*u*l+rng.normal(0,.0006,3)*np.sin(u*rng.uniform(3,7)),.00026,3,mat=0,cap=False,edge=.8)
    th=np.linspace(0,2*np.pi,40,endpoint=False)
    for dz in (-.0022,.0022): tube(mb,np.stack([k[0]+.0050*np.cos(th),k[1]+.0022+.0036*np.sin(th),k[2]+dz+.0009*np.sin(th*2)],1),.0021,10,closed=True,mat=0,edge=.25,ripple=rip)
    mb.obj(V['n']+'_back_tassel',[mt['cord'],mt['stitch'],mt['gold']],col,pivot=c)
# ---------------------------------------------------------------- variants
BI=img('KABUTO_braid',braid_img())
def variant(A):
    N='KABUTO_'+('A' if A else 'B'); m={}
    m['hole']=plain(N+'_hole',(.0014,.0011,.0009),.95)
    if A:
        m['lac']=lacquer(N+'_lacquer',(.0036,.0031,.0031),(.0080,.0062,.0052),(.022,.0120,.0070),(.062,.038,.023),th=.59,th2=.76,flat=.685,coat_r=.06,grime=.8,dirt=(.030,.022,.015))
        m['lac2']=lacquer(N+'_lacquer_scales',(.0036,.0031,.0031),(.0085,.0064,.0053),(.024,.0125,.0072),(.055,.034,.021),th=.60,th2=.86,flat=.69,coat_r=.09,seed=3.,grime=.6,dirt=(.026,.019,.013))
        m['under']=lacquer(N+'_visor_under',(.095,.0095,.0055),(.150,.019,.009),(.016,.009,.007),(.05,.035,.025),th=.70,th2=1.0,flat=.70,coat_r=.16,seed=5.)
        m['silk']=silk(N+'_silk',BI,(.0019,.0021,.0031),(.0052,.0058,.0085),dirt=(.0125,.0095,.0068),sheen=.02); m['hishi']=silk(N+'_silk_knots',BI,(.050,.006,.005),(.11,.014,.010),sheen=.08); m['cord']=silk(N+'_cord',BI,(.055,.006,.0055),(.12,.014,.010),sheen=.08,repeat_w=2.,rep_v=1/.0065)
        m['stitch']=silk(N+'_stitch',BI,(.10,.075,.045),(.22,.17,.10)); m['gold']=gold(N+'_gilt_copper',(.50,.30,.11),(.075,.033,.016),wear=.60,rough=.30,hammer=.12,metalunder=True); m['leaf']=gold(N+'_gold_leaf',(.52,.365,.155),(.070,.022,.012),wear=.525,rough=.27,hammer=1.)
        m['leather']=leather(N+'_leather',img(N+'_pattern',leather_img(1)),(.013,.0115,.0145),(.115,.092,.062)); m['lining']=plain(N+'_lining',(.035,.022,.014))
        V=dict(n=N,A=1,seed=1.3,ribs=48,rivt=[.17,.31,.46,.60],rivr=.00125,rivh=.55,pet=24,peak=1.,scw=.0087,ovl=1.,cw=.0056,broken=1,fk=(.040,.060),fold=128,corner=.62,ftop=1.724,fbot=1.649)
    else:
        m['lac']=lacquer(N+'_lacquer',(.027,.0041,.0033),(.060,.0070,.0049),(.0085,.0060,.0055),(.080,.055,.040),th=.50,th2=.80,flat=.662,crackle=.8,coat_r=.09,seed=11.,grime=1.,dirt=(.022,.015,.011))
        m['lac2']=lacquer(N+'_lacquer_scales',(.027,.0041,.0033),(.056,.0068,.0048),(.0085,.0060,.0055),(.075,.050,.035),th=.56,th2=.92,flat=.675,crackle=.6,coat_r=.11,seed=14.,grime=.9,dirt=(.022,.015,.011))
        m['under']=lacquer(N+'_visor_under',(.0060,.0045,.0042),(.013,.009,.007),(.03,.018,.012),(.05,.035,.025),th=.70,th2=1.0,flat=.72,coat_r=.14,seed=5.)
        m['silk']=silk(N+'_silk',BI,(.080,.067,.050),(.165,.140,.104),sheen=.12,dirt=(.058,.042,.027)); m['hishi']=silk(N+'_silk_knots',BI,(.080,.067,.050),(.160,.136,.102),dirt=(.07,.052,.034)); m['cord']=silk(N+'_cord',BI,(.090,.074,.054),(.180,.153,.114),dirt=(.10,.078,.053),repeat_w=2.,rep_v=1/.0065)
        m['stitch']=silk(N+'_stitch',BI,(.05,.035,.02),(.12,.09,.055)); m['gold']=gold(N+'_gilt_copper',(.43,.245,.085),(.055,.030,.018),wear=.53,rough=.33,hammer=.15,seed=4.,metalunder=True); m['horn']=horn(N+'_horn')
        m['leather']=leather(N+'_leather',img(N+'_pattern',leather_img(2)),(.120,.072,.038),(.012,.009,.0075)); m['lining']=plain(N+'_lining',(.03,.018,.013))
        V=dict(n=N,A=0,seed=4.1,ribs=36,rivt=[.15,.235,.32,.405,.49,.575,.66],rivr=.0021,rivh=.80,pet=20,peak=.3,scw=.0094,ovl=1.15,cw=.0060,broken=2,fk=(.043,.064),fold=122,corner=.42,ftop=1.690,fbot=1.634)
    col=coll(N); rng=np.random.default_rng(7 if A else 19)
    make_bowl(V,rng,m,col); make_tehen(V,rng,m,col); make_visor(V,rng,m,col); make_shikoro(V,rng,m,col); make_fukigaeshi(V,rng,m,col); make_chincord(V,rng,m,col); make_back_ring(V,rng,m,col)
    if A: make_crest(V,rng,m,col)
    else: make_horns(V,rng,m,col)
    print(N,'faces',{o.name[9:]:len(o.data.polygons)//1000 for o in col.objects},sum(len(o.data.polygons) for o in col.objects),'t',round(time.time()-t0,1)); return col
def cpu_ao(objs,dist=.007,rays=8):
    """occlusion by ray casts on one CPU core (no GPU needed), smoothed over the mesh edges"""
    from mathutils.bvhtree import BVHTree
    Vs=[];Fs=[];Ns=[];off=0
    for o in objs:
        me=o.data; n=len(me.vertices); v=np.empty(n*3,'f'); me.vertices.foreach_get('co',v); nn=np.empty(n*3,'f'); me.vertex_normals.foreach_get('vector',nn)
        t=np.empty(len(me.loop_triangles)*3,'i'); me.loop_triangles.foreach_get('vertices',t); Vs.append(v.reshape(-1,3)); Ns.append(nn.reshape(-1,3)); Fs.append(t.reshape(-1,3)+off); off+=n
    V=np.vstack(Vs); N=np.vstack(Ns); F=np.vstack(Fs); bvh=BVHTree.FromPolygons(V.tolist(),F.tolist(),all_triangles=True); print('bvh',len(V),round(time.time()-t0,1))
    r=np.random.default_rng(1); occ=np.zeros(len(V),'f'); a=nrm(np.cross(N,np.where(np.abs(N[:,2:3])<.9,[[0,0,1.]],[[1.,0,0]]))); b=np.cross(N,a); O=(V+N*.00025).tolist(); cast=bvh.ray_cast
    for k in range(rays):
        u=(k+r.random(len(V)))/rays; ph=2*np.pi*((k*.618+r.random(len(V))*.35)%1); q=np.sqrt(u); D=(a*(q*np.cos(ph))[:,None]+b*(q*np.sin(ph))[:,None]+N*np.sqrt(1-u)[:,None]).tolist()
        occ+=np.fromiter((0. if (h:=cast(o,d,dist)[3]) is None else 1.-h/dist*.6 for o,d in zip(O,D)),'f',len(V))
    ao=1-occ/rays; out={}; o0=0
    for o in objs:
        n=len(o.data.vertices); x=ao[o0:o0+n]; e=np.empty(len(o.data.edges)*2,'i'); o.data.edges.foreach_get('vertices',e); e=e.reshape(-1,2)
        for _ in range(2):
            w=np.bincount(e.ravel(),minlength=n)+1.; x=(x+np.bincount(e[:,0],x[e[:,1]],n)+np.bincount(e[:,1],x[e[:,0]],n))/w
        out[o.name]=x.astype('f'); o0+=n
    return out
if __name__=='__main__':
    np.random.seed(5); ON=[x for x in ARG if x in 'AB'] or ['A','B']; cols=[variant(x=='A') for x in ON]
    import hashlib, os
    if '--check' in ARG: print('CHECK OK',round(time.time()-t0,1)); sys.exit()
    os.makedirs(P('work/KABUTO/ao'),exist_ok=True); allo=[o for c in cols for o in c.objects]; todo=[]
    def geo(o): v=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',v); return P('work/KABUTO/ao',hashlib.md5(v.tobytes()).hexdigest()+'.npy')
    H={c.name:hashlib.md5(''.join(geo(o) for o in c.objects).encode()).hexdigest() for c in cols}
    for o in allo:
        a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=a
    for c in cols:                      # occlusion = dirt mask, cached per variant until the geometry changes
        f=P('work/KABUTO/ao',H[c.name]+'.npz')
        if os.path.exists(f):
            z=np.load(f)
            for o in c.objects: o.data.attributes['ao'].data.foreach_set('color',np.repeat(z[o.name],4).astype('f'))
            print('ao cached',c.name); continue
        D=cpu_ao(c.objects)
        for o in c.objects: o.data.attributes['ao'].data.foreach_set('color',np.repeat(D[o.name],4).astype('f'))
        np.savez(f,**D); print('ao baked',c.name,round(time.time()-t0,1))
    for o in allo: o.hide_render=False
    if FINAL: publish('KABUTO')
    print('BUILD',round(time.time()-t0,1))
    # --shoot tag A:front,q B:q [neutral] [full] [bare]
    if '--shoot' in ARG:
        import kshoot as shot; k=ARG.index('--shoot'); tag=ARG[k+1]
        for w in ARG[k+2:]:
            if ':' in w and w[0] in 'AB': shot.shoot(w[0],w[2:].split(','),tag,'neutral' in ARG,'full' in ARG,'bare' not in ARG)
        print('ALL',round(time.time()-t0,1))
