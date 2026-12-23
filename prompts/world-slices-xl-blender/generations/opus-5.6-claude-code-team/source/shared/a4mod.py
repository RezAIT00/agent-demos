"""Building blocks for joined modules (agent 4): trees, animals, houses, fences, poles, rails, trains, signs, fields. Everything adds to an a2lib Build, metres, Z up.
Materials are passed as slot numbers, so each country keeps its own colours."""
import math,numpy as np,a2lib as A,wedge as wd
fbm=wd.fbm;pi=math.pi
def leaves(B,C,n,s,mat,r,long=1.,up=.0,spread=.6,rnd=None):
    """n triangles round every centre in C (m,3). s = size in m (scalar or (m,)). long>1 = needles"""
    C=np.asarray(C,float);m=len(C);s=np.broadcast_to(np.asarray(s,float),(m,));c=np.repeat(C,n,0);q=np.repeat(s,n)[:,None];k=m*n
    d=r.normal(size=(k,3));d/=np.linalg.norm(d,axis=1,keepdims=True);d[:,2]=d[:,2]*(1-up)+up*abs(d[:,2]);e=np.cross(d,r.normal(size=(k,3)));e/=np.maximum(np.linalg.norm(e,axis=1,keepdims=True),1e-6);p=c+r.normal(size=(k,3))*q*spread
    V=np.stack([p-e*q*.5/long,p+e*q*.5/long,p+d*q*(.5+.5*r.random((k,1)))*long**.5],1).reshape(-1,3);R=np.repeat(np.repeat(r.random(m) if rnd is None else np.broadcast_to(rnd,(m,)),n)*.7+.3*r.random(k),3);B.add(V,tris=np.arange(3*k).reshape(-1,3),mat=mat,rnd=R)
def rot(x,y,z,a=0.,s=1.): return A.rotz(a,(x,y,z),s)
def pine(B,x,y,z,h,r,bark=0,leaf=1,dens=1.):
    """ponderosa: bare orange trunk, open crown of tufts"""
    lean=r.normal(0,.012,2);top=np.array([x+lean[0]*h,y+lean[1]*h,z+h]);b0=np.array([x,y,z-.4]);B.cyl(b0,b0*.35+top*.65,.030*h*.55+.08,.012*h,5,bark,False,smooth=True);B.cyl(b0*.35+top*.65,top,.012*h,.02,4,bark,False)
    n=int(h*3.4*dens);t=r.uniform(.33,1.,n)**.85;R=(.20*h*(1-t)**.72+.25)*r.uniform(.35,1.,n);a=r.uniform(0,2*pi,n);C=np.c_[x+lean[0]*h*t+R*np.cos(a),y+lean[1]*h*t+R*np.sin(a),z+h*t-R*.12];leaves(B,C,46,.027*h*(.7+.5*(1-t)),leaf,r,5.,.35,1.0)
def leafy(B,x,y,z,h,R,r,bark=0,leaf=1,n=60,s=.75,blobs=6,trunk=.42,flat=.75):
    """broadleaf: trunk, limbs, crown of blobs"""
    b0=np.array([x,y,z-.3]);tp=np.array([x,y,z+h*trunk]);B.cyl(b0,tp,.045*h*.6+.06,.03*h*.6+.03,5,bark,False);C=[]
    for i in range(blobs):
        a=i*2*pi/blobs+r.uniform(-.5,.5);d=R*(.0 if i==0 else r.uniform(.35,.68));c=np.array([x+d*math.cos(a),y+d*math.sin(a),z+h*(1-.38*flat)+r.uniform(-.12,.16)*h*flat]);B.cyl(tp,c-[0,0,.1*h],.02*h+.02,.012*h,4,bark,False);q=r.normal(size=(n,3));q/=np.linalg.norm(q,axis=1,keepdims=True);q[:,2]=np.where(q[:,2]<-.45,-q[:,2],q[:,2]);rr=R*r.uniform(.42,.58);C.append(c+q*[rr,rr,rr*flat]*r.uniform(.72,1.05,(n,1)))
    leaves(B,np.concatenate(C),2,s,leaf,r,1.,.2,.35)
