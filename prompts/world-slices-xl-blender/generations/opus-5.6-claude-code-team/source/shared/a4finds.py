"""Finds in the cut faces (agent 4): caves, mines, logs, bones, tracks, shells, walls, pots, wells, coins. Every builder works in a frame M on the slicing plane:
x along the face (to the right for someone outside), y = depth into the ground, z up. y stays >= .05 so nothing sticks out of the cut.
holes(list) gives the two functions the face needs: where to open it and where to calm its relief."""
import math,numpy as np,a2lib as A,wedge as wd,a4mod as D4
pi=math.pi;fbm=wd.fbm
def frame(side,r,z,H=math.radians(22.5),R=1200.):
    M=np.eye(4)
    if side=='rim': a=r/R;n=np.array([-math.sin(a),-math.cos(a)]);p=(R*math.sin(a),R*math.cos(a))      # r = metres of arc from the middle
    else: s=-1 if side=='in' else 1;n=np.array([-s*math.cos(H),math.sin(H)]);p=(s*r*math.sin(H),r*math.cos(H))
    M[:3,0]=[n[1],-n[0],0];M[:3,1]=[*n,0];M[:3,3]=[*p,z];return M
def outline(a,b,w,h,u):
    """opening as roof line and floor line over u = -1..1 across it (shares of h): stepped ledges and fallen blocks in the roof, blunt ends, floor cut off level. Shafts (h > 1.5 w) get walls instead"""
    u=np.asarray(u,float);L=max(w,h)*u;P=lambda q:.5+.5*math.sin(a*12.9+b*4.1+q*7.3);pw=np.where(u<0,1.5+2.*P(1),1.5+2.*P(2));xp=np.where(u<0,.5+.45*P(3),.5+.45*P(4));e=np.clip(1-np.abs(u)**pw,0,1)**xp;s_=min(w,h)
    n=fbm(L/(1.1*s_+1.5)+a*.37,0*L+b*.21,3,29);m=fbm(L/(.22*s_+.5)+a,0*L+b,3,31);g=fbm(L/3.1+b,0*L+a,3,37);k=.72 if s_>4 else .50
    if s_>5 and h<=1.5*w:      # the big ones: two chambers with a low neck between them, one side runs out flat, so nothing reads as an oval
        u0=(P(5)-.5)*1.1;e=e*(1-(.38+.27*P(6))*np.exp(-((u-u0)/(.13+.10*P(7)))**2))*(1-(.25+.40*P(8))*(1+u*(1 if P(9)>.5 else -1))/2)
    n=np.floor(n*7+.5*m)/7*.7+n*.3;return e*np.clip(1.03-k*np.clip(.26+1.5*n+.30*m,0,1.),.40,1.03),np.minimum(e*(1.-.22*np.clip(.5+1.5*g,0,1)),(.85 if h<=1.5*w else 1.)-.05*np.clip(.5+1.6*m,0,1))
