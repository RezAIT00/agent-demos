# ---- practical lights, driven by us_NIGHT["night"] (0 day, 1 deep twilight)
WARM=(1.,.50,.17);NL=cM
M_bulb=NIT.emit('us_bulb','us',(1.,.56,.22),70.,day=.012);M_lant=NIT.emit('us_lantern','us',(1.,.44,.12),55.,day=.02);M_post=M_iron
def ball(r,mat,name,k=8):
    B=A.Build();th=np.linspace(0,np.pi,k//2+2);q=np.linspace(0,2*np.pi,k+1);B.grid(np.stack([np.stack([r*np.sin(a)*np.cos(q),r*np.sin(a)*np.sin(q),r*np.cos(a)+0*q],-1) for a in th]),0,flip=True);return B.out(name,[mat],None)
# lamp posts: globe on a pole, 3.6 m
B=A.Build();B.cyl((0,0,-.3),(0,0,3.4),.055,.04,8,1);B.cyl((0,0,3.36),(0,0,3.44),.12,.12,10,1);th=np.linspace(.15,np.pi-.15,7);q=np.linspace(0,2*np.pi,13);B.grid(np.stack([np.stack([.19*np.sin(a)*np.cos(q),.19*np.sin(a)*np.sin(q),3.62+.19*np.cos(a)+0*q],-1) for a in th]),0,flip=True)
LP=A.group('us_src_lamp',[B.out('us_lamp',[M_bulb,M_post],None)])
p_=[]
for L_,s_,o_ in((W3,9,-2.6),(WE,9,2.4)):
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(L_[:,:2],axis=0).T))]
    for a in np.arange(4,t[-1],s_): p_.append((np.interp(a,t,L_[:,0])+o_,np.interp(a,t,L_[:,1])))
