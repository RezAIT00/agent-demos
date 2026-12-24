"""S06 geometry shared by Blender and the preview. mm, drop centre = origin, world axes."""
import math, numpy as np, timing as tm
def rot(a,ax):
    c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def frame_R(o): return rot(-o("roll",22),'y')@rot(o("tilt",12),'x')@rot(o("yaw",-66),'z')     # columns: cut direction, along the edge, blade normal
def sink(f):
    """mm, world z: the drop falls slowly, the steel takes it over and carries it down a little; zero speed from frame 62 on"""
    v=.062; T0,T1=tm.CONTACT,62
    if f<=T0: return v*((T1-T0)/2-(f-T0))*1.0-v*0
    x=min(1,(f-T0)/(T1-T0)); return v*(T1-T0)*(.5-(x-x**3+.5*x**4))
def water_pos(f,R): return R[:,0]*tm.water_x(f)+np.array([0,0,sink(f)])
def edge_pos(f,o,R):
    """edge line in the world (mm, drop centre = 0). Before contact the stroke falls in from the upper left and settles into the cut line."""
    k=max(0,1-f/(tm.CONTACT-1.5)); return R[:,0]*tm.edge(f)+np.array([-.80,.30,.75])*o("rise",22)*k*k+np.array([0,0,sink(f)])
def ss(x): x=min(1,max(0,x)); return x*x*(3-2*x)
def cam_at(f,o,R):
    """camera pos, target (mm), focus distance (mm), lens, fstop"""
    soft=lambda x:.5*(x+math.sqrt(x*x+16)); xx=tm.X(f)/tm.RATE; ride=(soft(xx+4)-soft(-tm.CONTACT+3))*tm.RATE*tm.D*o("ride",.66); g=ss((f-20)/86); dist=o("d0",.071)*1e3*(1-g)+o("d1",.095)*1e3*g
    t=R[:,0]*(ride+o("ofx",-1.5)*(1+3*g))+np.array([0,0,o("ofz",0)*(1-g)+o("ofz1",0)*g]); az=math.radians(o("az",0)-4+8*f/tm.N); e=ss((f-o("ca",20))/o("cb",46)); el=math.radians(o("el0",14)*(1-e)+o("el1",-9)*e)
    c=t+np.array([math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)])*dist; fw=(t-c)/dist
    b=max(0.,f-tm.CONTACT-1); kick=.16*math.exp(-b/7)*math.sin(b*.75)*np.array([.4,0,-1.]); t=t+kick; c=c+kick*.8       # the steel arrives with weight
    foc=(R[:,0]*ride*o("fr",.6)-c)@fw-o("front",2.0); return c,t,foc,o("lens",100),o("fstop",40)*(1+.5*g)
def pitch(f,o):
    """tilt (deg) of the world the water transmits, so the gate and B sit in the middle of the lens"""
    e=ss((f-o("ca",20))/o("cb",46)); return o("pk",.85)*(o("el0",14)*(1-e)+o("el1",-9)*e)+o("p0",3)
def lights(o):
    """name, offset from the drop (m), size x, y, power W, colour"""
    k=o("light",1.0); C=(.60,.775,1); W=(1,.46,.145); S=(.7,.83,1)
    L=[("BACK",(o("bx",.10),o("by",.25),o("bz",.70)),o("bw",.60),o("bh",.40),o("back",1.6)*k,C),("RIM_L",(-.55,.30,.10),.10,.6,o("riml",2.4)*k,C),("RIM_R",(.55,.34,.05),.08,.6,o("rimr",1.9)*k,S),
            ("WARM",(.36,.10,-.22),.12,.2,o("warm",2.0)*k,W),("FILL",(-.5,-.4,.3),.4,.4,o("fill",1.2)*k,S)]
    return [l for l in L if l[4]>0]
def section(meta):
    """half thickness (mm) at distance d (mm) from the edge: flat side with a breath of niku, ridge at 21 mm, back at 31 mm"""
    t=math.tan(math.radians(meta["half"])); h3=t*21*(1-meta["niku"]); return lambda d:t*d*(1-meta["niku"]*min(max(d/21,0),1)) if d<=21 else h3-(d-21)*.125