def swap(w,h): return h>1.5*w
class Holes:
    """L: list of (r, z, half width, half height)"""
    def __init__(s,L,B=()): s.L=L;s.B=list(B)      # B: big openings of a4deep.Big
    def q(s,r,z): o=np.full(np.shape(r),1e9);[np.minimum(o,((r-a)/w)**2+((z-b)/h)**2,out=o) for a,b,w,h in s.L];return o
    def _in(s,r,z):
        """for every opening: index of the points inside, and where they land on its rim"""
        r,z=np.ravel(np.asarray(r,float)),np.ravel(np.asarray(z,float))
        for a,b,w,h in s.L:
            i=np.nonzero((abs(r-a)<w)&(abs(z-b)<h*1.04))[0]
            if not len(i): continue
            x,y=(r[i]-a)/w,(z[i]-b)/h;f=swap(w,h);u,v=(y,x) if f else (x,y);hi,lo=outline(a,b,w,h,u);k=(v<hi)&(v>-lo);i,u,v,hi,lo=i[k],u[k],v[k],hi[k],lo[k];e=np.where(v>(hi-lo)/2,hi,-lo);yield i,(a+e*w,b+u*h) if f else (a+u*w,b+e*h)
        for g in s.B:
            x,y=g.loc(r,z);i=np.nonzero((x>g.x0)&(x<g.x1)&(y<g.H.max())&(y>g.L.min()))[0];hi,lo=g.hi(x[i]),g.lo(x[i]);k=(y[i]<hi)&(y[i]>lo);i,hi,lo=i[k],hi[k],lo[k]
            if len(i): yield i,(r[i],g.z+np.where(y[i]>(hi+lo)/2,hi,lo))
    def open(s,r,z):
        o=np.zeros(np.size(r),bool)
        for i,_ in s._in(r,z): o[i]=True
        return o.reshape(np.shape(r))
    def keep(s,r,z,quads):
        """faces to keep: all but those with every corner inside an opening (snap() then closes the edge exactly)"""
        k=s.open(r,z).ravel();return quads[~k[quads].all(1)]
    def stain(s,r,z):
        """wet, mineral streaks on the wall under every opening, 0..1"""
        r,z=np.asarray(r,float),np.asarray(z,float);o=np.zeros(np.shape(r))
        for a,b,w,h in s.L:
            x=(r-a)/w;k=(abs(x)<1.05)&(z<b)&(z>b-h*3.2-26)
            if h>12 or not k.any(): continue
            e=b-h*outline(a,b,w,h,x[k])[1]-z[k];v=np.clip(.5+1.5*fbm(r[k]/1.9+a,z[k]/60.,4,61),0,1)*np.clip(.35+1.6*fbm(r[k]/8.+a,0*r[k]+b,2,63),0,1);L=(h*1.5+7)*(.25+1.5*v);o[k]=np.maximum(o[k],np.clip(1.6*v,0,1)*np.clip(1-e/L,0,1)*(e>-1.)*wd.smooth(1.05,.7,abs(x[k])))
        return o
    def snap(s,r,z):
        """pull the grid points that lie inside a hole onto its rim, so the kept faces end in a clean, broken line. Test the faces with the old r, z"""
        R,Z=np.array(r,float),np.array(z,float)
        for i,(a,b) in s._in(r,z): R.ravel()[i]=a;Z.ravel()[i]=b
        return R,Z
    def calm(s,cut,r,z,d=.5):
        q=s.q(np.asarray(r,float),np.asarray(z,float));w=wd.smooth(3.2,1.5,q);return cut*(1-w)+w*(d+.16*fbm(np.asarray(r)/1.3,np.asarray(z)/1.1,4,93))
    def fine(s,step=.5,z0=-1e9,z1=1e9): return [(a-w*1.7,a+w*1.7,step) for a,b,w,h in s.L if z0<b<z1]+[(max(g.box()[0]-3,61),min(g.box()[1]+3,1199) if g.side!='rim' else g.box()[1]+3,1.1) for g in s.B if g.box()[3]>z0 and g.box()[2]<z1]
def calmdeep(cut,r,t,lim=50.,w=7.):
    """deep rows are many metres apart: take the fine columns out of the relief there, or they show as threads"""
    k=np.nonzero(t.max(0)>lim)[0]
    if not len(k): return cut
    b=np.floor((r-r[0])/w).astype(int);n=np.maximum(np.bincount(b),1);c=np.bincount(b,r)/n;ok=np.bincount(b)>0;cut=cut.copy()
    for j in k: m=np.bincount(b,cut[:,j])/n;q=np.interp(r,c[ok],m[ok]);f=wd.smooth(lim*.8,lim*1.15,t[:,j]);cut[:,j]=cut[:,j]*(1-f)+q*f
    return cut
def plate(B,M,w,h,mat,d0=.35,rough=.16,seed=1,n=(44,26),back=3.5):
    """rough slab of matrix that carries a find; its rim falls back into the wall"""
    u=np.linspace(-1,1,n[0]);v=np.linspace(-1,1,n[1]);U,V=np.meshgrid(u,v,indexing='ij');X,Z=U*w/2,V*h/2;e=np.sqrt(U**2+V**2)+.22*fbm(X/2.5+seed,Z/2.,3,seed);d=d0+rough*fbm(X/.8,Z/.5,4,seed+1)+rough*1.5*fbm(X/4,Z/1.5,3,seed+2)+back*wd.smooth(.74,1.08,e)
    B.grid(np.stack([X,np.maximum(d,.04),Z],-1),mat,uv=np.stack([X,Z],-1),smooth=False,M=M);return lambda x,z:np.maximum(d0+rough*fbm(np.asarray(x)/.8,np.asarray(z)/.5,4,seed+1)+rough*1.5*fbm(np.asarray(x)/4,np.asarray(z)/1.5,3,seed+2),.04)
