"""Mughal architecture kit on a2lib.Build. x along a wall, +y outward, z up. Material slots shared by every building:
0 wall, 1 inlay spandrel, 2 calligraphy, 3 border, 4 jali/window, 5 gold, 6 dome, 7 dark seam shaft, 8 trim, 9 paving, 10 dado, 11 niche vault, 12 deep shadow"""
import numpy as np,math
import a2lib as A
def T(x=0,y=0,z=0,rz=0.): return A.rotz(rz,(x,y,z))
def arch(w,hs,ht,n=14):
    """right half of a four-centred arch from the springing (w/2,hs) up to the apex (0,ht)"""
    u=np.linspace(0,1,n+1)**1.8;f=(1-(1-u)**2.5)**.60;f=f*.955+.045*u**7;return np.stack([w/2*(1-u),hs+(ht-hs)*f],1)
def prof(w,hs,ht,n=14): a=arch(w,hs,ht,n);return np.r_[a,a[::-1][1:]*[-1,1]]         # right to left over the top
def panel(B,M,W,H,w,hs,ht,mat=0,span=None,x0=0.,z0=0.,n=14,y=0.):
    """wall W x H with an arched opening; span = material of the spandrel above the springing"""
    p=prof(w,hs,ht,n);sm=mat if span is None else span;a,b=W/2,w/2
    def q(x1,x2,z1,z2,m):
        if x2-x1>1e-4 and z2-z1>1e-4: B.add([(x1,y,z1),(x2,y,z1),(x2,y,z2),(x1,y,z2)],quads=[(3,2,1,0)],mat=m,M=M,uv=[(x1,z1),(x2,z1),(x2,z2),(x1,z2)])
    q(-a,-b,z0,hs,mat);q(b,a,z0,hs,mat);q(-a,-b,hs,H,sm);q(b,a,hs,H,sm);m=len(p);v=np.r_[np.c_[p[:,0],np.full(m,y),p[:,1]],np.c_[p[:,0],np.full(m,y),np.full(m,H)]];i=np.arange(m-1);B.add(v,quads=np.stack([i,i+1,i+1+m,i+m],1)[:,::-1] if 0 else np.stack([i+m,i+1+m,i+1,i],1)[:,::-1],mat=sm,M=M,uv=v[:,[0,2]])
def reveal(B,M,w,hs,ht,d,mat=8,n=14,y=0.,z0=0.,flip=False):
    """inner surface of an arch, d deep"""
    p=prof(w,hs,ht,n);p=np.r_[[[w/2,z0]],p,[[-w/2,z0]]];L=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];P=np.stack([np.c_[p[:,0],np.full(len(p),y),p[:,1]],np.c_[p[:,0],np.full(len(p),y-d),p[:,1]]],0);B.grid(P,mat,uv=np.stack([np.repeat(L[None],2,0),np.stack([L*0,L*0+d])],-1),smooth=False,M=M,flip=flip)
def rim(B,M,w,hs,ht,t,d,mat=8,n=14,y=0.,z0=0.):
    """raised moulding that follows the arch (rope moulding)"""
    p=prof(w,hs,ht,n);p=np.r_[[[w/2,z0]],p,[[-w/2,z0]]];q=prof(w+2*t,hs,ht+t*1.5,n);q=np.r_[[[w/2+t,z0]],q,[[-w/2-t,z0]]];P=np.stack([np.c_[k[:,0],np.full(len(k),yy),k[:,1]] for k,yy in((p,y),(p,y+d),(q,y+d),(q,y))],0);B.grid(P,mat,smooth=False,M=M,flip=False)
