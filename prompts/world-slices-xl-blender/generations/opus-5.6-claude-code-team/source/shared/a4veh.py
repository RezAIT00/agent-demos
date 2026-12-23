"""Own procedural vehicles (agent 4): buses, lorries, vans, tractors, two-wheelers. q=0 full, q=1 light. front = +Y, ground z=0, metres.
make(name,q) -> object. Names in KINDS. Materials are shared by all of them."""
import math,numpy as np,bpy,a2lib as A,os
from mathutils.geometry import tessellate_polygon
from mathutils import Vector
TX=A.ROOT+'/countries/in/assets/tex/'
PAINT,GLASS,BLACK,METAL,TYRE,LF,LR,INNER,P2,WOOD,CLOTH,ART,LOAD=range(13)
def ngon(p):
    p=[Vector((a,b,0)) for a,b in p];return [tuple(t) for t in tessellate_polygon([p])]
def ccw(p):
    p=np.asarray(p,float);x,y=p.T;return p if (x*np.roll(y,-1)-np.roll(x,-1)*y).sum()>0 else p[::-1]
def inset(p,d):
    a=np.roll(p,1,0);b=np.roll(p,-1,0);u=p-a;v=b-p;u/=np.maximum(np.linalg.norm(u,axis=1,keepdims=True),1e-9);v/=np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)
    n1=np.c_[-u[:,1],u[:,0]];n2=np.c_[-v[:,1],v[:,0]];m=n1+n2;l=np.maximum((m*m).sum(1,keepdims=True)/2,.35);return p+m/l*d
def shell(B,prof,w,r=.09,mat=0,q=0,x0=0.):
    p=ccw(prof);n=len(p);st=1 if q else 3;R=[]
    for k in range(st+1): a=k/st*math.pi/2;R.append((w-r+r*math.sin(a),inset(p,r*(1-math.cos(a)))))
    rings=[(-x,pp) for x,pp in R[::-1]]+R;V=np.stack([np.c_[np.full(n,x+x0),pp] for x,pp in rings]);V=np.concatenate([V,V[:,:1]],1);B.grid(V,mat,smooth=False,flip=True)
    t=ngon(rings[-1][1]);c=np.c_[np.full(n,w+x0),rings[-1][1]];B.add(c,tris=t,mat=mat);c=c.copy();c[:,0]=-w+x0;B.add(c,tris=[f[::-1] for f in t],mat=mat)
def arch(yc,r,z0,zc,n=9):
    a=np.linspace(math.pi,0,n);return [(yc-r,z0)]+[(yc+r*math.cos(t),max(z0,zc+r*math.sin(t))) for t in a]+[(yc+r,z0)]
def side(B,poly,w,mat,off=.006,rim=0.,sides=(-1,1),uv=None):
    p=ccw(poly);t=ngon(p)
    for s in sides:
        if rim: pr=inset(p,-rim);B.add(np.c_[np.full(len(p),s*(w+off*.5)),pr],tris=t if s>0 else [f[::-1] for f in t],mat=BLACK)
        B.add(np.c_[np.full(len(p),s*(w+off)),p],tris=t if s>0 else [f[::-1] for f in t],mat=mat,uv=uv if s>0 or uv is None else [(uv[1][0]+uv[0][0]-u,v) for u,v in uv])
def rect(y0,y1,z0,z1): return [(y0,z0),(y1,z0),(y1,z1),(y0,z1)]
def front(B,a,b,hw,mat,off=.008,rim=0.,x=0.,uv=None):
    """quad on a front or rear slope from (y,z) a (low) to b (high)"""
    a,b=np.array(a,float),np.array(b,float);d=b-a;n=np.array([d[1],-d[0]])/np.linalg.norm(d);n=n if (a[0]+b[0])*n[0]>0 else -n;f=(a[0]+b[0])>0
    for m,o,g in (((BLACK,off*.5,rim),) if rim else ())+((mat,off,0.),):
        u=d/np.linalg.norm(d)*g;p,q_=a-u+n*o,b+u+n*o;h=hw+g;v=[(x+h,*p),(x-h,*p),(x-h,*q_),(x+h,*q_)] if f else [(x-h,*p),(x+h,*p),(x+h,*q_),(x-h,*q_)];B.add(v,quads=[(0,1,2,3)],mat=m,uv=uv)
def wheel(B,y,x,R,w,q,twin=False,s=1,rim=METAL):
    n=9 if q else 22;t=np.linspace(0,2*np.pi,n+1)
    def lathe(pts,mat): P=np.array(pts);B.grid(np.stack([np.stack([x+s*P[:,1],y+P[:,0]*math.cos(a),R+P[:,0]*math.sin(a)],-1) for a in t]),mat,smooth=not q)
    h=w/2*(2.1 if twin else 1);lathe([(R*.6,-h),(R*.95,-h),(R,-h*.75),(R,h*.75),(R*.95,h),(R*.6,h)],TYRE)
    lathe([(R*.62,h*.96),(R*.56,h*(.55 if not twin else .1)),(R*.30,h*(.6 if not twin else .15)),(R*.27,h*.95),(0,h*.97)],rim)
    if not q:
        for k in range(8): a=k*math.pi/4;B.cyl((x+s*h*.62,y+R*.42*math.cos(a),R+R*.42*math.sin(a)),(x+s*h*.70,y+R*.42*math.cos(a),R+R*.42*math.sin(a)),R*.045,None,6,BLACK)
def axle(B,y,w,R,tw,q,twin=False,rim=METAL):
    for s in(-1,1): wheel(B,y,s*(w-tw*(1.05 if twin else .5)),R,tw,q,twin,s,rim)
