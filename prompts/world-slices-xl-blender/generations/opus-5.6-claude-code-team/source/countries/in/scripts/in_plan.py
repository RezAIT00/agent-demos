"""places of the India wedge in wedge-local metres (numpy only), used by layout.height, in_land, in_town and in_fill"""
import numpy as np,math
FORT=(0.,235.);FZ=40.
HWY=[(-157,378),(-110,384),(-50,396),(0,404),(60,416),(120,432),(187.5,452)]          # highway, edge to edge
RAIL=[(-191.5,462),(-100,480),(0,506),(100,546),(200,592),(250,604)]                   # railway, edge to edge
STN=(8.,509.)
R_TAJ=[(-34,399),(-62,440),(-92,481),(-128,540),(-160,596),(-176,640),(-170,682)]      # highway to the forecourt, crosses the line
R_STN=[(40,411),(44,450),(30,488),(18,497)]
R_EAST=[(150,441),(172,500),(192,560),(203,594),(212,640),(238,676),(262,690)]          # wedding road, crosses the line, ends at the banyan
R_NW=[(-290,850),(-312,930),(-335,975),(-318,1030),(-250,1066),(-170,1078),(-100,1076),(-62,1062)]
R_ISL=[(170,1000),(205,1022),(240,1050),(275,1090),(300,1130)]
ROADS=dict(HWY=(HWY,9.),R_TAJ=(R_TAJ,5.),R_STN=(R_STN,5.),R_EAST=(R_EAST,5.),R_NW=(R_NW,4.6),R_ISL=(R_ISL,3.6))
CANAL=[(-455,1099),(-380,1086),(-300,1092),(-220,1120),(-140,1134),(-70,1152),(-20,1160)];CW=4.2;CL=-.55         # half width, water level
VA=(-94.,430.,30.);VB=(112.,490.,32.);VC=(-352.,1008.,42.);VD=(232.,1046.,32.);VE=(48.,350.,26.)               # villages: x, y, radius
PONDS=[(-66.,452.,13.,9.),(140.,512.,14.,9.),(-384.,1040.,17.,11.),(202.,1068.,13.,9.),(0.,112.,15.,11.),(-262.,968.,20.,13.)]    # x, y, half axes
CRICKET=(66.,592.);FAIR=(-52.,530.);KILN1=(-172.,1160.);KILN2=(-92.,328.);BANYAN=(262.,712.);DYERS=(236.,936.);CHHAT=(0.,112.)
GROVES=[(214,676,15),(196,650,13),(232,744,16),(292,756,15),(128,570,13),(-128,600,12),(-150,440,14),(80,384,10),(-420,1068,16),(-300,1130,18),(-108,1112,14),(300,1020,18),(262,1100,20),(190,960,14),(-40,342,14),(-205,560,13)]
GHAT=(-2.,1028.,-44.,1114.)            # west bank, from the marble terrace up the river
# finds in the cut faces: kind, r (rim: metres of arc), depth below the ground, half width, half height of the opening (0 = no opening)
FINDS=dict(**{'in':[('street',812,9.5,14.,3.9),('hoard',640,6,0,0),('wells',764,4,0,0),('elephant',884,13,0,0),('urns',586,6.5,0,0),('temple',968,11,10.,4.2),('street',470,9.,9.,3.4),('boat',1080,12,0,0),('hall',906,33,30,7.),('stegodon',1012,31,16.,6.4),('hall',520,30,19,5.5),
    ('cavern',1092,92,26,8.),('drift',930,76,28,2.8),('drift',952,84,20,2.7),('cavern',640,74,17,6.),('elephant',1130,24,0,0),('stegodon',770,70,17.,6.6)]},
 out=[('granary',684,10.,15.,3.9),('hoard',724,7.,0,0),('wells',640,4,0,0),('elephant',596,12,0,0),('urns',838,6,0,0),('temple',540,11,10.,4.2),('boat',470,10,0,0),('hall',770,32,30,7.),('stegodon',930,28,16.,6.4),('bath',1040,12,22.,4.6),
    ('cavern',880,84,28,8.5),('drift',1080,72,27,2.8),('drift',1060,80,19,2.7),('stegodon',660,66,16.,6.2),('cavern',540,56,14,5.),('urns',1120,7,0,0)],
 rim=[('hall',-60,30,27,6.8),('stegodon',-335,34,16.,6.4),('stegodon',245,31,16.,6.4),('potters',-300,10,16.,3.9),('elephant',-240,13,0,0),('wells',-190,4,0,0),('hoard',-150,7,0,0),('temple',200,11,10.,4.2),('urns',250,6.5,0,0),('boat',300,12,0,0),('potters',-392,9.5,10.,3.6),
    ('cavern',90,88,28,8.5),('drift',-190,78,28,2.8),('drift',-214,86,19,2.7),('cavern',-380,96,22,7.),('cavern',385,80,18,6.5),('stegodon',-42,88,17.,6.6),('elephant',392,14,0,0)])