for i in range(8,len(rc)-4,20): p_.append(tuple(rc[i]+np.array([rt[i,1],-rt[i,0]])*4.6*(1 if (i//20)%2 else -1)))
for sd in(-1,1):
    for j in range(5): p_.append(tuple(q_ for q_ in (np.array([(-279,700),(-262,741)],float)[0]+tv*(2+j*9.5)+nv*sd*8.6)))
p_=np.array(p_);ed_=np.hypot(*p_.T)*np.sin(np.clip(HALF-np.abs(np.arctan2(*p_.T)),0,1));p_=p_[ed_>3.];A.scatter('us_lamps',LP,np.c_[p_,gz(*p_.T)],0*p_[:,0],1.,None,NL)
# lanterns down the trail and round the camp: a chain of lights into the gorge
B=A.Build();B.cyl((0,0,-.1),(0,0,.12),.05,.05,8,1);B.cyl((0,0,.12),(0,0,.34),.075,.075,10,0);B.cyl((0,0,.34),(0,0,.40),.09,.03,8,1);LN=A.group('us_src_lantern',[B.out('us_lantern_o',[M_lant,M_post],None)])
k=np.arange(20,len(sq)-10,int(9/.45));P_=np.c_[C3[k,:2]+N_[k]*np.where(np.arange(len(k))%2,.95,-.95)[:,None],C3[k,2]+.02];A.scatter('us_trail_lanterns',LN,P_,None,1.35,None,NL)
c_=np.array([ax_(-1,1.)]);tq=np.array([ax_(a,b) for a,b in((-13,.2),(-8.6,.9),(-4.6,.6),(5.2,1.1),(9.8,.9),(14.6,.4))]);A.scatter('us_camp_lanterns',LN,np.c_[tq,top(*tq.T)],None,1.2,None,NL)
# camp fire: logs, embers, tongues of flame
fx,fy=ax_(-1,1.);fz=float(top(np.array([fx]),np.array([fy]))[0]);B=A.Build()
for i in range(7): a=i*.9;B.cyl((.42*math.cos(a),.42*math.sin(a),.02),(-.10*math.cos(a),-.10*math.sin(a),.26),.055,.045,7,0)
for i in range(11): a=i*.571;r_o=.62;B.box((r_o*math.cos(a),r_o*math.sin(a),.06),(.22,.17,.17),1,rz=a,bev=.05)
for i in range(9):
    a,r0=i*2.4,.05+.022*i;h=.95-.07*i;v_=np.linspace(0,1,9);q=np.linspace(0,2*np.pi,8);rr_=(.13-.006*i)*np.sin(np.pi*np.clip(v_*.92+.08,0,1))**.8*(1-v_*.75);B.grid(np.stack([np.stack([r0*math.cos(a)+.07*np.sin(v_[j]*4+i)*v_[j]+rr_[j]*np.cos(q),r0*math.sin(a)+.07*np.cos(v_[j]*3+i)*v_[j]+rr_[j]*np.sin(q),.10+v_[j]*h+0*q],-1) for j in range(9)]),2)
def FLK(g):
    nd=g.n('ShaderNodeValue');d=nd.outputs[0].driver_add('default_value').driver;d.type='SCRIPTED';d.expression='1+.22*sin(frame*.71)+.16*sin(frame*1.83+1)+.10*sin(frame*3.1+2)';return A.S(g,nd.outputs[0])
MV.swing(fo_:=B.out('us_campfire',[M_log,M_st,None],cN),lambda c:c+np.c_[.16*np.clip(c[:,2]-.25,0,1)**1.2*np.sin(c[:,2]*7+c[:,0]*9),.16*np.clip(c[:,2]-.25,0,1)**1.2*np.cos(c[:,2]*6+c[:,1]*9),.22*np.clip(c[:,2]-.3,0,1)],'.6*sin(frame*.83)+.4*sin(frame*2.17+1)')
g=A.mat('us_flame');hz=g.map(g.obj().z,.1,.9);M_fl=g.out(g.shader('Emission',Color=g.ramp(hz,[(0,(1.,.62,.20)),(.45,(1.,.32,.05)),(1,(.75,.10,.01))]),Strength=(NIT.val(g,'us')*34.+7.)*FLK(g)))
fo=fo_;fo.data.materials[2]=M_fl;fo.location=(fx,fy,fz);NIT.lamp('us_fire_l','us',(fx,fy,fz+.75),(1.,.40,.12),900.,.35,NL,day=.12)
# windows glow through the glass; a few real lamps light the walls
x,y=243.,722.;zt=g1(x,y);NIT.lamp('us_tower_l0','us',(x-9.5,y-3,zt+.6),WARM,5200.,.3,NL,spot=((x,y,zt+15),math.radians(58)));NIT.lamp('us_tower_l1','us',(x-1,y+10.,zt+.6),WARM,4200.,.3,NL,spot=((x,y,zt+14),math.radians(58)))
ca_,sa_=math.cos(math.radians(20)),math.sin(math.radians(20));zl=g1(*LG)
for i,(a,b) in enumerate(((-11,-9.8),(0,-9.8),(11,-9.8),(0,9.5))): NIT.lamp(f'us_lodge_l{i}','us',(LG[0]+a*ca_-b*sa_,LG[1]+a*sa_+b*ca_,zl+3.0),WARM,700.,.25,NL)
log('night lamps',len(p_),'lanterns',len(P_))

# ---- a condor glides past the climb-out; the warm light of the fire breathes
import a4move as MV
BC=A.linkcol('shared/birds.blend',['pose_condor'])['pose_condor'];co_=max(BC.objects,key=lambda o:o.dimensions.x);cj_=json.load(open(CA+'cam.json'));k_=next(k for k in cj_ if k['f']>=874);p0=np.array(k_['pos'],float);l0=np.array(k_['look'],float)-p0;l0/=np.linalg.norm(l0);r0=np.cross(l0,[0,0,1]);r0/=np.linalg.norm(r0);pc=p0+l0*17+r0*6.+np.array([0,0,1.2]);vd=-r0*.75+l0*.5;vd[2]=.05;vd/=np.linalg.norm(vd)
cp_=lambda f:Matrix.Translation(tuple(pc+vd*10.5*(f-874)/30+np.array([0,0,.35*math.sin(f*.05)])))@Matrix.Rotation(math.atan2(-vd[0],vd[1]),4,'Z')@Matrix.Rotation(.10+.06*math.sin(f*.045),4,'Y')
mc=MV.mover('us_condor_mv',cN,cp_,874,range(690,932,6));e=bpy.data.objects.new('us_condor',co_.data);cN.objects.link(e);e.parent=mc;e.scale=(2.9/max(co_.dimensions.x,.1),)*3;log('condor at',pc.round(1))
l_=bpy.data.objects.get('us_fire_l')