def niche(B,M,w,hs,ht,dep,nf=5,mat=11,door=True,n=12,y=0.,z0=0.,jali=4):
    """faceted half-octagon niche under a pointed half dome, with a door and window in the back facets"""
    a=arch(w,hs,ht,n);r=np.r_[w/2,a[:,0]];z=np.r_[z0,a[:,1]];ph=np.linspace(0,math.pi,nf+1);fine=6;S=[];U=[]
    for k in range(nf):
        c=np.linspace(ph[k],ph[k+1],fine+1);x0,y0=math.cos(ph[k]),math.sin(ph[k]);x1,y1=math.cos(ph[k+1]),math.sin(ph[k+1]);t=np.linspace(0,1,fine+1);cx,cy=x0+(x1-x0)*t,y0+(y1-y0)*t
        net=1-.045*np.abs(np.sin(np.linspace(0,1,len(r))*math.pi*5))[None]*np.sin(t*math.pi)[:,None]*(z[None]>hs);R=r[None]*net
        P=np.stack([R*cx[:,None],y-R*cy[:,None]*dep/(w/2),np.repeat(z[None],fine+1,0)],-1);L=np.r_[0,np.cumsum(np.hypot(np.diff(r),np.diff(z)))];wf=math.hypot(x1-x0,y1-y0)*w/2;B.grid(P,mat,uv=np.stack([np.repeat((t*wf+k*7.)[:,None],len(L),1),np.repeat(L[None],fine+1,0)],-1),smooth=False,M=M)
        if door and 0<k<nf-1:
            mx,my=(x0+x1)/2*w/2,y-(y0+y1)/2*dep;ang=math.atan2(-(y1-y0)*dep,(x1-x0)*w/2);Mf=(M if M is not None else np.eye(4))@T(mx,my,0,ang+math.pi);wd=min(wf*.52,w*.30);main=k==nf//2
            for zb,hh in((z0,(hs-z0)*.44),(z0+(hs-z0)*.55,(hs-z0)*.36)):
                Mz=Mf@T(0,0,zb);_door(B,Mz,wd*(1. if main else .8),hh,jali,main and zb==z0)
def _door(B,M,w,h,jali,dark):
    p=prof(w,h*.62,h,8);p=np.r_[[[w/2,0]],p,[[-w/2,0]]];c=np.array([0,h*.4]);v=np.r_[[c],p];i=np.arange(1,len(p));B.add(np.c_[v[:,0],np.full(len(v),.05),v[:,1]],tris=np.r_[np.stack([0*i,i,i+1],1),[[0,len(p),1]]],mat=12 if dark else jali,M=M,uv=v);rim(B,M,w,h*.62,h,w*.10,.12,8,8)
    x=w*.72;B.box((0,.05,h*1.12),(2*x,.1,h*.05),8,M=M)
    for s in(-1,1): B.box((s*x,.05,h*.56),(w*.07,.1,h*1.12),8,M=M)
def frame(B,M,W,H,t,d,mat,x0=0.,z0=0.,y=0.,bottom=False,uvw=None):
    """flat border on three sides, uv runs along the band so writing reads right"""
    a=W/2;S=[((-a,z0),(-a,H),1),((-a,H),(a,H),1),((a,H),(a,z0),1)]
    for (p,q,_) in S+([((a,z0),(-a,z0),1)] if bottom else []):
        p,q=np.array(p,float),np.array(q,float);l=np.linalg.norm(q-p);e=(q-p)/l;n=np.array([e[1],-e[0]]);k=[p,q,q+n*t+(-e*t if 1 else 0),p+n*t+(e*t if p[1]==H or q[1]!=H else 0)]
        k=[p,q,q+n*t-e*t*(1 if q[1]==H else 0),p+n*t+e*t*(1 if p[1]==H else 0)];uv=[(0,1),(l,1),(l-t,0),(t,0)];v=[(c[0]+x0,y+d,c[1]) for c in k];B.add(v,quads=[(3,2,1,0)],mat=mat,M=M,uv=np.array(uv)*[1/t,1]);back=[(c[0]+x0,y,c[1]) for c in k]
        for i in range(4): j=(i+1)%4;B.add([v[i],v[j],back[j],back[i]],quads=[(0,1,2,3),],mat=8,M=M)
