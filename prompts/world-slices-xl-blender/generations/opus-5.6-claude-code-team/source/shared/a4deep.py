"""Big things in the deep cut faces (agent 4): openings 100-200 m wide with any outline, real interiors, and lamp light baked with shadows.
Big(side,r,z,pts,D)   side in/out/rim, r = place along the face (rim: metres of arc), z = height of the floor, pts = [(x, roof, floor)...] in metres, x to the right for
                      someone outside, D = how far it goes into the rock. Give the list to Holes(L, BIGS) of a4finds, so the face opens along the same line.
Set(cc,big,mats)      collects one feature: .m = mesh for MAIN, .c = fine detail for CUT, .lamp(...) = light. .shell() makes roof, back wall and floor, .floor(x,y) the ground.
.out(name)            bakes the lamps (shadow rays, soft fill) into the vertices: attribute `lit`, daylight from the mouth: `amb`. No lamps in the file, no noise, on at any distance.
Layers                one table of beds that drives both the relief (python) and the colour (shader, attribute `zs`)."""
import math,numpy as np,bpy,a2lib as A,wedge as wd,a4finds as FD,a4mod as D4,a4night as NIT
from mathutils.bvhtree import BVHTree
fbm=wd.fbm;pi=math.pi
class Big:
    def __init__(s,side,r,z,pts,D,seed=1,rough=1.,frough=1.,slope=.07,dome=.10,ends=.20,name='',wings=(0,0)):
        pts=[tuple(q) for q in pts]      # wings: low side passages (metres left, right) that step up into the hall
        for k,w in enumerate(wings):
            if w: a,b_=(pts[0],pts[1]) if k==0 else (pts[-1],pts[-2]);e=-1 if k==0 else 1;f=a[2];h=max(a[1]-f,.62*(b_[1]-b_[2]));n=[(a[0]+e*w,f+5.+.10*w,f+.10*w),(a[0]+e*w*.72,f+7.6,f+1.6),(a[0]+e*w*.45,f+5.6,f+.6),(a[0]+e*1.2,f+7.2,f+.2),(a[0],f+h,f)];pts=(n+pts[1:]) if k==0 else (pts[:-1]+n[::-1])
        s.side,s.r,s.z,s.D,s.seed,s.slope,s.dome,s.ends,s.name=side,r,z,D,seed,slope,dome,ends,name;s.sx=1 if side=='out' else -1
        p=np.array(pts,float);p[:,0]+=np.arange(len(p))*1e-4;s.x0,s.x1=p[0,0],p[-1,0];x=s.X=np.arange(s.x0,s.x1+.01,.5);H=np.interp(x,p[:,0],p[:,1]);L=np.interp(x,p[:,0],p[:,2]);e=wd.smooth(0,8,np.minimum(x-s.x0,s.x1-x))
        n=(4.6*fbm(x/19+seed*3.1,0*x+seed,4,seed+11)+1.3*fbm(x/3.6+seed,0*x,3,seed+12))*rough*e;st=1.5;H=H+.72*np.round(n/st)*st+.28*n;L=L+(1.1*fbm(x/11+seed,0*x+3,3,seed+13)+.35*fbm(x/2.3,0*x+5,3,seed+14))*frough*e
        s.H=np.maximum(H,L+.4);s.L=L;s.M=FD.frame(side,r,z)
    def hi(s,x): return np.interp(x,s.X,s.H)
    def lo(s,x): return np.interp(x,s.X,s.L)
    def loc(s,r,z): return s.sx*(np.asarray(r,float)-s.r),np.asarray(z,float)-s.z
    def rr(s,x): return s.r+s.sx*np.asarray(x,float)
    def box(s): return min(s.rr(s.x0),s.rr(s.x1)),max(s.rr(s.x0),s.rr(s.x1)),s.z+s.L.min(),s.z+s.H.max()
