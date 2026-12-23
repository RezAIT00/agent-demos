import people as pp,a4move as MV
cam=[tuple(c) for c in CAM];r_=np.random.default_rng(17);az=lambda dx,dy:math.degrees(math.atan2(dx,dy));RZ=lambda dx,dy:math.atan2(-dx,dy)
def top(x,y): return gz(x,y)
# ---- rafts on the river: yellow boats, six paddlers and a guide, helmets and vests
RP_=np.stack([cx,cy],1);sR=S;idx=lambda s:int(np.clip(np.searchsorted(sR,s),1,len(sR)-2));lvlR=lambda s,v0:lvl+float(hgt[idx(s),int(np.argmin(np.abs(v-v0)))])
RF=A.linkcol(PR+'raft.blend',['raft'])['raft'];CR=A.linkcol('shared/vehicles.blend',['car_bronco','car_compact','car_pickup','car_rv','car_sedan','car_van'])
g=A.mat('us_vest');rn=g.attr('rnd');M_vest=g.out(g.bsdf(g.ramp(rn,[(0,(.62,.05,.02)),(.35,(.72,.20,.015)),(.7,(.03,.12,.34))],'CONSTANT'),.7));g=A.mat('us_helm');M_helm=g.out(g.bsdf(g.ramp(g.attr('rnd'),[(0,(.75,.55,.02)),(.3,(.65,.04,.03)),(.55,(.70,.70,.66)),(.8,(.02,.14,.42))],'CONSTANT'),.25,Coat_Weight=.5))
s_mid=s_at(66,722)*0+sg[np.argmin(np.hypot(P[:,0]-62,P[:,1]-718))];RAFTS=[]
for i,(ds,vv,yaw) in enumerate(((-52,2.,.12),(-28,-2.6,-.18),(-6,1.6,.06),(16,-1.8,.2),(38,2.4,-.1),(62,-.6,.3))):
    def pose_(f,ds=ds,vv=vv,yaw=yaw,i=i):      # the raft at any frame: 3.1 m/s down the river, turning and rocking a little
        s_=s_mid+ds+3.1*(f-820)/30;v_=vv+.5*math.sin(s_/11+i)-.5*math.sin((s_mid+ds)/11+i);a=(s_-S[0])/(S[-1]-S[0]);k=min(max(np.interp(s_,S,np.arange(len(S))),1),len(S)-2);j=int(k);u=k-j;g_=lambda q:q[j]*(1-u)+q[j+1]*u;t=np.array([g_(dx),g_(dy)]);n_=np.array([t[1],-t[0]]);c=np.array([g_(cx),g_(cy)])+n_*v_
        jv=int(np.argmin(np.abs(v-v_)));H_=lambda e:lvl+float(np.interp(e,S,hgt[:,jv]));z=(H_(s_-1.2)+H_(s_)+H_(s_+1.2))/3;pit=math.atan2(H_(s_+2)-H_(s_-2),4.)*.6;return Matrix.Translation((*c,z-.16))@Matrix.Rotation(math.atan2(t[1],t[0])+yaw+.16*math.sin(s_/7+i)-.16*math.sin((s_mid+ds)/7+i),4,'Z')@Matrix.Rotation(-pit,4,'Y')@Matrix.Rotation(.05*math.sin(s_/2.3+i),4,'X')
    s_=s_mid+ds;k=idx(s_);t=np.array([dx[k],dy[k]]);n_=np.array([dy[k],-dx[k]]);c=np.array([cx[k],cy[k]])+n_*vv;z=lvlR(s_,vv);p1,p2=lvlR(s_+2,vv),lvlR(s_-2,vv);pit=math.atan2(p1-p2,4.)*.6
    M=pose_(820);mv=MV.mover(f'us_raft_mv{i}',cN,pose_,820,[*range(690,932,4),*range(1510,1596,5)]);RO=[];BP=A.Build();e=bpy.data.objects.new(f'us_raft_{i}',None);e.instance_type='COLLECTION';e.instance_collection=RF;cN.objects.link(e);e.matrix_world=M@Matrix.Diagonal((1.,.66,.40,1))
    RO.append(e);bpy.context.view_layer.update();RAFTS.append((s_,vv));pts_=[];hd=[];B=A.Build();h0=math.degrees(math.pi/2-(math.atan2(t[1],t[0])+yaw))
    for j,(lx,ly) in enumerate(((1.35,.72),(1.35,-.72),(.35,.80),(.35,-.80),(-.65,.80),(-.65,-.80),(-1.75,0))):
        w=np.array(M@Vector((lx,ly,.10)));pts_.append(tuple(map(float,w)));hd.append(h0+r_.normal(0,12));tall=j%2      # the point is the floor under the seat (0.45 m)
        d1=-1 if ly<0 else 1;o=np.array(M@Vector((lx+.42,ly*.72,.98)));e_=np.array(M@Vector((lx+.80,ly+d1*.80,-.05)));BP.cyl(o,e_,.018,.018,6,1);u_=(e_-o)/np.linalg.norm(e_-o);BP.cyl(e_-u_*.05,e_+u_*.38,.10,.085,6,1)
        ha=math.radians(hd[-1]);f_=np.array([math.sin(ha),math.cos(ha)]);s_x=np.array([f_[1],-f_[0]]);q_=np.linspace(0,2*np.pi,17);bc=w[:2]-f_*.155
        ring=lambda h_,k_:np.stack([bc[0]+k_*(.222*np.cos(q_)*s_x[0]+.178*np.sin(q_)*f_[0]),bc[1]+k_*(.222*np.cos(q_)*s_x[1]+.178*np.sin(q_)*f_[1]),w[2]+h_+0*q_],-1)
        B.grid(np.stack([ring(h_,k_) for h_,k_ in((.62,.90),(.64,1.),(.76,1.06),(.785,.99),(.81,1.06),(.93,1.06),(.955,.98),(.98,1.04),(1.10,.96),(1.16,.72),(1.165,.5))]),0,rnd=float(r_.random()))
        hc=np.r_[w[:2]-f_*.112,w[2]+(1.385 if tall else 1.318)];B.grid(np.stack([np.stack([hc[0]+.138*np.sin(a_)*np.cos(q_)+.012*np.sin(a_)*f_[0],hc[1]+.138*np.sin(a_)*np.sin(q_)+.012*np.sin(a_)*f_[1],hc[2]+.140*np.cos(a_)+0*q_],-1) for a_ in np.linspace(0.01,math.pi/2*1.10,8)]),2,flip=True,rnd=float(r_.random()))
    for k_,who in((0,'au_green'),(1,'au_red')): RO+=pp.crowd(pts_[k_::2],hd[k_::2],'us',40+i*2+k_,'sit',lod=1 if i in(0,5) else 0,size=.0,only=[who],coll=cN,camera=cam,name=f'us_rafters{i}{"ab"[k_]}')
    MP_=[M_vest,A.flat('us_paddle',(.55,.42,.05),.5),M_helm];RO.append(B.out(f'us_vests_{i}',MP_,cN));pd=BP.out(f'us_paddles_{i}',MP_,cN);RO.append(pd);Rm=np.array(M@Matrix.Translation((0,0,.95))@Matrix.Rotation(.24,4,'Y')@Matrix.Translation((0,0,-.95))@M.inverted());MV.swing(pd,lambda c_:c_@Rm[:3,:3].T+Rm[:3,3],f'sin(frame*.155+{i*1.3:.2f})');MV.attach(mv,RO,M)