def lathe(B,M,P,n=48,mat=6,smooth=True,uvs=1.,lobes=0,amp=0.):
    P=np.asarray(P,float);th=np.linspace(0,2*np.pi,n+1);L=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];rm=P[:,0].max();k=1+amp*np.cos(lobes*th)[:,None] if lobes else 1.
    B.grid(np.stack([P[None,:,0]*np.cos(th)[:,None]*k,P[None,:,0]*np.sin(th)[:,None]*k,np.repeat(P[None,:,1],n+1,0)],-1),mat,uv=np.stack([np.repeat((th*rm)[:,None],len(P),1),np.repeat(L[None],n+1,0)],-1),smooth=smooth,M=M)
def spl(K,n): 
    K=np.asarray(K,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(K,axis=0).T))];q=np.linspace(0,t[-1],n);m=np.gradient(K,t,axis=0);i=np.clip(np.searchsorted(t,q)-1,0,len(t)-2);h=(t[i+1]-t[i])[:,None];s=((q-t[i])[:,None])/h;return (2*s**3-3*s**2+1)*K[i]+(s**3-2*s**2+s)*h*m[i]+(-2*s**3+3*s**2)*K[i+1]+(s**3-s**2)*h*m[i+1]
def finial(B,M,h,mat=5):
    P=np.array([(.10,0),(.13,.05),(.05,.10),(.06,.14),(.15,.22),(.17,.28),(.13,.35),(.04,.40),(.04,.46),(.09,.52),(.10,.56),(.05,.62),(.025,.66),(.05,.71),(.055,.74),(.02,.79),(.015,.9),(0,1)])*[h*.62,h];lathe(B,M,spl(P,46),16,mat)
def onion(B,M,r,h,n=64,mat=6,lotus=True,fin=None,neck=.90,rows=44):
    """bulbous dome: r = radius at the widest, h = height to the lotus cap"""
    K=np.array([(neck,0),(.965,.085),(1.0,.20),(.997,.31),(.955,.43),(.87,.55),(.745,.66),(.58,.76),(.39,.85),(.20,.925),(.10,.965),(.07,1.0)])*[r,h];lathe(B,M,spl(K,rows),n,mat)
    if lotus:
        z0=h*.875;Q=[]
        for ring,(rr,zz,l,k) in enumerate([(.335,.872,.13,20),(.20,.935,.09,14)]):
            for i in range(k):
                a=i*2*math.pi/k+ring*.1;m=T(0,0,0,a);w=2*math.pi*rr*r/k*.56;t=np.linspace(0,1,7);hw=np.r_[1,1.05,1.08,1,.8,.45,.02]*w;x=rr*r+.02*r-t**1.4*l*r*.95+.035*r*np.sin(t*3.0);z=h*zz-(1-t)*l*r*.75+h*.015;P=np.stack([np.stack([x,s*hw,z],-1) for s in(-1,1)],0);B.grid(P,8,M=(M if M is not None else np.eye(4))@m,smooth=False,flip=True)
    M2=(M if M is not None else np.eye(4))@T(0,0,h*.985);finial(B,M2,fin or h*.42)
def ring(B,M,n,r,prof_,mat=8,rot=0.):
    """n-sided moulding: prof_ = [(dr,z)...]"""
    a=np.arange(n+1)*2*math.pi/n+rot;k=1/math.cos(math.pi/n);P=np.stack([np.stack([(r+d)*k*np.cos(a),(r+d)*k*np.sin(a),0*a+z],-1) for d,z in prof_],1);L=np.r_[0,np.cumsum([math.hypot(q[0]-w[0],q[1]-w[1]) for q,w in zip(prof_[1:],prof_)])];B.grid(P,mat,uv=np.stack([np.repeat((np.arange(n+1)*2*math.pi*r/n)[:,None],len(prof_),1),np.repeat(L[None],n+1,0)],-1),smooth=False,M=M)