def bush(B,x,y,z,R,r,leaf=1,n=14,s=.35): q=r.normal(size=(n,3));q/=np.linalg.norm(q,axis=1,keepdims=True);q[:,2]=abs(q[:,2]);leaves(B,np.array([x,y,z])+q*[R,R,R*.8]*r.uniform(.5,1.,(n,1)),3,s,leaf,r,1.3,.4)
def tubes(B,L,mat,M,n=5,rnd=None):
    for pts,rad in L: B.tube(np.asarray(pts,float),rad,n,mat,M=M,rnd=rnd)
SPEC=dict(elk=(1.30,1.45,.66,.62,.85),bison=(1.45,1.62,.96,-.05,.60),bighorn=(.80,.93,.45,.32,.45),horse=(1.26,1.47,.62,.56,.88),cow=(1.22,1.36,.72,.16,.60),buffalo=(1.28,1.34,.78,.08,.62),goat=(.58,.66,.30,.28,.34),sheep=(.62,.66,.42,.16,.28),camel=(1.42,1.80,.70,.52,1.05),dog=(.40,.48,.18,.20,.24),deer=(.86,1.02,.36,.50,.58))
def beast(B,x,y,z,a,kind,r,mat=0,horn=2,s=1.,graze=None,step=None,mane=None,dark=None):
    """light four-legged animal, facing angle a (0 = +Y). dark = slot for neck, head and legs"""
    L,H,W,ne,nl=SPEC[kind];M=rot(x,y,z,a,s*r.uniform(.9,1.08));g=(r.random()<.45) if graze is None else graze;w=W/2;b=H-w*.9;c=r.random();y1,y0=L*.62,-L*.62;st=.18*H*(r.uniform(-1,1) if step is None else step)
    hump={'bison':.34,'camel':.45}.get(kind,0.);tubes(B,[([(0,y0*1.13,b-.02),(0,y0*1.10,b+.03),(0,y0*.94,b+.05),(0,y0*.5,b+.04),(0,.1,b+.02+hump*.4),(0,y1*.6,b+.05+hump),(0,y1*.95,b+.05+hump*.5),(0,y1*1.10,b+.05+hump*.3),(0,y1*1.13,b+.05)],[.01,w*.45,w*.80,w*.98,w*1.0+hump*.15,w*1.04+hump*.45,w*.78,w*.45,.01])],mat,M@np.diag([.80,1.,1.,1.]),8,c);dk=mat if dark is None else dark
    n0=np.array([0,y1*.88,b+.12+hump*.5]);hd=n0+([0,nl*.75,-nl*.55-.35*H] if g else [0,nl*.42+.12,ne*nl+ne*.25]);hl=.30*H**.6;ho=hd+([0,hl*.55,-hl*.7] if g or kind=='bison' else [0,hl*.95,-hl*.35]);tubes(B,[([n0,(n0+hd)/2+[0,0,.05],hd],[w*.62,w*.40,w*.30]),([hd-(ho-hd)*.22,hd,(hd+ho)/2,ho,ho+(ho-hd)*.06],[.01,w*.35,w*.30,w*.20,.01])],dk,M,6,c)
    for i,(sx,yy) in enumerate(((1,y1*.72),(-1,y1*.72),(1,y0*.82),(-1,y0*.82))): d=st*(1 if i in(0,3) else -1);tubes(B,[([(sx*w*.55,yy,b),(sx*w*.55,yy+d*.4,H*.40),(sx*w*.52,yy+d,.0)],[w*.42,.052*H**.5+.02,.040*H**.5])],dk,M,5,c)
    tubes(B,[([(0,y0*1.02,b+.1),(0,y0*1.18,b-.15),(0,y0*1.2,b-.45*H)],[.03,.03,.045])],mat if mane is None else mane,M,4,c)
    for sx in(-1,1):
        h0=hd+[sx*w*.25,0,w*.3]
        if kind=='elk': tubes(B,[([h0,h0+[sx*.28,-.15,.45],h0+[sx*.42,-.42,1.0]],.028)]+[([h0+[sx*(.12+.09*k),-.05-.10*k,.22+.24*k],h0+[sx*(.16+.10*k),.22-.10*k,.42+.26*k]],.018) for k in range(3)],horn,M,3,.5)
        elif kind=='bighorn': t=np.linspace(0,4.6,8);tubes(B,[(np.c_[sx*(.05+.10*t/4.6+.05),-.14+.17*np.cos(t),.02+.17*np.sin(t)]+hd+[0,0,.04],np.linspace(.055,.015,8))],horn,M,5,.5)
        elif kind in('bison','cow','goat'): tubes(B,[([h0,h0+[sx*.16,.02,.04],h0+[sx*.20,.02,.17]],[.035,.028,.012])],horn,M,4,.5)
        elif kind=='buffalo': tubes(B,[([h0,h0+[sx*.28,-.14,.03],h0+[sx*.34,-.42,.16]],[.05,.04,.012])],horn,M,4,.5)
        elif kind in('horse','deer','camel'): tubes(B,[([h0-[0,.02,.0],h0+[sx*.02,-.02,.14]],[.035,.01])],mat,M,3,c)
    if mane is not None and kind=='horse': B.box(((n0+hd)/2+[0,-.10,.16]).tolist(),(.05,.42,.30),mane,M=M,rnd=c)