def lights(B,y,z,x,sx,sz,mat,q,round_=False):
    f=1 if y>0 else -1
    for s in(-1,1):
        if round_ and not q: B.cyl((s*x,y-f*.02,z),(s*x,y+f*.02,z),sz,None,14,mat);B.cyl((s*x,y-f*.03,z),(s*x,y+f*.01,z),sz*1.22,None,14,METAL)
        else: B.box((s*x,y,z),(sx,.04,sz),mat)
def mirrors(B,y,z,w,q,big=1.):
    for s in(-1,1):
        B.box((s*(w+.16*big),y,z),(.16*big,.05,.30*big),BLACK)
        if not q: B.cyl((s*(w-.02),y-.05,z+.1*big),(s*(w+.16*big),y,z+.1*big),.014,None,5,BLACK);B.box((s*(w+.16*big),y-.03,z),(.13*big,.01,.26*big),METAL)
def plate(B,y,z): f=1 if y>0 else -1;B.box((0,y,z),(.5,.02,.12),LF)
def lines(B,ys,z0,z1,w,q):
    if q: return
    for y in ys: side(B,rect(y-.008,y+.008,z0,z1),w,BLACK,.003)
def taper(B,n0,k,z0,H):
    for i in range(n0,len(B.V)):
        v=B.V[i]=np.array(B.V[i]);v[:,0]*=1-k*np.clip((v[:,2]-z0)/(H-z0),0,1)
def lightcar(B,q,L=4.5,W=1.84,H=1.75,kind='suv'):
    """simple car body for joined traffic"""
    w=W/2;h=L/2;R=.36 if kind=='suv' else .32;z0=.36 if kind=='suv' else .24;zb=1.08 if kind=='suv' else .92;n0=len(B.V);fa,ra=h-.88,-h+.86;hd=h-1.15;ws_=hd-.55 if kind=='suv' else hd-.75;tail=-h+.1 if kind=='suv' else -h+.55
    prof=[(-h,z0+.1),(-h+.1,z0)]+arch(ra,R*1.2,z0,R,7)+arch(fa,R*1.2,z0,R,7)+[(h-.1,z0),(h,z0+.15),(h-.04,zb-.22),(hd,zb-.02),(ws_,H-.05),(ws_-.25,H),(tail+.2,H),(tail,H-.08),(-h+.02,zb)];shell(B,prof,w,.10,PAINT,q)
    front(B,(hd-.03,zb+.02),(ws_+.02,H-.10),w-.14,GLASS,.012);front(B,(-h+.03,zb+.06),(tail-.0,H-.12),w-.16,GLASS,.012);side(B,[(hd-.32,zb+.02),(ws_-.02,H-.13),(tail+.18,H-.13),(-h+.28,zb+.02)],w,GLASS,.006);side(B,rect(-.02,.03,zb,H-.12),w,PAINT,.012);B.box((0,h+.0,z0+.14),(W*.96,.1,.2),BLACK);B.box((0,-h,z0+.14),(W*.96,.1,.2),BLACK);lights(B,h-.01,zb-.34,w-.27,.32,.14,LF,q);lights(B,-h-.01,zb-.12,w-.15,.18,.22,LR,q);axle(B,fa,w-.01,R,.2,1);axle(B,ra,w-.01,R,.2,1);taper(B,n0,.16,zb,H)
def lightrick(B,q):
    shell(B,[(-1.25,.35),(.75,.35),(1.05,.45),(1.12,.75),(1.0,.95),(.55,.95),(.45,.55),(-.25,.55),(-.3,.95),(-1.2,.95)],.64,.06,PAINT,1);shell(B,[(-1.25,1.0),(-1.15,1.72),(-.9,1.86),(.55,1.84),(.80,1.70),(.62,1.62),(-1.0,1.66),(-1.08,1.0)],.66,.05,P2,1);front(B,(1.0,.98),(.80,1.66),.56,GLASS,.0);front(B,(-1.24,1.0),(-1.16,1.6),.6,P2,.01);lights(B,1.1,.72,.42,.14,.14,LF,1);lights(B,-1.27,.7,.5,.12,.1,LR,1);wheel(B,.92,0,.22,.13,1);wheel(B,-.85,.56,.22,.13,1);wheel(B,-.85,-.56,.22,.13,1,False,-1);rider(B,0,.0,.72,1);rider(B,.28,-.75,.74,1);rider(B,-.28,-.75,.74,1)