def chhatri(B,M,r,hc,n=8,dome=None,mat=0,dmat=6,fin=None,steps=.3):
    """domed kiosk: r = apothem of the plan, hc = column height"""
    rot=math.pi/n;M=np.eye(4) if M is None else M;ring(B,M,n,r*1.08,[(-r,steps),(0,steps),(.05*r,0),(.05*r,-.02)][::-1],8,rot);R=r/math.cos(math.pi/n);side=2*r*math.tan(math.pi/n)
    for i in range(n):
        a=rot+i*2*math.pi/n;c=(R*.93*math.cos(a),R*.93*math.sin(a));cr=r*.062;lathe(B,M@T(*c,steps),[(cr*1.7,0),(cr*1.7,hc*.07),(cr*1.1,hc*.10),(cr,hc*.2),(cr*.86,hc*.66),(cr*1.5,hc*.72),(cr*1.6,hc*.76)],8,mat,smooth=False)
        b=a+math.pi/n;m=M@T(0,0,steps,b-math.pi/2)
        for yy,fl in((r*.93+.09*r/2,1),(r*.93-.09*r/2,0)):
            mm=m@(np.eye(4) if fl else T(0,2*0,0));panel(B,m,side*1.0,hc*1.05,side*.80,hc*.60,hc*.95,mat,z0=hc*.60,n=6,y=yy)
        reveal(B,m,side*.80,hc*.60,hc*.95,.09*r,mat,6,y=r*.93+.045*r,z0=hc*.6)
    z=steps+hc*1.05;ring(B,M,n,r,[(-.07*r,z),(.48*r,z-.16*r),(.50*r,z-.12*r),(0,z+.07*r),(-.02*r,z+.20*r),(-.12*r,z+.22*r),(-.95*r,z+.22*r)],8,rot);zd=z+.22*r;lathe(B,M,[(.86*r,zd),(.86*r,zd+.14*r),(.90*r,zd+.17*r),(.86*r,zd+.20*r)],32,8);dr=dome or .98*r;onion(B,M@T(0,0,zd+.2*r),dr,dr*1.42,32,dmat,True,fin or r*.85,neck=.87,rows=22);return zd+.2*r+dr*1.42
def merlons(B,M,x0,x1,y,z,w=.85,h=.95,t=.22,mat=8):
    """row of pointed leaves on the parapet"""
    k=max(int(round((x1-x0)/w)),1);w=(x1-x0)/k;pr=np.array([(-.46,0),(.46,0),(.46,.42),(.36,.62),(.16,.80),(0,1.),(-.16,.80),(-.36,.62),(-.46,.42)])*[w,h];m=len(pr)
    for i in range(k):
        c=x0+(i+.5)*w;v=np.r_[np.c_[pr[:,0]+c,np.full(m,y),pr[:,1]+z],np.c_[pr[:,0]+c,np.full(m,y-t),pr[:,1]+z]];j=np.arange(m);f=[(0,a,a+1) for a in range(1,m-1)];B.add(v,tris=[t_[::-1] for t_ in f]+[tuple(q+m for q in t_) for t_ in f],quads=np.stack([j,(j+1)%m,(j+1)%m+m,j+m],1),mat=mat,M=M,uv=v[:,[0,2]])
def shaft(B,M,x,y,z0,z1,r=.42,top=True,mat=13,n=8):
    """guldasta: slender chevron shaft with a small dome and finial"""
    m=M@T(x,y,0);ring(B,m,n,r,[(.12,z0),(.12,z0+.6),(0,z0+.8)]+[(0,q) for q in np.linspace(z0+.8,z1,2)[1:]],mat,math.pi/n)
    if top: lathe(B,m,[(r*1.7,z1),(r*1.9,z1+.25),(r*1.1,z1+.35),(r*1.1,z1+1.3),(r*1.8,z1+1.45),(r*1.8,z1+1.6)],12,8);onion(B,m@T(0,0,z1+1.6),r*1.7,r*2.5,16,6,False,r*3.6,rows=12)
