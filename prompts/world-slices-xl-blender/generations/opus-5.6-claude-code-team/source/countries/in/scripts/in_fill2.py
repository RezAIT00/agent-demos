"""the filled plain, part 2: hill fort, station and train, highway stops, kilns, cricket, fair, wedding, banyan, ghats, dyers, tombs, herds, people, birds. After in_fill1.py"""
M_buff=bpy.data.materials['inf_fortstone'];FK=[M_buff,SAN[1],SAN[2],SAN[3],SAN[4],M_gold,MAR[6],MAR[7],SAN[8],SAN[9],SAN[10],M_buff,M_win,SAN[13]]+MI      # kit slots 0..13, then every slot of part 1 + 14
O=14
def outf(B,n,c,at,rz=0.): o=B.out(n,FK,c);o.location=at;o.rotation_euler[2]=rz;return o
def chh(B,x,y,z,r,h=2.4,n=8,dm=6,col=8,M=None):
    """light domed kiosk"""
    M=np.eye(4) if M is None else M;D4.lathe(B,[(0,z),(r*1.12,z),(r*1.12,z+.22),(0,z+.22)],col,n,M=M,c=(x,y),smooth=False)
    for i in range(n): a=(i+.5)*2*pi/n;B.cyl((x+r*.92*math.cos(a),y+r*.92*math.sin(a),z+.2),(x+r*.92*math.cos(a),y+r*.92*math.sin(a),z+h),.055*r+.05,None,5,col,False,M=M)
    D4.lathe(B,[(r*.95,z+h-.35),(r*1.02,z+h),(r*1.45,z+h-.12),(r*1.45,z+h),(r*1.02,z+h+.22),(r*.95,z+h+.4)],col,n,M=M,c=(x,y),smooth=False);D4.lathe(B,[(r*.93,z+h+.35),(r*1.0,z+h+.35+r*.28),(r*.93,z+h+.35+r*.62),(r*.70,z+h+.35+r*.93),(r*.36,z+h+.35+r*1.14),(r*.08,z+h+.35+r*1.26),(0,z+h+.35+r*1.27)],dm,14,M=M,c=(x,y));D4.lathe(B,[(0,z+h+.3+r*1.25),(r*.09,z+h+.35+r*1.36),(r*.03,z+h+.35+r*1.46),(r*.07,z+h+.35+r*1.54),(0,z+h+.35+r*1.8)],5,6,M=M,c=(x,y))
def arcade(B,M,W,H,n,mat=0,frac=.62,dark=12,shelf=True):
    """wall of n pointed bays with dark behind"""
    w=W/n;B.add([(-W/2,-.35,0),(W/2,-.35,0),(W/2,-.35,H),(-W/2,-.35,H)],quads=[(3,2,1,0)],mat=dark,M=M,rnd=rf.random())
    for i in range(n): K.panel(B,M@K.T(-W/2+(i+.5)*w,0,0),w,H,w*frac,H*.42,H*.76,mat,None,n=6)
    if shelf: B.box((0,.28,H*.92),(W+.5,.7,.12),8,M=M)
def block(B,M,w,l,h,fl,n,mat=0,merl=True,ch=1.3,dm=6):
    """palace block: arcaded storeys, parapet, corner kiosks"""
    B.box((0,0,h/2),(w-.8,l-.8,h-.05),mat,M=M);B.box((0,0,h),(w+.1,l+.1,.25),8,M=M)
    for q in range(4):
        W_,off=(w,l/2) if q%2==0 else (l,w/2);k=max(2,round(W_/n))
        for f in range(fl): arcade(B,M@K.T(rz=q*pi/2)@K.T(0,off,f*h/fl),W_,h/fl,k,mat)
        if merl: K.merlons(B,M@K.T(rz=q*pi/2)@K.T(0,off-.15,0),-W_/2,W_/2,0,h+.1,.9,.8)
    if ch:
        for a in(-1,1):
            for b in(-1,1): chh(B,a*(w/2-ch),b*(l/2-ch),h+.1,ch,2.1,8,dm,8,M)
# ---------------- hill fort: ring wall, bastions, gate, palace, town inside
fx,fy=PL.FORT;B=A.Build();n=18;an=np.arange(n)*2*pi/n+math.radians(8);R_=39.+2.*wd.fbm(np.cos(an)*2,np.sin(an)*2,3,5);WPT=np.c_[R_*np.sin(an),R_*np.cos(an)];GA=math.radians(333)
for i in range(n):
    a,b=WPT[i],WPT[(i+1)%n];m_=(a+b)/2;L_=np.hypot(*(b-a));rz=math.atan2(b[1]-a[1],b[0]-a[0])+pi;gate=abs((math.atan2(*m_)-GA+pi)%(2*pi)-pi)<.18
    M=K.T(m_[0],m_[1],0,rz);z0=min(G1(fx+m_[0]*1.05,fy+m_[1]*1.05),PL.FZ)-3.
    B.box((0,0,(z0+PL.FZ+6.4)/2),(L_+.6,2.4,PL.FZ+6.4-z0),0,M=M);sg=1. if (M@np.array([0,1,0,1.]))[:2]@m_>m_@m_ else -1.;K.merlons(B,M@K.T(rz=0 if sg>0 else pi)@K.T(0,.95,0),-L_/2,L_/2,0,PL.FZ+6.3,1.15,1.5,.45,0);B.box((0,sg*1.28,PL.FZ+5.),(L_,.25,.35),8,M=M)
    if gate: continue
    z0=min(G1(fx+a[0]*1.08,fy+a[1]*1.08),PL.FZ)-4.;h=PL.FZ+(9.5 if i%3==0 else 7.6);D4.lathe(B,[(5.2,z0),(4.1,PL.FZ+2.),(3.9,h-1.),(4.25,h-.7),(4.25,h),(0,h)],0,18,c=tuple(a))
    for j in range(13): t=j*2*pi/13;B.box((a[0]+4.05*math.cos(t),a[1]+4.05*math.sin(t),h+.65),(.35,1.15,1.3),0,rz=t)
    if i%3==0: chh(B,a[0],a[1],h+.1,2.1,2.8)
gx,gy=40.*math.sin(GA),40.*math.cos(GA);M=K.T(gx,gy,PL.FZ-.5,-GA);block(B,M@K.T(0,-2.5,0),17,8,12.5,2,3.4,0,True,1.6);K.panel(B,M@K.T(0,1.75,0),9.4,11.6,5.2,5.4,8.6,0,1);D4.leaves(B,[(0,0,-99)],1,.01,O+NEE,rf);B.box((0,1.5,3.8),(5.4,.2,7.6),12,M=M)
for s in(-1,1): D4.lathe(B,[(4.,-10.),(3.4,0),(3.1,14),(3.5,14.4),(3.5,15.2),(0,15.2)],0,18,M=M,c=(s*8.6,1.2));chh(B,s*8.6,1.2,15.2,2.2,2.8,M=M)
P0=K.T(-2,-6,PL.FZ-.3,math.radians(12));block(B,P0,36,24,8.4,2,3.2);block(B,P0@K.T(-3,-3,8.4),24,15,7.,2,2.8);block(B,P0@K.T(-5,-4,15.4),13,10,5.6,1,2.5);chh(B,-5,-4,21.,3.7,3.2,12,6,8,P0)
block(B,P0@K.T(21.5,4,0),9,20,6.2,1,2.8,8);block(B,P0@K.T(-20.5,2,0),8,14,11.,2,2.8,0,True,1.5);[chh(B,x,10.6,8.5,1.5,2.1,8,6,8,P0) for x in(-6,0,6)]
for s in(-1,1): B.box((s*9.,12.6,4.5),(3.6,1.8,4.2),8,M=P0);chh(B,s*9.,12.7,6.6,1.6,1.7,8,6,8,P0)      # overhanging balconies
B.box((3,21,PL.FZ+.05),(12,8,.35),8);B.box((3,21,PL.FZ+.24),(10.6,6.6,.05),O+WAT)
outf(B,'in_fort',cM,(fx,fy,0));k=0
for i in range(200):
    if k>=17: break
    a=rf.uniform(0,6.28);r=rf.uniform(23,33);x,y=fx+r*math.sin(a),fy+r*math.cos(a);q=(np.linalg.inv(P0)@np.array([x-fx,y-fy,0,1]))[:2]
    if abs(q[0])<29 and abs(q[1])<17 or math.hypot(x-fx-3,y-fy-21)<10 or abs((a-GA+pi)%(2*pi)-pi)<.3 or any(math.hypot(x-c,y-d)<8.2 for c,d in locals().get('FH',[])): continue
    FH=locals().get('FH',[])+[(x,y)];place(HU[[4,5,4,3][k%4]],x,y,-a+pi,.95,z=PL.FZ);k+=1