def near(L,x,y,R):
    """distance to a polyline (up to R) and the share of the way along it"""
    L=np.asarray(L,float)[:,:2];x=np.asarray(x,float);y=np.asarray(y,float);D=np.full(x.shape,1e9).ravel();S=np.zeros(D.shape);X,Y=x.ravel(),y.ravel();t=np.r_[0,np.cumsum(np.hypot(*np.diff(L,axis=0).T))]
    for i in range(len(L)-1):
        a,b=L[i],L[i+1];lo,hi=np.minimum(a,b)-R,np.maximum(a,b)+R;k=np.nonzero((X>lo[0])&(X<hi[0])&(Y>lo[1])&(Y<hi[1]))[0]
        if not len(k): continue
        u=b-a;q=np.clip(((X[k]-a[0])*u[0]+(Y[k]-a[1])*u[1])/(u@u),0,1);d=np.hypot(X[k]-a[0]-u[0]*q,Y[k]-a[1]-u[1]*q);m=d<D[k];k=k[m];D[k]=d[m];S[k]=(t[i]+q[m]*(t[i+1]-t[i]))/t[-1]
    return D.reshape(x.shape),S.reshape(x.shape)
def sline(L,step=2.,n=14):
    q=np.array(L,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))];tt=np.linspace(0,t[-1],max(3,int(t[-1]/step)+1));P=np.stack([np.interp(tt,t,q[:,i]) for i in range(q.shape[1])],1)
    for _ in range(n): P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    return P
_a=np.linspace(math.radians(8),math.radians(330),90);_r=np.interp(np.linspace(0,1,90),[0,.10,.9,1.],[92,84,54,41.]);RAMP=np.c_[FORT[0]+_r*np.sin(_a),FORT[1]+_r*np.cos(_a)];RZ_=np.interp(np.linspace(0,1,90),[0,.04,.96,1.],[2.2,3.,FZ-.5,FZ])     # road that winds up to the gate
_S={k:sline(v[0]) for k,v in ROADS.items()};_RL=sline(RAIL);_CN=sline(CANAL)
def smooth(a_,b_,x): t=np.clip((x-a_)/(b_-a_),0,1);return t*t*(3-2*t)
def shape(x,y,z,fbm):
    """hill, beds, ponds and canal on top of the plain"""
    x=np.asarray(x,float);y=np.asarray(y,float);dx,dy=x-FORT[0],y-FORT[1];d=np.hypot(dx,dy);k=d<112
    if k.any():
        X,Y_,D=x[k],y[k],d[k];an=np.arctan2(dx[k],dy[k]);w=D*(1+.10*fbm(np.cos(an)*1.6,np.sin(an)*1.6,3,31))+3.5*fbm(X/17,Y_/17,4,32);h=1-smooth(37,88,w);h=h+.06*np.sin(h*math.pi*6)*(h>.04)*(h<.96)+.05*fbm(X/8,Y_/8,4,33)*(h>.03)*(h<.97)
        zz=z[k]*(1-smooth(0,.05,h))+(1.4+(FZ-1.4)*np.clip(h,0,1))*smooth(0,.05,h);b,s=near(RAMP,X,Y_,14.);zr=np.interp(s,np.linspace(0,1,90),RZ_);f=1-smooth(3.6,9.5,b);zz=zz*(1-f)+zr*f;z=z.copy();z[k]=zz
    for n_,(L,w) in ROADS.items():
        b,s=near(_S[n_],x,y,w+9);f=1-smooth(w*.62,w+7,b);z=z*(1-f)+(1.75 if n_=='HWY' else 1.25)*f
    b,s=near(_RL,x,y,16);f=1-smooth(3.2,12,b);z=z*(1-f)+(2.0*f if True else 0)
    f=1-smooth(24,32,np.maximum(np.abs((x-STN[0])*.966+(y-STN[1])*.259)-52,0)+np.abs(-(x-STN[0])*.259+(y-STN[1])*.966)*1.3);z=z*(1-f)+1.9*f
    b,s=near(_CN,x,y,22);f=1-smooth(CW+3,CW+12,b);z=z*(1-f)+1.5*f;f=1-smooth(CW-1.6,CW+1.6,b);z=z*(1-f)+(-2.2)*f
    for a,b_,p,q in PONDS: e=np.hypot((x-a)/p,(y-b_)/q)*(1+.10*fbm(x/9,y/9,2,41));f=1-smooth(.78,1.22,e);z=z*(1-f)+(-1.6)*f
    for a,b_,R in((*CRICKET,42),(*FAIR,26)): f=1-smooth(R-4,R+10,np.hypot(x-a,y-b_));z=z*(1-f)+1.35*f
    return z
