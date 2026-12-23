"""Parts for the big deep features (a4deep.Set). S = the Set; everything in the local frame of the opening: x right, y into the rock, z up."""
import math,numpy as np,a2lib as A,wedge as wd,a4mod as D4,a4finds as FD
pi=math.pi;fbm=wd.fbm
def mats(cc,NIT,fr):
    """shared materials; returns dict name -> material"""
    g=lambda n:A.mat(f'{cc}d_{n}');R={}
    def nz(n,a,b,sc=.8,ro=.9,bu=.1,**k): q=g(n);p=q.obj();v=q.noise(p,sc,6,.65);R[n]=q.out(q.bsdf(q.mix(a,b,v.ss(.35,.65)),ro,q.bump(q.noise(p,sc*4,5,.7),bu,.8),**k))
    nz('lime',(.155,.112,.072),(.33,.255,.175),.45);nz('drip',(.30,.225,.150),(.56,.47,.35),1.2,.32,.05);nz('conc',(.145,.138,.128),(.27,.257,.235),.35);nz('white',(.56,.545,.51),(.74,.72,.67),.6,.45,.02);nz('stone',(.21,.135,.078),(.36,.25,.155),.7,.92,.12)
    nz('brick',(.31,.115,.060),(.46,.20,.105),1.4);nz('dark',(.040,.034,.032),(.10,.085,.078),.9);nz('sand',(.30,.195,.105),(.44,.30,.175),.3);nz('boneb',(.46,.385,.275),(.70,.61,.46),2.,.65);nz('matrix',(.105,.052,.035),(.205,.112,.072),.6);nz('steel',(.20,.20,.205),(.38,.37,.36),1.5,.5,.03,Metallic=.6);nz('rust',(.16,.065,.03),(.34,.16,.08),1.8);nz('coal',(.012,.011,.012),(.045,.042,.042),1.3,.45,.15)
    q=g('wood');p=q.obj();v=q.noise(q.xyz(p.x*.6,p.y*.6,p.z*.6)+q.xyz(q.attr('rnd')*9.,0.,0.),2.2,6,.7);R['wood']=q.out(q.bsdf(q.mix(q.mix((.20,.115,.060),(.36,.235,.135),q.attr('rnd')),(.11,.062,.034),v.ss(.52,.72)),.85,q.bump(v,.04,.7)))
    q=g('cloth');R['cloth']=q.out(q.bsdf(q.ramp(q.attr('rnd'),[(0,(.55,.06,.04)),(.14,(.72,.30,.04)),(.28,(.05,.16,.42)),(.42,(.62,.58,.50)),(.55,(.09,.30,.20)),(.68,(.60,.10,.28)),(.80,(.78,.52,.07)),(.90,(.10,.10,.12))],'CONSTANT'),.85))
    R['skin']=A.flat(f'{cc}d_skin',(.36,.20,.125) if cc=='us' else (.25,.125,.072),.6);R['trous']=A.flat(f'{cc}d_trous',(.075,.075,.095),.85)
    q=g('gold');v=q.noise(q.obj(),2.5,4,.6);R['gold']=q.out(q.bsdf(q.mix((.95,.60,.13),(.72,.40,.07),v),.27,q.bump(v,.05,.5),Metallic=.55))
    q=g('water');p=q.obj();v=q.noise(p,.45,4);R['water']=q.out(q.bsdf(q.mix((.012,.095,.090),(.020,.17,.15),v),.035,q.bump(q.noise(p,1.5,3),.03,.5),Specular_IOR_Level=.8))
    q=g('crystal');p=q.obj();v=q.noise(p,.6,5,.6);c=q.mix(q.mix((.58,.55,.48),(.78,.72,.60),q.attr('rnd')),(.62,.72,.80),v.ss(.5,.7));R['crystal']=q.out(q.mixs(q.bsdf(c,.09,q.bump(v,.02,.4),Specular_IOR_Level=.8),q.shader('BsdfTranslucent',Color=c),.35))
    q=g('leaf');c=q.mix((.035,.075,.020),(.105,.145,.040),q.attr('rnd'));R['leaf']=q.out(q.mixs(q.bsdf(c,.6),q.shader('BsdfTranslucent',Color=c*(1.8,1.6,.7)),.4))
    def fallm(n,col,sc):
        q=g(n);p=q.obj();nd=q.n('ShaderNodeValue');nd.outputs[0].driver_add('default_value').driver.expression='frame/30';t=A.S(q,nd.outputs[0]);u=q.uv();fd=q.attr('rnd');v=q.noise(q.xyz(u.x*sc,u.y*.09+t*1.0,0.),1.,6,.72);w=q.noise(q.xyz(u.x*sc*.35,u.y*.03+t*.6,3.),1.,4,.6);a=(v*.6+w*.5).ss(.40,.68)*q.map((u.x*2.-1.).abs(),1.,.72)*(1.-fd)
        return q.out(q.mixs(q.shader('BsdfTransparent',Color=(1,1,1,1)),q.bsdf(col,.5,None,Specular_IOR_Level=.3),a))
    R['fall']=fallm('fall',(.80,.86,.88),9.)
    R['lampw']=NIT.emit(f'{cc}d_lampw',cc,(1.,.60,.26),46.,day=.6);R['lampc']=NIT.emit(f'{cc}d_lampc',cc,(.72,.88,1.),40.,day=.6);R['screen']=NIT.emit(f'{cc}d_screen',cc,(.25,.85,.55),6.,day=.7);R['ember']=NIT.emit(f'{cc}d_ember',cc,(1.,.22,.03),16.,day=.7);R['red']=A.flat(f'{cc}d_red',(.50,.035,.022),.45);R['glass']=A.flat(f'{cc}d_glass',(.02,.03,.035),.08);R['green']=A.flat(f'{cc}d_green',(.045,.13,.075),.45);R['black']=A.flat(f'{cc}d_black',(.02,.019,.018),.5)
    R.update(fr);return R