def bus(B,q,L=11.9,W=2.5,H=3.05,R=.48,kind='city'):
    w=W/2;h=L/2;n0=len(B.V);z0=.34;fa,ra=h-2.6,-h+3.2;fr={'city':.10,'coach':.42,'in':.05}[kind];zg={'city':1.05,'coach':1.75,'in':1.35}[kind]
    prof=[(-h+.04,z0+.12),(-h+.25,z0)]+arch(ra,R*1.18,z0,R)+arch(fa,R*1.18,z0,R)+[(h-.16,z0),(h-.02,z0+.2),(h,zg-.15),(h-fr,H-.22),(h-fr-.18,H),(-h+.20,H),(-h+.02,H-.18),(-h,zg)]
    shell(B,prof,w,.10,PAINT,q);zt=H-.42;st=(-h+.45,h-fr-.35-(1.35 if kind!='in' else .9))
    m=8 if kind!='in' else 9;d=(st[1]-st[0])/m
    for i in range(m):
        y0=st[0]+i*d+.05;y1=y0+d-.10
        side(B,rect(y0,y1,zg,zt),w,GLASS if kind!='in' else INNER,.006,.035)
        if kind=='in' and not q:
            for z in np.linspace(zg+.12,zt-.12,4): side(B,rect(y0,y1,z-.012,z+.012),w,METAL,.016)
            side(B,rect((y0+y1)/2-.02,(y0+y1)/2+.02,zg,zt),w,METAL,.018)
    for y in((h-fr-1.15,) if kind!='city' else (h-fr-1.15,-.6)):
        side(B,rect(y,y+.98,z0+.1,zt+.05),w,GLASS if kind!='in' else INNER,.008,.03,(1,));lines(B,(y+.49,),z0+.1,zt+.05,w+.007,q)
    side(B,rect(h-fr-1.15,h-fr-.25,zg-.1,zt),w,GLASS,.006,.03,(-1,))
    yy=lambda z:h-fr*np.clip((z-zg+.15)/(H-.22-zg+.15),0,1);z_a=zg-.05 if kind!='coach' else zg-.13;front(B,(yy(z_a),z_a),(yy(H-.42),H-.42),w-.14,GLASS,.012,.03);front(B,(-h,zg+.25),(-h+.015,H-.42),w-.3,GLASS,.012,.03)
    side(B,rect(-h+.3,h-.5,zg-.42,zg-.16),w,P2,.004)
    if kind!='in': side(B,rect(-h+.3,h-.5,z0+.16,z0+.22),w,P2,.004)
    B.box((0,h+.02,z0+.18),(W*.98,.12,.26),BLACK);B.box((0,-h-.02,z0+.18),(W*.98,.12,.26),BLACK);lights(B,h+.02,z0+.62,w-.32,.34,.20,LF,q);lights(B,-h-.012,z0+.85,w-.16,.13,.42,LR,q);plate(B,h+.09,z0+.2)
    B.box((0,h-fr*.9-.0,H-.22),(W*.62,.06,.24),LF if kind=='city' else ART if kind=='in' else P2)
    if kind=='in':
        B.box((0,-1.1,H+.13),(W*.86,L*.55,.05),METAL)
        for s in(-1,1): B.box((s*W*.43,-1.1,H+.28),(.03,L*.55,.03),METAL)
        r=np.random.default_rng(4)
        for i in range(8 if q else 26): B.box((r.uniform(-.8,.8),r.uniform(-1.1-L*.25,-1.1+L*.25),H+.30),(r.uniform(.35,.7),r.uniform(.4,.9),r.uniform(.25,.5)),[CLOTH,LOAD,WOOD,P2][i%4],rz=r.uniform(0,1),bev=0 if q else .05)
        front(B,(h,z0+.45),(h,zg-.25),.62,BLACK,.02)
        if not q:
            for s in(-.25,.25): B.cyl((w*.4+s,-h-.10,.6),(w*.4+s,-h-.08,H+.2),.02,None,6,METAL)
            for i in range(9): B.cyl((w*.4-.25,-h-.1,.75+i*.28),(w*.4+.25,-h-.1,.75+i*.28),.015,None,5,METAL)
    else:
        B.box((0,-1.2,H+.10),(W*.7,2.3,.26),P2 if kind=='coach' else PAINT,bev=0 if q else .08)
        if not q:
            B.box((0,1.8,H+.04),(.8,.8,.10),BLACK,bev=.02);B.box((0,-3.9,H+.04),(.8,.8,.10),BLACK,bev=.02)
            for s in(-.45,.45): B.box((s,h-fr*.4+.03,zg+.33),(.03,.03,.75),BLACK)
    if not q and kind=='coach': lines(B,[ra+1.0,ra+2.1,ra+3.2,ra+4.3],z0+.1,zg-.5,w,q)
    mirrors(B,h+.05,zg+.75,w-.02,q,1.3);axle(B,fa,w-.03,R,.29,q);axle(B,ra,w-.03,R,.27,q,True);taper(B,n0,.05,zg,H)
def school(B,q):
    w,h,H,z0,R=1.18,5.0,3.0,.45,.47;fa,ra=h-1.15,-h+2.7;prof=[(-h,z0)]+arch(ra,.58,z0,R)+arch(fa,.60,z0,R)+[(h-.05,z0),(h,z0+.25),(h-.05,1.42),(h-1.55,1.62),(h-1.78,H-.25),(h-2.0,H),(-h+.2,H),(-h,H-.25)]
    shell(B,prof,w,.12,PAINT,q);m=9;y0=-h+.4;d=(h-3.3+h-.4)/m
    for i in range(m): side(B,rect(y0+i*d+.05,y0+(i+1)*d-.05,1.62,2.42),w,GLASS,.006,.03)
    side(B,rect(h-2.85,h-2.0,.7,2.45),w,GLASS,.008,.03,(1,))
    for z in(1.45,1.1,.75): side(B,rect(-h+.1,h-3.0,z-.03,z+.03),w,BLACK,.008)
    front(B,(h-1.56,1.66),(h-1.77,H-.32),w-.12,GLASS,.012,.03);front(B,(-h,1.7),(-h,2.5),.85,GLASS,.012,.03);B.box((0,h+.05,z0+.1),(2.35,.16,.24),BLACK);B.box((0,-h-.05,z0+.1),(2.35,.16,.24),BLACK);front(B,(h+.0,z0+.36),(h-.03,1.3),.42,BLACK,.02);lights(B,h+.0,1.02,.78,.24,.24,LF,q,True);lights(B,-h-.02,1.35,.9,.18,.18,LR,q);lights(B,-h-.02,H-.28,.75,.16,.16,LR,q);lights(B,h-1.82,H-.12,.75,.16,.16,LR,q)
    side(B,rect(-1.5,1.6,1.2,1.38),w,BLACK,.01);mirrors(B,h-1.4,1.9,w,q);axle(B,fa,w,R,.27,q);axle(B,ra,w,R,.27,q,True)
