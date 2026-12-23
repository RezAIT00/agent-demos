import a4stone as ST
cN,cM,cC=cols['NEAR'],cols['MAIN'],cols['CUT']
def g1(x,y): return float(gz(x,y)[0])
# ---------------- materials
def stone_mat(name,a,b,c,tx_='marble_cliff_02',k=.7):
    g=A.mat(name);p=g.obj();r=g.attr('rnd');n=g.noise(p,3.1,6,.62);col=g.ramp(r,[(0,a),(.35,b),(.62,tuple(x*.8 for x in b)),(.8,c),(1,a)]);col=col*g.map(n,.25,.75,.62,1.3)*g.mix((1,1,1),tx(g,tx_,p,1.6),.55)
    col=g.mix(col,col*(.35,.32,.30),g.noise(g.xyz(p.x*1.3,p.y*1.3,p.z*.12),1,4).ss(.55,.75)*.6)
    return g.out(g.bsdf(col,.9,g.bump(n*.4+g.noise(p,14,5,.7)*.25+g.img(f'{TX}{tx_}_disp.jpg',p*(1/1.6),data=True,box=True).x*.5,.05,.9),Specular_IOR_Level=.3))
M_st=stone_mat('us_stone',(.30,.215,.14),(.40,.30,.205),(.27,.155,.095));M_st2=stone_mat('us_stone_low',(.33,.24,.16),(.45,.35,.25),(.25,.16,.10))
M_mort=A.flat('us_mortar',(.24,.185,.13),.95);M_dark=A.flat('us_dark',(.012,.010,.009),.5);M_wood=None
def wood(name,c1,c2,s=1.):
    g=A.mat(name);p=g.obj();r=g.attr('rnd');uv=g.uv();n=g.noise(g.xyz(uv.x*6*s,uv.y*.7*s,r*40),1,7,.65);c=g.mix(c1,c2,n.ss(.32,.68))*g.map(r,0,1,.7,1.25);c=g.mix(c,(.26,.235,.20),g.noise(p,.9,5).ss(.52,.72)*.35)
    return g.out(g.bsdf(c,g.map(n,.3,.7,.62,.9),g.bump(n,.02,.8)))