def cell(B,M,W,H,w,hs,ht,dep,nf=5,inlay=1,fr=8,door=True):
    """framed bay with an arched niche: one storey of a flank"""
    b=min((W-w)*.18,.55);panel(B,M,W-2*b,H-b,w,hs,ht,0,inlay,y=-.16);niche(B,M,w,hs,ht,dep,nf,door=door,y=-.16);rim(B,M,w,hs,ht,.17,.10,8,y=-.16)
    B.box((0,-.08,H-b/2),(W,.16,b),8,M=M);
    for s in(-1,1): B.box((s*(W/2-b/2),-.08,H/2),(b,.16,H),0,M=M)
    B.box((0,-.09,hs*.02+.5),(W-2*b,.03,1.0),0,M=M) if 0 else None
def pishtaq(B,M,W,H,w,hs,ht,dep,back=8.,nf=5,call=True,through=None):
    """the great portal: frame of writing, inlaid spandrels, deep vaulted niche"""
    f=min((W-w)/2*.62,2.0);g=.34;panel(B,M,W,H,w,hs,ht,0,1);rim(B,M,w,hs,ht,.34,.20,8)
    frame(B,M,W-.7,H-.5,g,.10,3,y=.0);frame(B,M,W-.7-2*g-.1,H-.5-g-.05,f-g*2.2,.06,2 if call else 3,y=.0);frame(B,M,W-.7-2*f+2*g,H-.5-f+g*1.1,g,.10,3,y=.0)
    if through is None: niche(B,M,w,hs,ht,dep,nf)
    else:
        a,b_,c=through;reveal(B,M,w,hs,ht,dep,11);panel(B,M,w,ht,a,b_,c,0,1,y=-dep) ;rim(B,M,a,b_,c,.25,.15,8,y=-dep)
    for s in(-1,1): B.add([(s*W/2,0,0),(s*W/2,-back,0),(s*W/2,-back,H),(s*W/2,0,H)],quads=[(0,1,2,3) if s<0 else (3,2,1,0)],mat=0,M=M,uv=[(0,0),(back,0),(back,H),(0,H)])
    B.add([(-W/2,0,H),(W/2,0,H),(W/2,-back,H),(-W/2,-back,H)],quads=[(0,1,2,3)],mat=9,M=M);zb=0 if through is None else 22.;B.add([(-W/2,-back,zb),(W/2,-back,zb),(W/2,-back,H),(-W/2,-back,H)],quads=[(0,1,2,3)],mat=0,M=M,uv=[(0,0),(W,0),(W,H),(0,H)])
    merlons(B,M,-W/2,W/2,.1,H);shaft(B,M,-W/2,0,0,H+2.2,.5);shaft(B,M,W/2,0,0,H+2.2,.5)
def roof(B,M,poly,z,holes,step=1.,mat=9):
    """flat roof as cells, leaving out the portal vaults: poly(x,y)->bool, holes=[(x0,x1,y0,y1)]"""
    g=np.arange(-32,32,step);X,Y=np.meshgrid(g,g,indexing='ij');cx,cy=X+step/2,Y+step/2;k=poly(cx,cy)
    for a,b,c,d in holes: k&=~((cx>a)&(cx<b)&(cy>c)&(cy<d))
    x,y=X[k],Y[k];v=np.stack([np.stack([x+i*step,y+j*step,0*x+z],-1) for i,j in((0,0),(1,0),(1,1),(0,1))],1).reshape(-1,3);B.add(v,quads=np.arange(len(v)).reshape(-1,4),mat=mat,M=M,uv=v[:,:2])