def cab(B,q,yf,L,w,z0,zb,H,R,fa,mat=PAINT,rake=.12,art=False):
    """forward control cab: front at yf"""
    yr=yf-L;prof=[(yr,z0)]+arch(fa,R*1.2,z0,R)+[(yf-.06,z0),(yf,z0+.25),(yf-.02,zb),(yf-rake,H-.12),(yf-rake-.2,H),(yr+.1,H),(yr,H-.1)];shell(B,prof,w,.09,mat,q)
    front(B,(yf-.02,zb+.03),(yf-rake+.0,H-.16),w-.12,GLASS,.012,.03);side(B,[(yf-L*.72,zb),(yf-.22,zb),(yf-rake-.22,H-.2),(yf-L*.72,H-.2)],w,GLASS,.006,.03);side(B,rect(yf-L*.72,yf-.16,z0+.5,zb-.06),w,mat,.004);lines(B,(yf-L*.72-.02,yf-.15),z0+.45,H-.17,w,q)
    if not q:
        for s in(-1,1): B.box((s*(w+.01),yf-L*.62,zb-.18),(.03,.16,.035),METAL)
        for s in(-.35,.35): B.box((s,yf-.0,zb+.25),(.025,.025,.5),BLACK)
    front(B,(yf-.0,z0+.45),(yf-.015,zb-.18),w*.62,BLACK,.016)
    if not q:
        for z in np.linspace(z0+.52,zb-.24,5): B.box((0,yf+.02,z),(w*1.2,.02,.03),METAL)
    B.box((0,yf+.05,z0+.12),(w*2.02,.16,.26),METAL if art else BLACK,bev=0 if q else .03);lights(B,yf+.03,z0+.42,w-.22,.24,.18 if not art else .12,LF,q,art);plate(B,yf+.14,z0+.12);mirrors(B,yf-.05,zb+.45,w,q,1.2)
def frame(B,y0,y1,q,z=.72):
    for s in(-.42,.42): B.box((s,(y0+y1)/2,z),(.09,y1-y0,.2),BLACK)
    B.box((.86,(y0+y1)/2+.4,z-.12),(.45,.9,.42),METAL,bev=0 if q else .08);B.box((-.86,(y0+y1)/2+.3,z-.12),(.45,.6,.42),BLACK)
def box_truck(B,q):
    w,R=1.12,.42;cab(B,q,3.65,1.75,w-.06,.42,1.35,2.35,R,2.85);frame(B,-3.4,2.0,q,.70);shell(B,[(-3.6,.92),(1.75,.92),(1.75,3.2),(-3.6,3.2)],w,.04,P2,q);side(B,rect(-2.9,1.1,1.5,2.6),w,PAINT,.004)
    if not q:
        for y in np.arange(-3.3,1.7,.55): B.box((0,y,.95),(2*w+.02,.04,.05),METAL)
        for y in(-.02,): B.box((0,-3.62,2.05),(.03,.03,2.2),METAL)
        for s in(-.5,.5): B.box((s,-3.63,2.05),(.03,.03,2.1),METAL)
    B.box((0,-3.62,.62),(2.1,.1,.16),METAL);lights(B,-3.64,.80,.92,.2,.13,LR,q);plate(B,-3.68,.65);axle(B,2.85,w-.04,R,.24,q);axle(B,-1.9,w-.04,R,.23,q,True);B.box((0,2.2,2.55),(1.7,.9,.35),PAINT,bev=0 if q else .12)