M_log=wood('us_log',(.085,.042,.022),(.16,.085,.045));M_shin=wood('us_shingle',(.085,.075,.065),(.17,.145,.12),2);M_trim=wood('us_trim',(.20,.12,.065),(.30,.20,.12))
g=A.mat('us_glass');M_gl=g.out(g.bsdf(g.mix((.012,.014,.017),(.9,.42,.12),g.white(g.xyz(g.attr('rnd')*77.,1.,2.)).gt(.72)*.12),.05,Specular_IOR_Level=.9,IOR=1.6)) if 0 else g.out(g.adds(g.bsdf((.012,.014,.017),.05,Specular_IOR_Level=.9,IOR=1.6),g.shader('Emission',Color=(1.,.50,.17,1.),Strength=g.white(g.xyz(g.attr('rnd')*77.,1.,2.)).gt(.30)*g.map(g.noise(g.obj(),1.1,3),.3,.7,.5,1.3)*(NIT.val(g,'us')*9.+.05))))
M_steel=A.flat('us_steel',(.13,.12,.11),.45,Metallic=.7);M_iron=A.flat('us_iron',(.055,.05,.045),.6)
# ---------------- Desert View watchtower (Mary Colter, 1932): real stones
def watchtower(x,y,rot=0.):
    z=g1(x,y)-1.2;B=A.Build();H=21.5
    R=lambda s:5.0-(1.0*np.clip(s/18.,0,1)**.8)+.35*np.clip((s-17.6)/.6,0,1)
    wins=[(a,h,w,k) for a,h,w,k in[(.5,3.4,.5,1.1),(1.35,6.2,.42,.9),(.2,8.3,.35,.7),(2.3,7.7,.45,.9),(3.2,5.5,.5,1.),(4.1,9.4,.4,.8),(5.0,6.7,.42,.9),(5.7,10.5,.36,.7),(1.8,11.4,.4,.8),(2.9,12.6,.36,.7),(3.8,14.1,.4,.8),(.9,13.6,.38,.75),(5.2,14.4,.38,.7)]]
    wins+=[(i*2*np.pi/9+.2,18.9,1.15,1.25) for i in range(9)]
    def hole(a,b,z0,z1): 
        am=(a+b)/2/4.5
        return any(abs((am-w[0]+np.pi)%(2*np.pi)-np.pi)*4.4<w[2]/2+.02 and z1>w[1]-w[3]/2 and z0<w[1]+w[3]/2 for w in wins)
    def surf(s,zz,d): th=s/4.5;r=R(zz)+d;return r*np.cos(th),r*np.sin(th),zz
    ST.add(B,*ST.masonry(surf,2*np.pi*4.5,17.6,h=(.14,.42),w=(.28,.95),seed=3,hole=hole,rough=.03,bulge=.05,proud=.10),0)
    ST.add(B,*ST.masonry(surf,2*np.pi*4.5,2.9,h=(.13,.26),w=(.25,.7),seed=4,hole=hole,rough=.02,bulge=.04,z0=17.75,proud=.06),1)
    # accents: a ledge course, crenel-like ragged parapet
    ST.add(B,*ST.masonry(lambda s,q,d:(((R(17.7)+.16+d)*np.cos(s/4.5)),((R(17.7)+.16+d)*np.sin(s/4.5)),q),2*np.pi*4.5,.16,h=(.15,.16),w=(.5,1.1),seed=6,z0=17.6,rough=.012,bulge=.02),1)
    ph=np.linspace(0,2*np.pi,81);zz=np.linspace(0,20.6,60);B.grid(np.stack([(R(zz)-.10)[None]*np.cos(ph)[:,None],(R(zz)-.10)[None]*np.sin(ph)[:,None],np.repeat(zz[None],81,0)],-1),2)
    for a,h,w,k in wins:      # dark reveals with glass and a stone sill
        M=np.eye(4);M[:3,0]=[-np.sin(a),np.cos(a),0];M[:3,1]=[np.cos(a),np.sin(a),0];M[:3,3]=[R(h)*np.cos(a),R(h)*np.sin(a),h];big=w>1
        B.box((0,-.13,0),(w+.2,.10,k+.2),3,M=M);B.box((0,-.06,0),(w,.03,k),4,M=M)
        for e in(-1,1): B.box((e*(w/2+.02),-.02,0),(.09,.22,k+.1),5 if big else 1,M=M,bev=.01)
        B.box((0,.02,-k/2-.05),(w+.3,.34,.12),1,M=M,bev=.02);B.box((0,.0,k/2+.06),(w+.36,.30,.14),5,M=M,bev=.02)
        if big: B.box((0,-.03,0),(.05,.06,k),5,M=M);B.box((0,-.03,.1),(w,.06,.05),5,M=M)
    zt=20.65;a=np.linspace(0,2*np.pi,49);B.grid(np.stack([np.stack([r*np.cos(a),r*np.sin(a),0*a+zt-.55],-1) for r in(0.01,2,4.4)],0),2,flip=True)
    ST.add(B,*ST.masonry(lambda s,q,d:((R(20)-.02+d)*np.cos(s/4.5),(R(20)-.02+d)*np.sin(s/4.5),q),2*np.pi*4.5,.75,h=(.18,.3),w=(.3,.8),seed=9,z0=20.6,rough=.04,bulge=.05,hole=lambda a,b,z0,z1:z0>20.8 and np.sin(a*9.1)>.55),1)
    ST.add(B,*ST.masonry(lambda s,q,d:((R(20)-.62-d)*np.cos(-s/4.5),(R(20)-.62-d)*np.sin(-s/4.5),q),2*np.pi*4.5,1.2,h=(.18,.3),w=(.3,.8),seed=10,z0=20.1,rough=.03),1)
    # kiva room: low round building at the foot, flat roof with viga ends and a ladder
    for (kx,ky,kr,kh,sd) in((8.6,2.2,6.2,4.6,11),(3.2,8.4,3.6,3.4,12)):
        w2=[(.3,2.6,1.3,1.5),(1.2,2.6,1.3,1.5),(5.2,2.6,1.3,1.5),(5.9,2.6,1.2,1.5)] if kr>5 else [(1.4,1.9,.8,1.1)]
        def h2(a,b,z0,z1): return any(abs(((a+b)/2/kr-w[0]+np.pi)%(2*np.pi)-np.pi)*kr<w[2]/2 and z1>w[1]-w[3]/2 and z0<w[1]+w[3]/2 for w in w2)
        ST.add(B,*ST.masonry(lambda s,q,d:(kx+(kr-.03*q+d)*np.cos(s/kr),ky+(kr-.03*q+d)*np.sin(s/kr),q),2*np.pi*kr,kh+.5,h=(.16,.42),w=(.3,1.),seed=sd,hole=h2,rough=.03,bulge=.05,proud=.09),0)
        B.grid(np.stack([kx+(kr-.14)*np.cos(ph)[:,None]*np.ones(2),ky+(kr-.14)*np.sin(ph)[:,None]*np.ones(2),np.repeat(np.array([[0,kh+.4]]),81,0)],-1),2);B.grid(np.stack([np.stack([kx+r*np.cos(a),ky+r*np.sin(a),0*a+kh],-1) for r in(0.01,kr*.5,kr-.1)],0),2,flip=True)
        for w in w2:
            q=w[0];M=np.eye(4);M[:3,0]=[-np.sin(q),np.cos(q),0];M[:3,1]=[np.cos(q),np.sin(q),0];M[:3,3]=[kx+(kr-.08)*np.cos(q),ky+(kr-.08)*np.sin(q),w[1]];B.box((0,-.1,0),(w[2]+.2,.1,w[3]+.2),4,M=M);B.box((0,.02,w[3]/2+.08),(w[2]+.5,.3,.2),5,M=M,bev=.03);B.box((0,0,0),(.06,.08,w[3]),5,M=M)
        for i in range(int(kr*3.2)):
            q=i*2*np.pi/int(kr*3.2);B.cyl((kx+(kr-.4)*np.cos(q),ky+(kr-.4)*np.sin(q),kh-.35),(kx+(kr+.42)*np.cos(q),ky+(kr+.42)*np.sin(q),kh-.35),.10,.09,8,5)
    for e in(-.22,.22): B.cyl((4.2+e,8.4,3.0),(3.4+e,6.6,7.2),.05,.045,7,5)
    for i in range(11): t=.05+i*.085;B.cyl((4.2-.8*t-.3,8.4-1.8*t,3+4.2*t),(4.2-.8*t+.3,8.4-1.8*t,3+4.2*t),.03,.03,6,5)
    ob=B.out('us_watchtower',[M_st,M_st2,M_mort,M_dark,M_gl,M_trim],cM);ob.location=(x,y,z);ob.rotation_euler[2]=rot;return ob