def index(R): return list(R.values()),dict((k,i) for i,k in enumerate(R))
def T(x=0,y=0,z=0,a=0.,s=1.): return A.rotz(a,(x,y,z),s)
def mite(S,B,x,y,z,h,r,mat,n=10):
    """stalagmite (h > 0) or stalactite (h < 0) with drip rings"""
    u=np.array([0,.06,.2,.38,.40,.6,.62,.82,1.]);q=r*np.array([1.35,1.05,.86,.70,.62,.46,.40,.20,.03]);D4.lathe(B,[(a,z+h*b) for a,b in zip(q,u)],mat,n,M=S.M@T(x,y),rnd=S.r.random())
def column(S,B,x,y,z0,z1,r,mat,n=14):
    u=np.linspace(0,1,15);q=r*(.55+1.0*np.abs(u-.52)**1.7*2.6+.10*fbm(u*7+x,0*u+y,3,4))*(1+.12*np.sin(u*31+x));P=[];t=np.linspace(0,2*pi,n+1);f=1+.10*np.cos(t*5+x)
    for a,b in zip(q,u): P.append(np.c_[x+a*f*np.cos(t),y+a*f*np.sin(t),0*t+z0+(z1-z0)*b])
    B.grid(np.stack(P),mat,smooth=True,flip=True,M=S.M,rnd=S.r.random())
def curtain(S,B,x0,y0,x1,y1,z,h,mat):
    u=np.linspace(0,1,34);v=np.linspace(0,1,7);w=.5*np.sin(u*22+x0)+.3*np.sin(u*47);l=h*(.55+.45*np.abs(np.sin(u*9+y0)))*(1-(2*u-1)**6);d=np.array([y0-y1,x1-x0]);d=d/np.linalg.norm(d);B.grid(np.stack([np.c_[x0+(x1-x0)*u+d[0]*w*(.3+a),y0+(y1-y0)*u+d[1]*w*(.3+a),z-l*a] for a in v]),mat,smooth=True,M=S.M,rnd=.4)
def forest(S,mat,n,big=0,avoid=None,r0=.25,r1=1.1,hk=(.10,.42),xr=None):
    """stalactites, stalagmites and columns through the whole hall"""
    b=S.b;k=0;t=0
    while k<n+big and t<9000:
        t+=1;x=S.r.uniform(*(xr or (b.x0*.93,b.x1*.93)));D=float(S.depth(x));y=S.r.uniform(2.2,D*.95);zf=float(S.floor(x,y));zt=float(b.hi(x))+b.dome*(b.hi(x)-b.lo(x))*math.sin(pi*min(1,1.15*(y-.6)/D))-.4;H=zt-zf
        if H<2.5 or (avoid is not None and avoid(x,y)): continue
        q=k<big;B=S.m if q or k%4==0 else S.c;r=S.r.uniform(1.,2.6)*(min(1.,H/26)+.3) if q else S.r.uniform(r0,r1)*min(1.4,H/14+.25);k+=1
        if q and S.r.random()<.45: column(S,B,x,y,zf-.4,zt+1.2,r*1.1,mat);continue
        l=H*S.r.uniform(*hk)*(1.25 if q else 1.);mite(S,B,x,y,zt+.6,-l,r*.8,mat,12 if q else 7)
        if S.r.random()<.75: mite(S,B,x+S.r.normal(0,.2),y,zf-.3,l*S.r.uniform(.4,.9),r,mat,12 if q else 7)