place(TEM[0],fx+21,fy-22,.6,1.,z=PL.FZ,name='in_fort_temple')
for i in range(12): a=rf.uniform(0,6.28);r=rf.uniform(20,33);place(TRE[i%5],fx+r*math.cos(a),fy+r*math.sin(a),a,.6,z=PL.FZ)
D_=[(fx+r*math.sin(a),fy+r*math.cos(a)) for a,r in((.2,24),(.9,25),(2.4,25),(3.6,27))];log('fort',k,A.tris())
# ---------------- tombs and tank at the tip
cx0,cy0=PL.CHHAT;B=A.Build()
for x,y,r,h in((-17,16,3.6,4.6),(0,21,4.6,5.6),(17,16,3.6,4.6),(-15,-10,2.8,3.8),(14,-11,2.8,3.8)): z=G1(cx0+x,cy0+y);B.box((x,y,z+.3),(r*3.,r*3.,2.2),0);[B.box((x,y+r*1.5+.3+.3*i,z+1.1-.3*i),(r*.9,.35,.3),8) for i in range(4)];chh(B,x,y,z+1.4,r,h,8,6,8)
outf(B,'in_tombs',cM,(cx0,cy0,0.));B=A.Build()
for i in range(8): a=i*.785;y=rf.uniform(62,88);x=rf.uniform(-.3,.3)*y;D4.rock(B,x,y,G1(x,y),rf.uniform(.8,2.4),rf,FST)
for i in range(46):
    a=rf.uniform(0,6.28);r=rf.uniform(66,104);x,y=fx+r*math.cos(a),fy+r*math.sin(a)
    if Y.edge(x,y)>4 and PL.near(PL.RAMP,np.array([x]),np.array([y]),12)[0][0]>6: D4.rock(B,x,y,G1(x,y),rf.uniform(.7,3.2),rf,FST)
outm(B,'in_hill_rocks',cM)
# ---------------- railway, station, train
RL3=TR.smooth_line(lay(PL.RAIL,0.),2.,6);B=A.Build();D4.track(B,RL3,BAL,CON,STE);outm(B,'in_track',cM);k=int(np.hypot(RL3[:,0]-PL.STN[0],RL3[:,1]-PL.STN[1]).argmin());t_=RL3[k+9,:2]-RL3[k-9,:2];t_/=np.hypot(*t_);sa=math.atan2(t_[1],t_[0]);SM=np.eye(4);SM[:3,:3]=[[t_[0],-t_[1],0],[t_[1],t_[0],0],[0,0,1]];SM[:3,3]=[*RL3[k,:2],RL3[k,2]];ST_P=lambda x,y,z=0.:tuple((SM@np.array([x,y,z,1.]))[:3])      # x along the line, -y = town side
B=A.Build();B.box((0,-5.0,.35),(118,6.4,1.6),CON);B.box((0,-1.95,1.17),(118,.35,.05),WHI);B.box((0,4.4,.35),(96,4.6,1.6),CON)
for (yc,w,x0,x1) in((-5.2,6.2,-44,44),(4.6,4.4,-24,24)):
    for x in np.arange(x0,x1+.1,8): B.cyl((x,yc,1.1),(x,yc,5.),.13,None,6,RED);[B.tube([(x,yc,4.0),(x,yc+s*w*.42,5.15)],.06,4,RED) for s in(-1,1)]
    for s in(-1,1): B.add([(x0-2,yc+s*w*.52,5.25),(x1+2,yc+s*w*.52,5.25),(x1+2,yc,4.95),(x0-2,yc,4.95)],quads=[(0,1,2,3) if s>0 else (3,2,1,0)],mat=CRE);B.box(((x0+x1)/2,yc+s*w*.52,5.2),(x1-x0+4,.10,.42),RED)
    for x in np.arange(x0+4,x1,8): B.box((x,yc,4.6),(1.2,.14,.1),BUL);B.box((x,yc+.9,1.45),(1.8,.5,.1),WOD);B.box((x,yc+.9,1.3),(1.6,.3,.35),IRN)
for x in(-55,55): [B.cyl((x+s*1.6,-5.4,1.),(x+s*1.6,-5.4,3.4),.08,None,5,WHI) for s in(-1,1)];[D4.sign(B,K.T(x,-5.4,0,a),0,3.,4.4,1.1,SGM,uvs(SI['agra']),WHI,.07) for a in(0,pi)]
for x in(-30,30):        # foot bridge towers, one bridge
    if x>0: continue
    for y in(-9.6,8.2): [B.cyl((x+a,y+b,0),(x+a,y+b,8.4),.13,None,5,IRN) for a in(-1.2,1.2) for b in(-1.2,1.2)]
    B.box((x,-.7,7.),(2.6,20.4,.25),CON);[B.tube([(x+s*1.3,-10.8,z),(x+s*1.3,9.4,z)],.06,4,RED) for s in(-1,1) for z in(7.6,8.2)];[B.tube([(x+s*1.3,y,7.),(x+s*1.3,y+1.6,8.2)],.04,4,RED) for s in(-1,1) for y in np.arange(-10.6,8,1.7)]
    for y,s in((-9.6,-1),(8.2,-1)): t=np.linspace(0,1,17);[B.box((x+1.6+q*10,y,7.-q*6.+.0),(.7,2.2,.12),CON) for q in t];[B.tube([(x+1.3,y+e,8.),(x+12,y+e,2.)],.05,4,RED) for e in(-1.1,1.1)]
outm(B,'in_platforms',cM,tuple(SM[:3,3]),sa);B=A.Build();b0=K.T(6,-15.,.3);B.box((6,-15.,.0),(48,14,1.4),8)
block(B,b0,30,8.5,8.6,2,3.0,0,True,1.1,8);block(B,b0@K.T(0,-.5,8.6),7,7,6.,1,2.4,0,True,1.,8);chh(B,0,-.5,14.8,2.6,2.8,8,8,8,b0);[block(B,b0@K.T(s*19.5,.5,0),9,7,5.,1,2.5,0,True,.9,8) for s in(-1,1)]
for q in range(4): M=b0@K.T(0,-.5,12.2)@K.T(rz=q*pi/2)@K.T(0,3.62,0);t=np.linspace(0,2*pi,17)[:-1];B.add(np.r_[[[0,0,0]],np.c_[1.25*np.cos(t),0*t,1.25*np.sin(t)]],tris=[(0,j+1,(j+1)%16+1) for j in range(16)],mat=O+WHI,M=M);B.box((0,.05,.4),(.10,.05,.9),O+BLK,M=M);B.box((.3,.05,0),(.65,.05,.10),O+BLK,M=M)
D4.sign(B,b0@K.T(0,-4.9,0,pi),0,6.7,7.5,1.7,O+SGM,uvs(SI['station']),O+RED,.35);D4.sign(B,b0@K.T(0,4.9,0),0,6.7,7.5,1.7,O+SGM,uvs(SI['agra']),O+RED,.35);outf(B,'in_station',cM,tuple(SM[:3,3]),sa)
def bogie(B,ys,m=BLK):
    for y in ys:
        for s in(-1,1): t=np.linspace(0,2*pi,11);B.grid(np.stack([np.stack([np.full(11,s*.8+e),y+q*np.cos(t),.98+q*np.sin(t)],-1) for e,q in((-.07,.1),(-.07,.46),(.07,.46),(.07,.1))]),m,smooth=False)
def rcoach(k):
    B=A.Build();L=20.6;c=(BLU,BLU,RED,GRN)[k];VH.shell(B,[(-L/2,1.1),(L/2,1.1),(L/2,3.55),(L/2,4.05),(L/2-.2,4.3),(-L/2+.2,4.3),(-L/2,4.05),(-L/2,3.55)],1.6,.38,c,0);B.box((0,0,.95),(2.5,L-1.,.35),BLK);bogie(B,(-7.6,-5.2,5.2,7.6));B.box((0,0,4.36),(1.6,L-1.2,.12),STE)
    for i in range(14):
        y=-L/2+2.2+i*(L-4.4)/13;VH.side(B,VH.rect(y-.42,y+.42,2.25,3.15),1.6,DRK,.012);[VH.side(B,VH.rect(y-.42,y+.42,z-.015,z+.015),1.6,STE,.03) for z in(2.5,2.75,3.)]
        if rf.random()<.55: s=rf.choice([-1,1]);B.tube([(s*1.62,y,2.5),(s*1.86,y+.1,2.42)],.045,4,HOR);D4.lathe(B,[(0,2.62),(.10,2.68),(.12,2.78),(.07,2.88),(0,2.9)],HOR,7,c=(s*1.72,y))
    VH.side(B,VH.rect(-L/2+.2,L/2-.2,1.95,2.12),1.6,CRE,.01);VH.side(B,VH.rect(-L/2+.2,L/2-.2,3.3,3.42),1.6,CRE,.01)
    for y in(-L/2+1.,L/2-1.):
        VH.side(B,VH.rect(y-.42,y+.42,1.3,3.3),1.6,BLK,.02)
        for s in(-1,1):
            for j in range(2): z=1.35;x=s*(1.62+.14*j);c_=[CLO,WHI,RED][int(rf.integers(3))];B.tube([(x,y+.25*j-.1,z),(x,y+.25*j-.1,z+.8),(x+s*.12,y+.25*j-.1,z+1.35)],[.13,.13,.16],6,c_,rnd=rf.random());D4.lathe(B,[(0,z+1.42),(.11,z+1.5),(.12,z+1.6),(0,z+1.74)],HOR,7,c=(x+s*.13,y+.25*j-.1))
    if k!=2:
        for i in range(26): VH.rider(B,rf.uniform(-1.0,1.0),rf.uniform(-L/2+.8,L/2-.8),4.5,1,.05,int(rf.choice([CLO,CLO,WHI,CRE])),int(rf.choice([WOD,WHI,BLK])))
    return B.out(f'in_coach_{k}',MI,None)