def herd(kind,n,r,gap,mats,face=None,**k):
    B=A.Build();P=[];R=gap*math.sqrt(n)*.62;t=0
    while len(P)<n and t<9000:
        p=r.normal(0,.52,2)*[R*1.25,R];t+=1
        if all(np.hypot(*(p-q))>gap*.6 for q in P): P.append(p)
    f=r.uniform(0,2*pi) if face is None else face
    for p in P: beast(B,p[0],p[1],0.,f+r.normal(0,.75),kind,r,int(r.integers(0,k.get('nm',1))),k.get('horn',2),k.get('s',1.)*(1 if r.random()>.18 else .6),mane=k.get('mane'))
    return B,np.array(P)
# ------------------------------------------------------------ buildings
def window(B,M,x,z,w,h,glass,frame,sill=True,shut=None,ledge=.06):
    """on a wall whose frame is M: x along, y outward, z up"""
    B.box((x,.02,z),(w+.16,.07,h+.16),frame,M=M);B.box((x,.062,z),(w,.012,h),glass,M=M,rnd=(x*7.31+z*3.7+M[0,3]*1.3+M[1,3])%1.);B.box((x,.07,z),(.035,.02,h),frame,M=M);B.box((x,.07,z+h*.12),(w,.02,.035),frame,M=M)
    if sill: B.box((x,.10,z-h/2-.10),(w+.3,.2,.06),frame,M=M)
    if shut is not None:
        for s in(-1,1): B.box((x+s*(w*.75+.06),.05,z),(w*.5,.04,h+.06),shut,M=M)
def door(B,M,x,w,h,mat,frame): B.box((x,.02,h/2),(w+.2,.08,h+.1),frame,M=M);B.box((x,.06,h/2),(w,.03,h),mat,M=M);B.cyl((x+w*.38,.10,h*.47),(x+w*.38,.13,h*.47),.03,None,5,frame,M=M)
def walls(w,l):
    """four wall frames of a w (x) by l (y) box: (matrix, length)"""
    o=[]
    for a,d,L in((0,l/2,w),(pi/2,w/2,l),(pi,l/2,w),(-pi/2,w/2,l)): c,s=math.cos(a),math.sin(a);M=np.eye(4);M[:3,0]=[-c,-s,0];M[:3,1]=[-s,c,0];M[:3,2]=[0,0,1];M[:3,3]=[-s*d,c*d,0];o.append((M,L))
    return o