def walk(S,P,w,deck,post,lampm,gap=7.,p=34.,rail=1.05,side=(1,-1),c=(1.,.62,.30)):
    """footway with railings and a lamp every few metres"""
    P=np.asarray(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];n=max(2,int(t[-1]/1.6));u=np.linspace(0,t[-1],n+1);Q=np.stack([np.interp(u,t,P[:,i]) for i in range(3)],1);d=np.gradient(Q,axis=0);d[:,2]=0;d/=np.linalg.norm(d,axis=1,keepdims=True);nn=np.c_[-d[:,1],d[:,0],0*d[:,0]]
    for a,z in((0,0.),): S.m.grid(np.stack([Q+nn*w/2+[0,0,z],Q-nn*w/2+[0,0,z]]),deck,smooth=False,M=S.M);S.m.grid(np.stack([Q+nn*w/2+[0,0,z-.28],Q+nn*w/2+[0,0,z]]),deck,smooth=False,M=S.M);S.m.grid(np.stack([Q-nn*w/2+[0,0,z],Q-nn*w/2+[0,0,z-.28]]),deck,smooth=False,M=S.M)
    for e in side:
        R=Q+nn*e*w/2+[0,0,rail];S.m.tube(R[::2] if n>6 else R,.045,4,post,M=S.M);S.c.tube(R[::2]-[0,0,.5] if n>6 else R-[0,0,.5],.03,3,post,M=S.M)
        for i in range(0,n+1,2): S.c.box(Q[i]+nn[i]*e*w/2+[0,0,rail/2],(.07,.07,rail),post,M=S.M)
    for i in range(1,n,max(1,int(gap/1.6))):
        e=side[(i//max(1,int(gap/1.6)))%len(side)];q=Q[i]+nn[i]*e*w/2;S.m.box(q+[0,0,rail+.55],(.07,.07,1.1),post,M=S.M);S.m.box(q+[0,0,rail+1.2],(.26,.26,.34),lampm,M=S.M);S.lamp(*(q+[0,0,rail+1.3]),p,c)
    return Q
def crowd(S,n,xr,yr,I,act=('stand','stand','walk','point'),z=None,big=1.):
    for i in range(n): x,y=S.r.uniform(*xr),S.r.uniform(*yr);S.fig(x,y,float(S.floor(x,y))-.03 if z is None else z,S.r.uniform(0,6.28),I['cloth'],I['skin'],I['trous'],S.r.uniform(1.6,1.86),act[int(S.r.integers(len(act)))],big=big)
def prism(S,B,p,d,L,r,mat,n=6):
    """one crystal: six-sided beam with a slanted tip"""
    p,d=np.array(p,float),np.array(d,float);d/=np.linalg.norm(d);q=S.r.random();B.cyl(p-d*r,p+d*L,r*1.02,r*.94,n,mat,False,M=S.M,smooth=False,rnd=q);B.cyl(p+d*L,p+d*(L+r*1.5),r*.94,r*.10,n,mat,True,M=S.M,smooth=False,rnd=q)
def fallsheet(S,x,y,z0,z1,w,mat,layers=3,out=1.6,lamp=None):
    v=np.linspace(0,1,15);u=np.linspace(0,1,13)
    for k in range(layers): W=w*(1+.18*k);B=S.m;P=np.stack([np.c_[x+(a-.5)*W*(1+.35*v),y-out*(.4+.6*v**.5)-k*.45+.35*np.sin(a*9+k*2)*v,z0+(z1-z0)*v**1.0] for a in u]);uv=np.stack([np.stack([0*v+a,v*abs(z1-z0)+k*31],-1) for a in u]);B.grid(P,mat,uv=uv,smooth=True,M=S.M,rnd=0.)
def pool(S,xr,yr,z,mat,n=(24,12)):
    x=np.linspace(*xr,n[0]);y=np.linspace(*yr,n[1]);X,Y=np.meshgrid(x,y,indexing='ij');S.m.grid(np.stack([X,Y,0*X+z],-1),mat,smooth=True,M=S.M)
def pillar(S,B,x,y,z0,z1,w,mat,n=8,style='rock'):
    """carved pillar: square foot, faceted shaft, ribbed cushion, bracket"""
    h=z1-z0;B.box((x,y,z0+h*.14),(w*1.5,w*1.5,h*.28),mat,M=S.M,rnd=.5);B.box((x,y,z0+h*.295),(w*1.25,w*1.25,h*.03),mat,M=S.M,rnd=.3);D4.lathe(B,[(w*.60,z0+h*.31),(w*.56,z0+h*.42),(w*.62,z0+h*.44),(w*.55,z0+h*.46),(w*.50,z0+h*.66),(w*.60,z0+h*.68),(w*.56,z0+h*.70),(w*.86,z0+h*.745),(w*.98,z0+h*.79),(w*.86,z0+h*.835),(w*.58,z0+h*.86)],mat,16,M=S.M@T(x,y),rnd=.6);B.box((x,y,z0+h*.89),(w*1.5,w*1.5,h*.06),mat,M=S.M,rnd=.4);B.box((x,y,z0+h*.96),(w*2.4,w*1.2,h*.08),mat,M=S.M,rnd=.55)
def skeleton(S,B,f,x,v,a,L,mat,kind='sauropod',flip=1):
    """complete skeleton lying in a bed. f(x,v,h) maps bed coordinates to the local frame; x,v = hips, a = heading, L = whole length"""
    r=S.r;c,s=math.cos(a),math.sin(a);W=lambda u,w,h:np.stack([f(x+p*c-q*s,v+p*s+q*c,k) for p,q,k in np.broadcast(np.atleast_1d(u),np.atleast_1d(w)*flip,np.atleast_1d(h))]);t=lambda P,R,n=6:B.tube(P,R,n,mat,M=S.M,rnd=r.random())
    long=kind=='sauropod';nk,tl,bd=(.34,.44,.22) if long else (.14,.40,.40);k=L/40.
    q=np.linspace(-1,1,140);u=np.where(q<0,q*tl*L*.98,q*(bd+nk)*L);bend=np.where(u<0,.055*L*np.sin(u/(tl*L)*4.2),0)+np.where(u>bd*L,.30*nk*L*(np.maximum(u-bd*L,0)/(nk*L))**1.7,0);th=np.where(u<0,np.maximum(1+u/(tl*L),0)**1.1*.62+.05,np.where(u<bd*L,.66,.62-.40*(u-bd*L)/(nk*L)))*k*(1.25 if long else 1.5)
    P=W(u,bend,th*.7);g=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    for i in range(0,len(q)-1):
        if r.random()<.05: continue
        t(P[[i,i,i+1]]*[[1],[.55],[.0]]+P[[i,i+1,i+1]]*[[0],[.45],[1.]]*1.0 if 0 else np.stack([P[i],P[i]*.6+P[i+1]*.4,P[i]*.2+P[i+1]*.8]),th[i]*np.array([.75,.42,.75]),6)
        if i%2==0: o=W(u[i],bend[i]-th[i]*1.9,th[i]*1.0)[0];t(np.stack([P[i],o]),[th[i]*.32,th[i]*.14],4)
    for i in np.linspace(.03,.97,15):      # ribs on both sides
        for e in(1,-1):
            if r.random()<.10: continue
            l=L*(.115 if long else .15)*(.55+.45*math.sin(pi*i))*(1. if e>0 else .62);w=np.linspace(0,1,7);t(W(bd*L*i-.10*l*w**2+r.normal(0,.1),e*l*w,k*(.5+1.6*np.sin(w*pi)*(e>0)+.1)),k*(.26-.13*w),5)
    for u0,ln in((0.,.17 if long else .16),(bd*L*.93,.155 if long else .07)):      # legs folded out to both sides
        for e in(1,-1):
            l=ln*L;j=r.normal(0,.12);A0=np.array([u0,e*.035*L]);A1=A0+l*.52*np.array([math.sin(.35+j)*(-1 if u0 else 1),e*math.cos(.35+j)]);A2=A1+l*.44*np.array([math.sin(-.45+j),e*math.cos(-.45+j)]);R=k*(.50 if long else .42)
            for a_,b_,m in((A0,A1,1.),(A1,A2,.72)): w=np.array([0,.07,.2,.5,.8,.93,1.])[:,None];Z=a_+(b_-a_)*w;t(W(Z[:,0],Z[:,1],k*.55),R*m*np.array([.9,1.5,1.05,.78,1.05,1.45,.9]),7)
            for z_ in np.linspace(-.5,.5,4): e2=A2+l*.13*np.array([z_,e*1.]);t(W([A2[0],e2[0]],[A2[1],e2[1]],k*.3),[R*.4,R*.2],4)
    t(W([-.05*L,0,.045*L],[.03*L,.015*L,-.03*L],k*.8),[k*.5,k*1.1,k*.5],7);t(W([bd*L*.86,bd*L*.95],[.0,.075*L],k*.9),[k*.8,k*.3],6)
    d=P[-1]-P[-5];d/=np.linalg.norm(d);sk=(1.0 if long else 2.3)*k;t(np.stack([P[-1]+d*q_ for q_ in np.array([0,.6,1.4,2.3,3.0])*sk*1.1]),sk*np.array([.45,.85,.75,.55,.25]),9)
    if not long:
        for e in(1,-1): w=np.linspace(0,1,12);b=P[-1]+d*1.6*sk;t(np.stack([b+d*(3.6*sk*np.sin(w[i]*2.4))+np.array([0,0,1.])*sk*(.3*e+3.0*(1-math.cos(w[i]*2.1))*.6)+np.array([e*.4*sk,0,0]) for i in range(12)]),sk*(.30-.24*w),8)

# ---------------- middle-sized things (a4deep.Mid)
def bedplate(S,l,h,mat,seed=1,off=.55):
    """the dark or pale matrix of a bed: a lens with torn edges lying in the recess"""
    X=np.linspace(-l,l,int(l*1.7));v=np.linspace(-1,1,13);e=(1-np.abs(X/l)**3.5)**.6;up=h*e*(.86+.55*fbm(X/11,0*X+seed,4,3));dn=h*e*(.86+.55*fbm(X/9,0*X+seed+5,4,4));m=1.1*np.sin(X/l*3.+seed)
    S.m.grid(np.stack([[(x,max(S.y(x,z)-off*(1-abs(k)**6)+.25*abs(k)**8+.10*math.sin(x*2.1+z*1.7),.03),z) for k in v for z in(q+(k*a if k>0 else k*b),)] for x,a,b,q in zip(X,up,dn,m)]),mat,smooth=False,M=S.M)
def boulders(S,l,h,n,mats,r0=.5,r1=2.6):
    for i in range(n): x,z=S.r.uniform(-l,l),S.r.normal(0,.42)*h;q=r0+(r1-r0)*S.r.random()**2.6;p=(S.M@np.array([x,max(S.y(x,z)+.10*q,.86*q),z,1.]))[:3];D4.rock(S.m if q>.8 else S.c,*p,q,S.r,mats[int(S.r.integers(len(mats)))])
def forest_f(S,l,h,n,bark,core,coal):
    """fossil forest: petrified trunks still standing in their coal seam, roots below"""
    X=np.linspace(-l,l,int(l*1.2));Z=np.array([-h*.62,-h*.50,-h*.36]);S.m.grid(np.stack([[(x,max(S.y(x,z)-.35,.05),z+.7*math.sin(x/9.)) for z in Z] for x in X]),coal,smooth=False,M=S.M)
    for x in np.linspace(-l*.92,l*.92,n)+S.r.normal(0,2.,n):
        H=h*S.r.uniform(.7,1.45);r=S.r.uniform(.5,1.35);a=S.r.normal(0,.10);z0=-h*.42+.7*math.sin(x/9.);y=max(S.y(x,0)-.15,r*.9);u=np.linspace(0,1,9);P=[(x+a*H*v+.25*math.sin(v*5+x),y,z0+H*v) for v in u];S.m.tube(P,r*np.array([1.75,1.25,1.05,1.,.95,.92,.88,.86,.80]),12,bark,M=S.M,rnd=S.r.random());S.m.cyl((P[-1][0],y,P[-1][2]-.05),(P[-1][0],y,P[-1][2]+.03),r*.8,r*.74,12,core,True,M=S.M)
        for k in range(6): b=S.r.uniform(-1.2,1.2);L=r*S.r.uniform(2.,4.2);S.m.tube([(x+b*.3*r,y,z0+.3),(x+b*L*.5,max(y-.2,.4),z0-L*.35),(x+b*L,max(y-.1,.3),z0-L*.62)],[r*.42,r*.26,r*.07],6,bark,M=S.M)
def spirals(S,l,h,n,mat,mat2,R=(.5,2.7)):
    for i in range(n): x,z=S.r.uniform(-l,l),S.r.normal(0,.40)*h;q=R[0]+(R[1]-R[0])*S.r.random()**2.2;FD.spiral(S.m if q>.9 else S.c,S.M,x,z,q,mat if i%3 else mat2,max(S.y(x,z)-.05,.30*q),3.1,S.r.uniform(0,6.3),S.r.random())
def vein(S,P,w,rock,cry,gold=None,n=60):
    """thick quartz vein that opens into crystal pockets"""
    P=np.asarray(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];N=int(t[-1]/1.2);u=np.linspace(0,t[-1],N);X,Z=np.interp(u,t,P[:,0]),np.interp(u,t,P[:,1]);W=w*(.35+.9*np.abs(fbm(u/9,0*u+w,4,7))*2.2);d=np.stack([np.gradient(X),np.gradient(Z)],1);d/=np.linalg.norm(d,axis=1,keepdims=True);e=np.linspace(-1,1,5)
    S.m.grid(np.stack([[(x-dz*W_*v,max(S.y(x-dz*W_*v,z+dx*W_*v)-.10-.25*(1-v*v),.03),z+dx*W_*v) for v in e] for x,z,W_,(dx,dz) in zip(X,Z,W,d)]),rock,smooth=False,M=S.M)
    for i in range(n): k=int(S.r.integers(N));L=S.r.uniform(.6,2.6);x,z=X[k]+S.r.normal(0,W[k]*.5),Z[k]+S.r.normal(0,W[k]*.5);y=S.y(x,z)+.1;a=S.r.uniform(0,2*pi);prism(S,S.m if L>1.7 else S.c,(x,max(y,.7),z),(math.cos(a),-.25,math.sin(a)),L,L*.14,cry if gold is None or i%5 else gold)
def seep(S,l,h,wet,leaf,drip,water,r):
    """spring line: hanging ferns along the contact, curtains of travertine below, thin falls"""
    for i in range(int(l*3.)):
        x=S.r.uniform(-l,l);z=.6*math.sin(x/7.)+S.r.normal(0,.5);s=S.r.uniform(.8,2.2);y=max(S.y(x,z)-.2,s*.55);D4.leaves(S.m if i%3==0 else S.c,np.array([(x+S.r.normal(0,s*.5),y+S.r.uniform(-.3,.3)*s,z-abs(S.r.normal(0,s*.7))) for _ in range(7)])@S.M[:3,:3].T+S.M[:3,3],5,.55*s,leaf,S.r)
    for i in range(int(l*.8)): x=S.r.uniform(-l,l);H=h*S.r.uniform(.15,1.)**1.6*(1-abs(x/l)*.6);q=S.r.uniform(.35,1.5);v=np.linspace(0,1,6);S.m.tube([(x+.2*math.sin(k*4+x),max(S.y(x,-H*k)-.05,q*.75),-H*k-.4) for k in v],q*np.array([.7,1.,.8,.9,.6,.15]),8,drip,M=S.M,rnd=S.r.random())
    for i in range(4): x=S.r.uniform(-l*.8,l*.8);w=S.r.uniform(.25,.6);v=np.linspace(0,1,8);S.m.grid(np.stack([[(x+a*w,max(S.y(x,-h*1.4*k)-.35,.05),-h*1.4*k-.3) for k in v] for a in np.linspace(-1,1,5)]),water,uv=np.stack([np.stack([0*v+(a+1)/2,v*h+i*9],-1) for a in np.linspace(-1,1,5)]),smooth=True,M=S.M,rnd=np.tile(np.clip(v*1.4-.4,0,1),5))
def fossilbed(S,L,mat,l,h,junk=120):
    """skeletons lying in the face itself. L: (x,z,angle,length,kind,flip)"""
    f=lambda x,v,k:(float(x),max(S.y(x,v)-.12-float(k)*.55,.06),float(v))
    for x,z,a,ln,kd,fl in L: skeleton(S,S.m,f,x,z,a,ln,mat,kd,fl)
    for i in range(junk): x,z=S.r.uniform(-l,l),S.r.normal(0,.45)*h;q=S.r.gamma(2.,.4);a=S.r.uniform(0,pi);(S.m if q>1.4 else S.c).tube([f(x,z,0),f(x+q*.5*math.cos(a),z+q*.5*math.sin(a),.1),f(x+q*math.cos(a),z+q*math.sin(a),0)],np.array([1.4,.8,1.3])*q*.08,5,mat,M=S.M)
def logjam(S,l,h,n,bark,core):
    for i in range(n):
        x,z=S.r.uniform(-l,l),S.r.normal(0,.36)*h;q=S.r.uniform(.5,1.7)
        if i%2: FD.log_end(S.m,S.M,x,z,q,bark,core,2.2,max(S.y(x,z)-.15,.08),i+3)
        else: L=S.r.uniform(6,17);a=S.r.normal(0,.22);v=np.linspace(-.5,.5,6);S.m.tube([(x+L*k*math.cos(a),max(S.y(x+L*k*math.cos(a),z+L*k*math.sin(a))+.1,q*.62),z+L*k*math.sin(a)) for k in v],q*.6*np.array([1.2,1.,1.03,.95,.97,.85]),10,bark,M=S.M,rnd=S.r.random())
def eggs(S,l,h,n,mat,mat2):
    """nests of dinosaur eggs lying in a bed, some hatched"""
    for i in range(n):
        x0,z0=l*(-.92+1.84*(i+S.r.random()*.7)/n),S.r.normal(0,.28)*h;q=S.r.uniform(.45,.95)
        for k in range(int(S.r.integers(6,12))):
            x=x0+S.r.normal(0,1.5*q);z=z0+S.r.normal(0,.75*q);y=max(S.y(x,z)-.10,q*.7);t=np.linspace(.02 if S.r.random()>.3 else 1.0,pi-.02,7);f=np.linspace(0,2*pi,10);a=S.r.uniform(-.7,.7);P=np.stack([np.stack([.36*q*np.sin(v)*np.cos(f)*1.6,.36*q*np.sin(v)*np.sin(f)*1.5,.75*q*np.cos(v)+0*f],-1) for v in t]);R=A.roty(a,(x,y,z)) if hasattr(A,'roty') else A.rotz(0,(x,y,z));(S.m if q>.6 else S.c).grid(P,mat if k%4 else mat2,flip=True,M=S.M@R,rnd=S.r.random())
def roots(S,l,h,n,mat):
    """big tree roots that grow down the cut face"""
    def go(x,z,a,L,r,d):
        P=[];R=[];m=max(4,int(L/1.3));dx=0
        for i in range(m+1): P.append((x,max(S.y(x,z)+.02,r*.9),z));R.append(r*(1-i/m)**.7+.02);dx=.8*dx+S.r.normal(0,.16);x+=L/m*math.sin(a+dx);z-=L/m*math.cos(a+dx);z=max(z,-33.)
        (S.m if r>.10 else S.c).tube(P,R,7 if r>.25 else 5,mat,M=S.M,rnd=S.r.random())
        if d: 
            for _ in range(int(S.r.integers(2,5))): j=int(S.r.integers(1,max(2,m-1)));go(P[j][0],P[j][2],a+S.r.choice([-1,1])*S.r.uniform(.3,.9),L*S.r.uniform(.35,.65),R[j]*.62,d-1)
    for i in range(n): go(S.r.normal(0,l*.4),.6,S.r.normal(0,.35),h*S.r.uniform(.5,1.),S.r.uniform(.3,.75),3)
def blob(S,B,c,r,mat,n=(9,14),M=None,rnd=None,f=None):
    """ellipsoid; f(theta,phi) scales the radius"""
    t=np.linspace(.01,pi-.01,n[0]);p=np.linspace(0,2*pi,n[1]);T_,P_=np.meshgrid(t,p,indexing='ij');k=1 if f is None else f(T_,P_);B.grid(np.stack([c[0]+r[0]*k*np.sin(T_)*np.cos(P_),c[1]+r[1]*k*np.sin(T_)*np.sin(P_),c[2]+r[2]*k*np.cos(T_)],-1),mat,smooth=True,flip=True,M=S.M if M is None else M,rnd=S.r.random() if rnd is None else rnd)
def seated(S,x,y,z,h,body,robe,halo=None,lotus=None):
    """large seated figure, front to -y"""
    M=S.M@A.rotz(0,(x,y,z),h);B=S.m;t=lambda P,R,m,n=12:B.tube(P,R,n,m,M=M,rnd=.5);b=lambda c,r,m,**k:blob(S,B,c,r,m,M=M,rnd=.5,**k)
    if lotus is not None: D4.lathe(B,[(.62,0),(.66,.03),(.56,.06),(.50,.08),(.60,.11),(.64,.14),(.0,.145)],lotus,26,M=M)
    b((0,.02,.22),(.52,.34,.10),robe,n=(8,22));[t([(e*.18,.10,.25),(e*.46,-.08,.22),(e*.30,-.30,.20),(-e*.10,-.32,.21)],[.12,.12,.095,.06],robe) for e in(-1,1)]
    t([(0,.06,.20),(0,.07,.36),(0,.06,.52),(0,.06,.62),(0,.06,.665),(0,.05,.70)],[.23,.185,.215,.225,.12,.07],robe,18);[t([(e*.21,.06,.61),(e*.32,.02,.47),(e*.33,-.08,.34),(e*.12,-.26,.285),(0,-.28,.28)],[.080,.068,.058,.050,.045],robe if e>0 else body) for e in(-1,1)]
    b((0,.03,.80),(.098,.108,.125),body,n=(12,18));b((0,.055,.835),(.108,.112,.105),robe,n=(8,16));b((0,.06,.94),(.045,.045,.04),robe);[b((e*.105,.04,.79),(.016,.03,.065),body) for e in(-1,1)];t([(0,-.075,.83),(0,-.092,.79),(0,-.080,.775)],[.008,.017,.012],body,6);[b((e*.038,-.066,.815),(.022,.012,.007),robe) for e in(-1,1)];b((0,-.072,.752),(.030,.012,.008),robe)
    if halo is not None: u=np.linspace(0,2*pi,41);B.grid(np.stack([np.c_[r*np.cos(u),0*u+.24-.02*(i%2),.80+r*np.sin(u)] for i,r in enumerate((.02,.20,.21,.30,.31,.335))]),halo,smooth=False,M=M)
def elephant(S,B,x,y,z,a,s,mat,tusk,cloth=None):
    M=S.M@A.rotz(a,(x,y,z),s);t=lambda P,R,m,n=9:B.tube(P,R,n,m,M=M,rnd=.5);t([(0,-1.5,1.7),(0,-1.1,1.9),(0,0,2.0),(0,1.,2.0),(0,1.5,2.0)],[.45,.85,.95,.85,.45],mat,11);[t([(e*.45,q,1.6),(e*.48,q,.8),(e*.48,q,0)],[.36,.27,.29],mat,8) for e in(-1,1) for q in(-1.,1.)];blob(S,B,(0,1.95,2.35),(.52,.55,.62),mat,M=M);t([(0,2.35,2.2),(0,2.65,1.6),(0,2.62,.9),(0,2.8,.45),(0,3.0,.5)],[.30,.22,.16,.11,.07],mat,8);[t([(e*.24,2.3,1.9),(e*.34,2.8,1.65),(e*.30,3.15,1.85)],[.075,.06,.02],tusk,6) for e in(-1,1)];[B.grid(np.stack([[(e*(.45+u*.55),1.85-.25*u+.1*math.sin(v*3),2.85-v*1.25*(1-.35*u*v)) for v in np.linspace(0,1,5)] for u in np.linspace(0,1,4)]),mat,smooth=True,M=M,rnd=.5) for e in(-1,1)]
    if cloth is not None: B.box((0,-.1,2.55),(1.75,1.9,.9),cloth,M=M,bev=.2)
def chhatri(S,x,y,z,w,h,stone,dome,fin,B=None):
    """small domed pavilion on four pillars"""
    B=B or S.m;M=S.M@T(x,y,z);B.box((0,0,h*.03),(w*1.15,w*1.15,h*.06),stone,M=M);[B.cyl((a*w*.42,b*w*.42,0),(a*w*.42,b*w*.42,h*.5),w*.055,w*.05,6,stone,False,M=M) for a in(-1,1) for b in(-1,1)];B.box((0,0,h*.53),(w*1.35,w*1.35,h*.05),stone,M=M);D4.lathe(B,[(w*.52,h*.555),(w*.54,h*.62),(w*.50,h*.72),(w*.34,h*.84),(w*.10,h*.92),(w*.03,h*.95)],dome,14,M=M);D4.lathe(B,[(w*.02,h*.93),(w*.06,h*.965),(w*.015,h),(0,h*1.06)],fin,6,M=M)
def archrow(S,B,x0,x1,y,z,h,n,mat,inner=None,d=.7,pt=.32):
    """arcade: n pointed arches in one wall, open; d = thickness of the piers"""
    w=(x1-x0)/n;t=np.linspace(-1,1,13);ar=np.maximum(0,1-np.abs(t)**1.8)**.62;o=.80;zs=h*(.80-pt)+h*pt*ar
    for i in range(n):
        c=x0+w*(i+.5);X=c+t*w*.5*o;lo=np.c_[X,0*X+y,z+zs];hi=np.c_[X,0*X+y,0*X+z+h];B.grid(np.stack([lo,hi]),mat,smooth=False,M=S.M,rnd=(i*.37)%1);B.grid(np.stack([lo+[0,d,0],lo]),mat,smooth=False,M=S.M,rnd=.4)
        for e in(-1,1): xp=c+e*w*(.25+.25*o);B.box((xp,y+d/2,z+h*.5),(w*(1-o)*.5,d,h),mat,M=S.M,rnd=(i*.37)%1)
    B.box(((x0+x1)/2,y+d*.3,z+h+.12),(x1-x0+.4,d*1.9,.34),mat,M=S.M,rnd=.3)
    if inner is not None: B.add([(x0,y+d+2.4,z),(x1,y+d+2.4,z),(x1,y+d+2.4,z+h),(x0,y+d+2.4,z+h)],quads=[(0,1,2,3)],mat=inner,M=S.M,rnd=.5)