def taj():
    B=A.Build();S,c,H=28.5,7.9,21.2;Zp=5.7
    # plinth: 95.4 m square with blind arches, balustrade, star-paved top
    P=47.7;k=17;w=2*P/k
    for q in range(4):
        M=T(rz=q*math.pi/2)@T(0,P,0)
        for i in range(k):
            x=-P+(i+.5)*w;m=M@T(x,0,0)
            if q==0 and abs(x)<8.5: B.add([(-w/2,0,0),(w/2,0,0),(w/2,0,Zp),(-w/2,0,Zp)],quads=[(3,2,1,0)],mat=0,M=m,uv=[(0,0),(w,0),(w,Zp),(0,Zp)]);continue
            panel(B,m,w,Zp-.7,w*.60,2.5,4.0,0,1);reveal(B,m,w*.6,2.5,4.0,.4,8);B.add([(-w/2,-.4,0),(w/2,-.4,0),(w/2,-.4,Zp-.7),(-w/2,-.4,Zp-.7)],quads=[(3,2,1,0)],mat=0,M=m,uv=[(0,0),(w,0),(w,5),(0,5)]);rim(B,m,w*.6,2.5,4.0,.12,.06,8);B.box((-w/2,.03,Zp/2-.3),(.35,.12,Zp-.7),8,M=m)
        B.box((0,.12,Zp-.36),(2*P+.6,.5,.70),8,M=M,bev=.08);B.box((0,-.12,Zp+.42),(2*P,.16,.62),4,M=M);B.box((0,-.12,Zp+.80),(2*P+.1,.30,.16),8,M=M,bev=.04)
        for i in range(33): B.box((-P+i*2*P/32,-.12,Zp+.45),(.28,.28,.95),8,M=M)
    B.add([(-P,-P,Zp),(P,-P,Zp),(P,P,Zp),(-P,P,Zp)],quads=[(0,1,2,3)],mat=9,uv=[(-P,-P),(P,-P),(P,P),(-P,P)])
    M=T(0,P,0)           # double stair up the front
    for i in range(22):
        z=Zp*(1-(i+1)/22)
        for s in(-1,1): B.box((s*2.6+s*(i+.5)*.32,1.3,z/2+.05),(.33,2.5,z+.1),8,M=M)
    B.box((0,1.3,Zp/2),(5.2,2.6,Zp-.02),0,M=M);B.box((0,2.62,Zp/2+.3),(19.6,.2,1.1),4,M=M) if 0 else None
    # main block
    z0=Zp;L=S-c;diag=(2*S-c)/math.sqrt(2)
    for q in range(4):
        M=T(0,0,z0,q*math.pi/2)@T(0,S,0);wf=L-10.4
        pishtaq(B,M@T(0,1.1,0),20.8,27.2,13.6,13.8,22.4,6.6)
        for s in(-1,1):
            for lv in(0,1): cell(B,M@T(s*(10.4+wf/2),0,lv*H/2),wf,H/2,6.0,4.9,8.3,3.4)
        M2=T(0,0,z0,q*math.pi/2+math.pi/4)@T(0,diag,0);wd=c*math.sqrt(2)
        for lv in(0,1): cell(B,M2@T(0,0,lv*H/2),wd,H/2,6.4,4.9,8.4,3.6)
        for s in(-1,1): shaft(B,M,s*L,0,0,H+1.6,.42);merlons(B,M,s*10.4 if s>0 else -L,L if s>0 else -10.4,.12,H,.8,.85)
        merlons(B,M2,-wd/2,wd/2,.12,H,.8,.85);B.box((0,-.0,H-.12),(2*L,.5,.24),8,M=M);B.box((0,0,H-.12),(wd,.5,.24),8,M=M2);B.box((0,.06,.5),(2*L,.14,1.0),10,M=M);B.box((0,.06,.5),(wd,.14,1.0),10,M=M2)
        chhatri(B,T(0,0,z0+H,q*math.pi/2+math.pi/4)@T(0,20.4,0),3.9,5.2,fin=3.2)
    e=10.4;roof(B,None,lambda x,y:(abs(x)<S-.2)&(abs(y)<S-.2)&(abs(x)+abs(y)<2*S-c-.2),z0+H-.02,[(-e,e,S-7.5,S+2),(-e,e,-S-2,-S+7.5),(S-7.5,S+2,-e,e),(-S-2,-S+7.5,-e,e)])
    # drum and great dome
    zt=z0+H;lathe(B,T(0,0,zt),[(12.2,0),(12.2,1.2),(11.0,1.5),(11.0,6.9),(11.5,7.2),(11.6,7.6),(11.0,7.9)],96,0);lathe(B,T(0,0,zt),[(11.04,5.2),(11.10,5.25),(11.10,6.6),(11.04,6.65)],96,3);lathe(B,T(0,0,zt),[(11.03,2.0),(11.07,2.05),(11.07,2.6),(11.03,2.65)],96,3)
    onion(B,T(0,0,zt+7.9),12.3,25.4,128,6,True,11.0,neck=.905,rows=72)
    # minarets
    for sx in(-1,1):
        for sy in(-1,1):
            M=T(sx*(P-3.4),sy*(P-3.4),Zp);ring(B,M,8,4.0,[(.3,0),(.3,.5),(0,.7),(0,2.2),(-.7,2.5)],8,math.pi/8);h=36.6;R=lambda z:2.85-1.0*z/h
            for a,b in((2.4,12.6),(12.6,24.6),(24.6,h)):
                z=np.linspace(a,b-1.5,14);lathe(B,M,np.c_[R(z),z],40,7);rb=R(b);lathe(B,M,[(R(b-1.5),b-1.5),(rb+.15,b-1.3),(rb+.45,b-.75),(rb+1.0,b-.25),(rb+1.15,b-.1),(rb+1.15,b+.05),(rb-.05,b+.05)],40,8);lathe(B,M,[(rb+1.05,b),(rb+1.05,b+.95),(rb+1.12,b+.98),(rb+1.12,b+1.08),(rb+.92,b+1.08),(rb+.92,b)],24,4)
                for j in range(16): t=j*math.pi/8;B.box(((rb+.55)*math.cos(t),(rb+.55)*math.sin(t),b-.65),(.9,.16,.7),8,rz=t,M=M)
                for j in range(4): t=j*math.pi/2+.4;_door(B,M@T(rz=t)@T(0,R(b-6)+.02,b-8.),.8,1.9,4,True)
            chhatri(B,M@T(0,0,h+.05),1.95,3.1,fin=1.9,steps=.15)
    return B