def gable(B,w,l,z,rise,mat,trim,over=.5,M=None,end=None,tiles=.0):
    """roof over w (x) by l (y), ridge along Y. end = material of the triangles. tiles>0: rows of real steps"""
    hw=w/2+over;hl=l/2+over;dz=rise*over/(w/2);n=max(1,int(math.hypot(hw,rise)/tiles)) if tiles else 1
    for s in(-1,1):
        for i in range(n):
            a,b=i/n,(i+1)/n;x0,x1=s*hw*(1-a),s*hw*(1-b);z0,z1=z-dz+(rise+dz)*a,z-dz+(rise+dz)*b;e=.05 if tiles else .0;v=[(x0,-hl,z0+e),(x0,hl,z0+e),(x1,hl,z1),(x1,-hl,z1)];B.add(v,quads=[(0,1,2,3) if s>0 else (3,2,1,0)],mat=mat,M=M,uv=[(0,0),(l,0),(l,.5),(0,.5)])
            if tiles: B.add([(x0,-hl,z0),(x0,hl,z0),(x0,hl,z0+e),(x0,-hl,z0+e)],quads=[(0,1,2,3)],mat=mat,M=M)
        B.box((s*hw,0,z-dz-.07),(.07,2*hl,.18),trim,M=M);L_=math.hypot(hw,rise+dz)
        for e in(-1,1): B.tube([(s*hw,e*hl,z-dz),(0,e*hl,z+rise)],.07,4,trim,M=M)
    B.add([(-hw,-hl,z-dz-.02),(hw,-hl,z-dz-.02),(hw,hl,z-dz-.02),(-hw,hl,z-dz-.02)],quads=[(3,2,1,0)],mat=trim,M=M)
    if end is not None:
        for e in(-1,1): B.add([(-w/2,e*l/2,z-.02),(w/2,e*l/2,z-.02),(0,e*l/2,z+rise-.08)],tris=[(0,1,2) if e<0 else (2,1,0)],mat=end,M=M)
def chimney(B,x,y,z0,z1,mat,M=None,w=.8): B.box((x,y,(z0+z1)/2),(w,w*.8,z1-z0),mat,M=M);B.box((x,y,z1),(w+.16,w*.8+.16,.14),mat,M=M);B.cyl((x,y,z1),(x,y,z1+.4),.12,None,6,mat,M=M)
def fence(B,P,mat,h=1.15,gap=2.6,rails=(.45,.85),r=.05,gz=None):
    P=np.asarray(P,float)[:,:2];t=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];q=np.linspace(0,t[-1],max(2,int(t[-1]/gap)+1));Q=np.stack([np.interp(q,t,P[:,i]) for i in(0,1)],1);z=gz(*Q.T) if gz else 0*q;W=np.c_[Q,z]
    for p in W: B.cyl(p-[0,0,.2],p+[0,0,h],r,None,4,mat,True,smooth=False)
    for hh in rails: B.tube(W+[0,0,hh*h],r*.6,4,mat)
def poles(B,P,mat,wire,h=9.,arms=1,sag=.8,cross=2.2,ins=None):
    """power line: P (n,3) feet"""
    P=np.asarray(P,float);T=np.gradient(P[:,:2],axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-6);N=np.c_[T[:,1],-T[:,0]];ends=[]
    for p,n in zip(P,N):
        B.cyl(p-[0,0,.5],p+[0,0,h],.16,.10,6,mat);e=[]
        for k in range(arms):
            zz=h-.5-k*1.1;a=p+[*(n*cross/2),zz];b=p+[*(-n*cross/2),zz];B.tube([a,b],.06,4,mat)
            for f in(-1,-.45,.45,1): c=p+[*(n*cross/2*f),zz+.14];e.append(c);B.cyl(c-[0,0,.14],c+[0,0,.05],.05,None,5,wire)
        ends.append(e)
    u=np.linspace(0,1,8)[:,None]
    for a,b in zip(ends[:-1],ends[1:]):
        for p,q in zip(a,b): B.tube(p*(1-u)+q*u-np.c_[0*u,0*u,4*sag*u*(1-u)],.018,3,wire)