def clearance(x,y):
    """metres to the nearest thing where a field, a hut or a tree must not stand (negative inside)"""
    x=np.asarray(x,float);y=np.asarray(y,float);c=np.hypot(x-FORT[0],y-FORT[1])-93
    for n_,(L,w) in ROADS.items(): c=np.minimum(c,near(_S[n_],x,y,40)[0]-w*.75)
    c=np.minimum(c,near(_RL,x,y,40)[0]-6);c=np.minimum(c,near(_CN,x,y,40)[0]-CW-3.5);c=np.minimum(c,np.maximum(np.abs((x-STN[0])*.966+(y-STN[1])*.259)-66,np.abs(-(x-STN[0])*.259+(y-STN[1])*.966)-17))
    for a,b,p,q in PONDS: c=np.minimum(c,(np.hypot((x-a)/(p+5),(y-b)/(q+5))-1)*(q+5))
    for a,b,R in((*CRICKET,40),(*FAIR,25),(*BANYAN,17),(KILN1[0],KILN1[1],24),(KILN2[0],KILN2[1],25)): c=np.minimum(c,np.hypot(x-a,y-b)-R)
    return np.minimum(c,np.maximum(np.abs(x-DYERS[0])-44,np.abs(y-DYERS[1])-24))
_G=None
def grids(height,cache):
    """height and clearance on a 1 m grid, cached; replaces thousands of slow single calls. returns gz(x,y)"""
    global _G
    import hashlib,os
    d=os.path.dirname(os.path.abspath(__file__));h=hashlib.md5(b''.join(open(d+'/'+f,'rb').read() for f in('in_plan.py','layout.py'))).hexdigest()[:10];f=f'{cache}grid_{h}.npz'
    if os.path.exists(f): q=np.load(f);Z,C=q['z'],q['c']
    else:
        X,Q=np.meshgrid(np.arange(-502,503.),np.arange(50,1206.));Z=np.concatenate([height(a,b) for a,b in zip(np.array_split(X,8),np.array_split(Q,8))]).astype('f');C=clearance(X,Q).astype('f')
        for o in os.listdir(cache):
            if o.startswith('grid_') and o.endswith('.npz'): os.remove(cache+o)
        np.savez(f,z=Z,c=C)
    def samp(A):
        def g(x,y):
            x=np.atleast_1d(np.asarray(x,float));y=np.atleast_1d(np.asarray(y,float));i=np.clip(y-50,0,A.shape[0]-1.001);j=np.clip(x+502,0,A.shape[1]-1.001);a=i.astype(int);b=j.astype(int);u=i-a;v=j-b;return (A[a,b]*(1-u)+A[a+1,b]*u)*(1-v)+(A[a,b+1]*(1-u)+A[a+1,b+1]*u)*v
        return g
    _G=samp(C);return samp(Z)
