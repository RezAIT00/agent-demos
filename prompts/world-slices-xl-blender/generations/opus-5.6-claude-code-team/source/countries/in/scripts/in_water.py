"""edge of the Yamuna: water hyacinth, buffaloes, washers, saris drying on the sand, sand-bank birds. Needs in_fill2 (rf, MI, D4, G1)"""
# ------------ shore line
r7=np.random.default_rng(71);X=r7.uniform(-120,430,60000);Q=r7.uniform(840,1190,60000);k=(np.hypot(X,Q)<1186)&(Y.edge(X,Q)>5);X,Q=X[k],Q[k];d=Y.rdist(X,Q);k=d<Y.RHW+26;X,Q,d=X[k],Q[k],d[k];zb=gz(X,Q);WLV=Y.RL
def shore(lo,hi,n,gap,seed=0):
    """n places where the ground lies between lo and hi metres above the water, at least gap apart"""
    i=np.nonzero((zb-WLV>lo)&(zb-WLV<hi))[0];q=np.random.default_rng(seed).permutation(i);P=[]
    for a in q:
        if len(P)>=n: break
        if all((X[a]-x)**2+(Q[a]-y)**2>gap*gap for x,y,_ in P): P.append((X[a],Q[a],zb[a]))
    return np.array(P).reshape(-1,3)
def tow(x,y):      # direction to the open water
    i=int(np.hypot(Y.RP[:,0]-x,Y.RP[:,1]-y).argmin());v=Y.RP[i]-[x,y];return v/max(np.hypot(*v),1e-6)
# ------------ water hyacinth and reeds
HYA=[]
for k_ in range(3):
    B=A.Build();n=150;a=r7.uniform(0,2*pi,n);q=2.6*np.sqrt(r7.random(n))*(1+.35*np.sin(a*3+k_));P=np.c_[q*np.cos(a)*1.5,q*np.sin(a),r7.uniform(.03,.22,n)];D4.leaves(B,P,3,.21,NEE,r7,1.1,.55,.5);D4.leaves(B,P[::9]+[0,0,.12],3,.10,GN_ if 'GN_' in globals() else MUS,r7,1.,.9,.3);HYA.append(B.out(f'in_hyacinth_{k_}',MI,None))
for k_ in range(2):
    B=A.Build();n=90;P=np.c_[r7.normal(0,.9,n),r7.normal(0,.6,n),r7.uniform(.0,.4,n)];[B.tube([(*p[:2],-.4),(p[0]+r7.normal(0,.12),p[1]+r7.normal(0,.12),1.1),(p[0]+r7.normal(0,.35),p[1]+r7.normal(0,.35),r7.uniform(1.6,2.6))],[.022,.018,.005],3,HAY if i%3==0 else NEE,rnd=r7.random()) for i,p in enumerate(P)];HYA.append(B.out(f'in_reeds_{k_}',MI,None))
GH=A.group('in_src_hyacinth',HYA);a=shore(-1.3,-.12,230,3.2,1);b=shore(-.10,.12,90,4.,2);P=np.r_[a,b];P[:len(a),2]=WLV+.0;P[len(a):,2]=np.maximum(P[len(a):,2],WLV-.1);A.scatter('in_riverweed',GH,P,r7.uniform(0,2*pi,len(P)),r7.uniform(.7,1.4,len(P)),np.r_[r7.integers(0,3,len(a)),r7.integers(3,5,len(b))],cM);log('river weed',len(P))
# ------------ saris on the sand, washing stones
B=A.Build();P=shore(.15,1.3,85,5.,3)
for i,(x,y,z) in enumerate(P):
    v=tow(x,y);v=np.array([-v[1],v[0]])*math.cos(.5*math.sin(i))+v*math.sin(.5*math.sin(i));L=r7.uniform(4.,6.2);t=np.linspace(-L/2,L/2,9);q=np.c_[x+v[0]*t,y+v[1]*t]
    for j in range(int(r7.integers(1,4))): w=np.array([-v[1],v[0]])*1.45*j;D4.ribbon(B,q+w,1.15,CLO,h=.07,gz=gz,prof=[(-.57,0),(-.3,.03),(0,.0),(.3,.035),(.57,0)])
outm(B,'in_sand_saris',cM);B=A.Build();DH=shore(-.35,-.05,34,7.,4)
for x,y,z in DH: v=tow(x,y);D4.rock(B,x+v[0]*.7,y+v[1]*.7,WLV+.05,r7.uniform(.45,.7),r7,STE,.6);B.box((x-v[0]*1.6,y-v[1]*1.6,float(G1(x-v[0]*1.6,y-v[1]*1.6))+.22),(.8,.55,.42),CLO,rz=r7.uniform(0,3),bev=.1)
outm(B,'in_wash_stones',cM)
# ------------ washers, bathers, buffaloes in the shallows
f_=[]
for x,y,z in DH: v=tow(x,y);f_.append((x,y,max(z,WLV-.45),math.degrees(math.atan2(v[0],v[1]))+r7.normal(0,25)))
f_=np.array(f_);folk('in_washers',f_[:,:2],f_[:,2],list(f_[:,3]),{'stoop':4,'stand':2,'wave':1,'talk':1},31)
P=shore(.05,.9,46,4.,5);folk('in_shorefolk',P[:,:2],P[:,2],list(r7.uniform(0,360,len(P))),{'stand':2,'sit':3,'walk':1,'talk':2},32)
B=A.Build();C=shore(-1.0,-.45,7,45.,6)
for x,y,z in C:
    for j in range(int(r7.integers(4,8))): a,b=x+r7.normal(0,3.6),y+r7.normal(0,3.6);D4.beast(B,a,b,WLV-r7.uniform(.75,1.0),r7.uniform(0,6.28),'buffalo',r7,BUF,BLK,1.05,graze=False)
outm(B,'in_river_buffalo',cM)
# ------------ egrets and storks on the banks
B=A.Build()
for x,y,z in shore(-.2,.35,70,5.,7):
    s=r7.uniform(.8,1.3);a=r7.uniform(0,6.28);M=A.rotz(a,(x,y,max(z,WLV-.1)),s);[B.cyl((e*.05,0,0),(e*.04,0,.42),.012,None,4,BLK,M=M) for e in(-1,1)];B.tube([(0,-.28,.46),(0,-.05,.52),(0,.16,.56)],[.02,.11,.05],6,WHI,M=M);B.tube([(0,.14,.56),(0,.24,.70),(0,.16,.84),(0,.24,.95)],[.04,.025,.022,.034],5,WHI,M=M);B.cyl((0,.26,.95),(0,.44,.92),.016,.003,4,HAY,M=M)
outm(B,'in_egrets',cM);log('river life',A.tris())