def clear_finds(F,B,topz,log=print):
    """take the small finds out of the way of the big ones"""
    for side,L in F.items():
        keep=[]
        for f in L:
            n,r,d,w,h=f;z=topz(side,r)-d;w_,h_=(w,h) if w else (11.,6.)
            hit=next((b for b in B if b.side==side and r+w_*1.25>b.box()[0]-3 and r-w_*1.25<b.box()[1]+3 and z+h_*1.4>b.box()[2]-3 and z-h_*1.4<b.box()[3]+3),None)
            if hit is None: keep.append(f)
            else: log('find makes room',side,n,r,'for',hit.name)
        L[:]=keep
# ---------------- light
def _group(cc):
    n='a4_deeplit_'+cc
    if n in bpy.data.node_groups: return bpy.data.node_groups[n]
    t=bpy.data.node_groups.new(n,'ShaderNodeTree');t.interface.new_socket('Color',in_out='INPUT',socket_type='NodeSocketColor');t.interface.new_socket('Shader',in_out='OUTPUT',socket_type='NodeSocketShader');N,L=t.nodes,t.links
    i,o=N.new('NodeGroupInput'),N.new('NodeGroupOutput');a=N.new('ShaderNodeAttribute');a.attribute_name='lit';b=N.new('ShaderNodeAttribute');b.attribute_name='amb'
    v=N.new('ShaderNodeValue');v.name='NIGHT';NIT._drive(v.outputs[0],'default_value',cc,'1-.95*n');m=N.new('ShaderNodeMath');m.operation='MULTIPLY';L.new(b.outputs['Fac'],m.inputs[0]);L.new(v.outputs[0],m.inputs[1])
    s=N.new('ShaderNodeVectorMath');s.operation='ADD';L.new(a.outputs['Color'],s.inputs[0]);L.new(m.outputs[0],s.inputs[1]);p=N.new('ShaderNodeVectorMath');p.operation='MULTIPLY';L.new(i.outputs[0],p.inputs[0]);L.new(s.outputs[0],p.inputs[1])
    e=N.new('ShaderNodeEmission');L.new(p.outputs[0],e.inputs['Color']);L.new(e.outputs[0],o.inputs[0]);return t
def litmat(cc,m):
    n=m.name+'_lit'
    if n in bpy.data.materials: return bpy.data.materials[n]
    c=m.copy();c.name=n;t=c.node_tree;o=next(q for q in t.nodes if q.type=='OUTPUT_MATERIAL' and q.is_active_output);b=next((q for q in t.nodes if q.type=='BSDF_PRINCIPLED'),None)
    if b is None or not o.inputs['Surface'].links: return c
    g=t.nodes.new('ShaderNodeGroup');g.node_tree=_group(cc);i=b.inputs['Base Color']
    if i.links: t.links.new(i.links[0].from_socket,g.inputs[0])
    else: g.inputs[0].default_value=i.default_value
    a=t.nodes.new('ShaderNodeAddShader');s=o.inputs['Surface'].links[0].from_socket;t.links.new(s,a.inputs[0]);t.links.new(g.outputs[0],a.inputs[1]);t.links.new(a.outputs[0],o.inputs['Surface']);return c
def _geo(B):
    V=np.vstack(B.V);T=[np.vstack(B.T)] if B.T else [];Q=np.vstack(B.Q) if B.Q else None
    if Q is not None: T+=[Q[:,[0,1,2]],Q[:,[0,2,3]]]
    T=np.vstack(T);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]];f=np.cross(b-a,c-a);n=np.zeros_like(V)
    for k in range(3): np.add.at(n,T[:,k],f)
    return V,T,n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