def tower(B,M,r,h,ch=True,hc=3.2,bands=3):
    """octagonal corner tower with a domed kiosk"""
    ring(B,M,8,r,[(.35,0),(.35,.7),(0,1.0),(0,h-.5),(.35,h-.2),(.35,h),(-r,h)],0,math.pi/8)
    for i in range(1,bands+1): ring(B,M,8,r,[(.0,h*i/(bands+1)-.2),(.12,h*i/(bands+1)-.15),(.12,h*i/(bands+1)+.15),(0,h*i/(bands+1)+.2)],8,math.pi/8)
    for q in range(8):
        for i in range(bands+1): 
            hh=h/(bands+1);panel(B,M@T(rz=q*math.pi/4)@T(0,r+.05,i*hh+.7),r*.62,hh*.72,r*.40,hh*.35,hh*.6,8,8)
    if ch: chhatri(B,M@T(0,0,h),r*.92,hc,fin=r*.8)
def box_walls(B,M,W,D,H,mat=0,top=9):
    v=[(-W/2,-D/2),(W/2,-D/2),(W/2,D/2),(-W/2,D/2)]
    for i in range(4):
        a,b=np.array(v[i]),np.array(v[(i+1)%4]);l=np.linalg.norm(b-a);B.add([(*a,0),(*b,0),(*b,H),(*a,H)],quads=[(0,1,2,3)],mat=mat,M=M,uv=[(0,0),(l,0),(l,H),(0,H)])
    B.add([(*p,H) for p in v],quads=[(0,1,2,3)],mat=top,M=M,uv=v)