def blade_mesh(meta):
    """y -110..330 mm along the edge -> verts, quads, uv, facet. Hard ridge (split verts), micro bevel at the edge = the bright razor line, low roof back."""
    hw=section(meta); mb=lambda d:.028*(1-math.exp(-d/.10)); ds=np.unique(np.concatenate([[0],.02*1.2**np.arange(0,39)])); ds=ds[ds<20.5]; A=[(d,(hw(d)+mb(d)) if d>0 else .003,0.) for d in ds]+[(21.,hw(21.)+.028,0.)]
    B=[(21.,hw(21.)+.028,1.),(24.,hw(24.)+.028,1.),(28.,hw(28.)+.028,1.),(30.7,hw(30.7)+.028,1.),(31.,hw(31.)-.15,1.)]; Cc=[(31.,hw(31.)-.15,1.),(31.9,0.,1.)]
    ys=np.concatenate([np.arange(-110,-12,2.),np.arange(-12,12,.5),np.arange(12,331,3.)]); m=len(ys); V,F,UV,FA=[],[],[],[]; b0=0
    for s in (1,-1):
        for P in (A,B,Cc):
            n=len(P); d=np.array([p[0] for p in P]); h=np.array([p[1] for p in P]); fa=np.array([p[2] for p in P]); Y,Dd=np.meshgrid(ys,d,indexing='ij'); Hh=np.broadcast_to(h,Y.shape); V.append(np.stack([-Dd,Y,s*Hh],-1).reshape(-1,3))
            UV.append(np.stack([(.42+Y*.001)/.72,np.minimum(Dd,31.9)*.001/.064+(.5 if s<0 else 0)],-1).reshape(-1,2)); FA.append(np.broadcast_to(fa,Y.shape).astype(np.float32).ravel())
            i,j=np.meshgrid(np.arange(m-1),np.arange(n-1),indexing='ij'); a=b0+i*n+j; q=np.stack([a,a+1,a+n+1,a+n],-1).reshape(-1,4); F.append(q if s<0 else q[:,::-1]); b0+=n*m
    return np.concatenate(V),np.concatenate(F).astype(np.int32),np.concatenate(UV),np.concatenate(FA)
def beads(meta,n=230,seed=4,clear=8.5):
    """standing rain beads on both faces, outside the cut zone -> verts (mm, blade frame), tris"""
    r=np.random.default_rng(seed); hw=section(meta)
    nu,nv=28,10; V,F=[],[]; placed=[]; u=np.arange(nu)*2*math.pi/nu; k=0
    for _ in range(9000):
        if len(placed)>=n: break
        rad=min(1.5,.16*r.pareto(1.7)+.13) if len(placed)>14 else r.uniform(.8,1.5); y=r.uniform(-34,95); s=r.choice([1,-1]); d=r.uniform(rad+.5,30-rad)
        if abs(y)<clear+rad+max(0,.0*d) or any(p[3]==s and math.hypot(p[0]-d,p[1]-y)<1.12*(p[2]+rad)+.05 for p in placed): continue
        placed.append((d,y,rad,s)); th=math.radians(r.uniform(66,92)*(1-.12*rad)); R0=rad/math.sin(th); a=np.linspace(0,th,nv+1)[1:]; el=r.uniform(.9,1.22); ph=r.uniform(0,6.28); wob=1+.05*np.cos(2*u+ph)+.035*np.cos(3*u+2*ph)
        e=.05; sl=(hw(d+e)-hw(d-e))/(2*e); T=np.array([-1,0,s*sl]); T/=np.linalg.norm(T); Y=np.array([0,1.,0]); Nn=np.array([sl,0,s*1.]); Nn/=np.linalg.norm(Nn); c=np.array([-d,y,s*hw(d)])
        rr=R0*np.sin(a)[:,None]*wob*np.where(a[:,None]>0,1,1); h=R0*(np.cos(a)-math.cos(th))
        P=[c+Nn*R0*(1-math.cos(th))]+[c+T*(rr[i,j]*math.cos(u[j])*el)+Y*(rr[i,j]*math.sin(u[j])/el**.5)+Nn*h[i] for i in range(nv) for j in range(nu)]+[c+T*(rr[-1,j]*math.cos(u[j])*el*.9)+Y*(rr[-1,j]*math.sin(u[j])/el**.5*.9)-Nn*.15 for j in range(nu)]
        f=[(0,1+j,1+(j+1)%nu) for j in range(nu)]
        for i in range(nv):
            for j in range(nu): p,q=1+i*nu+j,1+i*nu+(j+1)%nu; f+=[(p,p+nu,q),(q,p+nu,q+nu)]
        f=np.array(f)
        if np.dot(np.cross(T,Y),Nn)<0: f=f[:,::-1]
        F.append(f+k); V.append(np.array(P)); k+=len(P)
    return np.concatenate(V).astype(np.float32),np.concatenate(F).astype(np.int32)