def room(B,M,w,h,d,mat,seed=1,flat=.0,sq=2.,rough=.10,n=36,m=14):
    """hollow behind the face: superellipse tunnel with rough walls, closed at the back. flat = share of the lower half that is a level floor"""
    t=np.linspace(0,2*pi,n+1);c,s=np.cos(t),np.sin(t);X=np.sign(c)*np.abs(c)**(2/sq);Z=np.sign(s)*np.abs(s)**(2/sq);Z=np.where(Z<0,np.maximum(Z,-1+flat),Z);R=[]
    for y in np.linspace(.78,d,m): k=1.06-.0*y;j=1+rough*fbm(c*2+y/3+seed,s*2+y/2.5,3,seed)*(1 if y>1. else .2);R.append(np.c_[X*w/2*k*j,0*t+y,Z*h/2*k*np.where(Z<-1+flat+.01,1,j)])
    for q in(.6,.2,.0): p=R[m-1].copy();p[:,0]*=q;p[:,2]*=q;p[:,1]+=d*.12*(1-q);R.append(p)
    P=np.stack(R);P[:,-1]=P[:,0];B.grid(P,mat,smooth=False,M=M)
def drips(B,M,w,h,d,mat,n,r,up=True,seed=0):
    for i in range(n):
        x=r.uniform(-.42,.42)*w;y=r.uniform(.8,d*.9);top=h/2*math.sqrt(max(.05,1-(2*x/w)**2))*.98;L=r.gamma(2.,.16)*h*.5;R=.05+.07*L;D4.lathe(B,[(R,top+.1),(R*.8,top-L*.3),(R*.42,top-L*.7),(.015,top-L)],mat,7,M=M@A.rotz(0,(x,y,0)))
        if up and r.random()<.6: g=-h/2*.96;D4.lathe(B,[(R*1.7,g-.1),(R*1.2,g+L*.2),(R*.5,g+L*.5),(.03,g+L*.7)],mat,7,M=M@A.rotz(0,(x+r.normal(0,.1),y,0)))
def crystals(B,M,n,w,h,d,mat,r,L=(.3,1.2)):
    for i in range(n):
        a=r.uniform(0,2*pi);p=np.array([w/2*.94*math.cos(a),r.uniform(.6,d*.9),h/2*.94*math.sin(a)]);q=np.array([0,p[1]+r.normal(0,.3),0]);v=(q-p)/np.linalg.norm(q-p)+r.normal(0,.25,3);l=r.uniform(*L);e=p+v*l;B.cyl(p-v*.2,e,l*.13,l*.12,6,mat,False,M=M,smooth=False,rnd=r.random());B.cyl(e,e+v*l*.2,l*.12,.004,6,mat,False,M=M,smooth=False,rnd=r.random())
def bone(B,M,p,q,r,mat,rnd=None,k=1.9):
    p,q=np.array(p,float),np.array(q,float);t=np.array([0,.06,.16,.35,.65,.84,.94,1.]);B.tube(p+(q-p)*t[:,None],r*np.array([.7,k,k*.85,1,1,k*.85,k,.7]),8,mat,M=M,rnd=rnd)
def ribs(B,M,L,h,n,mat,r,x0=0.,z0=0.,y=.42,rad=.10,flip=1):
    """backbone of n vertebrae along x with ribs hanging down, some missing or shifted"""
    x=np.linspace(-L/2,L/2,n)+x0;z=z0+.10*L*(1-(2*(x-x0)/L)**2)
    for i in range(n):
        s=1-.55*abs(2*(x[i]-x0)/L)**1.6;j=r.normal(0,.05,3)*[1,.4,1.6];B.box((x[i]+j[0],y+j[1],z[i]+j[2]),(L/n*.62,rad*3.*s,rad*3.2*s),mat,bev=rad*.5,M=M,rnd=r.random());B.box((x[i]+j[0],y+j[1],z[i]+j[2]+rad*2.6*s),(L/n*.22,rad*.9,rad*3.4*s),mat,M=M,rnd=r.random())
        if n*.18<i<n*.82 and r.random()<.86: l=h*s*r.uniform(.55,1.);u=np.linspace(0,1,7);B.tube(np.c_[x[i]+j[0]-flip*.22*l*u**1.5+r.normal(0,.05)*u,y+.10*np.sin(u*pi),z[i]-l*u],rad*(.62-.3*u),6,mat,M=M,rnd=r.random())