def tanker(B,q,semi=False):
    w,R=1.24,.5;cab(B,q,4.5,1.95,w-.05,.48,1.55,2.75,R,3.45);frame(B,-4.3,2.6,q,.85);n=10 if q else 28;t=np.linspace(0,2*np.pi,n+1);P=[]
    for y,k in((-4.4,.0),(-4.4,.86),(-4.25,1.),(2.15,1.),(2.3,.86),(2.3,0.)): P.append(np.stack([1.17*k*np.cos(t),0*t+y,1.98+.92*k*np.sin(t)],-1))
    B.grid(np.stack(P),P2)
    B.grid(np.stack([np.stack([1.178*np.cos(t),0*t+y,1.98+.928*np.sin(t)],-1) for y in(-2.9,1.1)])[:,n//2+ (0 if q else 1):],PAINT) if 0 else side(B,rect(-3.6,1.6,1.86,2.10),1.172,PAINT,.01)
    B.box((0,-1.0,2.95),(.5,5.4,.05),METAL)
    for y in(-3.,-1.,1.): B.cyl((0,y,2.9),(0,y,3.12),.26,None,8 if q else 16,METAL)
    for y in(-3.4,-1,1.4): B.box((0,y,1.18),(2.0,.12,.5),BLACK)
    lights(B,-4.46,.95,1.0,.2,.14,LR,q);B.box((0,-4.44,.7),(2.3,.1,.16),METAL)
    for s in(-1,1): B.box((s*1.12,-.3,.78),(.04,2.6,.34),METAL)
    axle(B,3.45,w-.04,R,.28,q);axle(B,-2.1,w-.04,R,.26,q,True);axle(B,-3.4,w-.04,R,.26,q,True)
def semi(B,q):
    w,R=1.27,.51;yf=8.6;z0=.5   # conventional tractor
    prof=[(yf-6.0,.62)]+arch(yf-1.25,.66,z0,R)+[(yf-.1,z0),(yf,z0+.3),(yf-.06,1.72),(yf-1.95,2.02),(yf-2.35,2.95),(yf-3.3,3.55),(yf-5.0,3.75),(yf-5.2,.95),(yf-6.0,.95)];shell(B,[p for p in prof],1.12,.12,PAINT,q)
    front(B,(yf-1.97,2.06),(yf-2.33,2.9),.98,GLASS,.012,.03);side(B,[(yf-3.35,2.0),(yf-2.12,2.0),(yf-2.42,2.78),(yf-3.35,2.78)],1.12,GLASS,.006,.03);side(B,rect(yf-4.6,yf-4.0,2.3,2.8),1.12,GLASS,.006,.03);lines(B,(yf-3.42,yf-2.0),.95,2.85,1.12,q)
    front(B,(yf+.01,z0+.42),(yf-.04,1.62),.52,METAL,.02);B.box((0,yf+.08,z0+.12),(2.42,.2,.34),METAL,bev=0 if q else .05);lights(B,yf-.02,1.05,.88,.26,.22,LF,q);mirrors(B,yf-2.0,2.45,1.12,q,1.5)
    for s in(-1,1): B.cyl((s*1.02,yf-5.32,.9),(s*1.02,yf-5.32,4.05),.08,None,7 if q else 12,METAL);B.cyl((s*.98,yf-4.6,.78),(s*.98,yf-3.4,.78),.31,None,8 if q else 16,METAL)
    for x in(-.7,-.35,0,.35,.7): B.box((x,yf-3.2,3.62),(.12,.08,.07),LR if q==9 else LF)
    frame(B,yf-9,yf-5,q,.85);y1=yf-6.3;y0=y1-13.6;shell(B,[(y0,1.12),(y1,1.12),(y1,4.05),(y0,4.05)],w,.04,P2,q);side(B,rect(y0+3.2,y1-2.4,1.9,3.35),w,PAINT,.004)
    if not q:
        for y in np.arange(y0+.4,y1,.61): side(B,rect(y-.015,y+.015,1.2,4.0),w,METAL,.012)
        for x in(-.62,-.32,.32,.62): B.cyl((x,y0-.03,1.2),(x,y0-.03,4.0),.02,None,6,METAL)
    B.box((0,y0-.02,1.0),(2.4,.08,.2),METAL);lights(B,y0-.04,1.03,1.0,.3,.12,LR,q);B.box((0,y0-.1,.62),(2.3,.1,.12),METAL)
    for s in(-1,1): B.box((s*1.2,(y0+y1)/2+.3,.8),(.04,5.6,.6),P2);B.box((s*.7,y1-2.6,.6),(.1,.1,1.1),METAL)
    axle(B,yf-1.25,w-.05,R,.29,q)
    for y in(yf-6.6,yf-7.9,y0+1.3,y0+2.6): axle(B,y,w-.02,R,.27,q,True)
def keivan(B,q):
    w,R=.735,.28;prof=[(-1.67,.27)]+arch(-1.12,.34,.24,R)+arch(1.12,.34,.24,R)+[(1.64,.26),(1.69,.42),(1.68,.86),(1.55,1.0),(1.12,1.74),(.95,1.86),(-1.5,1.90),(-1.64,1.78),(-1.69,1.0),(-1.69,.4)];n0=len(B.V);shell(B,prof,w,.09,PAINT,q)
    front(B,(1.54,1.03),(1.13,1.70),w-.10,GLASS,.012,.025);front(B,(-1.68,1.06),(-1.645,1.70),w-.12,GLASS,.012,.025);side(B,[(.42,1.05),(1.36,1.05),(1.02,1.68),(.42,1.68)],w,GLASS,.006,.02);side(B,rect(-.52,.30,1.05,1.68),w,GLASS,.006,.02);side(B,rect(-1.5,-.64,1.05,1.68),w,GLASS,.006,.02);lines(B,(.36,-.58,1.30),.42,1.72,w,q)
    if not q: side(B,rect(-1.45,.34,.955,.975),w,METAL,.010)
    B.box((0,1.69,.38),(1.42,.10,.17),BLACK if q else PAINT,bev=0 if q else .04);B.box((0,-1.70,.40),(1.42,.09,.17),PAINT,bev=0 if q else .03);front(B,(1.69,.52),(1.685,.62),.42,BLACK,.01);lights(B,1.685,.72,.53,.25,.18,LF,q);lights(B,-1.70,.86,.63,.12,.34,LR,q);plate(B,1.745,.42);mirrors(B,1.32,1.12,w,q,.6);axle(B,1.12,w-.02,R,.16,q);axle(B,-1.12,w-.02,R,.16,q);taper(B,n0,.09,.95,1.9)
def in_truck(B,q,load='hay'):
    w,R=1.18,.5;cab(B,q,3.85,1.75,w-.05,.55,1.62,2.55,R,2.95,art=True);f=lambda x0,y0,x1,y1:[(x0/2048,1-y1/1024),(x1/2048,1-y1/1024),(x1/2048,1-y0/1024),(x0/2048,1-y0/1024)]
    side(B,rect(2.14,3.55,.95,1.55),w-.05,ART,.012,uv=f(1024,560,2048,1024));B.box((0,3.35,2.95),(2.5,1.15,.68),P2);front(B,(3.94,2.62),(3.98,3.28),1.24,ART,.02,uv=f(0,340,2048,560)[::1] and [f(0,340,2048,560)[i] for i in(1,0,3,2)]);side(B,rect(2.78,3.92,2.62,3.28),1.25,ART,.01,uv=f(0,0,512,340))
    frame(B,-3.9,2.1,q,.86);y0,y1,z0,z1=-4.05,2.0,1.12,2.55
    for s in(-1,1): B.box((s*w,(y0+y1)/2,(z0+z1)/2),(.07,y1-y0,z1-z0),WOOD)
    B.box((0,y1,(z0+z1)/2+.2),(2*w,.08,z1-z0+.4),WOOD);B.box((0,y0,(z0+z1)/2),(2*w,.08,z1-z0),WOOD);B.box((0,(y0+y1)/2,z0),(2*w,y1-y0,.08),WOOD)
    for i in range(6): y=y0+.12+i*(y1-y0-.24)/6;side(B,rect(y+.04,y+(y1-y0-.24)/6-.04,z0+.08,z1-.10),w+.035,ART,.01,uv=f(256*i+4,4,256*i+252,336))
    front(B,(y0-.04,z0+.05),(y0-.04,z1-.05),w-.05,ART,.012,uv=f(0,560,1024,1024))
    if not q:
        for i in range(7): y=y0+.10+i*(y1-y0-.2)/6;[B.box((s*(w+.05),y,(z0+z1)/2),(.05,.09,z1-z0+.12),METAL) for s in(-1,1)]
        for s in(-1,1): B.tube([(s*(w+.02),3.0,2.6),(s*(w+.18),3.9,2.3),(s*(w+.12),3.98,1.5)],.02,5,CLOTH);B.box((s*.75,-4.16,.55),(.45,.02,.5),BLACK)
        for i in range(13): B.cyl((-1.1+i*2.2/12,4.02,2.60),(-1.1+i*2.2/12,4.02,2.42),.012,.03,5,[CLOTH,P2,LOAD][i%3])
    r=np.random.default_rng(3);n=7 if q else 19;u=np.linspace(-1,1,n);v=np.linspace(-1,1,2*n);U,V=np.meshgrid(u,v,indexing='ij');e=np.clip((1-np.abs(U)**3)*(1-np.abs(V)**5),0,1)
    import wedge as wd
    if load=='hay': k=1.18;Z=2.35+1.75*e**.45+.10*wd.fbm(U*4,V*6,3,1);B.grid(np.stack([U*w*k*(1+.05*wd.fbm(U*3,V*5,3,2)),(y0+y1)/2+V*(y1-y0)/2*1.02,np.maximum(Z,2.0)],-1),LOAD,smooth=True)
    elif load=='tarp': Z=2.45+.75*e**.4+.05*wd.fbm(U*5,V*8,3,1);B.grid(np.stack([U*w*1.03,(y0+y1)/2+V*(y1-y0)/2,Z],-1),CLOTH)
    else:
        for i in range(24 if q else 90): B.box((r.uniform(-.9,.9),r.uniform(y0+.4,y1-.4),r.uniform(2.3,2.9)-.0),(.7,.42,.26),LOAD,rz=r.uniform(-.4,.4),bev=0 if q else .09)
    lights(B,-4.1,.98,.98,.22,.12,LR,q);axle(B,2.95,w-.05,R,.27,q);axle(B,-1.9,w-.05,R,.26,q,True);axle(B,-3.15,w-.05,R,.26,q,True)
def tractor(B,q):
    def rw(y,x,R,w,s): wheel(B,y,x,R,w,q,False,s,P2)
    y=1.6
    for s in(-1,1): rw(y-.4,s*.72,.70,.36,s);rw(y+1.55,s*.62,.36,.2,s);B.grid(np.stack([np.stack([np.full(9,s*(.55+k)),y-.4+.80*np.cos(np.linspace(.2,2.9,9)),.70+.80*np.sin(np.linspace(.2,2.9,9))],-1) for k in(0,.38)]),PAINT)
    B.box((0,y+1.0,.98),(.56,1.55,.55),PAINT,bev=0 if q else .10);B.box((0,y+1.79,.95),(.48,.03,.5),BLACK);B.box((0,y+.6,.62),(.4,2.2,.35),BLACK);lights(B,y+1.80,1.05,.17,.12,.12,LF,q);B.cyl((.18,y+1.2,1.2),(.18,y+1.2,2.0),.035,None,6,BLACK);B.box((0,y-.35,1.02),(.5,.45,.12),BLACK);B.box((0,y-.55,1.25),(.5,.08,.4),BLACK);B.cyl((0,y+.15,1.1),(0,y-.02,1.42),.02,None,5,BLACK)
    rider(B,0,y-.32,1.06,q)
    # trolley
    y0,y1=-3.1,.35;B.box((0,(y0+y1)/2,.95),(1.95,y1-y0,.09),METAL);B.box((0,.75,.62),(.12,1.0,.1),METAL)
    for s in(-1,1): B.box((s*.96,(y0+y1)/2,1.28),(.05,y1-y0,.6),PAINT);wheel(B,-1.5,s*.82,.42,.24,q,False,s)
    for yy in(y0,y1): B.box((0,yy,1.28),(1.92,.05,.6),PAINT)
    import wedge as wd
    n=6 if q else 15;U,V=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,2*n),indexing='ij');e=np.clip((1-U**4)*(1-V**6),0,1);B.grid(np.stack([U*1.25*(1+.06*wd.fbm(U*3,V*4,3,5)),(y0+y1)/2+V*1.95,1.45+1.25*e**.5+.10*wd.fbm(U*4,V*4,3,6)],-1),LOAD)
