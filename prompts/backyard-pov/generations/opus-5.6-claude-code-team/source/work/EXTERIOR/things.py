"""Everything fixed to the wall and roof: light, tap, outlet, meter, dryer vent, dish, cables, AC unit."""
from kit import *; from house import *; import ground
A=np.array
def fixtures(roofP,gutz):
    r=np.random.default_rng(12)
    # ---- porch light: jelly-jar lamp
    x,z=LIGHTX,LIGHTZ; box('trim',x-.062,x+.062,.000,.021,z-.062,z+.062,.004,dirt=.3); lathe('black',(x,.021,z),(0,1,0),[(0,.056),(.010,.055),(.016,.046),(.020,.024),(.055,.019),(.060,.019)],28,dirt=.2)
    c=A((x,.098,z)); lathe('black',c,(0,0,1),[(-.012,.050),(.016,.051),(.022,.049),(.040,.040),(.052,.022),(.056,.0)],28,dirt=.35,cap=False); lathe('jar',c,(0,0,-1),[(.004,.038),(.02,.040),(.07,.0415),(.115,.040),(.136,.032),(.146,.017),(.149,.0)],28,cap=False)
    for k in range(6): t=k*math.pi/3+.2; d=A((math.cos(t),math.sin(t),0)); tube('black',spline([c+d*.049+(0,0,-.010),c+d*.0505+(0,0,-.08),c+d*.047+(0,0,-.128),c+d*.026+(0,0,-.158),c+(0,0,-.166)],5),.0019,6)
    t=np.linspace(0,2*np.pi,40); 
    for h in (-.045,-.09): tube('black',np.c_[c[0]+.0512*np.cos(t),c[1]+.0512*np.sin(t),np.full(40,c[2]+h)],.0019,6,cap=False)
    # ---- hose bib
    x,z=BIB; lathe('brass',(x,-.004,z),(0,1,0),[(0,.029),(.008,.029),(.011,.026),(.012,.013),(.052,.0125)],24,dirt=.3); lathe('brass',(x,.050,z),(0,1,-.10),[(-.004,.0165),(.030,.0165)],6,dirt=.25)
    tube('brass',spline([(x,.066,z+.001),(x,.088,z-.003),(x,.100,z-.016),(x,.1045,z-.034)],6),A([.0135]*18+[.0135]),14,dirt=.3); lathe('brass',(x,.1045,z-.026),(0,.03,-1),[(0,.0160),(.002,.0172),(.013,.0172),(.0135,.0150),(.026,.0150),(.0265,.0115)],20,dirt=.35)
    s=A((0,.55,.83)); o=A((x,.078,z+.008)); lathe('brass',o,s,[(0,.0125),(.020,.0125),(.021,.015),(.032,.015),(.034,.0065),(.052,.0065)],12,dirt=.25); h=o+s/np.linalg.norm(s)*.050; u,v,a=frame(s); tt=np.linspace(0,2*np.pi,49); rr=.0255+.0022*np.cos(6*tt); tube('red',h+rr[:,None]*(np.cos(tt)[:,None]*u+np.sin(tt)[:,None]*v),.0042,8,cap=False)
    for k in range(3): t=k*math.pi/3+.3; d=math.cos(t)*u+math.sin(t)*v; tube('red',[h-d*.025,h,h+d*.025],.0036,7)
    lathe('brass',h,s,[(-.003,.009),(.004,.009),(.007,.005)],10)
    # ---- outlet with a bubble cover
    x,z=OUTLET; box('grey',x-.041,x+.041,-.002,.026,z-.064,z+.064,.004,dirt=.25); box('grey',x-.036,x+.036,.024,.070,z-.056,z+.054,.012,dirt=.35,seg=3); box('grey',x-.030,x+.030,.022,.030,z+.054,z+.062,.002); tube('grey',[(x,.012,z-.064),(x,.012,-.05),(x,.012,-.16)],.0105,12,dirt=.4)
    # ---- meter, conduit, mast, weatherhead, network box
    x,z=METER; box('grey',x-.125,x+.125,-.004,.105,z-.28,z+.18,.006,.1,w=.002,dirt=.2); lathe('grey',(x,.103,z+.03),(0,1,0),[(0,.097),(.018,.097),(.020,.088)],32,dirt=.2); lathe('meterglass',(x,.118,z+.03),(0,1,0),[(0,.083),(.055,.080),(.078,.070),(.088,.050),(.091,.0)],32,cap=False); lathe('pvc',(x,.112,z+.03),(0,1,0),[(0,.080),(.02,.079),(.022,.055),(.040,.054),(.041,.0)],32,cap=False); box('dark',x-.035,x+.035,.150,.1535,z+.030,z+.055,.0005)
    tube('grey',[(x,.055,z-.28),(x,.055,.4),(x,.055,-.25)],.024,14,dirt=.3); lathe('grey',(x,.055,z+.18),(0,0,1),[(0,.036),(.03,.036),(.032,.031)],16); P=[(x,.055,z+.2),(x,.058,2.3),(x,.085,2.74),(x,.100,3.0),(x,.115,3.5),(x,.12,3.96)]; tube('galv',spline(P,5),.0302,16,dirt=.25)
    for q in (.95,2.05): box('galv',x-.045,x+.045,.0,.085,q-.011,q+.011,.002,dirt=.4) if q>1.8 else box('galv',x-.036,x+.036,.0,.080,q-.010,q+.010,.002,dirt=.4)
    s=(EAVE_Y-.11)/((EAVE_Y-RIDGE_Y)/RL); o=roofP(x,s,.012); lathe('rubber',o-(0,0,.035),(0,0,1),[(0,.095),(.045,.07),(.075,.045),(.10,.033)],20); c=A((x,.12,3.955)); lathe('galv',c,(0,.0,1),[(-.02,.036),(.02,.038),(.05,.045),(.078,.030),(.085,.0)],18,dirt=.3,cap=False); box('galv',x-.034,x+.034,.115,.200,3.955,4.012,.012,seg=3,dirt=.2)
    e=A((x,.16,3.82)); lathe('galv',(x,.10,3.82),(0,1,0),[(0,.036),(.012,.036),(.014,.010),(.05,.010)],12); tube('galv',e+np.c_[np.zeros(17),.013*np.cos(np.linspace(0,2*np.pi,17)),.013*np.sin(np.linspace(0,2*np.pi,17))],.004,7,cap=False)
    for k in (-1,0,1): tube('cable',spline([(x+k*.018,.195,3.965),(x+k*.024,.26,3.90),(x+k*.03,.29,3.78),(x+k*.02,.25,3.74),(x+k*.008,.20,3.80),e+(0,.012,0)],7),.0052,7)
    bx,bz=5.80,1.28; box('grey',bx-.105,bx+.105,.0,.088,bz-.145,bz+.145,.008,dirt=.2); box('grey',bx-.107,bx+.107,.030,.034,bz-.147,bz+.147,.001)
    # ---- dryer vent, three flaps, one stuck open, lint
    x,z=DRYER; box('pvc',x-.105,x+.105,.0,.016,z-.105,z+.105,.004,dirt=.35); 
    for s_ in (-1,1): box('pvc',x+s_*.088-.004,x+s_*.088+.004,.014,.062,z-.085,z+.085,.002,dirt=.3)
    box('pvc',x-.092,x+.092,.014,.066,z+.080,z+.088,.002,dirt=.4); add('dark',[(x-.085,.018,z-.085),(x+.085,.018,z-.085),(x+.085,.018,z+.085),(x-.085,.018,z+.085)],[(0,1,2,3)])
    for k,an in enumerate((9,31,12)): t=z+.078-k*.055; box('pvc',x-.083,x+.083,.050,.053,t-.056,t,.0008,rot=Matrix.Rotation(math.radians(an),3,'X'),piv=(x,.05,t),w=.0008,dirt=.45)
    # ---- satellite dish on the roof edge, facing -X and up
    o=roofP(-4.55,.95,.016); box('grey',o[0]-.07,o[0]+.07,o[1]-.09,o[1]+.09,o[2]-.002,o[2]+.006,.002,rot=Matrix.Rotation(-.40,3,'X'),piv=o,dirt=.3); m=o+A((.02,.0,.42)); tube('galv',spline([o,o+(0,0,.10),o+(.0,.0,.26),m],5),.021,12,dirt=.3)
    ax=A((-.80,.10,.60)); ax/=np.linalg.norm(ax); up=np.cross(np.cross(ax,(0,0,1)),ax); up/=np.linalg.norm(up); sd=np.cross(ax,up); V=[];n=32;q=7
    for i in range(q): 
        for j in range(n): t=j/n*2*np.pi; f=i/(q-1); V.append(m+ax*(.03+.075*f*f)+sd*np.cos(t)*.235*f+up*np.sin(t)*.265*f)
    F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(q-1) for j in range(n)]; add('grey',V,F,dirt=.3); tube('grey',[m+ax*.105+sd*.235*math.cos(t)+up*.265*math.sin(t) for t in np.linspace(0,2*np.pi,49)],.004,6,cap=False)
    l=m+ax*.40-up*.20; tube('grey',[m+ax*.03-up*.26,m+ax*.22-up*.27,l],.011,8); lathe('grey',l,(-ax+up*.45),[(-.05,.022),(.0,.022),(.004,.031),(.035,.033),(.040,.028)],16,dirt=.2)
    # ---- coax: dish -> roof -> round the gutter -> soffit -> down beside the living window -> in near the TV outlet
    def cable(P,seg=6,rad=.0034,g='cable'): tube(g,spline(P,seg),rad,7,cap=False)
    g0=float(gutz(-4.3)); W=[tuple(l-ax*.03),tuple(m-up*.24+ax*.05),tuple(m-(0,.02,.30)),tuple(o+A((.05,.03,.03)))]+[tuple(roofP(-4.5+.05*k+.02*math.sin(k*2.1),.95-.19*k,.028)) for k in range(1,6)]+[(-4.27,.655,2.880+g0),(-4.27,.654,2.80+g0),(-4.265,.612,2.742+g0),(-4.26,.54,2.703),(-4.25,.40,2.7085),(-4.22,.20,2.706),(-4.20,.045,2.700),(-4.198,.027,2.64)]; cable(W)
    # down the wall: bumps over every lap, staples now and then, a bit slack between them
    def wally(z): v=((z-ZB)/EXPO)%1.; return .0042-.0118*v+.0036
    x0=-3.375; pts=[(-4.198,.026,2.64)]; 
    for k,t in enumerate(np.linspace(0,1,9)[1:]): pts.append((-4.198+(x0+4.198)*t,.0262+(.004 if k%2 else 0),2.622-.012*math.sin(t*math.pi*4)*(k%2)-.03*(t>.95)))
    zz=np.arange(2.55,.42,-.0375); r2=np.random.default_rng(3); pts+= [(x0+.008*math.sin(q*2.3)+.004*math.sin(q*7.1),max(wally(q),wally(q-.012))+.0012+(.005 if r2.random()<.2 else 0),q) for q in zz]; pts+=[(x0+.02,.0085,.40),(x0+.10,.0085,.375)]
    for t in np.linspace(0,1,26)[1:]: pts.append((x0+.10+(-1.27-x0-.10)*t,.0085+.002*math.sin(t*40),.372-.011*abs(math.sin(t*math.pi*5))-.012*t))
    pts+=[(-1.253,.012,.345),(-1.250,.004,.330),(-1.250,-.02,.325)]; cable(pts,4); lathe('grey',(-1.25,-.002,.327),(0,1,0),[(0,.017),(.006,.016),(.009,.009)],14,dirt=.5)
    for q in (2.42,2.06,1.70,1.33,.98,.62): c_=x0+.008*math.sin(q*2.3)+.004*math.sin(q*7.1); box('pvc',c_-.0065,c_+.0065,wally(q)-.003,wally(q)+.0068,q-.004,q+.004,.0015,dirt=.3)
    for t in np.linspace(.03,.97,6): xx=x0+.10+(-1.27-x0-.10)*t; box('pvc',xx-.004,xx+.004,.001,.0135,.372-.011*abs(math.sin(t*math.pi*5))-.012*t-.0065,.372-.011*abs(math.sin(t*math.pi*5))-.012*t+.0065,.0015,dirt=.3)
    # phone cable from the fascia eye bolt to the network box
    lathe('galv',(7.05,.516,2.80),(0,1,0),[(0,.005),(.012,.005)],8); cable([(7.05,.54,2.80),(7.05,.60,2.735),(7.04,.53,2.700),(7.0,.42,2.706),(6.6,.20,2.704),(6.2,.05,2.700),(5.9,.028,2.66),(5.83,.026,2.58),(5.82,.012,2.2),(5.81,.012,1.8),(5.80,.012,1.5),(5.80,.03,1.42)],8,.003,'grey')
    # ---- AC condenser
    a,b,c0,d=AC; cx,cy=(a+b)/2,(c0+d)/2; h=.37; z0=-.128; z1=z0+.80; gx,gy=cx-.01,cy+.015
    box('beige',gx-h,gx+h,gy-h,gy+h,z0+.02,z0+.075,.006,dirt=.6); box('dark',gx-h+.035,gx+h-.035,gy-h+.035,gy+h-.035,z0+.05,z1-.03,0)
    for sx in (-1,1):
        for sy in (-1,1): box('beige',gx+sx*(h-.022)-.022,gx+sx*(h-.022)+.022,gy+sy*(h-.022)-.022,gy+sy*(h-.022)+.022,z0+.05,z1-.02,.008,.2,dirt=.25)
    for k in range(27):
        q=z0+.095+k*.0245
        for s_ in (-1,1): 
            box('beige',gx-h+.03,gx+h-.03,gy+s_*(h-.012)-.006,gy+s_*(h-.012)+.006,q-.0055,q+.0055,.001,.15,rot=Matrix.Rotation(math.radians(-32*s_),3,'X'),w=.0016,dirt=.3,seed=k)
            box('beige',gx+s_*(h-.012)-.006,gx+s_*(h-.012)+.006,gy-h+.03,gy+h-.03,q-.0055,q+.0055,.001,.15,rot=Matrix.Rotation(math.radians(32*s_),3,'Y'),w=.0016,dirt=.3,seed=k)
    t=np.linspace(0,2*np.pi,49); 
    for (x0_,x1_,y0_,y1_) in ((-h,h,-h,-.285),(-h,h,.285,h),(-h,-.285,-.285,.285),(.285,h,-.285,.285)): box('beige',gx+x0_,gx+x1_,gy+y0_,gy+y1_,z1-.035,z1,.006,dirt=.45)
    for k,rr in enumerate(np.linspace(.05,.30,9)): tube('black',np.c_[gx+rr*np.cos(t),gy+rr*np.sin(t),np.full(49,z1+.012-.02*(rr/.3)**2)],.0022,5,cap=False)
    for k in range(6): w=k*math.pi/6; dv=A((math.cos(w),math.sin(w),0)); tube('black',[A((gx,gy,z1+.010))-dv*.30-(0,0,.016),A((gx,gy,z1+.010)),A((gx,gy,z1+.010))+dv*.30-(0,0,.016)],.003,6)
    lathe('beige',(gx,gy,z1+.004),(0,0,1),[(0,.05),(.012,.048),(.014,.0)],20,cap=False); box('beige',gx-.12,gx+.12,gy+h-.002,gy+h+.004,z0+.60,z0+.70,.002,dirt=.2)
    tube('rubber',spline([(gx+.25,gy-h+.01,z0+.20),(gx+.27,.22,z0+.17),(gx+.28,.10,z0+.21),(gx+.28,.03,z0+.33),(gx+.28,-.01,z0+.36)],7),.021,10,dirt=.3); tube('copper',spline([(gx+.19,gy-h+.01,z0+.15),(gx+.20,.22,z0+.13),(gx+.21,.10,z0+.18),(gx+.22,.03,z0+.32),(gx+.22,-.01,z0+.35)],7),.006,8)
    qx,qz=-4.22,1.16; box('grey',qx-.07,qx+.07,.0,.085,qz-.12,qz+.12,.005,dirt=.25); box('grey',qx-.074,qx+.074,.083,.090,qz-.125,qz+.10,.002,dirt=.2); tube('cable',spline([(qx,.045,qz-.12),(qx,.05,qz-.30),(qx-.03,.07,qz-.62),(qx-.12,.13,z0+.42),(gx+h-.10,gy-h+.02,z0+.40)],9),.0105,9,dirt=.4)