def rloco():
    B=A.Build();VH.shell(B,[(-8,1.2),(8,1.2),(8,2.9),(6.7,2.95),(6.4,4.2),(4.4,4.3),(4.2,3.7),(-7.6,3.7),(-8,3.4)],1.45,.12,CRE,0);VH.side(B,VH.rect(-7.6,7.8,1.7,2.5),1.45,RED,.012);VH.side(B,VH.rect(4.6,6.2,3.1,3.9),1.45,DRK,.012);VH.front(B,(6.72,3.0),(6.45,4.05),1.15,DRK);B.box((0,0,1.),(2.7,16.4,.4),BLK);bogie(B,(-6,-4.3,-2.6,2.6,4.3,6));[VH.side(B,VH.rect(y-.5,y+.5,2.6,3.4),1.45,IRN,.01) for y in np.arange(-6.6,3.6,1.3)];B.box((0,8.05,1.35),(2.7,.3,.7),MUS);B.cyl((0,7.9,2.6),(0,8.15,2.6),.24,.27,10,BUL);D4.lathe(B,[(.2,3.7),(.24,4.2)],BLK,8,c=(0,-1));return B.out('in_loco',MI,None)
CO_=[rloco()]+[rcoach(k) for k in range(4)];LR=float(np.linalg.norm(np.diff(RL3,axis=0),axis=1).sum());s1=LR*.60;s0=[s1]+[s1-19.6-i*21.4 for i in range(9)];TR.shuttle('in_train',cM,CO_,RL3+[0,0,.34],s0,[0,1,2,1,3,1,2,1,4,1],55.,975.)
for nm,(L_,sd) in dict(taj=('R_TAJ',1),east=('R_EAST',1)).items():      # level crossings
    P=RL_[L_];d=PL.near(PL.RAIL,P[:,0],P[:,1],30)[0];k=int(d.argmin());B=A.Build();a=RZ2(*(P[k+1,:2]-P[k-1,:2]))
    for s in(-1,1): B.cyl((s*3.4,s*7,0),(s*3.4,s*7,1.2),.12,None,6,WHI);[B.cyl((s*3.4-s*i*.8,s*7,1.1+.02*i),(s*3.4-s*(i+1)*.8,s*7,1.1+.02*(i+1)),.05,None,5,RED if i%2 else WHI) for i in range(9)]
    B.box((6,9,1.4),(3,3,2.8),MUS);D4.gable(B,3,3,2.8,.9,TIL,WOD,.4,A.rotz(0,(6,9,0)),MUS);outm(B,'in_crossing_'+nm,cM,tuple(P[k]),a)