def rider(B,x,y,z,q,lean=.12,mat=CLOTH,legs=P2):
    """seated person, pelvis at (x,y,z)"""
    n=5 if q else 10;c=np.random.random();sh=(x,y+lean,z+.50);B.tube([(x,y-.02,z),(x,y+lean*.5,z+.25),sh],[.15,.17,.13],n,mat,rnd=c);B.tube([(x,y+lean,z+.52),(x,y+lean+.02,z+.62)],[.055,.05],n,INNER,rnd=.5)
    t=np.linspace(0,math.pi,5 if q else 8);B.grid(np.stack([np.stack([x+.10*math.cos(a)*np.sin(t),y+lean+.03+.115*math.sin(a)*np.sin(t),z+.73+.13*np.cos(t)],-1) for a in np.linspace(0,2*np.pi,n+1)]),INNER,rnd=.5)
    for s in(-1,1): B.tube([(x+s*.18,y+lean,z+.46),(x+s*.27,y+lean+.18,z+.25),(x+s*.24,y+lean+.42,z+.25)],[.055,.045,.035],n,mat,rnd=c);B.tube([(x+s*.10,y,z),(x+s*.15,y+.42,z+.02),(x+s*.14,y+.40,z-.42),(x+s*.14,y+.52,z-.46)],[.085,.065,.05,.04],n,legs,rnd=c)