def ribbon(B,P,w,mat,h=.0,gz=None,uvs=1.,step=None,prof=None):
    """strip along a line; gz(x,y) -> z lays it on the ground (h above it). prof: list of (offset, height)"""
    P=np.asarray(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    if step: q=np.linspace(0,t[-1],max(2,int(t[-1]/step)+1));P=np.stack([np.interp(q,t,P[:,i]) for i in range(P.shape[1])],1);t=q
    T=np.gradient(P[:,:2],axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-6);N=np.c_[T[:,1],-T[:,0]];pr=np.array(prof if prof is not None else [(-w/2,0),(0,0),(w/2,0)],float);X=P[:,None,:2]+N[:,None]*pr[None,:,:1];z=gz(X[...,0].ravel(),X[...,1].ravel()).reshape(X.shape[:2]) if gz else np.repeat(P[:,2:3],len(pr),1);z=z+pr[None,:,1]+h
    B.grid(np.concatenate([X,z[...,None]],-1),mat,np.stack([np.repeat(t[:,None],len(pr),1),np.repeat(pr[None,:,0],len(P),0)],-1)/uvs,smooth=False,flip=True);return P,T
def track(B,P,ballast,sleeper,rail,gz=None,gauge=1.5,h=.35):
    """railway: P (n,3) rail level minus h"""
    P=np.asarray(P,float);ribbon(B,P,0,ballast,prof=[(-2.3,-.25),(-1.5,h-.08),(1.5,h-.08),(2.3,-.25)],step=4.);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];q=np.arange(0,t[-1],.78);Q=np.stack([np.interp(q,t,P[:,i]) for i in range(3)],1);T=np.gradient(Q[:,:2],axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);N=np.c_[T[:,1],-T[:,0]];k=len(Q)
    c=np.array([(-1.25,-.12,0),(1.25,-.12,0),(1.25,.12,0),(-1.25,.12,0)]);V=Q[:,None]+np.stack([N[:,None,0]*c[None,:,0]+T[:,None,0]*c[None,:,1],N[:,None,1]*c[None,:,0]+T[:,None,1]*c[None,:,1],0*c[None,:,0]+h-.02+0*N[:,None,0]],-1);i=np.arange(k*4).reshape(k,4);B.add(V.reshape(-1,3),quads=i[:,::-1] if 0 else i,mat=sleeper)
    for s in(-1,1): ribbon(B,P,0,rail,prof=[(s*gauge/2-.05,h-.02),(s*gauge/2-.05,h+.13),(s*gauge/2+.05,h+.13),(s*gauge/2+.05,h-.02)],step=3.)
def uvbox(i,cols,rows): c,r=i%cols,i//cols;return [(c/cols,1-(r+1)/rows),((c+1)/cols,1-(r+1)/rows),((c+1)/cols,1-r/rows),(c/cols,1-r/rows)]
def sign(B,M,x,z,w,h,mat,uv,frame,off=.08,back=True):
    """picture board on a wall frame M (x along, y out)"""
    B.add([(x+w/2,off,z-h/2),(x-w/2,off,z-h/2),(x-w/2,off,z+h/2),(x+w/2,off,z+h/2)],quads=[(0,1,2,3)],mat=mat,uv=uv,M=M,rnd=.5);B.box((x,off-.05,z),(w+.10,.08,h+.10),frame,M=M)
def crops(B,w,l,mat,r,h=.35,gap=.9,seg=1.1,soil=None,gaps=.06,top=None):
    """field of real rows along Y, centred"""
    n=int(w/gap);m=max(3,int(l/seg));y=np.linspace(-l/2,l/2,m)
    for i in range(n):
        x=-w/2+(i+.5)*gap;hh=h*(1+.35*fbm(y/3+i*.37,y*0+i*1.3,3,int(r.integers(1,99))))*(r.random(m)>gaps);ww=gap*.42*(.8+.4*r.random(m));X=np.stack([x-ww,x-ww*.45,x+ww*.45,x+ww],1)+r.normal(0,.04,(m,1));Z=np.stack([0*hh-.03,hh,hh*.92,0*hh-.03],1);B.grid(np.stack([X,np.repeat(y[:,None],4,1)+r.normal(0,.12,(m,4)),Z],-1),mat,smooth=False,flip=True,rnd=np.repeat(r.random(m),4))
    if top is not None: k=int(w*l*1.1);xx=(r.integers(0,n,k)+.5)*gap-w/2+r.normal(0,.2,k);leaves(B,np.c_[xx,r.uniform(-l/2,l/2,k),h*r.uniform(.8,1.3,k)],2,.20,top,r,1.,.6)
    if soil is not None: B.add([(-w/2,-l/2,.02),(w/2,-l/2,.02),(w/2,l/2,.02),(-w/2,l/2,.02)],quads=[(0,1,2,3)],mat=soil)