def gateway():
    B=A.Build();W,D,H=42.,30.,23.;pw=19.
    thr=(9.6,8.4,13.4)
    for q in(0,1):
        M=T(rz=q*math.pi)@T(0,D/2,0);pishtaq(B,M@T(0,1.,0),pw,27.,13.2,12.2,20.2,5.,back=6.,through=thr);sw=(W-pw)/2
        for s in(-1,1):
            for lv in(0,1): cell(B,M@T(s*(pw/2+sw/2),0,lv*H/2),sw,H/2,6.2,5.2,8.9,3.2,call_ if 0 else 5)
            merlons(B,M,s*pw/2 if s>0 else -W/2,W/2 if s>0 else -pw/2,.1,H,.9,1.)
        for i in range(11): chhatri(B,M@T((i-5)*1.62,-.9,27.1),.72,1.35,n=4,fin=.75,steps=.1)
    for q in(1,3):
        M=T(rz=q*math.pi/2)@T(0,W/2,0)
        for lv in(0,1): cell(B,M@T(0,0,lv*H/2),D,H/2,8.,5.2,9.2,3.)
        merlons(B,M,-D/2,D/2,.1,H,.9,1.)
    # solid sides of the passage, roof with a hole-free vault
    a,hs,ht=thr;L=D/2+1-5;reveal(B,T(0,L,0),a,hs,ht,2*L,11)
    B.add([(-W/2,-D/2,H),(W/2,-D/2,H),(W/2,D/2,H),(-W/2,D/2,H)],quads=[(0,1,2,3)],mat=9,uv=[(0,0),(W,0),(W,D),(0,D)])
    for sx in(-1,1):
        for sy in(-1,1): tower(B,T(sx*(W/2),sy*(D/2)),3.1,H+3.2,hc=3.4,bands=3)
    return B
def mosque():
    B=A.Build();W,D,H=56.,23.,12.6;pw=15.
    box_walls(B,T(0,-3.5),W-6,D-12,H-.3)
    M=T(0,D/2,0);pishtaq(B,M@T(0,1.,0),pw,18.6,9.6,9.,15.2,5.5,back=6.);sw=(W-pw)/2
    for s in(-1,1): cell(B,M@T(s*(pw/2+sw*.29),0),sw*.58,H,7.6,5.6,9.6,5.,5);cell(B,M@T(s*(pw/2+sw*.79),0),sw*.42,H,5.2,5.0,8.6,3.,5);merlons(B,M,s*pw/2 if s>0 else -W/2,W/2 if s>0 else -pw/2,.1,H,.8,.85)
    for q in(1,2,3):
        w_,o=((D,W/2),(W,D/2),(D,W/2))[q-1];Mq=T(rz=q*math.pi/2)@T(0,o,0);k=2 if q!=2 else 5
        for i in range(k): cell(B,Mq@T(-w_/2+(i+.5)*w_/k,0),w_/k,H,w_/k*.55,5.2,8.8,1.2,3)
        merlons(B,Mq,-w_/2,w_/2,.1,H,.8,.85)
    roof(B,None,lambda x,y:(abs(x)<W/2)&(abs(y)<D/2),H,[(-pw/2,pw/2,D/2-6,D)],.5)
    for x,r,z in((0,6.6,2.6),(-17.5,5.2,1.2),(17.5,5.2,1.2)): lathe(B,T(x,-1.5,H),[(r*.98,0),(r*.98,z),(r*1.02,z+.2),(r*.92,z+.5)],64,0);onion(B,T(x,-1.5,H+z+.5),r,r*1.55,64,6,True,r*.62,rows=36)
    for sx in(-1,1):
        for sy in(-1,1): tower(B,T(sx*W/2,sy*D/2),2.1,H+1.8,hc=2.7,bands=2)
    return B