# ---- camp on the sandbar
cp=np.array([37.,722.]);ca,sa=math.cos(math.radians(44)),math.sin(math.radians(44));TN=A.linkcol(PR+'tent_a.blend',['tent_a'])['tent_a'];ax_=lambda a,b:(cp[0]+a*ca-b*sa,cp[1]+a*sa+b*ca)
TG=A.group('us_src_tent',[TN]);tp=[ax_(a,b) for a,b in((-15,1.6),(-10.5,3.),(-6.4,2.6),(4,3.2),(8.6,2.7),(13.5,1.8),(17.,.2))]
tp=[t_ for t_ in tp if g1(*t_)<-144.6];z_=top(*np.array(tp).T);A.scatter('us_tents',TG,np.c_[np.array(tp),z_-.05],r_.uniform(0,6.28,len(tp)),1.15,None,cN)
TN.objects[0]
CH=A.linkcol(PR+'chair.blend',['chair'])['chair'];CG=A.group('us_src_chair',[CH]);tp=np.array([ax_(-1+2.0*math.cos(q),1.+2.*math.sin(q)) for q in np.arange(0,6.2,.78)]);A.scatter('us_chairs',CG,np.c_[tp,top(*tp.T)],[RZ(*(ax_(-1,.4)-t_)) for t_ in tp],1.,None,cN)
tp=np.array([ax_(r_.uniform(-17,17),r_.uniform(-1.5,3.5)) for _ in range(17)]);pp.crowd([(float(a),float(b),float(c)) for (a,b),c in zip(tp,top(*tp.T))],None,'us',3,{'stand':2,'talk':3,'wave':2},coll=cN,camera=cam,name='us_campers')
for i,(a,b) in enumerate(((-13,-6.),(-6,-6.6),(5,-6.4))):      # beached rafts lie along the slope of the bar
    x_,y_=ax_(a,b);sm=lambda dx_,dy_:float(np.mean([g1(x_+dx_+u,y_+dy_+v_) for u in(-.6,0,.6) for v_ in(-.6,0,.6)]));n_=Vector((sm(-1.2,0)-sm(1.2,0),sm(0,-1.2)-sm(0,1.2),2.4)).normalized();e=bpy.data.objects.new(f'us_raft_beach{i}',None);e.instance_type='COLLECTION';e.instance_collection=RF;cN.objects.link(e)
    e.matrix_world=Matrix.Translation((x_,y_,sm(0,0)-.22))@Vector((0,0,1)).rotation_difference(n_).to_matrix().to_4x4()@Matrix.Rotation(math.radians(44)+1.3+i*.2,4,'Z')@Matrix.Diagonal((1.,.66,.40,1))