log('station',A.tris())
# ---------------- highway: tea stops, petrol, parked trucks, boards, wires, pylons
HW=RL_['HWY'];LH_=np.hypot(*np.diff(HW[:,:2],axis=0).T).sum()
def dhaba(k):
    B=A.Build();B.box((0,0,0),(18,15,.35),DIR);B.box((0,-4,1.9),(12,5.5,3.8),[PLA,WHI][k%2],rnd=.13*k+.1);B.box((0,-4,3.85),(12.6,6.1,.2),CON);[D4.window(B,D4.walls(12,5.5)[0][0]@A.rotz(0) if 0 else np.array([[-1,0,0,0],[0,1,0,-1.25],[0,0,1,0],[0,0,0,1.]]),x,1.5,2.6,2.2,DRK,WOD,False) for x in(-4,0,4)]
    M=np.array([[-1,0,0,0],[0,1,0,-1.2],[0,0,1,0],[0,0,0,1.]]);D4.sign(B,M,0,4.8,8.6,1.9,SGM,uvs(SI[['dhaba','hotel','lassi'][k%3]]),IRN,.2);B.add([(-6.4,-1.3,3.4),(6.4,-1.3,3.4),(6.6,4.2,2.9),(-6.6,4.2,2.9)],quads=[(3,2,1,0)],mat=[HAY,CLO,RED][k%3],uv=[(0,0),(6,0),(6,3),(0,3)],rnd=.3*k);[B.cyl((x,4.,0),(x,4.,2.9),.06,None,5,WOD) for x in(-6,-2,2,6)]
    for i in range(8): x,y=-5+(i%4)*3.3,.6+(i//4)*2.2;B.box((x,y,.55),(1.9,.95,.08),HAY);[B.box((x+a,y+b,.35),(.07,.07,.5),WOD) for a in(-.85,.85) for b in(-.4,.4)]
    B.cyl((7.6,-2,.1),(7.6,-2,1.2),.7,.5,12,MUD);B.box((-8,-3,.8),(1.,1.,1.4),RED);[B.box((x,-1.1,3.35),(.14,.1,.14),BUL) for x in np.arange(-5.5,6,1.1)]
    return B
def pump():
    B=A.Build();B.box((0,0,0),(26,17,.35),CON);B.box((0,-5.5,1.8),(9,4.5,3.4),WHI);B.box((0,-5.5,3.6),(9.5,5,.3),BLU);[B.cyl((x,2,.1),(x,2,5),.2,None,8,WHI) for x in(-5.5,5.5)];B.box((0,2,5.3),(17,10,.8),BLU);B.box((0,2,5.3),(17.1,10.1,.3),RED);B.box((0,2,4.86),(12,.6,.06),BUL)
    for x in(-3.5,0,3.5): B.box((x,2,.25),(1.2,3.,.25),CON);B.box((x,2,1.1),(.7,.5,1.5),RED);B.box((x,2.27,1.4),(.5,.02,.4),WHI)
    [B.cyl((x,8,0),(x,8,8),.12,None,6,WHI) for x in(9.6,11.8)];D4.sign(B,K.T(10.7,8.1,0,-pi/2),0,7,3.4,1.6,SGM,uvs(SI['tel']),BLU,.1);D4.sign(B,K.T(10.7,8.1,0,pi/2),0,7,3.4,1.6,SGM,uvs(SI['tel']),BLU,.1);return B
SPK=[]
for i,(s,sd,B,o_) in enumerate(((60,-1,dhaba(0),14),(118,1,dhaba(1),14),(222,-1,pump(),14.5),(252,1,dhaba(2),14),(300,-1,dhaba(4),14))):
    x,y,a,_=on_line(HW,s,sd,o_)
    if not PL.busy(x,y,-3.)[0] or True: outm(B,f'in_stop_{i}',cM,(x,y),a,dz=.12)
    if i!=2: SPK+=[(*on_line(HW,s+q,sd,7.4)[:2],a+pi/2+(0 if sd>0 else pi)) for q in(-22,-13,12,21)]
SPK+=[(*on_line(HW,s,sd,7.0)[:2],on_line(HW,s,sd,7.)[2]+pi/2) for s,sd in((90,1),(150,-1),(178,1),(280,1),(325,-1))];VL=TR.vehicles(['in_truck_a','in_truck_b','in_truck_c','in_bus','lt_rick','moto_a','car_minivan','tractor'],1);c=bpy.data.collections.new('in_src_parked')
for i,o in enumerate(VL): c.objects.link(bpy.data.objects.new(f'in_pk_{i}',o.data))
RKP=[(*ST_P(6+i*2.1,-27.,0)[:2],sa+pi/2*0+rf.normal(0,.1)) for i in range(-8,9)];P_=np.array([(a,b) for a,b,_ in SPK+RKP]);A.scatter('in_parked',c,np.c_[P_,gz(*P_.T)+.14],np.array([q[2] for q in SPK+RKP]),1.,np.r_[rf.choice([0,1,2,3],len(SPK),p=[.3,.3,.25,.15]),rf.choice([4,4,5,6],len(RKP))],cM)
B=A.Build()
for i,(s,sd,w) in enumerate(((32,1,'cricket'),(84,-1,'saree'),(140,1,'tel'),(196,1,'chai'),(240,-1,'cycle'),(275,1,'zari'),(316,1,'rajsthan'),(338,-1,'up'))):
    x,y,a,_=on_line(HW,s,sd,8.6);M=A.rotz(a+(pi/2.6 if i%2 else -pi/2.6),(x,y,G1(x,y)));[B.cyl((e,0,-.3),(e,0,5.2),.10,None,5,IRN,M=M) for e in(-2.6,2.6)];[D4.sign(B,M@A.rotz(q),0,4.6,6.4,1.7,SGM,uvs(SI[w]),IRN,.12) for q in(0,pi)]
outm(B,'in_boards',cM);B=A.Build()
for k_,sd in(('HWY',1),('R_TAJ',-1),('R_NW',1),('R_EAST',-1)):
    P=RL_[k_];L_=np.hypot(*np.diff(P[:,:2],axis=0).T).sum();q=[on_line(P,s,sd,PL.ROADS[k_][1]/2+1.6)[:2] for s in np.arange(7,L_-5,28.)];D4.poles(B,[(a,b,G1(a,b)) for a,b in q],CON,IRN,7.6,1,.6,1.8)
outm(B,'in_poles',cM);B=A.Build();PY=[(-128,350),(-62,362),(4,372),(74,386),(150,410)];PYZ=[];zt=25.
for x,y in PY:
    z=G1(x,y);PYZ.append(z)
    for a in(-1,1):
        for b in(-1,1): B.tube([(x+a*2.4,y+b*2.4,z-.4),(x+a*.8,y+b*.8,z+15),(x+a*.45,y+b*.45,z+zt)],.10,4,STE)
    lvs=np.r_[np.linspace(0,15,6),np.linspace(17.5,zt,4)];wd_=np.interp(lvs,[0,15,zt],[2.4,.8,.45])
    for i in range(len(lvs)-1):
        for (a,b),(c_,d) in(((-1,-1),(1,-1)),((1,-1),(1,1)),((1,1),(-1,1)),((-1,1),(-1,-1))): B.tube([(x+a*wd_[i],y+b*wd_[i],z+lvs[i]),(x+c_*wd_[i+1],y+d*wd_[i+1],z+lvs[i+1])],.045,3,STE);B.tube([(x+c_*wd_[i],y+d*wd_[i],z+lvs[i]),(x+a*wd_[i+1],y+b*wd_[i+1],z+lvs[i+1])],.045,3,STE)
    for h in(17.5,20.5,23.5): [B.tube([(x,y-s*.5,z+h),(x-.6*s,y+s*4.4,z+h+.5),(x,y-s*.5,z+h+1.4)],.07,4,STE) for s in(-1,1)]
u=np.linspace(0,1,12)[:,None]
for i in range(len(PY)-1):
    for h in(17.5,20.5,23.5):
        for s in(-1,1): a=np.array([PY[i][0]-.6*s,PY[i][1]+s*4.4,PYZ[i]+h-1.]);b=np.array([PY[i+1][0]-.6*s,PY[i+1][1]+s*4.4,PYZ[i+1]+h-1.]);B.tube(a*(1-u)+b*u-np.c_[0*u,0*u,9*u*(1-u)],.03,3,IRN)
outm(B,'in_pylons',cM);log('highway',A.tris())
# ---------------- brick kilns with smoke
import importlib.util as _iu;_s=_iu.spec_from_file_location('wisps',ROOT+'/shared/gen/wisps.py');WI=_iu.module_from_spec(_s);_s.loader.exec_module(WI);M_smk=WI.material('in_smoke',(.30,.28,.26),.62,.22,1.3,cut=(.42,.72));M_mist=WI.material('in_pyresmoke',(.55,.54,.53),.5,.25,1.4,cut=(.42,.72))
def kiln(x0,y0,rz,ch):
    B=A.Build();t=np.linspace(0,2*pi,41);ov=lambda a,b:np.c_[np.clip(np.cos(t)*1.35,-1,1)*(a-b)+np.cos(t)*b,np.sin(t)*b]
    R=[np.c_[ov(19,10),0*t-.3],np.c_[ov(18.4,9.4),0*t+2.6],np.c_[ov(17,8),0*t+2.6],np.c_[ov(16.8,7.8),0*t+1.2],np.c_[ov(13.4,4.6),0*t+1.2],np.c_[ov(13.2,4.4),0*t+2.8],np.c_[ov(1,.5),0*t+3.]];B.grid(np.stack(R),BRK,smooth=False,flip=True);D4.lathe(B,[(2.1,2.),(1.7,8.),(1.15,ch-1),(1.35,ch-.7),(1.35,ch),(.9,ch)],BRK,16);[D4.lathe(B,[(1.75-i*.12,7+i*4.5),(1.80-i*.12,7.2+i*4.5),(1.75-i*.12,7.4+i*4.5)],IRN,16) for i in range(4)]
    for i in range(16): a=rf.uniform(0,6.28);r=rf.uniform(15,21);x,y=r*math.cos(a)*1.15,r*math.sin(a)*.95;[B.box((x,y,.35+j*.7),(4.2-j*.5,1.2,.7),BRK if i%3 else MUD,rz=a,rnd=rf.random()) for j in range(3)] if abs(y)>11 or abs(x)>20 else None
    for i in range(3): D4.lathe(B,[(3.,-.1),(1.9,1.2),(0,1.9)],[SOI,BLK,DIR][i],10,c=(rf.uniform(-20,20),-13-rf.uniform(0,3)))
    o=outm(B,f'in_kiln_{int(ch)}',cM,(x0,y0),rz);z=G1(x0,y0)+ch;k=11;P=np.c_[x0+np.arange(k)*2.3,y0+np.arange(k)*.6,z-1+np.arange(k)*2.1];WI.cards(f'in_kiln_smoke_{int(ch)}',cM,P,2.2+np.arange(k)*1.0,3.4+np.arange(k)*.8,rf.uniform(-.6,.6,k),M_smk,rf)
kiln(*PL.KILN1,.05,24);kiln(*PL.KILN2,.35,27);log('kilns')
# ---------------- cricket ground and the fair
x0,y0=PL.CRICKET;B=A.Build();t=np.linspace(0,2*pi,65);D4.lathe(B,[(0,.05),(20,.05),(38,.04)],TUR,64);B.box((0,0,.08),(3.,22,.04),SOI);D4.lathe(B,[(37.4,.06),(37.4,.2),(37.7,.2),(37.7,.06)],WHI,64)
for i in range(3): a=math.radians(205+i*20);x,y=41*math.cos(a),41*math.sin(a);[B.box((x+math.cos(a)*j*.9,y+math.sin(a)*j*.9,.3+j*.42),(.9,12,.4),WOD,rz=a) for j in range(4)]
B.box((-28,33,1.8),(9,.4,3.),BLK,rz=.8);D4.sign(B,K.T(-28,33,0,.8+pi),0,1.9,8.6,2.6,SGM,uvs(SI['cricket']),WHI,.3);outm(B,'in_cricket',cM,(x0,y0),0,dz=.02)
x0,y0=PL.FAIR;B=A.Build();RW=9.6;zc=11.8
for s in(-1,1): [B.tube([(e*5.4,s*1.7,-.3),(0,s*1.3,zc)],.2,5,BLU) for e in(-1,1)];B.tube([(-3.2,s*1.55,zc*.42),(3.2,s*1.55,zc*.42)],.12,4,BLU)
outm(B,'in_wheel_stand',cM,(x0-9,y0+7),.5);B=A.Build();n=14;t=np.arange(n+1)*2*pi/n
for s in(-1,1):
    B.tube(np.c_[RW*np.cos(t),0*t+s*1.0,RW*np.sin(t)],.10,4,RED);B.tube(np.c_[RW*.55*np.cos(t),0*t+s*1.0,RW*.55*np.sin(t)],.06,4,MUS);[B.tube([(0,s*1.0,0),(RW*math.cos(a),s*1.0,RW*math.sin(a))],.07,4,WHI) for a in t[:-1]];[B.box((RW*math.cos(a+e),s*1.05,RW*math.sin(a+e)),(.18,.12,.18),BUL) for a in t[:-1] for e in(0,.15,.30)]
[B.tube([(RW*math.cos(a),-1,RW*math.sin(a)),(RW*math.cos(a),1,RW*math.sin(a))],.07,4,IRN) for a in t[:-1]];B.cyl((0,-1.5,0),(0,1.5,0),.35,None,10,IRN);WHEEL=outm(B,'in_wheel',cM,(x0-9,y0+7,G1(x0-9,y0+7)+zc),.5);dv=WHEEL.driver_add('rotation_euler',1).driver;dv.type='SCRIPTED';dv.expression='frame*0.0085'
for i,a in enumerate(t[:-1]):
    B=A.Build();B.box((0,0,-1.35),(1.5,1.2,.7),[RED,BLU,MUS,GRN][i%4]);D4.lathe(B,[(1.05,-.15),(0,.25)],[MUS,RED,WHI,CLO][i%4],8);[B.cyl((x,y,-1.),(x,y,-.1),.03,None,4,STE) for x in(-.65,.65) for y in(-.5,.5)];o=B.out(f'in_cabin_{i}',MI,cM)
    for ax_,f_ in enumerate(('cos','sin')):
        dv=o.driver_add('location',2 if ax_ else 0).driver;dv.type='SCRIPTED';sg='-' if ax_ else '';dv.expression=(f'{x0-9}+{RW}*cos({a:.4f}-frame*0.0085)*{math.cos(.5):.4f}' if ax_==0 else f'{G1(x0-9,y0+7)+zc}+{RW}*sin({a:.4f}-frame*0.0085)')
    dv=o.driver_add('location',1).driver;dv.type='SCRIPTED';dv.expression=f'{y0+7}+{RW}*cos({a:.4f}-frame*0.0085)*{math.sin(.5):.4f}';o.rotation_euler[2]=.5
B=A.Build()
def tentc(B,x,y,r,h,c1,c2,wall=2.6):
    n=16;t=np.linspace(0,2*pi,n+1)
    for i in range(n): a,b=t[i],t[i+1];c=[c1,c2][i%2];p=lambda q,rr,z:(x+rr*math.cos(q),y+rr*math.sin(q),z);B.add([p(a,r,wall),p(b,r,wall),(x,y,h)],tris=[(0,1,2)],mat=c,rnd=.1);B.add([p(a,r,0),p(b,r,0),p(b,r,wall),p(a,r,wall)],quads=[(0,1,2,3)],mat=c if i%4<3 else DRK,rnd=.6);B.add([p(a,r*1.04,wall+.1),p(b,r*1.04,wall+.1),p((a+b)/2,r*1.05,wall-.6)],tris=[(0,2,1)],mat=c2 if c==c1 else c1)
    B.cyl((x,y,h-.2),(x,y,h+1.6),.05,None,4,IRN);B.add([(x,y,h+1.6),(x+1.5,y+.2,h+1.3),(x,y,h+1.)],tris=[(0,1,2)],mat=RED)
tentc(B,9,3,7.5,9.,RED,MUS,3.2);tentc(B,-2,-12,4.6,6.4,BLU,WHI);tentc(B,14,-11,3.8,5.6,GRN,WHI);tentc(B,-16,-8,3.4,5.,MUS,BLU)
for i in range(18): a=i*2*pi/18;x,y=21.5*math.cos(a),21.5*math.sin(a);M=A.rotz(a+pi/2,(x,y,0));B.box((0,0,.5),(2.6,1.2,1.),[WOD,BLU,RED][i%3],M=M);[B.cyl((e,f,0),(e,f,2.5),.04,None,4,WOD,M=M) for e in(-1.3,1.3) for f in(-.8,.8)];B.add([(-1.6,-1.1,2.35),(1.6,-1.1,2.35),(1.6,0,2.9),(-1.6,0,2.9),(1.6,1.1,2.35),(-1.6,1.1,2.35)],quads=[(0,1,2,3),(3,2,4,5)],mat=CLO,rnd=rf.random(),uv=[(0,0),(1,0),(1,.5),(0,.5),(1,1),(0,1)],M=M);D4.leaves(B,(M@np.c_[rf.uniform(-1.1,1.1,(24,1)),rf.uniform(-.5,.5,(24,1)),np.full(24,1.08),np.ones(24)].T).T[:,:3],2,.16,[MUS,CLO,RED][i%3],rf);B.box((0,-.7,2.2),(.12,.12,.12),BUL,M=M)
for i in range(6): a=i*pi/3;b=a+pi/3;p,q=[(20*math.cos(c),20*math.sin(c),5.2) for c in(a,b)];B.cyl((p[0],p[1],0),p,.07,None,5,WOD);u=np.linspace(0,1,14);[B.box((p[0]*(1-v)+q[0]*v,p[1]*(1-v)+q[1]*v,5.1-3.2*v*(1-v)),(.13,.13,.13),BUL) for v in u]
outm(B,'in_fair',cM,(x0,y0));B=A.Build();[B.box((s*3.4,0,2.8),(1.1,1.1,5.6),RED) for s in(-1,1)];B.box((0,0,6.2),(8.6,1.2,1.6),MUS);[D4.sign(B,K.T(0,0,0,q),0,6.2,6.4,1.4,SGM,uvs(SI['mithai']),RED,.72) for q in(0,pi)];x,y,a,_=on_line(RL_['R_TAJ'],138,1,16);outm(B,'in_fair_gate',cM,(x0-20,y0-12),1.05);log('fair',A.tris())
# ---------------- banyan at the edge, roots hanging out of the cut
bx0,by0=PL.BANYAN;B=A.Build();z=G1(bx0,by0);B.tube([(0,0,-.5),(.3,.2,3),(0,0,7)],[2.6,1.7,1.5],12,BAR);C=[]
for i in range(11):
    a=i*2*pi/11+rf.normal(0,.12);L=rf.uniform(9,14.5);p=[(0,0,5.5),(L*.4*math.cos(a),L*.4*math.sin(a),8.5),(L*math.cos(a),L*math.sin(a),10.+rf.uniform(-1,1.6))];B.tube(p,[1.0,.6,.28],7,BAR)
    for q in(.45,.68,.9): x,y=L*q*math.cos(a+.05),L*q*math.sin(a+.05);h=8.5+q*1.5;[B.tube([(x+e,y+f,h),(x+e*1.1+rf.normal(0,.1),y+f,h*.5),(x+e*1.3,y+f*1.2,-.4)],[.07,.09,.16+.15*rf.random()],5,BAR) for e,f in rf.normal(0,.5,(3,2))]
    for j in range(9): q=rf.uniform(.35,1.12);b=a+rf.normal(0,.22);c_=np.array([L*q*math.cos(b),L*q*math.sin(b),11.+rf.uniform(-1.6,3.2)*(1.3-q)]);d=rf.normal(size=(52,3));d/=np.linalg.norm(d,axis=1,keepdims=True);C.append(c_+d*[2.7,2.7,1.7])
D4.leaves(B,np.concatenate(C),2,.62,MNG,rf,1.,.2,.35);D4.lathe(B,[(4.4,-.2),(4.4,.7),(3.8,.7),(3.8,.2)],WHI,24);n0=np.array([math.cos(Y.H),-math.sin(Y.H)]);tg=np.array([math.sin(Y.H),math.cos(Y.H)]);ed0=float(Y.edge(bx0,by0))
for i in range(26):
    u_=rf.normal(0,8.5);e0=ed0-.25;s0_=n0*2.+tg*u_*.2;d1=n0*(e0*.55)+tg*u_*.7;p1=n0*e0+tg*u_;L=rf.uniform(3,15);w=rf.uniform(.10,.34);dz=G1(*(np.array([bx0,by0])+p1*.97))-z;q=[(*s0_,-.2),(*d1,-.7),(*(p1-n0*.4),dz-1.2)]+[(*(p1+tg*rf.normal(0,.5)*j+n0*(.10+.18*math.sin(j*2+i))),dz-1.2-L*j/5) for j in range(1,6)];B.tube(q,[w*1.5,w*1.3,w*1.15,w,w*.8,w*.6,w*.4,w*.12],6,BAR)
outm(B,'in_banyan',cM,(bx0,by0,z));place(TEM[3],bx0-13,by0-6,2.2,.8);log('banyan',A.tris())
# ---------------- wedding procession with elephants on the east road
AN2=A.linkcol('shared/animals.blend',['HERD_ELEPHANT_A','HERD_HORSE_A','HERD_HORSE_B','HERD_CATTLE_A','HERD_CATTLE_C'])
def inst(c,x,y,rz=0.,s=1.,coll=None,dz=0.,z=None): e=bpy.data.objects.new('in_i_'+c.name.lower(),None);e.instance_type='COLLECTION';e.instance_collection=c;(coll or cM).objects.link(e);e.location=(x,y,(G1(x,y) if z is None else z)+dz);e.rotation_euler[2]=rz;e.scale=(s,)*3;return e
PE_=RL_['R_EAST'];tE=np.r_[0,np.cumsum(np.hypot(*np.diff(PE_[:,:2],axis=0).T))];iw=(tE>168)&(tE<tE[-1]-4);path=[tuple(map(float,p)) for p in PE_[iw][::3]+[0,0,.1]];VWL=1.1
pp.march(path,n=74,width=4.6,gap=1.15,kind='in',lod=2,coll=cM,at_frame=1000,seed=3,name='in_wedding');mid=(tE[iw][0]+tE[iw][-1])/2
import flow as FL
nE=5;PP_,LP_=FL._even(np.vstack([PE_[iw][:,:2],PE_[iw][:,:2][-1:]]),int((tE[iw][-1]-tE[iw][0])/2.5));sE=((mid-tE[iw][0])+44+np.arange(nE)*8.5-VWL*1000/30)/LP_      # elephants lead the march, the same speed as the people
EL_=FL.lib('animals.blend','an_elephant_walk_lite');gE=len(EL_.objects);FL._emit('in_wedding_elephants',EL_,cM,PP_,LP_,1.6,lambda a,b:np.asarray(gz(np.ravel(a),np.ravel(b))).reshape(np.shape(a))+.1,dict(s0=np.mod(sE,1),laps=np.full(nE,VWL*60/LP_),lat=np.full(nE,.5)+rf.uniform(-.12,.12,nE),wam=0.,wfr=1.,g0=0.,gn=float(gE),ph0=rf.uniform(0,gE,nE),cyc=VWL*60/2.6*gE,scl=rf.uniform(.92,1.04,nE)),0.,5)
B=A.Build();x0,y0,a,_=on_line(PE_,tE[-1]-26,-1,15);tentc(B,0,0,8,6.5,RED,CRE,3.);[tentc(B,s*13,1,3.6,4.8,MUS,WHI,2.6) for s in(-1,1)];outm(B,'in_wedding_tents',cM,(x0,y0),a)
# ---------------- the river sands: melon plots, upturned boats, nets, washing, reeds, straw huts
MB=[]
for k in range(6):
    B=A.Build()
    if k in(0,1):
        for a in range(6):
            for b in range(7): x_,y_=(a-2.5)*2.6+rf.normal(0,.15),(b-3)*2.2+rf.normal(0,.15);B.tube([(x_+.75*math.cos(t),y_+.75*math.sin(t),.05) for t in np.linspace(0,6.28,9)],.10,4,SOI);D4.leaves(B,np.c_[x_+rf.normal(0,.42,26),y_+rf.normal(0,.42,26),rf.uniform(.06,.28,26)],3,.26,GRN if k else NEE,rf,1.,.6,.4)
        for a in(-1,1): D4.leaves(B,np.c_[np.full(150,a*8.6)+rf.normal(0,.12,150),rf.uniform(-8,8,150),rf.uniform(0,1.1,150)],2,.5,HAY,rf,4.,.9,.2)
    elif k==2:
        for a in range(4):
            x_,y_,q=(a-1.5)*4.6,rf.normal(0,1.2),rf.uniform(-.5,.5);M_=A.rotz(q,(x_,y_,0));t=np.linspace(-1,1,9);C_=np.stack([np.stack([np.cos(f)*.85*(1-t**2*.92),t*3.2,.05+np.sin(f)*.75*(1-t**2*.75)],1) for f in np.linspace(0,pi,7)]);B.grid(C_,[RED,BLU,WOD,GRN][a],M=M_,rnd=rf.random())
        for a in range(3): D4.leaves(B,np.c_[rf.normal(a*4-4,.7,70),rf.normal(5,.4,70),rf.uniform(.05,.45,70)],2,.5,HAY,rf,2.,.1,.4)
    elif k==3:
        for a in range(5):
            for b in range(5): x_,y_=(a-2)*3.4,(b-2)*2.3;B.box((x_+rf.normal(0,.2),y_,.05),(2.6,1.3,.035),[CLO,RED,WHI,MUS,BLU][(a*2+b)%5],rz=rf.normal(0,.08),rnd=rf.random())
        for s_ in(-1,1): B.tube([(s_*8.5,-5,0),(s_*8.5,-5,2.)],.05,4,WOD);B.tube([(s_*8.5,5,0),(s_*8.5,5,2.)],.05,4,WOD);[B.box((s_*8.5,-4+j*1.25,1.45),(.03,1.05,1.05),[CLO,WHI,RED,MUS][j%4],rnd=rf.random()) for j in range(7)]
    elif k==4:
        for a in range(2):
            x_,y_=a*6-3,a*2-1;B.box((x_,y_,.9),(2.8,3.4,1.8),HAY);V=[(x_-2,y_-2.2,1.6),(x_+2,y_-2.2,1.6),(x_+2,y_+2.2,1.6),(x_-2,y_+2.2,1.6),(x_,y_-2.1,3.),(x_,y_+2.1,3.)];B.add(V,quads=[(0,4,5,3),(1,2,5,4)],tris=[(0,1,4),(2,3,5)],mat=HAY)
        D4.leaves(B,np.c_[rf.normal(0,5,240),rf.normal(5,1.2,240),rf.uniform(0,.9,240)],2,.45,HAY,rf,3.,.9,.2)
    else: D4.leaves(B,np.c_[rf.uniform(-9,9,620),rf.normal(0,1.3,620),rf.uniform(.1,1.6,620)],2,.62,NEE,rf,5.,.95,.2)
    MB.append(B.out(f'in_sandlife_{k}',MI,None))
GMB=A.group('in_src_sand',MB[:5]);GRE_=A.group('in_src_reed',MB[5:]);dR=np.gradient(Y.RP,axis=0);dR/=np.linalg.norm(dR,axis=1,keepdims=True);sR=np.r_[0,np.cumsum(np.hypot(*np.diff(Y.RP,axis=0).T))];Sp=[];Sr=[]
for sd in(-1,1):
    for s_ in np.arange(8,sR[-1],23.):
        i=int(np.searchsorted(sR,s_));i=min(i,len(Y.RP)-1);n_=np.array([dR[i,1],-dR[i,0]])*sd;rz_=math.atan2(dR[i,1],dR[i,0])
        for off,L_ in((Y.RHW+17+rf.normal(0,2),Sp),(Y.RHW+3.2,Sr)):
            q=Y.RP[i]+n_*off
            if np.hypot(*q)<1186 and np.hypot(*q)>120 and Y.edge(*q)>(11 if L_ is Sp else 9) and abs(Y.rdist(q[0],q[1])-off)<3 and not PL.busy(q[0],q[1],6. if L_ is Sp else 1.)[0] and not(-60<Y.sq(q[0],q[1])[0]<310 and abs(Y.sq(q[0],q[1])[1])<176): L_.append((*q,G1(*q)+.02,rz_))
for nm,g_,L_ in(('in_sand_life',GMB,Sp),('in_sand_reeds',GRE_,Sr)):
    L_=np.array(L_)
    if len(L_): A.scatter(nm,g_,L_[:,:3],L_[:,3],1.,None,cM)
log('river sands',len(Sp),len(Sr),A.tris())
# ---------------- ghats: steps, temples, fires, boats
g0=np.array(PL.GHAT[:2]);g1=np.array(PL.GHAT[2:]);LG=float(np.hypot(*(g1-g0)));gu=(g1-g0)/LG;gn=np.array([-gu[1],gu[0]]);RM_=np.array([np.interp(.5,[0,1],[g0[i],g1[i]]) for i in(0,1)]);kr=int(np.hypot(Y.RP[:,0]-RM_[0],Y.RP[:,1]-RM_[1]).argmin());gn=gn if gn@(Y.RP[kr]-RM_)<0 else -gn;GM=np.eye(4);GM[:3,:3]=[[gu[0],gn[0],0],[gu[1],gn[1],0],[0,0,1]];hand=np.linalg.det(GM[:3,:3]);GP_=lambda s,n:g0+gu*s+gn*n      # n>0 = away from the river
B=A.Build();NS=21;pr=[(-16.,Y.RL-2.5),(-14.,Y.RL-.35)]
for k in range(NS): pr+=[(-14.+k*1.15,Y.RL-.35+(k+1)*.3),(-14.+(k+1)*1.15,Y.RL-.35+(k+1)*.3)]
zt=Y.RL-.35+NS*.3;pr+=[(20.,zt),(20.,zt-2.5)];pr=np.array(pr);sv=np.linspace(-3,LG+3,20);P=np.stack([np.c_[g0[0]+gu[0]*s+gn[0]*pr[:,0],g0[1]+gu[1]*s+gn[1]*pr[:,0],pr[:,1]] for s in sv]);B.grid(P,0,smooth=False,flip=hand<0)
for i,s in enumerate(np.linspace(4,LG-4,7)):
    c=GP_(s,-9.5);D4.lathe(B,[(3.0,Y.RL-2.5),(2.7,Y.RL+2.4),(2.9,Y.RL+2.5),(2.9,Y.RL+2.8),(0,Y.RL+2.8)],[0,8,O+WHI][i%3],8,c=tuple(c),smooth=False)
    if i%2==0: chh(B,c[0],c[1],Y.RL+2.8,1.9,2.4)
    else: B.cyl((*c,Y.RL+2.8),(*c,Y.RL+5.2),.05,None,5,O+WOD);D4.lathe(B,[(1.9,Y.RL+4.7),(0,Y.RL+5.3)],O+[CLO,HAY,MUS][i%3],12,c=tuple(c),rnd=.2*i)
for i in range(26): c=GP_(rf.uniform(2,LG-2),rf.uniform(-9,6));z=Y.RL-.35+(int((np.dot(c-g0,gn)+14)/1.15)+1)*.3;B.cyl((*c,z),(*c,z+2.1),.035,None,4,O+WOD);D4.lathe(B,[(1.35,z+1.75),(0,z+2.2)],O+[HAY,CLO,MUS,RED][i%4],10,c=tuple(c),rnd=rf.random())
ga=math.atan2(gn[1],gn[0])
for s,w,l,h,fl in((9,10,9,8,2),(24,13,10,12,3),(58,11,9,9,2),(72,9,9,13,3),(88,12,10,8,2)): c=GP_(s,20.5);block(B,K.T(c[0],c[1],zt-.6,math.atan2(gu[1],gu[0])),w,l,h,fl,2.4,[0,O+WHI,0,O+PLA,8][int(s)%5],True,1.1)
outf(B,'in_ghats',cM,(0,0,0))
for s,k,q in((41,2,1.05),(-1,0,.95),(66,1,1.2),(97,0,.9)): c=GP_(s,12.);place(TEM[k],c[0],c[1],RZ2(*(-gn)),q,z=zt-.15,name='in_ghat_temple')
B=A.Build();FIR=[]
for s,n in((80,-6),(85,-4.5),(90,-6.5),(94,-4)):
    c=GP_(s,n);z=Y.RL-.35+(int((n+14)/1.15)+1)*.3;B.box((c[0],c[1],z+.1),(3.4,2.2,.25),SOI,rz=ga);[B.cyl((c[0]+gu[0]*e-gn[0]*.9,c[1]+gu[1]*e-gn[1]*.9,z+.3+.22*j),(c[0]+gu[0]*e+gn[0]*.9,c[1]+gu[1]*e+gn[1]*.9,z+.3+.22*j),.11,None,5,BAR) for j in range(4) for e in np.linspace(-1,1,5)];FIR.append((c[0],c[1],z))
    D4.leaves(B,np.c_[c[0]+rf.normal(0,.5,40),c[1]+rf.normal(0,.4,40),z+1.1+rf.gamma(2.,.35,40)],2,.42,BUL,rf,2.4,.9,.2)
outm(B,'in_pyres',cM);k=9;P=np.concatenate([np.c_[x+np.arange(k)*1.9,y+np.arange(k)*.7,z+1.4+np.arange(k)*1.9] for x,y,z in FIR]);kk=np.tile(np.arange(k),len(FIR));WI.cards('in_pyre_smoke',cM,P,1.8+kk*.9,2.8+kk*.8,rf.uniform(-.7,.7,len(P)),M_mist,rf);BTL=A.linkcol('shared/boats.blend',['boat_rowing_wood','boat_rowing_green','boat_skiff']);BG2=A.group('in_src_boats2',[BTL[k_] for k_ in BTL]);P_=[];Rr=[]
for i in range(26): c=GP_(rf.uniform(0,LG),-17.5-rf.gamma(1.2,3.2));P_.append((*c,Y.RL));Rr.append(RZ2(*(-gn if rf.random()<.7 else gu))+rf.normal(0,.2))
i=rf.integers(60,660,24);o=rf.uniform(-38,38,24);d_=np.gradient(Y.RP,axis=0);d_/=np.linalg.norm(d_,axis=1,keepdims=True);X=np.c_[Y.RP[i,0]+d_[i,1]*o,Y.RP[i,1]-d_[i,0]*o];ok=(np.hypot(*X.T)<1185)&(Y.edge(*X.T)>4);P_+=[(a,b,Y.RL) for a,b in X[ok]];Rr+=[RZ2(*d_[j])+(pi if rf.random()<.5 else 0) for j in i[ok]];A.scatter('in_boats2',BG2,np.array(P_),np.array(Rr),rf.uniform(1.1,1.5,len(P_)),None,cM);log('ghats',A.tris())
# ---------------- dyers: long coloured cloths on the sand and on bamboo frames
x0,y0=PL.DYERS;B=A.Build()
for i in range(17):
    x=x0-34+i*4.1;L=rf.uniform(24,38);y=y0+rf.normal(0,1.6);t=np.linspace(-L/2,L/2,18);P=np.c_[x+.25*np.sin(t/3+i),y+t];k=Y.rdist(*P.T)>Y.RHW+3;P=P[k]
    if len(P)>4: D4.ribbon(B,P,3.1,CLO,h=.10,gz=gz,prof=[(-1.55,0),(-.8,.05),(0,.01),(.8,.06),(1.55,0)])
    R=len(B.R)-1
outm(B,'in_dye_strips',cM);B=A.Build()
for i in range(9):
    x=x0-36+i*9.;y=y0+24+rf.normal(0,1)
    if Y.rdist(x,y)<Y.RHW+8: continue
    z=G1(x,y);[B.cyl((x+e,y,z-.3),(x+e,y,z+5.4),.06,None,5,HAY) for e in(-3.6,0,3.6)];B.tube([(x-3.8,y,z+5.3),(x+3.8,y,z+5.3)],.05,4,HAY)
    for j in range(6): xx=x-3.1+j*1.22;U,V=np.meshgrid(np.linspace(-.52,.52,4),np.linspace(0,1,7),indexing='ij');B.grid(np.stack([xx+U,y+.25*np.sin(V*3+j)*V,z+5.3-V*4.9],-1),CLO,uv=np.stack([U*2,V*4],-1),rnd=rf.random())
for i in range(8): a=x0-28+i*7.5;b=y0+30.;z=G1(a,b);D4.lathe(B,[(1.3,-.1),(1.3,.9),(1.15,.9),(1.15,.7),(0,.7)],[CON,TIL][i%2],14,c=(a,b),M=A.rotz(0,(0,0,z)));D4.lathe(B,[(1.14,.72),(0,.73)],[BLU,RED,MUS,GRN][i%4],14,c=(a,b),M=A.rotz(0,(0,0,z)))
outm(B,'in_dye_frames',cM);log('dyers')
# ---------------- herds, joined
def herdg(kind,n,x,y,gap,mat,s=1.,face=None,dz=0.,Rk=1.,lv=None):
    P=[];t=0;B=A.Build();R=gap*math.sqrt(n)*.7*Rk;f=rf.uniform(0,6.28) if face is None else face
    while len(P)<n and t<5000:
        t+=1;q=np.array([x,y])+rf.normal(0,.55,2)*[R*1.2,R]
        if Y.edge(*q)>2.5 and all(np.hypot(*(q-w_))>gap*.6 for w_ in P) and np.hypot(HX[:,0]-q[0],HX[:,1]-q[1]).min()>3.5:
            z=G1(*q)-.03 if lv is None else max(G1(*q),lv-.75);P.append(q);D4.beast(B,q[0],q[1],z,f+rf.normal(0,.8),kind,rf,mat[int(rf.integers(len(mat)))],HOR,s*(1 if rf.random()>.2 else .62))
    if P: outm(B,f'in_{kind}_{int(x)}_{int(y)}',cM)
    return len(P)
na=0
for i,(x,y,p,q) in enumerate(PL.PONDS): na+=herdg('buffalo',11 if i!=4 else 6,x,y,2.6,[BUF],1.05,None,0,.8,G1(x+p*1.6,y)-1.0)
for x,y in((172,905),(140,948),(320,905),(-52,1135)): na+=herdg('buffalo',9,x,y,2.6,[BUF],1.05,None,0,1.,Y.RL)
for x,y,_ in(PL.VA,PL.VB,PL.VC,PL.VD,PL.VE): na+=herdg('cow',9,x,y,5.,[COW,COW,BUF,GOA],1.)+herdg('goat',12,x+9,y-9,2.2,[GOA,COW],1.)
na+=herdg('sheep',46,-34,150,1.7,[COW],1.)+herdg('goat',38,28,146,1.8,[GOA,BUF,COW],1.)+herdg('goat',30,-88,268,1.8,[GOA],1.)+herdg('sheep',32,-290,1140,1.7,[COW],1.)+herdg('cow',14,-250,1010,4.,[COW,GOA],1.)
B=A.Build()
for i in range(11):      # camel caravan below the fort
    a=math.radians(108+i*4.6);r=next(r_ for r_ in np.arange(97.,60.,-1.) if Y.edge(fx+r_*math.sin(a),fy+r_*math.cos(a))>4.);x,y=fx+r*math.sin(a),fy+r*math.cos(a);z=G1(x,y);D4.beast(B,x,y,z,RZ2(math.cos(a),-math.sin(a)),'camel',rf,GOA,HOR,1.,False);B.box((x,y,z+2.35),(1.5,1.3,.8),[CLO,HAY,RED][i%3],rz=-a,rnd=rf.random())
outm(B,'in_camels',cM);na+=11
for x,y,a,k in((-20,322,.4,'HERD_ELEPHANT_A'),(-150,412,1.2,'HERD_CATTLE_A'),(60,1.,0,None),(-120,1046,2.,'HERD_CATTLE_C'),(-300,1058,2.,'HERD_HORSE_A'),(-20,70,.6,'HERD_HORSE_B')):
    if k and Y.edge(x,y)>9: inst(AN2[k],x,y,a,.72 if 'ELE' in k else .85);na+=7 if 'ELE' in k else 14
BRD=A.linkcol('shared/birds.blend',['FLOCK_EGRETS','FLOCK_CROWS','FLOCK_VULTURES'])
for x,y,z,s,k in((-60,960,2,.8,'FLOCK_EGRETS'),(250,1030,2,.8,'FLOCK_EGRETS'),(-112,440,3,.8,'FLOCK_CROWS'),(0,235,48,.7,'FLOCK_CROWS'),(120,400,4,.8,'FLOCK_CROWS'),(-260,1060,4,.8,'FLOCK_CROWS'),(-20,330,20,.8,'FLOCK_VULTURES'),(150,600,6,.7,'FLOCK_EGRETS')): inst(BRD[k],x,y,rf.uniform(0,6),s,z=z);na+=dict(FLOCK_EGRETS=16,FLOCK_CROWS=24,FLOCK_VULTURES=11)[k]
log('animals',na,A.tris())
# ---------------- people
npe=0;AVG=dict(market=33,queue=30,match=30,cricket=40,audience=40,street=36,plaza=30,cafe=30,dance=36,field=22);FT=lambda a,b:G1(a,b)
def grp(k,x,y,h=0.,dz=0.,fit=True,z=None):
    global npe
    pp.group(k,(x,y,(G1(x,y) if z is None else z)+dz),h,kind='in',lod=2,coll=cM,seed=int(abs(x*7+y*3))%97,fit=FT if fit and z is None else None);npe+=AVG[k]
grp('cricket',*PL.CRICKET,0,.1,False)
for i in range(3): a=math.radians(205+i*20);grp('audience',PL.CRICKET[0]+40.5*math.cos(a),PL.CRICKET[1]+40.5*math.sin(a),math.degrees(math.atan2(-math.cos(a),-math.sin(a))),.1)
x0,y0=PL.FAIR
for k,dx,dy,h in(('market',2,-3,20),('market',-9,-4,80),('plaza',17,4,0),('plaza',-14,10,0),('dance',6,14,0),('audience',2,16,200),('street',-20,-18,60),('plaza',5,-16,30)): grp(k,x0+dx,y0+dy,h)
hd=lambda v:math.degrees(math.atan2(v[0],v[1]))
for x,y,k,h in((-34,-5.2,'queue',90),(-14,-5.2,'queue',90),(12,-5.2,'queue',-90),(34,-5.2,'queue',90),(0,4.6,'street',90),(-8,-29,'plaza',0),(18,-29,'plaza',0),(40,-22,'market',90)): p=ST_P(x,y,1.15 if y>-8 else 0);grp(k,p[0],p[1],h-math.degrees(sa),0,y<-8,p[2] if y>-8 else None)
for s,n,k,h in((16,14,'plaza',0),(33,14,'market',90),(50,14.5,'plaza',0),(80,14,'plaza',0),(92,15,'audience',180)): c=GP_(s,n);grp(k,c[0],c[1],hd(gn)+h,.02,False,zt)
P_=[];H_=[]
for i in range(230): s=rf.uniform(0,LG);n=-14+22.*rf.beta(1.1,1.7);k=int((n+14)/1.15);P_.append((*map(float,GP_(s,-14+(k+.5)*1.15)),Y.RL-.35+(k+1)*.3));H_.append(hd(-gn)+rf.normal(0,50))
pp.crowd(P_,H_,'in',21,{'stand':3,'sit':3,'squat':2,'stoop':1.5,'talk':2},lod=2,coll=cM,name='in_bathers');npe+=230
for cx,cy,R in((*PL.VA,),(*PL.VB,),(*PL.VC,),(*PL.VD,),(*PL.VE,)):
    for k,dx,dy in(('plaza',10,-8),('market',-12,8)): grp(k,cx+dx,cy+dy,rf.uniform(0,360))
fi=rf.choice(len(FLD),20,replace=False)
for i in fi: grp('field',FLD[i][0],FLD[i][1],-math.degrees(Rr[0] if 0 else .1)+rf.choice([0,180]),.15)
for x,y in((PL.KILN1[0]-6,PL.KILN1[1]-15),(PL.KILN2[0]+4,PL.KILN2[1]-17),(PL.DYERS[0]+4,PL.DYERS[1]+30),(PL.DYERS[0]-22,PL.DYERS[1]+31)): grp('field',x,y,90)
for s,sd in((60,-1),(118,1),(252,1),(300,-1)): x,y,a,_=on_line(HW,s,sd,12);grp('cafe',x,y,-math.degrees(a),.2,False)
for k,dx,dy in(('plaza',24,8),('plaza',-6,24),('market',14,27),('street',-30,6)): grp(k,fx+dx,fy+dy,30,0,False,PL.FZ)
for k,x,y in(('plaza',cx0,cy0+13),('plaza',bx0-7,by0-9),('audience',bx0-8,by0+4),('plaza',x0,y0-30)): grp(k,x,y,0)
pt=[[tuple(map(float,(on_line(RL_[k_],s+q,sd,PL.ROADS[k_][1]/2-.4)[:2]))) for q in(0,14,28)] for k_ in('R_TAJ','R_STN','R_NW','R_EAST') for sd in(-1,1) for s in np.arange(6,np.hypot(*np.diff(RL_[k_][:,:2],axis=0).T).sum()-36,34.)];pp.walkers([[(*q,G1(*q)+.05) for q in L] for L in pt],'in',seed=33,coll=cM,lod=2,at_frame=975,many=2,name='in_roadwalk');npe+=2*len(pt);log('new people about',npe);log('fill done, tris',A.tris())

# ---------------- ground cover: 9 m tiles of dry and green tufts, thorn scrub and low weeds on everything that is still bare, and tree lines on the bunds
def free(x,y,m):
    sq_,qq_=Y.sq(x,y);wi_,wl_=Y.well(x,y);k=(Y.edge(x,y)>m*.55)&(np.hypot(x,y)<1198-m)&(np.hypot(x,y)>66+m)&~((sq_>-50-m)&(sq_<304+m)&(np.abs(qq_)<172+m))&(Y.rdist(x,y)>Y.RHW+3+m)&~((wi_>-9-m)&(wi_<Y.WD+8+m)&(np.abs(wl_)<Y.WW+8+m));t_,n_=Y.st(x,y);k&=~((t_>-8-m)&(t_<Y.SLEN+14+m)&(np.abs(n_)<9.5+m))
    i=np.nonzero(k)[0];b=PL.busy(x[i],y[i],m*.5);k[i[b]]=False;i=np.nonzero(k)[0];X_,Y__=x[i],y[i];b=np.zeros(len(i),bool)
    for q in FLD: b|=(np.abs(X_-q[0])<9+m)&(np.abs(Y__-q[1])<11+m)
    b|=np.hypot(HX[:,None,0]-X_,HX[:,None,1]-Y__).min(0)<3.5+m;k[i[b]]=False;return k
GT_=[]
for k in range(6):
    B=A.Build();n=[520,420,340,520,300,240][k];c=np.c_[rf.uniform(-4.6,4.6,(n,2)),np.full(n,.0)];cl=wd.fbm(c[:,0]/2.2+k*7,c[:,1]/2.2,3,k+3)>-.12;c=c[cl];hh=rf.uniform(.35,.95,len(c))
    D4.leaves(B,c+np.c_[0*hh,0*hh,hh*.12],4,hh,[HAY,NEE,HAY,GRN,HAY,NEE][k],rf,5.,.97,.20);D4.leaves(B,c[::3],3,.45,[NEE,HAY,NEE,NEE,NEE,GRN][k],rf,3.,.9,.3)
    for j in range([2,3,5,2,6,8][k]): q=rf.uniform(-4,4,2);D4.bush(B,q[0],q[1],-.05,rf.uniform(.3,1.),rf,[NEE,HAY][j%3==2],26,.24)
    for j in range(3): q=rf.uniform(-4,4,2);D4.rock(B,q[0],q[1],-.08,rf.uniform(.12,.4),rf,MUD)
    GT_.append(B.out(f'in_tuft_{k}',MI,None))
GG_=A.group('in_src_tufts',GT_);a=np.arange(-500,500,8.);b=np.arange(70,1196,8.);X_,Y__=[q.ravel() for q in np.meshgrid(a,b,indexing='ij')];X_=X_+rf.uniform(-2,2,len(X_));Y__=Y__+rf.uniform(-2,2,len(Y__));k=np.abs(X_)<Y__*.41;X_,Y__=X_[k],Y__[k];k=free(X_,Y__,4.);X_,Y__=X_[k],Y__[k]
zz=np.array([gz(X_+i,Y__+j) for i,j in((0,0),(3.5,0),(-3.5,0),(0,3.5),(0,-3.5))]);k=np.ptp(zz,axis=0)<4.5;X_,Y__,zz=X_[k],Y__[k],zz[:,k];tx_=(zz[1]-zz[2])/7;ty_=(zz[3]-zz[4])/7
A.scatter('in_tufts',GG_,np.c_[X_,Y__,zz.mean(0)-.04],np.c_[np.arctan(ty_),-np.arctan(tx_),0*tx_],rf.uniform(.85,1.2,len(X_)),None,cM);log('tuft tiles',len(X_),A.tris())
n=5200;y=rf.uniform(75,1188,n);x=rf.uniform(-1,1,n)*y*.4142;k=(wd.fbm(x/55,y/55,3,61)>-.02);x,y=x[k],y[k];k=free(x,y,3.2);x,y=x[k],y[k];k=np.array([camfree(a,b,13,24) for a,b in zip(x,y)],bool);x,y=x[k],y[k];T_=[];O_=np.r_[TRQ,TX[:,:2]]
for a,b in zip(x,y):
    if np.hypot(O_[:,0]-a,O_[:,1]-b).min()>6.5 and (not T_ or np.hypot(*(np.array(T_)-[a,b]).T).min()>7.5): T_.append((a,b))
T_=np.array(T_);A.scatter('in_trees2',GT,np.c_[T_,gz(*T_.T)],None,rf.uniform(.6,1.15,len(T_)),rf.choice([0,1,2,3,4,5,7],len(T_),p=[.24,.14,.16,.26,.06,.08,.06]),cM);log('more trees',len(T_),A.tris())

# ---------------- the last bare spots: pilgrims on the terrace, a cattle fair, nets and boats on the far sands
for i,(k_,x,y) in enumerate((('plaza',55,725),('audience',82,748),('plaza',97,762),('market',-100,555),('street',-230,776),('cafe',-112,566))): pp.group(k_,(x,y,G1(x,y)+.03),i*70,kind='in',lod=2,coll=cM,seed=40+i,fit=lambda a,b:G1(a,b)+.03)
for i,(x,y,k) in enumerate(((335,1065,2),(390,1095,3),(362,1082,4),(318,1088,0),(372,1112,2),(-104,543,4))):
    if Y.edge(x,y)>9: e=place(MB[k],x,y,i*1.1,1.)