def skull(B,M,x,z,s,mat,y=.4,f=1,horn=None):
    m=M@A.rotz(0,(x,y,z));e=lambda P,R:B.tube(np.array(P,float)*[f*s,s,s],np.array(R)*s,10,mat,M=m);e([(0,0,.1),(.25,0,.14),(.6,0,.05),(1.,0,-.08),(1.28,0,-.12)],[.20,.33,.27,.17,.07]);e([(.1,0,-.24),(.55,0,-.36),(1.15,0,-.30)],[.12,.10,.05]);B.box((f*s*.42,-.18*s,.12*s),(.17*s,.12*s,.15*s),mat+1 if 0 else mat,M=m)
def track3(B,M,x,z,s,a,mat,y=.30):
    """cast of a three-toed foot, standing out of the slab"""
    for e in(-.52,0,.52): c,t=math.cos(a+e),math.sin(a+e);u=np.linspace(0,1,5);l=s*(1. if e==0 else .78);B.tube(np.c_[x+l*u*t*1.,0*u+y,z+l*u*c],s*np.array([.17,.20,.17,.12,.03]),7,mat,M=M,rnd=.4)
    B.tube([(x-.28*s*math.sin(a),y,z-.28*s*math.cos(a)),(x,y,z)],[.10*s,.2*s],7,mat,M=M,rnd=.4)
def log_end(B,M,x,z,r,mat,core,L=2.,y=.12,seed=1):
    """stone log seen end on: bark ring and coloured core"""
    t=np.linspace(0,2*pi,25);d=1+.07*fbm(np.cos(t)*1.5+seed,np.sin(t)*1.5,3,seed);d[-1]=d[0];B.grid(np.stack([np.c_[x+r*d*np.cos(t),0*t+y+.03,z+r*d*np.sin(t)],np.c_[x+r*d*np.cos(t),0*t+y+L,z+r*d*np.sin(t)]]),mat,smooth=False,M=M);k=np.linspace(1,0,8);P=np.stack([np.c_[x+r*q*d*np.cos(t),0*t+y+.03*abs(fbm(np.cos(t)*4+q*3,np.sin(t)*4,2,seed+1)),z+r*q*d*np.sin(t)] for q in k]);B.grid(P,core,uv=np.stack([np.repeat(k[:,None],25,1),0*P[...,0]+seed*.37],-1),smooth=False,M=M,rnd=(seed*.37)%1)
def log_lying(B,M,x,z,r,L,mat,core,y=.7,seed=1,a=0.):
    n=max(3,int(L/1.7));e=np.linspace(-L/2,L/2,n+1);c,s=math.cos(a),math.sin(a)
    for i in range(n):
        p,q=e[i]+.05,e[i+1]-.05;j=(i%3-1)*.05;B.cyl((x+p*c,y+j,z+p*s),(x+q*c,y+j,z+q*s),r*(1+.05*(i%2)),r,14,mat,True,M=M,smooth=False,rnd=(seed+i*.31)%1);B.cyl((x+q*c,y+j,z+q*s),(x+q*c+.03,y+j,z+q*s),r*.9,r*.86,14,core,True,M=M,rnd=.5)
def spiral(B,M,x,z,R,mat,y=.3,turns=2.6,a0=0.,rnd=None):
    t=np.linspace(0,1,int(16*turns));a=a0+t*turns*2*pi;q=R*np.exp(-1.9*t);B.tube(np.c_[x+q*np.cos(a),0*t+y,z+q*np.sin(a)],q*.30*(1+.10*np.cos(np.arange(len(t))*pi)),7,mat,M=M,rnd=rnd)