def moto(B,q,two=False):
    n=7 if q else 14
    for y in(-.62,.68):
        t=np.linspace(0,2*np.pi,n*2+1);B.grid(np.stack([np.stack([.055*math.cos(a)+0*t,y+(.255+.05*math.sin(a))*np.cos(t),.31+(.255+.05*math.sin(a))*np.sin(t)],-1) for a in np.linspace(0,2*np.pi,6)]),TYRE);B.cyl((-.03,y,.31),(.03,y,.31),.10,None,n,METAL)
        if not q:
            for k in range(10): a=k*math.pi/5;B.cyl((0,y,.31),(0,y+.24*math.cos(a),.31+.24*math.sin(a)),.004,None,3,METAL)
    B.tube([(0,.30,.86),(0,.10,.90),(0,-.05,.80)],[.11,.16,.09],n,PAINT);B.tube([(0,-.02,.82),(0,-.5,.84),(0,-.82,.90)],[.10,.12,.05],n,BLACK);B.box((0,.05,.45),(.22,.36,.34),BLACK,bev=0 if q else .05);B.tube([(0,.68,.31),(0,.42,.95)],.03,5,METAL);B.cyl((-.32,.36,1.0),(.32,.36,1.0),.016,None,5,BLACK);B.cyl((0,.46,.85),(0,.53,.85),.075,None,8,LF);B.cyl((.14,-.1,.36),(.15,-.85,.42),.035,None,6,METAL);B.box((0,-.88,.78),(.12,.04,.07),LR)
    rider(B,0,-.08,.88,q)
    if two: rider(B,0,-.48,.92,q,.08,LOAD if 0 else P2,CLOTH)
def bike(B,q):
    n=8 if q else 18
    for y in(-.52,.55):
        t=np.linspace(0,2*np.pi,n+1);B.grid(np.stack([np.stack([.018*math.cos(a)+0*t,y+(.33+.018*math.sin(a))*np.cos(t),.35+(.33+.018*math.sin(a))*np.sin(t)],-1) for a in np.linspace(0,2*np.pi,5)]),TYRE)
        if not q:
            for k in range(10): a=k*math.pi/5;B.cyl((0,y,.35),(0,y+.32*math.cos(a),.35+.32*math.sin(a)),.003,None,3,METAL)
    for a,b in(((0,-.52,.35),(0,-.05,.33)),((0,-.05,.33),(0,-.2,.85)),((0,-.05,.33),(0,.38,.80)),((0,-.17,.78),(0,.38,.82)),((0,.55,.35),(0,.36,.98)),((0,-.52,.35),(0,-.18,.76))): B.cyl(a,b,.016,None,5,BLACK)
    B.box((0,-.22,.90),(.14,.26,.06),BLACK);B.cyl((-.28,.33,1.0),(.28,.33,1.0),.012,None,5,METAL);rider(B,0,-.22,.94,q)
def helicopter(B,q):
    n=10 if q else 24;P=[]
    for y,r,z,sx in((2.6,.02,1.35,1),(2.45,.45,1.35,1),(1.9,.85,1.5,.95),(1.1,1.08,1.65,.92),(.1,1.12,1.75,.9),(-.9,.95,1.85,.85),(-1.7,.5,2.05,.8),(-2.4,.26,2.15,1),(-6.2,.13,2.35,1)): t=np.linspace(0,2*np.pi,n+1);P.append(np.stack([r*sx*np.cos(t),0*t+y,z+r*np.sin(t)],-1))
    P=np.stack(P);B.grid(P[:4],GLASS);B.grid(P[3:],PAINT);side(B,rect(-.35,.8,1.5,2.3),.99,GLASS,.02,.02);side(B,rect(-.6,1.0,1.18,1.3),1.0,P2,.02)
    for s in(-1,1):
        B.tube([(s*.95,2.5,.25),(s*.95,2.2,.12),(s*.95,-1.6,.12)],.04,6,METAL)
        for y in(1.4,-.8): B.cyl((s*.95,y,.12),(s*.5,y,.95),.035,None,6,METAL)
    B.box((0,-.2,2.95),(.55,1.6,.4),P2,bev=0 if q else .12);B.cyl((0,.1,3.0),(0,.1,3.55),.07,None,8,METAL);B.box((0,-6.1,2.75),(.06,.7,1.3),P2);B.box((0,-5.2,2.35),(1.6,.35,.05),P2)
    B.cyl((.12,-6.15,2.4),(.14,-6.15,2.4),.95,None,18,INNER) if 0 else None
def rotor(B,q):   # blurred disc comes from motion blur; spins on z
    for k in range(3): a=k*2*math.pi/3;c,s=math.cos(a),math.sin(a);B.box((c*2.8,s*2.8,0),(5.4,.26,.03),BLACK,rz=a)
    B.cyl((0,0,-.1),(0,0,.1),.16,None,8,METAL)