TW=(243.,722.);watchtower(*TW,rot=2.6);log('tower',A.tris())
# ---------------- lodge on the west rim: stone ground floor, dark logs, shingle roofs, dormers, porch
def lodge(x,y,rot):
    B=A.Build();L,Wd=38.,13.;z=min(g1(x+a*L/2*math.cos(rot)-b*Wd/2*math.sin(rot),y+a*L/2*math.sin(rot)+b*Wd/2*math.cos(rot)) for a in(-1,1) for b in(-1,1))-.3
    def wall(p,q,h0,h1,sd):
        p,q=np.array(p,float),np.array(q,float);l=np.linalg.norm(q-p);t=(q-p)/l;n=np.array([t[1],-t[0]])
        ST.add(B,*ST.masonry(lambda s,zz,d:(p[0]+t[0]*s+n[0]*d,p[1]+t[1]*s+n[1]*d,zz),l,3.1-h0,h=(.2,.45),w=(.35,1.),seed=sd,z0=h0,rough=.03,bulge=.05),0,flip=False)
        k=int((h1-3.1)/.32)
        for i in range(k): zz=3.1+.16+i*.32;B.cyl((*(p-t*.35),zz),(*(q+t*.35),zz),.17,.165,8,2)
        m=int(l/3.2)
        for i in range(m):
            c=p+t*(i+.5)*l/m
            for zz,hh in((1.7,1.5),(4.7,1.5),(7.3,1.2)):
                if zz+hh/2<h1:
                    M=np.eye(4);M[:3,0]=[*t,0];M[:3,1]=[*n,0];M[:3,3]=[*c,zz];B.box((0,.16,0),(1.3,.14,hh+.2),4,M=M,bev=.02);B.box((0,.245,0),(1.1,.03,hh),3,M=M);B.box((0,.27,0),(.06,.04,hh),4,M=M);B.box((0,.27,.1),(1.1,.04,.05),4,M=M)
    a,b=L/2,Wd/2;H=8.4
    B.box((0,0,H/2),(L-.1,Wd-.1,H),5)
    wall((-a,-b),(a,-b),-.6,H,21);wall((a,-b),(a,b),-.6,H,22);wall((a,b),(-a,b),-.6,H,23);wall((-a,b),(-a,-b),-.6,H,24)
    def roof(cx,cy,l,w,h0,rise,rz,sd):       # gable, shingle rows as real steps
        M=A.rotz(rz,(cx,cy,h0));n=int(math.hypot(w/2+1,rise)/.34);r=np.random.default_rng(sd)
        for sg in(-1,1):
            for i in range(n):
                t0,t1=i/n,(i+1.25)/n;xs=np.arange(-l/2-.9,l/2+.9,.62);w_=r.uniform(.35,.61,len(xs))
                for X,ww in zip(xs,w_):
                    y0,y1=sg*(w/2+1)*(1-t0),sg*(w/2+1)*(1-t1);z0,z1=-.6+(rise+.6)*t0+.05,-.6+(rise+.6)*t1+.015;j=r.uniform(0,.03)
                    v=[(X,y0,z0+j),(X+ww,y0,z0+j),(X+ww,y1,z1),(X,y1,z1),(X,y0,z0+j-.04),(X+ww,y0,z0+j-.04)];q=[(0,1,2,3),(4,5,1,0)];B.add(v,quads=q if sg<0 else [f[::-1] for f in q],mat=1,M=M,uv=[(X,0),(X+ww,0),(X+ww,.4),(X,.4),(X,0),(X+ww,0)],rnd=r.random())
            B.add([(-l/2-.9,sg*(w/2+1),-.62),(l/2+.9,sg*(w/2+1),-.62),(l/2+.9,0,rise-.03),(-l/2-.9,0,rise-.03)],quads=[(0,1,2,3) if sg<0 else (3,2,1,0)],mat=4,M=M)
            B.box((0,sg*(w/2+1.02),-.72),(l+1.8,.08,.24),4,M=M)
        for e in(-1,1): B.add([(e*l/2,-w/2,-.02),(e*l/2,w/2,-.02),(e*l/2,0,rise-.1)],tris=[(0,1,2) if e>0 else (2,1,0)],mat=2,M=M,uv=[(0,0),(8,0),(4,3)])
    roof(0,0,L,Wd,H,5.2,0,1)
    for i in(-1,0,1):
        roof(i*11.5,-Wd/2+2.4,5.2,3.2,H+.9,1.9,math.pi/2,5+i);B.box((i*11.5,-Wd/2+1.4,H+.5),(2.9,3.6,1.9),2)
        for k in(-.6,.6): B.box((i*11.5+k,-Wd/2-.43,H+.55),(1.0,.08,1.1),3)
    for cx in(-13,6,16.5): ST.add(B,*[q for q in ST.masonry(lambda s,zz,d:tuple(np.array([cx,0])[k]+np.choose((s//1.6).astype(int)%4,[[s%1.6-.8,-.8-d][k],[.8+d,s%1.6-.8][k],[.8-s%1.6,.8+d][k],[-.8-d,.8-s%1.6][k]]) for k in(0,1))+(zz,),6.4,4.2,h=(.2,.4),w=(.3,.79),seed=40+int(cx),z0=H+2.8,rough=.03)],0);B.box((cx,0,H+4.8),(1.5,1.5,4.2),6)
    # porch along the canyon side
    B.box((0,-b-2.2,.35),(L-4,4.4,.3),4)
    for i in range(12): X=-a+3+i*(L-6)/11;B.cyl((X,-b-4.2,-.5),(X,-b-4.2,3.3),.16,.15,9,2);B.cyl((X,-b-4.2,2.4),(X,-b-3.2,3.25),.08,.08,6,2)
    for zz in(1.05,1.5): B.cyl((-a+3,-b-4.2,zz),(a-3,-b-4.2,zz),.07,.07,7,2)
    for i in range(int((L-3)/.32)): X=-a+1.5+i*.32;B.box((X,-b-2.2,3.55),(.3,5.0,.05),1,M=None)
    ob=B.out('us_lodge',[M_st,M_shin,M_log,M_gl,M_trim,M_log,M_dark],cM);ob.location=(x,y,z);ob.rotation_euler[2]=rot;return ob
LG=(-232.,722.);lodge(*LG,rot=math.radians(20));log('lodge',A.tris())
# ---------------- fossils in the entry face
def wallpt(side,r,z,out=0.):
    s=-1 if side=='in' else 1;n=np.array([s*math.cos(HALF),-math.sin(HALF)]);return Vector((r*s*math.sin(HALF)+n[0]*out,r*math.cos(HALF)+n[1]*out,z)),n
def bone_mat():
    g=A.mat('us_bone');p=g.obj();n=g.noise(p,1.3,7,.65);c=g.mix((.090,.052,.034),(.235,.145,.085),n.ss(.33,.66));c=g.mix(c,(.40,.30,.195),g.noise(p,4.,6,.7).ss(.50,.66)*.75);c=g.mix(c,(.55,.45,.33),g.noise(p,.45,6,.7).ss(.54,.68)*.85);return g.out(g.bsdf(c,.7,g.bump(n+g.noise(p,12,5)*.4,.05,.8)))
M_bone=bone_mat();PR=ROOT+'/countries/us/assets/props/'
F=A.linkcol(PR+'tylo.blend',['tylo'])['tylo'].objects[0]
def embed(name,src,side,r,z,L,yaw=0.,out=.0,mat=None,M0=None,coll=cC):
    """src mesh set into the face. M0 maps the model so that its side view faces +Y(local out); yaw = tilt in the plane"""
    p,n=wallpt(side,r,z,out);t=Vector((n[1],-n[0],0))*(1 if side=='in' else 1);N=Vector((n[0],n[1],0));up=Vector((0,0,1));Mx=Matrix((t,N,up)).transposed().to_4x4();o=bpy.data.objects.new(name,src.data if mat is None else src.data.copy());coll.objects.link(o)
    if mat: o.data.materials.clear();o.data.materials.append(mat)
    s=L/max(src.dimensions);o.matrix_world=Matrix.Translation(p)@Mx@Matrix.Rotation(yaw,4,'Y')@(M0 or Matrix())@Matrix.Scale(s,4);return o
# mosasaur: head at -Y, so turn the body along the face; squash it a little like a real slab fossil
sq=Matrix.Diagonal((1,.5,1,1))@Matrix.Rotation(math.radians(90),4,'Z');ty=embed('us_tylosaurus',F,'in',*SK,yaw=math.radians(6),out=-1.75,mat=M_bone,M0=sq);log('tylo at',ty.location[:])
def shatter(o,n,seed,gone=.17,moved=.20,keep=None):      # a fossil the way it is found: some pieces lost, some slipped a little
    r=np.random.default_rng(seed);me=o.data;k=len(me.vertices);c=np.empty(k*3,'f');me.vertices.foreach_get('co',c);c=c.reshape(-1,3);S_=c[r.integers(0,k,n)];cell=np.empty(k,int)
    for a in range(0,k,20000): cell[a:a+20000]=((c[a:a+20000,None]-S_[None])**2).sum(-1).argmin(1)
    st=r.random(n)
    if keep is not None: st[((S_-keep(c))**2).sum(1)**.5<np.ptp(c,0).max()*.16]=1.
    ext=np.ptp(c,0).max()
    for i in np.nonzero((st>gone)&(st<gone+moved))[0]:
        q=cell==i;m=S_[i];R=np.array(Matrix.Rotation(r.normal(0,.16),3,Vector(r.normal(size=3)).normalized()));c[q]=(c[q]-m)@R.T+m+r.normal(0,.006,3)*ext
    me.vertices.foreach_set('co',c.ravel().astype('f'));import bmesh;bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table();bad=st<gone;edge_=r.random(k)
    dead=[f for f in bm.faces if sum(bad[cell[v.index]] for v in f.verts)>=2 or (len({int(cell[v.index]) for v in f.verts})>1 and edge_[f.verts[0].index]<.8)]
    bmesh.ops.delete(bm,geom=dead,context='FACES');bm.to_mesh(me);bm.free();me.update();log('shatter',o.name,'pieces lost',int(bad.sum()),'of',n,'faces cut',len(dead))
shatter(ty,95,9,.16,.22,keep=lambda c: c[c[:,1].argmin()])
# the matrix it lies in: rusty lumps of rock that still cover ribs, spine and paddles, chips on the ledge below
import a4mod as D4_
def matrix_mat():
    g=A.mat('us_matrix');p=g.obj();n=g.noise(p,.55,7,.68);c=g.mix((.34,.225,.135),(.56,.44,.31),n.ss(.34,.64))*g.mix((1,1,1),tx(g,'marble_cliff_04',p,3.1),.8);return g.out(g.bsdf(c,.95,g.bump(n+g.noise(p,3.5,6,.7)*.5,.10,.9),Specular_IOR_Level=.2))
rm=np.random.default_rng(77);c_=np.empty(len(ty.data.vertices)*3,'f');ty.data.vertices.foreach_get('co',c_);TW_=np.array(ty.matrix_world);c_=c_.reshape(-1,3);hd_=c_[c_[:,1].argmin()]@TW_[:3,:3].T+TW_[:3,3];c_=c_[rm.integers(0,len(c_),2600)]@TW_[:3,:3].T+TW_[:3,3];_,nn_=wallpt('in',SK[0],SK[1]);tt_=np.array([nn_[1],-nn_[0],0.]);nn_=np.array([*nn_,0.]);o0_=np.array(wallpt('in',SK[0],SK[1],0.)[0]);u_=(c_-o0_)@tt_;v_=c_[:,2];hu_=(hd_-o0_)@tt_
w_=wd.fbm(u_/3.1,v_/2.2,3,91)+.10*(np.abs(u_-np.median(u_))<6);k=np.nonzero((w_>.05)&(np.abs(u_-hu_)>5.2))[0];B=A.Build();P9=[]
for i in k:
    if len(P9)>135: break
    a,b=u_[i]+rm.normal(0,.35),v_[i]+rm.normal(0,.35)-.15;s=.38+.95*rm.random()**2.2
    if any((a-p[0])**2+(b-p[1])**2<(.62*(s+p[2]))**2 for p in P9): continue
    P9.append((a,b,s));b_=A.Build();D4_.boulder(b_,0,0,0,s,rm,0,rm.uniform(.34,.52),26,16);M=np.eye(4);M[:3,0]=tt_;M[:3,1]=(0,0,1);M[:3,2]=nn_;M[:3,3]=o0_+tt_*a+np.array([0,0,b])-nn_*(1.80+rm.uniform(-.06,.10));M[2,3]=b;B.merge(b_,M)
B.out('us_tylo_matrix',[matrix_mat()],cC);log('matrix lumps on the skeleton',len(P9))
fs={k:A.linkcol(PR+k+'.blend',[k])[k].objects[0] for k in('ammo_a','ammo_b','ammo_d','trilo_a','star','xiphskull')}
M_am=None;rr=random.Random(5)
for i in range(70):
    k=rr.choice(['ammo_a','ammo_b','ammo_b','ammo_d','trilo_a','trilo_a']);r=rr.gauss(700,34);z=rr.choice([rr.uniform(-15,-1.5),rr.uniform(-30,-1.5),rr.uniform(-110,-74)]) if k!='trilo_a' else rr.uniform(-122,-105) if rr.random()<.4 else rr.uniform(-26,-2)
    if abs(r-SK[0])<21 and abs(z-SK[1])<7.5: z-=14
    M0=Matrix.Rotation(rr.uniform(-.3,.3),4,'Z')@(Matrix.Rotation(math.radians(-90),4,'X') if k in('ammo_a','trilo_a') else Matrix());embed(f'us_fos_{i:02d}',fs[k],'in',r,z,rr.choice([.7,.9,1.2,1.6,2.4,3.4]) if k!='trilo_a' else rr.uniform(.6,1.8),yaw=rr.uniform(0,6.28),out=-.55,M0=M0)
log('fossils')
# ---------------- plants, rocks
D=A.linkcol('shared/desert_plants.blend',['juniper_a','juniper_b','juniper_c']+[f'desert_clump_{c}' for c in 'abde']+['shrub_sage_a','shrub_brush_a','shrub_green_a','grass_dry_a'])
JUN=A.group('us_src_jun',[D[k] for k in('juniper_a','juniper_b','juniper_c')]);CLU=A.group('us_src_clump',[D[f'desert_clump_{c}'] for c in 'abde'])
CLp=d['cl'].reshape(ni,nj)
gy,gx=np.gradient(Z[::2,::2],1.,1.);SLP=np.repeat(np.repeat(np.hypot(gx,gy),2,0),2,1)[:Z.shape[0],:Z.shape[1]]
hw=lambda y:np.minimum(np.tan(HALF)*y,np.sqrt(np.maximum(1200**2-y**2,0)));CAM=np.array([k['pos'] for k in json.load(open(CA+'cam.json'))])
def pts(n,zlo,zhi,slope,seed,edge=2.5,clear=None,dens=None,ylo=70):
    r=np.random.default_rng(seed);y=np.sqrt(r.uniform(ylo**2,1195**2,n));x=r.uniform(-1,1,n)*(np.tan(HALF)*y);k=(np.hypot(x,y)<1194)&(np.abs(x)<np.tan(HALF)*y-edge);x,y=x[k],y[k];z=gz(x,y);s=samp(SLP,x,y);k=(z>zlo)&(z<zhi)&(s<slope)
    for cx,cy,cr in(clear or []): k&=np.hypot(x-cx,y-cy)>cr
    if dens is not None: k&=r.random(len(x))<dens(x,y)
    return x[k],y[k],z[k],r
AV=[(TW[0]+3,TW[1]+4,17),(LG[0],LG[1],24),(-197,692,8)]+[(a_,b_,c_*.95) for a_,b_,c_ in PL.GLADES.values()]+[(p_[0]+(q_[0]-p_[0])*t_,p_[1]+(q_[1]-p_[1])*t_,4.6) for L_d in PL.DIRT for p_,q_ in zip(L_d[:-1],L_d[1:]) for t_ in(0,.25,.5,.75)]
near=lambda x,y,f=1.:np.clip(1.25-np.min(np.hypot(x[:,None]-CAM[None,::3,0],y[:,None]-CAM[None,::3,1]),1)/260,.13,1)*f
patch=lambda x,y,k:np.clip((wd.fbm(x/42,y/42,4,k)+.18)*2.2,0.05,1)
x,y,z,r=pts(26000,-9,14,.45,1,3.5,AV,lambda x,y:.42*patch(x,y,3));sj=r.uniform(.5,1.05,len(x));z=ground(x,y,z,.5);A.scatter('us_junipers',JUN,np.c_[x,y,z-.08],None,np.c_[sj*r.uniform(1.25,1.75,len(x)),sj*r.uniform(1.25,1.75,len(x)),sj*r.uniform(.7,.95,len(x))],None,cM);log('junipers',len(x))
x,y,z,r=pts(9000,-125,-34,.62,2,3.5,None,lambda x,y:.30*patch(x,y,4));z=ground(x,y,z,.4);A.scatter('us_junipers_low',JUN,np.c_[x,y,z-.1],None,r.uniform(.35,.8,len(x)),None,cM);log('low junipers',len(x))
x,y,z,r=pts(60000,-9,14,.4,3,5.5,AV,lambda x,y:near(x,y)*np.clip(patch(x,y,5)+.35,0,1));kc=np.array([not ((np.hypot(CAM[:,0]-a_,CAM[:,1]-b_)<5.5)&(CAM[:,2]-c_<6.)).any() for a_,b_,c_ in zip(x,y,z)]);x,y,z=x[kc],y[kc],z[kc];z,RT_,kc=seat(x,y,2.4,.30);x,y,z,RT_=x[kc],y[kc],z[kc],RT_[kc];A.scatter('us_scrub_rim',CLU,np.c_[x,y,z-.07],RT_,r.uniform(.7,1.15,len(x)),None,cM);log('scrub rim',len(x))
x,y,z,r=pts(60000,-143,-30,.7,4,5.5,None,lambda x,y:near(x,y)*np.clip(patch(x,y,6)+.1,0,1));z,RT_,kc=seat(x,y,2.4,.45);x,y,z,RT_=x[kc],y[kc],z[kc],RT_[kc];A.scatter('us_scrub_low',CLU,np.c_[x,y,z-.08],RT_,r.uniform(.6,1.05,len(x)),None,cM);log('scrub low',len(x))