def fish(B,M,x,z,L,mat,y=.24,f=1,rnd=.5):
    u=np.linspace(0,1,14);z_=z+.03*L*np.sin(u*3);B.tube(np.c_[x+f*(u-.5)*L,0*u+y,z_],L*.016,5,mat,M=M,rnd=rnd);h=.17*L*np.sin(np.clip(u*1.15,0,1)*pi)**.8
    for i in range(2,13):
        for s in(-1,1): B.tube([(x+f*(u[i]-.5)*L,y,z_[i]),(x+f*(u[i]-.5-.06)*L,y+.01,z_[i]+s*h[i])],L*.006,4,mat,M=M,rnd=rnd)
    B.tube([(x+f*.40*L,y,z),(x+f*.58*L,y,z)],[.09*L,.02*L],8,mat,M=M,rnd=rnd)
    for s in(-1,1): B.add([(x-f*.46*L,y,z),(x-f*.66*L,y,z+s*.16*L),(x-f*.56*L,y,z+s*.02*L)],tris=[(0,1,2)],mat=mat,M=M,rnd=rnd)
def pot(B,M,x,z,s,mat,y=.5,tilt=0.,rnd=None,cut=False):
    p=np.array([(.02,0),(.26,.03),(.44,.22),(.46,.42),(.34,.62),(.20,.70),(.19,.78),(.27,.84),(.24,.85),(.16,.78)])*s;c,q=math.cos(tilt),math.sin(tilt);T=np.eye(4);T[0,0]=c;T[0,2]=q;T[2,0]=-q;T[2,2]=c;T[:3,3]=[x,y,z];D4.lathe(B,p,mat,14,M=M@T,rnd=rnd)
def courses(B,M,x0,x1,z0,z1,mat,bw=.42,bh=.17,d=.8,y=.18,r=None,ruin=.25,seed=1):
    """brick wall seen in section or along its face, top broken"""
    n=int((z1-z0)/bh);r=r or np.random.default_rng(seed);top=ruin*(z1-z0)*(.5+.5*fbm(np.linspace(0,(x1-x0)/2.,64),0*np.linspace(0,1,64),3,seed));V=[]
    for k in range(n):
        z=z0+(k+.5)*bh
        for i in range(int((x1-x0)/bw)+1):
            a=x0+i*bw+(bw/2 if k%2 else 0)
            if a+bw>x1+bw*.4 or z>z1-top[int(np.clip((a-x0)/max(x1-x0,.01)*63,0,63))] or r.random()<.015: continue
            B.box((a+bw/2,y+d/2+r.normal(0,.012),z),(bw-.03,d,bh-.022),mat,M=M,rnd=r.random())
def ringwell(B,M,x,ztop,depth,R,mat,dark,water=None,wl=None,rh=.55):
    """shaft of stacked rings cut in half: the back half shows"""
    t=np.linspace(0,pi,15);n=int(depth/rh)
    for k in range(n):
        z=ztop-k*rh;P=[np.c_[x+q*np.cos(t),.15+q*np.sin(t),0*t+zz] for q,zz in((R+.12,z),(R,z),(R,z-rh*.86),(R+.05,z-rh))];B.grid(np.stack(P),mat,smooth=False,M=M,rnd=(k*.37)%1)
    B.grid(np.stack([np.c_[x+(R+.3)*np.cos(t),.2+(R+.3)*np.sin(t),0*t+zz] for zz in(ztop,ztop-depth)]),dark,M=M)
    if water is not None: B.grid(np.stack([np.c_[x+q*np.cos(t),.12+q*np.sin(t),0*t+wl] for q in(0,R)]),water,M=M)
def coins(B,M,x,z,n,s,mat,r,y=.35,slope=.5):
    for i in range(n): q=np.array([x+r.normal(0,s),y+abs(r.normal(0,.12)),z+abs(r.normal(0,s*slope))]);a=r.normal(size=3);a/=np.linalg.norm(a);B.cyl(q,q+a*.03,.11,None,9,mat,M=M,rnd=r.random())
def rails(B,M,x,z,d,wood,iron,w=.7):
    for s in(-1,1): B.box((x+s*w/2,d/2+.3,z+.1),(.06,d,.10),iron,M=M)
    for y in np.arange(.5,d,.7): B.box((x,y,z+.02),(w+.5,.18,.10),wood,M=M)
def timbers(B,M,w,h,d,wood,lamp,z=0.,gap=2.):
    for y in np.arange(.55,d,gap):
        for s in(-1,1): B.box((s*w/2,y,z),(.26,.26,h),wood,M=M);B.tube([(s*w/2,y,z+h/2-.9),(s*(w/2-.8),y,z+h/2-.1)],.08,5,wood,M=M)
        B.box((0,y,z+h/2),(w+.5,.30,.28),wood,M=M);B.box((0,y+.3,z+h/2-.42),(.16,.16,.24),lamp,M=M)
    for x in np.linspace(-w/2,w/2,7): B.box((x,d/2,z+h/2+.2),(w/7.5,d,.06),wood,M=M)