def pal(g,x,cols): return g.ramp(x,[(i/len(cols),c) for i,c in enumerate(cols)],'CONSTANT')
PALS=dict(car=[(.55,.55,.54),(.62,.63,.64),(.02,.02,.022),(.12,.13,.14),(.28,.02,.015),(.03,.08,.20),(.32,.30,.26),(.05,.10,.08),(.60,.60,.58)],rick=[(.04,.28,.07),(.05,.30,.10),(.03,.22,.06)],bus=[(.55,.55,.53),(.42,.04,.03),(.03,.10,.28),(.05,.22,.14),(.62,.42,.05),(.48,.50,.52),(.55,.20,.03)],lorry=[(.50,.50,.48),(.40,.05,.03),(.04,.10,.25),(.60,.45,.06),(.08,.09,.10),(.10,.24,.16),(.42,.43,.45)],school=[(.62,.34,.015)],kei=[(.60,.60,.58),(.50,.52,.53),(.60,.60,.58),(.30,.42,.45),(.55,.50,.36),(.20,.05,.04)],indian=[(.52,.16,.02),(.05,.13,.36),(.42,.03,.025),(.60,.36,.02),(.04,.26,.12)],inbus=[(.10,.25,.42),(.50,.05,.03),(.58,.50,.34),(.06,.30,.20)],moto=[(.03,.03,.035),(.30,.02,.02),(.03,.06,.22),(.12,.12,.13)],heli=[(.45,.03,.03)],semi=[(.35,.03,.025),(.03,.07,.22),(.50,.50,.49),(.02,.02,.022),(.50,.28,.03),(.05,.16,.10)])
PAL2=dict(car=[(.1,.1,.1)],rick=[(.62,.42,.04)],bus=[(.70,.70,.67),(.06,.16,.34),(.10,.10,.11)],lorry=[(.60,.60,.58),(.55,.54,.50),(.45,.47,.50)],indian=[(.60,.36,.03),(.45,.05,.04),(.05,.20,.36)],inbus=[(.62,.55,.38)],kei=[(.6,.6,.58)],school=[(.55,.55,.52)],moto=[(.10,.10,.12),(.30,.27,.22),(.05,.08,.18),(.22,.18,.12)],heli=[(.60,.60,.58)],semi=[(.60,.60,.58),(.52,.53,.54),(.60,.58,.52)])
def mats(p,art='a'):
    def paint(n,cols,k):
        m=bpy.data.materials.get(n)
        if m: return m
        g=A.mat(n);r=(g.rand()*k).frac();c=pal(g,r,cols);o=g.obj();d=(g.noise(o,2.6,7,.68)*.9+o.z*-.32+.12).ss(.40,1.);return g.out(g.bsdf(g.mix(c,(.23,.17,.12),d*.75),g.map(d,0,1,.28,.8),Metallic=.1,Coat_Weight=.6,Coat_Roughness=.08))
    def one(n,f): return bpy.data.materials.get(n) or f(n)
    F=A.flat
    def cl(n): g=A.mat(n);r=(g.rand()*7.3+g.attr('rnd')*3.1).frac();return g.out(g.bsdf(pal(g,r,[(.50,.49,.45),(.10,.20,.38),(.42,.05,.05),(.52,.30,.05),(.08,.08,.10),(.12,.28,.22),(.55,.45,.36),(.40,.10,.24)]),.9))
    def ar(n): g=A.mat(n);c=g.img(TX+f'truck_{art}.jpg',g.uv());return g.out(g.bsdf(c,.42,Coat_Weight=.3))
    def ld(n): g=A.mat(n);o=g.obj();q=g.noise(g.xyz(o.x*9,o.y*3,o.z*14),1,7,.7);c=g.mix((.22,.14,.05),(.50,.36,.15),q.ss(.3,.7));return g.out(g.bsdf(c,.95,g.bump(q,.05,.9)))
    def lamp(n,c,s): g=A.mat(n);return g.out(g.adds(g.bsdf(tuple(x*.7 for x in c),.15,Coat_Weight=1.),g.shader('Emission',Color=(*c,1),Strength=s)))
    return [paint('veh_paint_'+p,PALS[p],7.13),one('veh_glass',lambda n:F(n,(.012,.015,.017),.04,Specular_IOR_Level=.8)),one('veh_black',lambda n:F(n,(.018,.018,.018),.65)),one('veh_metal',lambda n:F(n,(.36,.36,.36),.32,Metallic=.85)),one('veh_tyre',lambda n:F(n,(.022,.021,.020),.92)),one('veh_lf',lambda n:lamp(n,(.95,.93,.86),.35)),one('veh_lr',lambda n:lamp(n,(.55,.02,.01),.25)),one('veh_inner',lambda n:F(n,(.045,.030,.022),.8)),paint('veh_paint2_'+p,PAL2[p],3.7),one('veh_wood',lambda n:F(n,(.16,.085,.04),.85)),one('veh_cloth',cl),one('veh_art_'+art,ar),one('veh_load',ld)]
KINDS=dict(bus_city=(lambda B,q:bus(B,q),'bus','a'),bus_coach=(lambda B,q:bus(B,q,12.3,2.52,3.65,.5,'coach'),'bus','a'),bus_school=(school,'school','a'),truck_box=(box_truck,'lorry','a'),truck_tanker=(tanker,'lorry','a'),truck_semi=(semi,'semi','a'),car_minivan=(keivan,'kei','a'),
 in_bus=(lambda B,q:bus(B,q,10.6,2.45,2.95,.5,'in'),'inbus','a'),in_truck_a=(lambda B,q:in_truck(B,q,'hay'),'indian','a'),in_truck_b=(lambda B,q:in_truck(B,q,'tarp'),'indian','b'),in_truck_c=(lambda B,q:in_truck(B,q,'sacks'),'indian','c'),tractor=(tractor,'indian','a'),moto_a=(lambda B,q:moto(B,q),'moto','a'),moto_b=(lambda B,q:moto(B,q,True),'moto','a'),bicycle=(bike,'moto','a'),lt_suv=(lambda B,q:lightcar(B,1),'car','a'),lt_estate=(lambda B,q:lightcar(B,1,4.7,1.82,1.45,'estate'),'car','a'),lt_rick=(lightrick,'rick','a'),heli_body=(helicopter,'heli','a'),heli_rotor=(rotor,'heli','a'))
def make(name,q=0,coll=None,suffix=''):
    f,p,art=KINDS[name];np.random.seed(5);B=A.Build();f(B,q);return B.out(name+suffix,mats(p,art),coll)