# ---- road, car park, rim path: strips laid on the plateau
def strip(name,pts_,w,mat,dz=.05,nseg=2):
    P_=np.asarray(pts_,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(P_,axis=0).T))];q=np.arange(0,t[-1],1.2);from_=np.stack([np.interp(q,t,P_[:,i]) for i in(0,1)],1)
    ker=np.hanning(17);ker/=ker.sum();from_=np.stack([np.convolve(np.pad(from_[:,i],8,mode='edge'),ker,'valid') for i in(0,1)],1);T_=np.gradient(from_,axis=0);T_/=np.linalg.norm(T_,axis=1,keepdims=True);N_=np.stack([T_[:,1],-T_[:,0]],1);v_=np.linspace(-w/2,w/2,nseg*4+1);X_=from_[:,None]+N_[:,None]*v_[None,:,None];z=top(X_[...,0].ravel(),X_[...,1].ravel()).reshape(X_.shape[:2]);z=np.maximum(z,z.mean(1,keepdims=True)-.05)+dz-.25*(np.abs(v_)>w/2-.01)
    return A.mesh(name,np.concatenate([X_,z[...,None]],-1).reshape(-1,3),quads=wd._quads(len(q),len(v_),False),uv=np.stack([np.repeat(q[:,None],len(v_),1),np.repeat(v_[None],len(q),0)],-1).reshape(-1,2),mats=[mat],coll=cM),from_,T_
g=A.mat('us_asphalt');uv=g.uv();p_=g.obj();n=g.noise(p_,.8,7,.65);c=g.mix((.075,.070,.066),(.12,.11,.10),n.ss(.35,.65));ln=((uv.y.abs()-.09).abs().lt(.045));c=g.mix(c,(.55,.36,.04),ln*g.noise(p_,3.,4).gt(.4)*.85);c=g.mix(c,(.33,.225,.14),(uv.y.abs()+(n-.5)*1.5).ss(2.7,3.5));M_as=g.out(g.bsdf(c,.85,g.bump(g.noise(p_,40.,3),.006,.6)))
road,rc,rt=strip('us_road',[(-248,606),(-238,640),(-250,668),(-268,690),(-283,712),(-292,745),(-305,790),(-318,850),(-335,930)],7.0,M_as);lot,_,_=strip('us_lot',[(-279,700),(-262,741),(-246,752)],15.,M_as,.04,3)
VS=A.group('us_src_cars',[CR[k] for k in sorted(CR)]);nm=sorted(CR);P_=[];Rr=[];I_=[]
for i in range(6,len(rc)-4,11):
    if r_.random()<.55: sd=1 if r_.random()<.5 else -1;c=rc[i]+np.array([rt[i,1],-rt[i,0]])*sd*1.75;P_.append((*c,g1(*c)+.10));Rr.append(RZ(*(rt[i]*sd)));I_.append(r_.integers(0,len(nm)))
q=np.array([(-279,700),(-262,741)],float);tv=(q[1]-q[0])/np.linalg.norm(q[1]-q[0]);nv=np.array([tv[1],-tv[0]])
for sd in(-1,1):
    for j in range(13):
        if r_.random()<.8: c=q[0]+tv*(3+j*3.0)+nv*sd*4.6;k='car_rv' if (sd==1 and j in(4,10)) else nm[r_.choice([0,1,2,4,5])];P_.append((*c,g1(*c)+.10));Rr.append(RZ(*(nv*sd*(1 if r_.random()<.7 else -1))));I_.append(nm.index(k))