class Set:
    def __init__(s,cc,b,mats,cut=None): s.cc,s.b,s.mats,s.M=cc,b,mats,b.M;s.m,s.c,s.L,s.cut=A.Build(),A.Build(),[],cut;s.r=np.random.default_rng(b.seed*7+3);s.n=0
    def lamp(s,x,y,z,p=60.,c=(1.,.62,.30),d=.4): s.L.append((x,y,z,p,c,d))
    def y0(s,x,z):
        if s.cut is None: return 0*np.asarray(x,float)+.6
        return np.maximum(s.cut(s.b.rr(x),s.b.z+np.asarray(z,float)),.08)
    def floor(s,x,y):
        b=s.b;x,y=np.broadcast_arrays(np.asarray(x,float),np.asarray(y,float));return b.lo(x)+b.slope*np.maximum(y-1.,0)+.55*fbm(x/4.3+b.seed,y/4.3,4,b.seed+21)*np.clip((y-1.5)/4,0,1)
    def depth(s,x):
        b=s.b;x=np.asarray(x,float);e=np.clip(np.minimum(x-b.x0,b.x1-x)/(b.ends*(b.x1-b.x0)),0,1)**.55;return 4.+(b.D-4.)*e*(1+.20*fbm(x/15+b.seed,0*x,3,b.seed+15))
    def shell(s,mat,fmat=None,step=1.3,rock=1.,smoothwall=False,back=None):
        """roof, back wall and floor in one sweep. back(x,z,y) may reshape the back wall"""
        b=s.b;x=np.unique(np.r_[np.arange(b.x0,b.x1,step),b.x1]);H,L=b.hi(x),b.lo(x);D=s.depth(x);yh,yl=np.minimum(s.y0(x,H),D-1),np.minimum(s.y0(x,L),D-1);h=H-L;P=[np.c_[x,yh+.5,H+.8]];F=np.array([0,.03,.08,.15,.24,.34,.45,.57,.70,.85,1.])
        no=lambda x,y,z,k:k*rock*(1.5*fbm(x/6.5+z/9+b.seed,y/6.+z/8,4,b.seed+31)+.7*np.round(2.2*fbm(x/3.1+y/5,z/2.6+y/4,3,b.seed+32))/2.2)
        for f in F: y=yh+(D-yh)*f;P.append(np.c_[x,y,H+b.dome*h*math.sin(pi*min(1.,f*1.15))+no(x,y,H,np.clip((y-yh)/3,0,1))])
        zt=P[-1][:,2];zb=s.floor(x,D);nb=int(np.clip(h.max()/2.6,6,34))
        for g in np.linspace(0,1,nb+2)[1:-1]:
            z=zt+(zb-zt)*g;y=D+.10*b.D*math.sin(pi*g)*rock+(no(x,z,D,1.2) if not smoothwall else .3*fbm(x/4,z/4,3,9))
            if back is not None: y=back(x,z,y)
            P.append(np.c_[x,y,z])
        n1=len(P)
        for f in F[::-1]: y=yl+(D-yl)*f;P.append(np.c_[x,y,s.floor(x,y)])
        P.append(np.c_[x,yl+.5,L-.8]);P=np.stack(P,1);c=np.array([(b.x0+b.x1)/2,b.D*.4,float(np.median(L+h*.4))]);i=len(x)//2;a=P[i+1,3]-P[i,3];q=P[i,4]-P[i,3];fl=np.cross(a,q)@(c-P[i,3])<0
        if fmat is None or fmat==mat: s.m.grid(P,mat,smooth=False,flip=fl,M=s.M)
        else: s.m.grid(P[:,:n1+1],mat,smooth=False,flip=fl,M=s.M);s.m.grid(P[:,n1:],fmat,smooth=False,flip=fl,M=s.M)
        for i,f_ in((0,fl),(len(x)-1,not fl)): R=P[i,1:12];G=P[i,n1:n1+11][::-1];s.m.grid(np.stack([R,G]),mat,smooth=False,flip=f_,M=s.M)
        return s
    def rubble(s,n,mat,r0=.4,r1=2.4,ymax=None,xr=None):
        for i in range(n): x=s.r.uniform(*(xr or (s.b.x0*.92,s.b.x1*.92)));D=float(s.depth(x));y=min(1.2+s.r.gamma(1.2,.16)*D,(ymax or D)-1);q=r0+(r1-r0)*s.r.random()**3;p=(s.M@np.array([x,y,float(s.floor(x,y))+q*.15,1.]))[:3];D4.rock(s.m if q>.9 else s.c,*p,q,s.r,mat)
    def string(s,P,mat,wire,gap=3.,p=22.,every=2,c=(1.,.62,.30),sag=.35,size=.16):
        """string of bulbs along a line; every n-th one lights its surroundings"""
        P=np.asarray(P,float);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];n=max(2,int(t[-1]/gap)+1);T=np.linspace(0,t[-1],n);Q=np.stack([np.interp(T,t,P[:,i]) for i in range(3)],1)
        for i in range(n):
            s.m.box(Q[i],(size,size,size*1.5),mat,M=s.M)
            if i%every==0: s.lamp(*Q[i],p,c)
        W=np.repeat(Q,2,0)[1:-1].reshape(-1,2,3) if 0 else None
        for i in range(n-1): m=(Q[i]+Q[i+1])/2-[0,0,sag];s.c.tube([Q[i],m,Q[i+1]],.03,3,wire,M=s.M)
    def fig(s,x,y,z,yaw,body,skin,legs,h=1.74,act='stand',c=None,big=1.):
        """small standing or sitting person, about 170 triangles"""
        B=s.m;M=s.M@A.rotz(yaw,(x,y,z),h/1.74*big);r=s.r.random() if c is None else c;q=.42 if act=='sit' else .86;T=lambda P,R,m,n=6:B.tube(P,R,n,m,M=M,rnd=r)
        if act=='sit': [T([(e*.09,0,q),(e*.11,.42,q+.02),(e*.11,.46,.05)],[.09,.07,.05],legs,5) for e in(-1,1)]
        else: w=.12*(act=='walk');[T([(e*.09,e*w,0),(e*.09,0,.45),(e*.08,0,.9)],[.055,.065,.09],legs,5) for e in(-1,1)]
        T([(0,0,q),(0,.01,q+.26),(0,.0,q+.50),(0,0,q+.58)],[.15,.16,.18,.08],body);a=dict(point=(.35,.45,q+.62),up=(.28,.12,q+.95)).get(act,(.27,.10,q+.02))
        for e in(-1,1): u=a if e>0 or act=='up' else (.27,.10,q+.02);T([(e*.19,0,q+.50),(e*(.19+u[0])/2+e*.04,u[1]*.4,(q+.5+u[2])/2),(e*u[0],u[1],u[2])],[.055,.045,.035],body,4)
        t=np.linspace(.01,pi-.01,6);f=np.linspace(0,2*pi,8);B.grid(np.stack([np.stack([.095*np.sin(v)*np.cos(f),.11*np.sin(v)*np.sin(f),q+.72+.125*np.cos(v)+0*f],-1) for v in t]),skin,flip=True,M=M,rnd=r)
    def _ao(s,rc,V,N,Mi,R=12.,n=7):
        """open sky of every point inside the rock (0-1): dark corners behind and between things"""
        q=np.random.default_rng(5);d=q.normal(size=(len(V),n,3));d/=np.linalg.norm(d,axis=2,keepdims=True);d+=1.02*N[:,None];d/=np.maximum(np.linalg.norm(d,axis=2,keepdims=True),1e-6);o=(V+N*.12).tolist();h=np.ones((len(V),n))
        for i,(a,D) in enumerate(zip(o,d.tolist())):
            for j in range(n):
                e=rc(a,D[j],R)
                if e[0] is not None: h[i,j]=e[3]/R
        return h.mean(1)
    def band(s,w,mat,proud=.10,x=None):
        """cut edge of a lining (concrete, geode rind) round the opening, in the slicing plane"""
        b=s.b;X=b.X;P=np.r_[np.c_[X,b.hi(X)],np.c_[X,b.lo(X)][::-1]];P=np.r_[P,P[:1]];k=np.r_[True,np.linalg.norm(np.diff(P,axis=0),axis=1)>1e-3];P=P[k];d=np.gradient(P,axis=0);n=np.c_[-d[:,1],d[:,0]];n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6);g=np.ones(5)/5;n=np.stack([np.convolve(np.r_[n[-2:,i],n[:,i],n[:2,i]],g,'valid') for i in(0,1)],1)
        if (n[len(X)//2,1]<0): n=-n
        L=[P-n*.3,P+n*w,P+n*w];G=[np.c_[q[:,0],np.maximum(np.asarray(s.y0(np.clip(q[:,0],b.x0-9,b.x1+9),q[:,1]))-proud,.03)+(.5 if i==2 else 0),q[:,1]] for i,q in enumerate(L)];s.m.grid(np.stack(G),mat,smooth=False,M=s.M)
    def out(s,name,main,cut,amb=.30,fill=.22,cutoff=.03,gain=.36):
        b=s.b;bs=[(s.m,main,'')]+([(s.c,cut,'c')] if s.c.V else []);G=[_geo(B) for B,_,_ in bs];Mi=np.linalg.inv(s.M);k=0;VV=[];TT=[]
        for V,T,_ in G: VV.append(V);TT.append(T+k);k+=len(V)
        bv=BVHTree.FromPolygons([tuple(v) for v in np.vstack(VV).tolist()],np.vstack(TT).tolist());rc=bv.ray_cast;L=np.array([(*(s.M@np.array([*l[:3],1.]))[:3],l[3],*l[4],l[5]) for l in s.L]).reshape(-1,8);nr=0
        import hashlib,os,inspect;hk=hashlib.md5(b''.join(np.round(q,3).astype('f').tobytes() for V,T,_ in G for q in(V,T))+np.round(L,3).tobytes()+repr((fill,cutoff,gain)).encode()+inspect.getsource(Set.out).encode()+inspect.getsource(Set._ao).encode()).hexdigest();cf=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'countries',s.cc,'cache','lit',f'{name}.npz');cd=None
        if os.path.exists(cf): cd=np.load(cf);cd=dict(cd) if str(cd['key'])==hk else None
        sv={}
        for (B,coll,tag),(V,T,N) in zip(bs,G):
            E=np.zeros((len(V),3))
            for l in (L if cd is None else []):
                d=l[:3]-V;q=np.sqrt((d*d).sum(1))+1e-6;w=np.clip((d*N).sum(1)/q*.8+.2,0,1);I=l[3]/(q*q+l[7]**2+.8)*w;E+=(fill*l[3]/(q*q+90.))[:,None]*l[4:7]
                i=np.nonzero(I>cutoff)[0];nr+=len(i);o=(V[i]+N[i]*.15).tolist();u=(d[i]/q[i,None]).tolist();m=(q[i]-1.0).tolist();h=np.fromiter(((e<=0 or rc(a,c,e)[0] is None) for a,c,e in zip(o,u,m)),bool,len(i));E[i[h]]+=I[i[h],None]*l[4:7]
            E*=gain;E=E/(1+.20*E.max(1,keepdims=True));ao=s._ao(rc,V,N,Mi) if cd is None else cd['a'+tag];E=E*(.45+.55*ao)[:,None] if cd is None else cd['e'+tag];sv['a'+tag],sv['e'+tag]=ao.astype('f'),E.astype('f');dp=(V@Mi[1,:3])+Mi[1,3];am=.5*amb*ao**1.5*(.25+.75*np.exp(-np.maximum(dp,0)/11.))*np.clip(dp/1.5,0,1)
            ob=B.out(f'{s.cc}_deep{tag}_{name}',[litmat(s.cc,m) for m in s.mats],coll,attrs={'amb':am});a=ob.data.attributes.new('lit','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[E,np.ones(len(E))].astype('f').ravel())
        if cd is None: os.makedirs(os.path.dirname(cf),exist_ok=True);np.savez(cf,key=hk,**sv)
        print(f'[{s.cc}] deep {name}: main {sum(map(len,s.m.T))+2*sum(map(len,s.m.Q))} tris, cut {sum(map(len,s.c.T))+2*sum(map(len,s.c.Q))} tris, {len(L)} lamps, {nr} rays',flush=True)
class Mid:
    """middle-sized thing on a face: local frame at (r,z), y(x,z) = where the rock is there. m -> MAIN, c -> CUT"""
    def __init__(s,cc,side,r,z,cut,seed=1): s.cc,s.side,s.rr,s.z0,s.cut,s.sx=cc,side,r,z,cut,1 if side=='out' else -1;s.M=FD.frame(side,r,z);s.m,s.c=A.Build(),A.Build();s.r=np.random.default_rng(seed)
    def y(s,x,z):
        if not hasattr(s,'G'): s.gx,s.gz=np.arange(-72,72.1,.5),np.arange(-34,20.1,.5);X,Z=np.meshgrid(s.gx,s.gz,indexing='ij');s.G=s.cut((s.rr+s.sx*X).ravel(),(s.z0+Z).ravel()).reshape(X.shape).tolist();s.nx,s.nz=len(s.gx),len(s.gz)
        a=min(max((float(x)+72)*2,0),s.nx-1.01);b=min(max((float(z)+34)*2,0),s.nz-1.01);i,j=int(a),int(b);u,v=a-i,b-j;g=s.G;return (g[i][j]*(1-u)+g[i+1][j]*u)*(1-v)+(g[i][j+1]*(1-u)+g[i+1][j+1]*u)*v
    def out(s,name,mats,main,cut): [B.out(f'{s.cc}_mid{t}_{name}',mats,c) for B,c,t in((s.m,main,''),(s.c,cut,'c')) if B.V]
def lens(L,side,r,z,c):
    """beds that lie back: list of (side,r,z,half length,half height,depth). Returns the new relief and the share 0-1"""
    W=np.zeros_like(c)
    for sd,a,b,l,h,d in L:
        if sd!=side: continue
        i=np.nonzero((abs(r-a)<l*1.3)&(abs(z-b)<h*2.2+4))[0]
        if not len(i): continue
        q=np.abs((r[i]-a)/l)**3+((z[i]-b-.18*h*np.sin((r[i]-a)/l*3.+a))/h)**2+.55*fbm(r[i]/9+a,z[i]/5,4,int(abs(a))%97);w=wd.smooth(1.15,.78,q);c[i]=c[i]*(1-w)+w*(c[i]*.12+d+.25*fbm(r[i]/2.3,z[i]/1.7,4,31));W[i]=np.maximum(W[i],w)
    return c,W
# ---------------- beds
class Layers:
    """table: (thickness m, colour, recess m, block width m). zs = 0 at the top of the table, grows downwards"""
    def __init__(s,table,seed=5): s.t=table;s.e=np.r_[0,np.cumsum([q[0] for q in table])];s.rec=np.array([q[2] for q in table],float);s.bw=np.array([q[3] or 1e3 for q in table],float);s.seed=seed
    def relief(s,sl,zs,z):
        k=np.clip(np.searchsorted(s.e,zs.ravel(),'right').reshape(zs.shape)-1,0,len(s.t)-1);e0,e1=s.e[k],s.e[k+1];v=np.clip((zs-e0)/(e1-e0),0,1);th=e1-e0;w=s.bw[k];J=(w>4)&(w<900);h=lambda a,b_:np.modf(np.abs(np.sin(a*12.9898+b_*78.233))*43758.5453)[0]
        sub=np.floor(v*np.maximum(1,np.round(th/7)));u=(sl+2.2*fbm(sl/23,zs/19,3,s.seed))/w+h(k*1.,sub)*9;c=np.floor(u);fu=np.minimum(u-c,1-(u-c))*w;b=h(c+k*17.,sub+3.);g=h(c+500.,sub+k*3.)
        cut=s.rec[k]*(.75+.5*h(k+3.,c*0+1.))+b*2.0*J+(g>.88)*2.6+1.3*np.exp(-(fu/.8)**2)*J+1.5*np.exp(-((1-v)*th/1.6)**2)*(s.rec[k]<2.5)+.8*fbm(sl/9,z/6,4,s.seed+4)+1.6*np.maximum(0,fbm(sl/34,z/27,4,s.seed+6))
        return np.maximum(cut,.05)
    def ramp(s,g,zs):
        T=s.e[-1];st=[]
        for i,q in enumerate(s.t):
            if len(st)>29: break
            a,b=s.e[i]/T,s.e[i+1]/T;st+=[(a+.0004,q[1]),(b-.0004,tuple(v*(.86 if i%2 else 1.12) for v in q[1]))]
        return g.ramp(g.map(zs,0.,T),st)
