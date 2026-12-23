# ---- practical lights, driven by in_NIGHT["night"]: festoon bulbs over the bazaar, stall lamps, oil lamps on pool, stepwell and Taj plinth, floodlit marble
M_bulb=NIT.emit('in_bulb','in',(1.,.60,.26),75.,day=.012);M_diya=NIT.emit('in_diya','in',(1.,.42,.10),95.,day=.05,vary=.35);M_clay=A.flat('in_clay',(.30,.13,.065),.9)
def bulb_src(r,name,col,drop=0.):
    B=A.Build();q=np.linspace(0,2*np.pi,9);B.grid(np.stack([np.stack([r*np.sin(a)*np.cos(q),r*np.sin(a)*np.sin(q),-drop+r*np.cos(a)+0*q],-1) for a in np.linspace(.05,np.pi,6)]),0,flip=True)
    if drop: B.cyl((0,0,-drop+r),(0,0,.0),.006,.006,4,1);B.cyl((0,0,-drop+r*.9),(0,0,-drop+r*2.2),r*2.1,r*.5,12,1)
    return A.group(col,[B.out(name,[M_bulb,M_met],None)])
BB=bulb_src(.050,'in_bulb_o','in_src_bulb');SL=bulb_src(.075,'in_stall_o','in_src_stall',.42)
P_=[];B=A.Build()
for t in np.arange(11.5,Y.SLEN-30,7.):
    a=np.r_[Y.C0+Y.SB*t-Y.SN*5.3,5.15];b=np.r_[Y.C0+Y.SB*(t+r_.uniform(-1.5,1.5))+Y.SN*5.3,5.15];u=np.linspace(0,1,17)[:,None];q=a+(b-a)*u;q[:,2]-=.75*4*(u*(1-u))[:,0];B.tube(q,.008,4,0);P_.append(q[1:-1]-[0,0,.055])
B.out('in_festoon_wire',[M_met],cN);P_=np.concatenate(P_);A.scatter('in_festoon',BB,P_,0*P_[:,0],1.,None,cM);nb=len(P_)
P_=[(*(Y.C0+Y.SB*t+Y.SN*sg*4.75),3.35) for sg in(-1,1) for t in np.arange(6.5,Y.SLEN-32,3.1)];A.scatter('in_stall_lamps',SL,np.array(P_),np.zeros(len(P_)),1.,None,cM)
# one bulb by a door or on a roof for the houses behind the street
n=len(TOWN);an=r_.uniform(0,6.28,n);P_=np.c_[TOWN[:,0]+4.9*np.cos(an),TOWN[:,1]+4.9*np.sin(an),TOWN[:,2]+r_.choice([2.7,5.9],n)];A.scatter('in_town_bulbs',BB,P_,0*an,2.4,None,cM)
# oil lamps
B=A.Build();K.lathe(B,None,[(0,.0),(.05,.005),(.075,.035),(.062,.038),(.02,.02)],10,0);q=np.linspace(0,2*np.pi,8);B.grid(np.stack([np.stack([.022*np.sin(np.pi*s_**.7)*np.cos(q),.022*np.sin(np.pi*s_**.7)*np.sin(q),.035+.085*s_+0*q],-1) for s_ in np.linspace(.03,1,7)]),1);DY=A.group('in_src_diya',[B.out('in_diya_o',[M_clay,M_diya],None)])
P_=[]
for sg in(-1,1):
    P_+=[PF(x,sg*(PW+.32),Y.GZ+.15) for x in np.arange(L0+.6,L1,1.15) if abs(x-TK)>9.6]+[PF(x,sg*(PW+4.7),Y.GZ+.15) for x in np.arange(TK-9.,TK+9.1,1.15)]
nl_=0
for k in range(NL-1):
    off=Y.WW-(k+1)*SBK+.18;dp=Y.WD-(k+1)*SBK+.18;z=Y.RIM-(k+1)*LH
    for sg in(-1,1): P_+=[(*(Y.E0+Y.m*i_+Y.e*sg*off),z) for i_ in np.arange(1.2,dp-.5,1.7) if r_.random()<.7]
    P_+=[(*(Y.E0+Y.m*dp+Y.e*l_),z) for l_ in np.arange(-off+.6,off-.5,1.7) if r_.random()<.7]
for q in np.arange(-46.5,46.6,2.35):
    for e_ in(-46.9,46.9): P_+=[PF(SG+q,e_,Y.TZ+5.75),PF(SG+e_,q,Y.TZ+5.75)]
P_=np.array([tuple(map(float,p)) for p in P_]);A.scatter('in_diyas',DY,P_,None,1.7,None,cM)
# lamps set afloat on the Yamuna, thick near the terrace
n=700;i=np.clip(r_.normal(330,90,n),60,640).astype(int);o=r_.uniform(-30,30,n);d_=np.gradient(Y.RP,axis=0);d_/=np.linalg.norm(d_,axis=1,keepdims=True);x,y=Y.RP[i,0]+d_[i,1]*o,Y.RP[i,1]-d_[i,0]*o;ok=(np.hypot(x,y)<1194)&(Y.edge(x,y)>4)&(Y.rdist(x,y)<31);import a4traffic as TR;RL_=np.c_[Y.RP[60:680],np.full(len(Y.RP[60:680]),lv+.03)];LB=float(np.linalg.norm(np.diff(RL_,axis=0),axis=1).sum());TR.run('in_diyas_river',cM,[DY.objects[0]],RL_,np.sort(np.clip(r_.normal(LB*.45,LB*.16,n),5,LB-5)),r_.uniform(.28,.5,n),r_.uniform(-28,28,n),np.zeros(n,int),np.full(n,2.2),fade=3.)
# real lamps: few, large
W_=(1.,.66,.36);fl=lambda nm,p,to,w,an_: NIT.lamp(nm,'in',p,W_,w,.6,cM,spot=(to,math.radians(an_)))
for j,(a,b) in enumerate(((-78,-52),(-78,52),(74,-58),(74,58))): fl(f'in_taj_l{j}',PF(SG+a,b,Y.TZ+1.2),PF(SG,0,Y.TZ+34),95000.,62)
for j,b in enumerate((-17,17)): fl(f'in_gate_l{j}',PF(-34,b,Y.GZ+1.),PF(0,0,Y.GZ+16),22000.,70)
for j,t in enumerate(np.linspace(12,Y.SLEN-34,5)): NIT.lamp(f'in_street_l{j}','in',(*(Y.C0+Y.SB*t),4.0),(1.,.58,.25),420.,.25,cM)
for j,(l_,z) in enumerate(((-9,-7.),(9,-7.),(0,-17.))): NIT.lamp(f'in_well_l{j}','in',(*(Y.E0+Y.m*13+Y.e*l_),z),(1.,.48,.16),2600.,.5,cC)
log('night: bulbs',nb,'diyas',len(P_))