def busy(x,y,m=0.):
    x=np.atleast_1d(np.asarray(x,float));y=np.atleast_1d(np.asarray(y,float));return (_G(x,y) if _G else clearance(x,y))<m

# the big ones (CONTRACT point 11): side, place along the face, height of the floor, outline (x, roof, floor) in metres, x to the right for someone outside
BIG=[]      # filled by in_land.py (needs Blender)
def big_():
    import a4deep as DP
    B=DP.Big
    return [
    B('in',932,-107,[(-84,16,8),(-74,34,4),(-60,46,1),(-46,63,0),(-28,74,-1),(-8,84,-2),(14,80,-2),(32,70,0),(48,52,0),(62,45,2),(74,28,5),(84,14,9)],36,3,.8,.6,.02,.03,.14,'stepcity'),
    B('in',716,-112,[(-86,14,6),(-72,27,1),(-52,33,0),(-30,38,0),(-6,41,-1),(18,37,-1),(42,35,0),(62,25,1),(76,20,3),(86,10,6)],38,7,1.,.4,.02,.10,.14,'cavetemple',(0,24)),
    B('in',486,-268,[(-72,204,186),(-64,212,172),(-52,212,171),(-50,212,149),(-40,211,148),(-38,210,118),(-29,208,117),(-27,206,82),(-18,203,80),(-16,203,42),(-9,203,40),(-7,203,1),(8,204,0),(10,205,46),(19,206,48),(21,207,90),(30,210,92),(32,212,128),(43,213,130),(45,212,157),(56,210,159),(58,206,180),(70,200,186)],34,13,.7,.35,.05,.04,.10,'diamonds'),
    B('out',946,-90,[(-86,13,6),(-76,26,2),(-58,35,0),(-36,44,-1),(-12,50,-2),(12,52,-2),(34,45,-1),(54,38,0),(70,26,2),(86,12,7)],38,17,1.4,.5,.0,.08,.14,'floodpalace',(18,26)),
    B('out',648,-97,[(-80,12,6),(-68,24,2),(-48,27,0),(-24,34,0),(0,38,-1),(22,33,0),(46,29,0),(66,22,2),(80,11,7)],27,23,1.3,.4,.02,.06,.14,'treasure',(26,20)),
    B('out',562,-256,[(-86,11,8),(-74,28,3),(-56,42,0),(-34,49,-2),(-10,58,-3),(16,54,-3),(36,46,-2),(56,35,0),(72,24,4),(86,11,9)],38,29,1.7,.8,.05,.12,.16,'linga',(28,24)),
    B('rim',-304,-54,[(-80,12,6),(-68,25,2),(-46,31,0),(-20,35,-1),(8,36,-1),(34,32,0),(56,26,1),(70,20,3),(80,10,6)],29,31,1.3,.4,.02,.04,.14,'buddha',(0,20)),
    B('rim',166,-65,[(-76,16,8),(-68,27,3),(-60,41,1),(-44,38,0),(-30,55,-1),(-10,49,-1),(6,61,-1),(24,52,-1),(33,37,0),(48,44,0),(60,26,2),(76,15,8)],36,37,1.4,.7,.06,.07,.13,'kailasa',(0,20)),
    B('rim',-20,-104,[(-80,9,6),(-68,17,2),(-52,21,0),(-34,27,-1),(-14,24,0),(8,30,-1),(28,25,0),(48,22,1),(66,16,2),(80,9,6)],27,41,1.6,.7,.04,.06,.14,'coalfire',(26,30))]
# beds that lie back 1-3 m and hold the middle-sized things: side, r, z, half length, half height, depth
LENS=[('in',330,-108,52,8,1.8),('in',1088,-104,52,7,2.0),('in',640,-168,46,7,1.5),('in',760,-206,48,8,1.3),('in',330,-250,46,8,1.3),
 ('out',330,-120,50,8,1.9),('out',776,-152,50,8,1.4),('out',1090,-104,46,7,1.7),('out',790,-216,46,8,1.3),('out',392,-250,44,8,1.4),
 ('rim',330,-92,50,8,1.8),('rim',-420,-88,38,7,1.6),('rim',-160,-86,36,6,1.8),('rim',428,-56,30,6,1.4)]