def lip(B,M,side,a,b,w,h,mat,d=2.6,seed=3,r=None,rubble=0):
    """thickness of the broken rim of an opening (r=a, z=b as in the plan), so it reads as rock and not as a cut-out; rubble = fallen blocks along its foot"""
    sx=1 if side=='out' else -1;n=int(np.clip(2*max(w,h)/.4,30,190));u=np.sin(np.linspace(-pi/2,pi/2,n));hi,lo=outline(a,b,w,h,u);f=swap(w,h);U=np.r_[u,u[::-1],u[:1]];E=np.r_[hi,-lo[::-1],hi[:1]];S=np.r_[0*u+1,0*u-1,1.];P=[];k=fbm(U*max(w,h)/1.2+seed,S*7.,4,seed+5)
    for y,o in((.76,.55),(.80,-.05),(1.2,-.22+.5*k),(1.8,-.10+.9*k),(d,1.1+0*k)):
        p,q=U*(max(w,h) if not f else h)+o*np.sign(U)*np.abs(U)**8,E*(w if f else h)+o*S;x,z=(q,p) if f else (p,q);P.append(np.c_[sx*x,0*U+y,z])
    B.grid(np.stack(P),mat,smooth=False,M=M)
    for i in range(rubble): x=r.uniform(-.85,.85);D4.rock(B,*(M@np.array([sx*x*w,r.uniform(.95,2.6),-h*float(outline(a,b,w,h,x)[1])+.12,1.]))[:3],.16+r.gamma(1.6,.16),r,mat)
def ladder(B,M,x,y,z0,z1,mat,lean=.5,w=.5):
    for s in(-1,1): B.tube([(x+s*w/2,y,z0),(x+s*w/2,y+lean,z1)],.045,5,mat,M=M)
    for q in np.arange(.25,(z1-z0),.32): B.tube([(x-w/2,y+lean*q/(z1-z0),z0+q),(x+w/2,y+lean*q/(z1-z0),z0+q)],.028,4,mat,M=M)
def flood(B,M,x,y,z,iron,lamp,h=2.1,yaw=0.):
    for a in(0,2.1,4.2): B.tube([(x+.5*math.cos(a),y+.5*math.sin(a),z),(x,y,z+h*.75)],.025,4,iron,M=M)
    B.tube([(x,y,z+h*.7),(x,y,z+h)],.03,5,iron,M=M);B.box((x,y,z+h+.16),(.62,.12,.36),iron,rz=yaw,M=M);B.box((x+.07*math.sin(-yaw),y+.08,z+h+.16),(.54,.03,.29),lamp,rz=yaw,M=M)
def scaffold(B,M,x0,x1,y,z0,lv,wood,iron,r,gap=2.4,dep=1.1,hh=2.05):
    """tube scaffold with plank decks in front of a wall find"""
    X=np.linspace(x0,x1,max(2,int(round((x1-x0)/gap))+1))
    for x in X:
        for e in(0,dep): B.tube([(x,y+e,z0),(x,y+e,z0+lv*hh+1.05)],.035,5,iron,M=M)
        for k in range(1,lv+1): B.tube([(x,y,z0+k*hh),(x,y+dep,z0+k*hh)],.03,4,iron,M=M)
    for k in range(1,lv+1):
        for e in(0,dep): B.tube([(x0,y+e,z0+k*hh),(x1,y+e,z0+k*hh)],.03,4,iron,M=M)
        B.tube([(x0,y,z0+k*hh+1.),(x1,y,z0+k*hh+1.)],.025,4,iron,M=M)
        for j in range(4): B.box(((x0+x1)/2,y+.14+j*.27,z0+k*hh+.06),(x1-x0+.3,.24,.05),wood,M=M,rnd=r.random())
        ladder(B,M,X[0]+.7+(k%2)*.8,y-.25,z0+(k-1)*hh,z0+k*hh+.7,wood,.3)
    for i in range(len(X)-1): k=i%max(1,lv);B.tube([(X[i],y,z0+k*hh),(X[i+1],y,z0+(k+1)*hh)],.025,4,iron,M=M)