A.scatter('us_cars',VS,np.array(P_),np.array(Rr),1.,np.array(I_),cN);log('cars',len(P_))
# ---- viewpoint on the west lip: railing, telescopes, tourists
def rimline(y0,y1,side,back):          # follow the rim edge: first x (going towards the canyon) where the ground falls 1.5 m
    o=[]
    for y in np.arange(y0,y1,1.): xs=np.arange(-330,0,.5) if side<0 else np.arange(330,0,-.5);z=gz(xs,0*xs+y);k=np.argmax((z<np.median(z[(np.abs(xs)>200)&(z>-3)])-2.6)&(np.abs(xs)<285));o.append((xs[k]+(-back if side<0 else back),y))
    o=np.array(o);kr=np.hanning(9);kr/=kr.sum();return np.stack([np.convolve(np.pad(o[:,i],4,mode='edge'),kr,'valid') for i in(0,1)],1)
def railing(L,name):
    B=A.Build();t=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))];q=np.arange(0,t[-1],2.);Q=np.stack([np.interp(q,t,L[:,i]) for i in(0,1)],1);z=gz(*Q.T);W3=np.c_[Q,z]
    for a in W3: B.cyl(a-[0,0,.3],a+[0,0,1.12],.035,.035,8,0)
    for h_ in(.35,.72,1.1): B.tube(W3+[0,0,h_],.024,6,0)
    for a in W3[3::7]: B.cyl(a+[-.7,0,0],a+[-.7,0,1.25],.07,.06,8,1);B.cyl(a+[-.95,0,1.36],a+[-.42,0,1.46],.10,.13,12,1);B.box(a+[-.7,0,1.36],(.25,.34,.30),1,bev=.05)
    B.out(name,[M_steel,M_iron],cN);return W3
RL_=rimline(668,712,-1,2.2);W3=railing(RL_,'us_rail_w');log('rail',W3[0].round(1),W3[-1].round(1))
n=54;k=r_.integers(0,len(W3),n);b=r_.gamma(1.6,.9,n)+.55;y=W3[k,1]+r_.normal(0,.6,n);x=np.interp(y,W3[:,1],W3[:,0])-b;pp.crowd([tuple(map(float,q)) for q in np.c_[x,y,gz(x,y)]],[90+r_.normal(0,35) if b_<1.6 else r_.uniform(0,360) for b_ in b],'us',7,{'stand':3,'photo':3,'talk':2,'wave':1},coll=cN,camera=cam,name='us_tourists')
RE=rimline(706,752,1,2.0);WE=railing(RE,'us_rail_e');n=34;k=r_.integers(0,len(WE),n);b=r_.gamma(1.6,.9,n)+.55;y=WE[k,1]+r_.normal(0,.6,n);x=np.interp(y,WE[:,1],WE[:,0])+b;pp.crowd([tuple(map(float,q)) for q in np.c_[x,y,gz(x,y)]],[270+r_.normal(0,35) for b_ in b],'us',8,{'stand':3,'photo':3,'talk':2,'wave':1},coll=cN,camera=cam,name='us_tourists_e')
n=30;x=LG[0]+r_.uniform(-18,18,n);y=LG[1]-14+r_.uniform(-5,3,n)+(x-LG[0])*.36;pp.crowd([tuple(map(float,q)) for q in np.c_[x,y,gz(x,y)]],None,'us',9,{'stand':3,'talk':3,'walk':0.0001},coll=cN,camera=cam,name='us_lodgefolk')
# ---- condors and ravens
BI=A.linkcol('shared/birds.blend',['FLOCK_CONDORS','FLOCK_CROWS'])
for i,(k,loc,rz,sc_) in enumerate((('FLOCK_CONDORS',(120,770,-75),0,.8),('FLOCK_CONDORS',(-40,640,-70),2.,.7),('FLOCK_CROWS',(160,806,-18),0,.7),('FLOCK_CROWS',(-190,650,2),1.,.8))): e=bpy.data.objects.new(f'us_birds_{i}',None);e.instance_type='COLLECTION';e.instance_collection=BI[k];cM.objects.link(e);e.location=loc;e.rotation_euler[2]=rz;e.scale=(sc_,)*3
# ---- boulders: talus, river banks
BD=[]
for f in('namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_05','boulder_01'):
    fp=ROOT+f'/countries/us/downloads/polyhaven/models/{f}/{f}.blend'
    if os.path.exists(fp): BD.append(f)
log('boulders',BD)