def lathe(B,prof,mat,n=16,M=None,c=(0,0),smooth=True,sx=1.,rnd=None):
    p=np.array(prof,float);t=np.linspace(0,2*pi,n+1);B.grid(np.stack([np.c_[c[0]+p[:,0]*math.cos(a)*sx,c[1]+p[:,0]*math.sin(a),p[:,1]] for a in t]),mat,smooth=smooth,M=M,rnd=rnd)
def boulder(B,x,y,z,s,r,mat,flat=.75,nu=72,nv=44):
    """big fallen block for close views: split along joints and beds, chipped edges. About 6300 triangles, meant as an instance source"""
    k=int(r.integers(1,999));u=np.linspace(0,2*pi,nu+1);v=np.linspace(-pi/2,pi/2,nv);U,V=np.meshgrid(u,v,indexing='ij');d=np.stack([np.cos(V)*np.cos(U),np.cos(V)*np.sin(U),np.sin(V)],-1);f=lambda q,e:fbm(d[...,0]*q+k+d[...,2]*q*.83,d[...,1]*q-d[...,2]*q*.61+k*.7,4,e)
    a=r.uniform(0,pi);N=[];H=[]
    for t,h in((0.,1.),(pi/2+r.normal(0,.16),.78)):
        for g in(0,pi): e=r.normal(0,.13);N.append((math.cos(a+t+g+e),math.sin(a+t+g+e),r.normal(0,.12)));H.append(h*r.uniform(.82,1.12))
    for g in(1,-1): N.append((r.normal(0,.12),r.normal(0,.12),g));H.append(r.uniform(.72,.95))
    for _ in range(9): N.append(tuple(r.normal(size=3)));H.append(r.uniform(.92,1.22))
    N=np.array(N);N/=np.linalg.norm(N,axis=1,keepdims=True);H=np.array(H);R=((np.maximum(d@N.T,0)/H)**16).sum(-1)**(-1/16.);bz=(d[...,2]*R*2.4+.10*d[...,0]+.12*f(1.3,3)+k*.37)%1.
    R=R*(1+.075*f(1.7,5)+.040*f(4.6,6)+.020*f(12.,7)-.055*np.exp(-((bz-.5)/.055)**2)*(f(1.1,8)>-.15)-.05*np.maximum(0,f(3.1,9)-.12)/.3);P=np.stack([x+s*R*d[...,0],y+s*R*d[...,1],z+s*flat*R*d[...,2]],-1);P[-1]=P[0];P[:,0]=P[:-1,0].mean(0);P[:,-1]=P[:-1,-1].mean(0)
    return B.grid(P,mat,smooth=True,rnd=r.random())
def rock(B,x,y,z,s,r,mat,flat=.7,n=9):
    k=r.integers(1,9999)
    if s>.75 and n<13: return boulder(B,x,y,z,s*1.02,r,mat,flat,*((15,10) if s<1.7 else (24,15)))      # split along joints and beds
    u=np.linspace(0,2*pi,n+1)[:-1];rows=[]
    for v in(-.9,-.3,.35,.85): q=math.sqrt(max(0,1-v*v));d=1+.35*fbm(np.cos(u)*1.3+k,np.sin(u)*1.3+v*2,3,3);rows.append(np.c_[x+s*q*np.cos(u)*d,y+s*q*np.sin(u)*d,z+s*flat*v*(1+.1*d)])
    P=np.stack(rows,1);P=np.concatenate([P,P[:1]]);B.grid(P,mat,smooth=False,rnd=r.random());B.add(np.r_[[[x,y,z+s*flat*.98]],P[:-1,-1]],tris=[(0,i+1,(i+1)%n+1) for i in range(n)],mat=mat)
