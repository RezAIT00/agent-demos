import in_plan as PL
gz=PL.grids(lambda x,y:Y.height(x,y,wd.fbm),CA);log('grids')
# ------------ houses: 14 variants, colour per instance
def plaster():
    g=A.mat('in_plaster');p=g.obj();r=g.rand();c=g.ramp(r,[(0,(.50,.30,.115)),(.10,(.52,.41,.27)),(.20,(.40,.165,.095)),(.30,(.115,.245,.40)),(.40,(.60,.52,.40)),(.47,(.56,.215,.17)),(.56,(.55,.36,.10)),(.65,(.23,.37,.27)),(.72,(.17,.33,.42)),(.79,(.50,.19,.12)),(.86,(.42,.31,.20)),(.93,(.62,.40,.30))],'CONSTANT')
    n=g.noise(p,.55,7,.66);n2=g.noise(p,2.6,6,.7);c=c*g.map(n,.3,.7,.66,1.18);c=g.mix(c,(.46,.38,.28),n.ss(.56,.72)*.6);brick=nt(g,'brick_wall_02',p,1.9,(.384,.296,.198))*(.30,.13,.07);pe=(n2*.6+n*.4).ss(.565,.59);c=g.mix(c,brick,pe)
    st=g.noise(g.xyz(p.x*1.5,p.y*1.5,p.z*.10),1.,6,.62).ss(.50,.72);c=g.mix(c,(.085,.07,.055),st*.72);c=g.mix(c,(.20,.15,.10),g.map(p.z+n2*.8,1.3,.3,0,.65));return g.out(g.bsdf(c,.92,g.bump(n2*.5-pe*.6,.03,.7)))
M_pl=plaster();M_trim=A.flat('in_trim',(.55,.47,.36),.85)
def paintwood():
    g=A.mat('in_paintwood');p=g.obj();c=g.ramp((g.rand()*7.3+g.attr('rnd')*.15).frac(),[(0,(.05,.17,.21)),(.25,(.13,.24,.13)),(.45,(.20,.09,.045)),(.7,(.06,.12,.26)),(.88,(.30,.16,.07))],'CONSTANT');n=g.noise(g.xyz(p.x*7,p.y*7,p.z*.8),1.,6,.65);return g.out(g.bsdf(g.mix(c,(.22,.17,.12),n.ss(.52,.68)*.7),.75,g.bump(n,.01,.7)))
def flatroof():      # what one sees from above: lime screed, tar, brick tiles, puddles and patches
    g=A.mat('in_flatroof');p=g.obj();r=(g.rand()*5.3).frac();c=g.ramp(r,[(0,(.30,.155,.095)),(.22,(.20,.175,.15)),(.42,(.40,.31,.22)),(.58,(.23,.105,.065)),(.74,(.15,.135,.125)),(.88,(.33,.24,.165))],'CONSTANT');n=g.noise(p,.45,6,.68);n2=g.noise(p,2.4,6,.7);ti=nt(g,'large_sandstone_blocks_01',p,3.2,(.30,.244,.144))
    c=c*g.map(n,.3,.7,.55,1.25)*g.mix((1,1,1),ti,.55);c=g.mix(c,(.060,.052,.045),n.ss(.56,.70)*.75);c=g.mix(c,(.44,.37,.28),n2.ss(.60,.72)*.35);return g.out(g.bsdf(c,g.map(n,.55,.72,.92,.45),g.bump(n2,.03,.7)))
def brickwall():
    g=A.mat('in_brickwall');p=g.obj();n=g.noise(p,.7,6,.66);c=nt(g,'brick_wall_02',p,1.9,(.384,.296,.198))*g.mix((.34,.13,.070),(.25,.10,.06),n.ss(.35,.65));c=g.mix(c,(.40,.35,.28),n.ss(.60,.68)*.7);return g.out(g.bsdf(c,.95,g.bump(n,.03,.7)))
def leafpot(): g=A.mat('in_potleaf');c=g.mix((.045,.10,.022),(.14,.20,.05),g.attr('rnd'));return g.out(g.mixs(g.bsdf(c,.6),g.shader('BsdfTranslucent',Color=c*(1.8,1.6,.7)),.35))
M_rf=flatroof();M_bw=brickwall();M_pf=leafpot();M_pot=A.flat('in_clayp',(.36,.135,.065),.85);M_fsk=A.flat('in_figskin',(.24,.125,.072),.65)
import a4mod as D4,a4deep as DP
class _Fig: pass
def person(B,x,y,z,yaw,act,r,h=1.68): f=_Fig();f.m=B;f.M=np.eye(4);f.r=r;DP.Set.fig(f,x,y,z,yaw,5,13,5,h,act)
M_pw=paintwood();M_met=A.flat('in_metal',(.24,.23,.21),.55,Metallic=.4);M_tank=A.flat('in_tank',(.018,.018,.02),.45);M_shop=A.flat('in_shopdark',(.035,.027,.02),.9)
def cloth():
    g=A.mat('in_cloth');uv=g.uv();r=(g.attr('rnd')*13.7+g.rand()*5.1).frac();c=g.ramp(r,[(0,(.62,.10,.05)),(.13,(.72,.42,.05)),(.26,(.07,.19,.40)),(.38,(.10,.32,.20)),(.5,(.66,.56,.40)),(.62,(.55,.05,.16)),(.74,(.70,.26,.04)),(.86,(.30,.09,.30)),(.93,(.16,.42,.45))],'CONSTANT');s=(uv.x*2.2).frac().gt(.5)*g.math('FRACT',r*7.7).gt(.45);c=g.mix(c,(.62,.55,.42),s*.9);n=g.noise(g.obj(),1.3,6,.65);c=c*g.map(n,.3,.7,.6,1.1)
    tr=g.shader('BsdfTranslucent',Color=c);return g.out(g.mixs(g.bsdf(c,.85,g.bump(n,.01,.5)),tr,.32))
M_cl=cloth()
def sign():      # real Hindi shop names (gen_signs.py); every house instance shifts to other words of the sheet
    g=A.mat('in_sign');uv=g.uv();r=g.rand();u=(uv.x+(r*4.)._m('FLOOR')*.25).frac();v=((uv.y-.25)*(1/.75)+((r*37.).frac()*6.)._m('FLOOR')*(1/6.)).frac()*.75+.25;c=g.img(TI+'signs_hi.jpg',g.xyz(u,v,0.));n=g.noise(g.obj(),1.7,6,.7);c=c*g.map(n,.3,.7,.62,1.05);c=g.mix(c,(.20,.13,.08),n.ss(.60,.72)*.6)
    return g.out(g.adds(g.bsdf(c,.55),g.shader('Emission',Color=c,Strength=NIT.val(g,'in')*1.6)))
M_sg=sign();M_win=dimroom('in_window',7.5,.58,.02);M_shop=dimroom('in_shoproom',3.2,.93,.17);HM=[M_pl,M_trim,M_pw,M_shop,M_met,M_cl,M_sg,M_tank,M_win,M_rf,M_bw,M_pf,M_pot,M_fsk]
def window(B,M,w,h,rw,style):
    B.box((0,-.10,h/2),(w,.12,h),8,M=M)
    for x,z,a,b in((-w/2,h/2,.09,h+.18),(w/2,h/2,.09,h+.18),(0,h+.045,w+.27,.09),(0,-.045,w+.3,.09)): B.box((x,.03,z),(a,.16,b),1,M=M)
    if style==0:
        for s in(-1,1): t=rw.uniform(.2,1.5);m=M@K.T(s*w/2,.07,0,s*t);B.box((-s*w/4,0,h/2),(w/2-.03,.035,h-.03),2,M=m);[B.box((-s*w/4,.022,h*(.2+.3*i)),(w/2-.10,.02,.05),2,M=m) for i in range(3)]
    else:
        for i in range(5): B.cyl((-w/2+(i+.5)*w/5,.03,0),(-w/2+(i+.5)*w/5,.03,h),.011,.011,5,4,M=M)
        B.box((0,.0,h/2),(w,.03,.05),2,M=M);B.box((0,-.0,h/2),(.05,.03,h),2,M=M)
    B.box((0,.30,h+.22),(w+.5,.62,.06),1,M=M)
def drape(B,M,w,d,sag,mat=5,rn=None):
    u,v_=np.linspace(-1,1,13),np.linspace(0,1,9);U,V=np.meshgrid(u,v_,indexing='ij');Z=-d*.38*V-sag*np.sin(V*math.pi)*(1-.5*np.abs(U))-.05*np.abs(np.sin(U*6.*math.pi/2))*V;P=np.stack([U*w/2,V*d,Z],-1);B.grid(P,mat,uv=np.stack([U*w/2,V*d],-1),M=M,rnd=rn)
    n=int(w/.22);x=np.linspace(-w/2,w/2,n+1);z=-d*.38
    for i in range(n): B.add([(x[i],d,z-.02),(x[i+1],d,z-.02),((x[i]+x[i+1])/2,d+.01,z-.24)],tris=[(0,1,2)],mat=mat,uv=[(x[i],0),(x[i+1],0),(x[i],.2)],rnd=rn,M=M)
def house(k):
    rw=random.Random(100+k);B=A.Build();w,d=rw.uniform(6.5,9.5),rw.uniform(8,10.5);nf=[2,1,3,2,1,2,1,2,3,2,3,1,2,4,2,3,1,4,2,3,1,2,3,2,4,1][k];fh=3.25;H=nf*fh+.25;shop=k<9;r=np.random.default_rng(300+k)
    if k>15: w,d=[(5.2,11.5),(6.,8.),(11.5,7.),(5.6,9.),(9.,12.),(4.6,8.2),(10.5,9.5),(6.6,12.5),(7.2,7.2),(12.,8.)][k-16]
    set_=nf>1 and k%3!=1;wm=10 if k in(3,10,13,17,21,24) else 0      # top storey set back on a terrace; bare brick
    if set_: H-=fh;nf-=1
    B.box((0,0,H/2-.6),(w,d,H+1.2),wm);B.box((0,0,H+.02),(w+.24,d+.24,.16),1,bev=.03);B.box((0,0,H+.115),(w-.3,d-.3,.05),9)
    if set_:      # top storey on one side, terrace on the other
        u_=(k%2)*2-1;tw,td=(w*.56,d*.96) if k%4<2 else (w*.96,d*.55);tx,ty=(u_*(w-tw)/2*.96,0) if k%4<2 else (0,-(d-td)/2*.96);tm=10 if (k%5==0 or wm) else 0;B.box((tx,ty,H+fh/2),(tw,td,fh),tm);B.box((tx,ty,H+fh+.03),(tw+.5,td+.5,.14),1);B.box((tx,ty,H+fh+.12),(tw,td,.06),9)
        for sx,sy,a,b in((tx,ty+td/2-.08,tw,.16),(tx,ty-td/2+.08,tw,.16),(tx+tw/2-.08,ty,.16,td),(tx-tw/2+.08,ty,.16,td)): B.box((sx,sy,H+fh+.36),(a,b,.55),tm)
        for q in range(4):
            W_=tw if q%2==0 else td;off=(td if q%2==0 else tw)/2;m0=K.T(tx,ty)@K.T(rz=q*math.pi/2)@K.T(0,off,H+.3);n=max(1,int(W_/2.7))
            for i in range(n):
                if rw.random()<.8: window(B,m0@K.T(-W_/2+(i+.5)*W_/n,0,.8),.9,1.3,rw,rw.choice([0,1]))
        B.box((tx,ty,H+fh+.9),(.0+1.3,1.3,1.1),7 if k%2 else 1,bev=.12)
        for i in range(3): B.cyl((tx+rw.uniform(-tw/2,tw/2),ty+rw.uniform(-td/2,td/2),H+fh),(tx+rw.uniform(-tw/2,tw/2)*0+tx*0+tx+(i-1)*tw*.4,ty-td*.4,H+fh+rw.uniform(1.2,2.4)),.02,.02,4,4)
    for sx,sy,a,b in((0,d/2-.1,w,.2),(0,-d/2+.1,w,.2),(w/2-.1,0,.2,d),(-w/2+.1,0,.2,d)): B.box((sx,sy,H+.5),(a,b,.85),wm);B.box((sx,sy,H+.95),(a+.1,b+.1,.09),1)
    for f in range(nf):
        for q in range(4):
            W_=w if q%2==0 else d;off=d/2 if q%2==0 else w/2;M=K.T(rz=q*math.pi/2)@K.T(0,off,.35+f*fh);n=max(1,int(W_/2.5))
            if f==0 and q==0 and shop:
                n=2 if w>7.4 else 1;sw=w/n
                for i in range(n):
                    x=-w/2+(i+.5)*sw;m=M@K.T(x,0,-.2);B.box((0,-.02,1.25),(sw-.5,.10,2.5),3,M=m);[B.box((s*(sw/2-.14),.10,1.35),(.28,.3,2.7),1,M=m) for s in(-1,1)]
                    for sh in range(3): B.box((0,.06,.55+sh*.62),(sw-.62,.16,.045),2,M=m);[B.box((-sw/2+.45+j*.24,.10,.55+sh*.62+.13),(.17,.12,rw.uniform(.14,.27)),5,M=m) for j in range(int((sw-.8)/.24))]
                    B.box((0,.16,3.02),(sw-.35,.08,.62),6,M=m);B.V[-1];uv=B.UV[-1];q=rw.randrange(24);B.UV[-1]=np.c_[(q%4+np.clip(.5-uv[:,0]/(sw-.35),.01,.99))/4,1-(q//4+1-np.clip(uv[:,1]/.62+.5,.02,.98))/8]
                    drape(B,m@K.T(0,.2,2.62),sw-.1,rw.uniform(1.5,2.2),.16);[B.cyl((s*(sw/2-.15),1.6,-.1),(s*(sw/2-.15),1.6,2.0),.03,.03,6,2,M=m) for s in(-1,1)]
                continue
            door=q==0 and f==0
            for i in range(n):
                if rw.random()<.16 and q!=0: continue
                x=-W_/2+(i+.5)*W_/n;m=M@K.T(x,0,.95);
                if door and i==n//2: B.box((0,-.02,.0),(1.15,.1,2.2),2,M=m);[B.box((s*.62,.04,.0),(.12,.14,2.3),1,M=m) for s in(-1,1)];B.box((0,.3,1.25),(1.8,.7,.07),1,M=m)
                else: window(B,m,.95,1.35,rw,rw.choice([0,0,1]))
                if f>0 and rw.random()<.24:      # air conditioner on brackets with its pipe and stain
                    B.box((.05,.30,-.42),(.86,.36,.56),4,bev=.03,M=m);B.cyl((-.10,.485,-.42),(-.10,.50,-.42),.21,.21,12,7,M=m);[B.box((.05+s*.3,.16,-.74),(.05,.34,.05),7,M=m) for s in(-1,1)];B.tube([(.46,.2,-.5),(.58,.06,-.6),(.60,.05,-2.2)],.022,4,7,M=m)
                if f==0 and q!=0 and rw.random()<.34:      # painted wall advert
                    B.box((.9,.012,.75),(2.2,.02,.62),6,M=m);uv=B.UV[-1];c_=rw.randrange(24);B.UV[-1]=np.c_[(c_%4+np.clip(.5-uv[:,0]/2.2,.01,.99))/4,1-(c_//4+1-np.clip(uv[:,1]/.62+.5,.02,.98))/8]
    for q in range(4):
        W_=w if q%2==0 else d;off=d/2 if q%2==0 else w/2;Mq=K.T(rz=q*math.pi/2)@K.T(0,off,0)
        for f in range(1,nf+1): B.box((0,.035,f*fh+.02),(W_+.1,.10,.16),1,M=Mq)
        for i in range(int(W_/.62)): B.box((-W_/2+.45+i*.62,.005,H+.52),(.20,.03,.34),3,M=Mq)
        for i in range(rw.randint(1,3)):
            x=rw.uniform(-W_/2+.8,W_/2-.8);ww=rw.uniform(.8,1.5);U,V=np.meshgrid(np.linspace(-ww/2,ww/2,6),np.linspace(0,1,7),indexing='ij');B.grid(np.stack([x+U,.07+.05*np.sin(V*3+U*5),H+1.03-V*rw.uniform(.9,1.9)],-1),5,uv=np.stack([U,V],-1),M=Mq,rnd=rw.random())
        for i in range(rw.randint(2,5)): x=rw.uniform(-W_/2+.4,W_/2-.4);D4.lathe(B,[(.10,H+1.),(.15,H+1.2),(.17,H+1.24),(0,H+1.22)],12,8,M=Mq,c=(x,-.08));D4.leaves(B,(np.c_[rw.normalvariate(0,.0)+x+r.normal(0,.13,9),-.08+r.normal(0,.13,9),H+1.32+abs(r.normal(0,.22,9))])@Mq[:3,:3].T+Mq[:3,3],3,.20,11,r)
        if q and nf>0 and rw.random()<.75:      # painted wall
            aw=min(W_*.62,4.6);x=rw.uniform(-1,1)*(W_-aw)*.4;B.box((x,.012,H-.62),(aw,.024,.95),6,M=Mq);uv=B.UV[-1];c_=rw.randrange(24);B.UV[-1]=np.c_[(c_%4+np.clip(.5-uv[:,0]/aw,.01,.99))/4,1-(c_//4+1-np.clip(uv[:,1]/.95+.5,.02,.98))/8]
        B.tube([(-W_/2,.05,H-1.3-.1*q),(-W_/4,.05,H-1.5),(0,.05,H-1.42),(W_/4,.05,H-1.6),(W_/2,.05,H-1.3)],.016,3,7,M=Mq)
    for i in range(rw.randint(2,4)):      # people, cots and jars on the roof
        x,y=rw.uniform(-w*.36,w*.36),rw.uniform(-d*.36,d*.36);z_=H+.14
        if set_ and abs(x-tx)<tw/2+.6 and abs(y-ty)<td/2+.6: continue
        person(B,x,y,z_,rw.uniform(0,6.28),rw.choice(['stand','sit','up','point','stand']),r,rw.uniform(1.35,1.75))
    x,y=(-u_*w*.28,d*.22) if set_ and k%4<2 else (w*.15,d*.30);B.box((x,y,H+.55),(.95,1.9,.07),5);[B.box((x+a,y+b,H+.35),(.07,.07,.5),2) for a in(-.44,.44) for b in(-.9,.9)]
    for i in range(4): D4.lathe(B,[(0,H+.12),(.22,H+.14),(.30,H+.34),(.20,H+.54),(.12,H+.58),(.15,H+.64)],12,9,c=(-w*.38+i*.55,-d*.40))
    if nf>1:      # balcony with railing and washing
        z=fh+.3;bw=w*rw.uniform(.6,.95);bd=1.15;B.box((0,d/2+bd/2,z),(bw,bd,.14),1,bev=.02)
        for i in range(int(bw/.16)): B.box((-bw/2+.08+i*.16,d/2+bd-.05,z+.50),(.03,.03,.9),4 if k%2 else 2)
        B.box((0,d/2+bd-.05,z+.98),(bw,.07,.06),2)
        for i in range(int(bw/1.7)+1): x=-bw/2+.12+i*(bw-.24)/int(bw/1.7);B.box((x,d/2+.4,z-.25),(.12,.8,.12),2);B.box((x,d/2+bd-.07,z+1.4),(.10,.10,2.7),2)
        if k%3: drape(B,K.T(0,d/2+.05,z+2.95),bw+.3,bd+.4,.05)
        else: B.box((0,d/2+bd/2,z+2.8),(bw+.3,bd+.3,.07),4)
        for i in range(rw.randint(1,3)):
            x=rw.uniform(-bw/2+.5,bw/2-.5);U,V=np.meshgrid(np.linspace(-.45,.45,5),np.linspace(0,1,6),indexing='ij');B.grid(np.stack([x+U,d/2+bd+.03+.05*np.sin(V*3+U*4),z+.98-V*rw.uniform(.9,1.6)],-1),5,uv=np.stack([U,V],-1))
    for sx,sy in((-1,1),(1,1),(1,-1)):      # rain pipes, and the cables that every wire man left there
        if rw.random()<.6: B.tube([(sx*(w/2-.25),sy*(d/2+.07),H+.1),(sx*(w/2-.25),sy*(d/2+.07),.2),(sx*(w/2-.25),sy*(d/2+.28),.06)],.055,5,4)
    for i in range(6): z=fh+rw.uniform(-.25,.5);u=np.linspace(-1,1,9);B.tube(np.c_[u*w/2,0*u+d/2+.06+.03*i,z-rw.uniform(.05,.4)*(1-u*u)+rw.uniform(-.2,.2)*u],.012,3,7)
    if rw.random()<.6: x_=rw.uniform(-w/3,w/3);B.box((x_,d/2+.12,fh+.1),(.42,.2,.6),4);[B.tube([(x_+rw.uniform(-.2,.2),d/2+.2,fh-.15),(x_+rw.uniform(-.7,.7),d/2+.3,fh-rw.uniform(.4,1.)),(x_+rw.uniform(-1.6,1.6),d/2+.1,fh+rw.uniform(.2,.9))],.012,3,7) for q_ in range(9)]
    t=(rw.uniform(-w/4,w/4),rw.uniform(-d/4,d/4))        # roof room, tank, dish, poles, washing
    if rw.random()<.6: B.box((-w/4,-d/4,H+1.2),(w*.4,d*.38,2.4),0);B.box((-w/4,-d/4,H+2.45),(w*.4+.4,d*.38+.4,.12),1);B.box((-w/4+w*.2+.0,-d/4,H+1.),(.08,.85,1.9),2)
    if rw.random()<.7: B.box((t[0]+1.2,t[1],H+.45),(1.1,1.1,.12),1);[B.box((t[0]+1.2+a,t[1]+b,H+.2),(.12,.12,.5),1) for a in(-.4,.4) for b in(-.4,.4)];K.lathe(B,K.T(t[0]+1.2,t[1],H+.5),[(.0,0),(.52,0),(.54,.1),(.52,.4),(.54,.45),(.52,.8),(.40,1.05),(.18,1.12),(.18,1.2),(0,1.2)],18,7)
    y0,y1=-d/2+.8,d/2-.8;x=w/2-.8
    if rw.random()<.75:
        for y in(y0,y1): B.cyl((x,y,H),(x,y,H+2.1),.03,.03,5,2)
        for i in range(int((y1-y0)/.8)):
            y=y0+.5+i*.8;h=rw.uniform(.7,1.5);U,V=np.meshgrid(np.linspace(-.34,.34,5),np.linspace(0,1,6),indexing='ij');B.grid(np.stack([x+.07*np.sin(V*2.5+U*5),y+U,H+2.0-V*h],-1),5,uv=np.stack([U,V],-1))
    for i in range(3): B.cyl((rw.uniform(-w/2,w/2),-d/2+.1,H+.9),(rw.uniform(-w/2,w/2),-d/2+.1,H+rw.uniform(1.4,2.6)),.018,.018,5,4)
    ob=B.out(f'in_house_{k:02d}',HM);return ob,w,d,H
HS=bpy.data.collections.new('in_src_houses');HD=[]
for k in range(26): o,w,d_h,H=house(k);HS.objects.link(o);HD.append((w,d_h,H))
HD=np.array(HD);log('houses',A.tris())
P_=[];Rr=[];I_=[];rw=random.Random(77);occ=[]
def free(x,y,rad): return all((x-a)**2+(y-b)**2>(rad+c)**2 for a,b,c in occ)
def add_house(x,y,ang,k,sc=1.): P_.append((x,y,.9));Rr.append(ang);I_.append(k);occ.append((x,y,max(HD[k][0],HD[k][1])*.46))
# bazaar: both sides of the street, fronts to the street
for sg in(-1,1):
    t=1.5
    while t<Y.SLEN-34:
        k=rw.choice([i for i in range(9) if HD[i][2]<(4.5 if sg<0 and rw.random()<.75 else 8)] or [0]);w=HD[k][0];n=sg*(5.6+HD[k][1]/2+rw.uniform(0,.8));x,y=(Y.C0+Y.SB*(t+w/2)+Y.SN*n)
        if t+w/2>9 or abs(n)>30: add_house(x,y,RZ(*(-sg*Y.SN))+rw.gauss(0,.02),k)
        t+=w+rw.choice([.08,.08,.2,.45])
# the rest of the town: rows of touching houses along bent lanes, two courts with a tree, a temple and a mosque
def EP(r,i): return -r*math.sin(HALF)+Y.m[0]*i,r*math.cos(HALF)+Y.m[1]*i
COURT=[(*EP(590,31),14.5,'temple'),(*EP(842,33),15.5,'mosque'),(*EP(641,24),7.5,'tree'),(*EP(778,22),8.,'tree')]
for x,y,q,_ in COURT: occ.append((x,y,q))
base=math.atan2(Y.SB[1],Y.SB[0]);r2=np.random.default_rng(11);ROW_=[]
def okplace(x,y):
    s,q=Y.sq(x,y);r_0=math.hypot(x,y);wi_,wl_=Y.well(x,y);t,n=Y.st(x,y)
    if float(Y.edge(x,y))<7.5 or x>0 and s>-60 or r_0<503 or r_0>938 or PL.busy(x,y,3.)[0]: return False
    return not(s>-57 and q>-150 or -9<wi_<Y.WD+11 and abs(wl_)<Y.WW+11 or abs(n)<17 and -30<t<Y.SLEN or s>-70 and abs(q)<40)
for L in range(-9,18):
    for sd in(-1,1):
        t=-170.
        while t<470:
            k=int(r2.integers(26));w,dh,H=HD[k];nc=L*24.5+sd*(1.9+dh/2)+7.5*math.sin(t/37.+L*1.7)+4.*math.sin(t/16.+L);t_=t+w/2;sl_=7.5/37.*math.cos(t_/37.+L*1.7)+4./16*math.cos(t_/16.+L);t0=t;t+=w*.97+float(r2.choice([0.,0.,0.,.5,2.6]))
            x,y=Y.C0+Y.SB*t_+Y.SN*nc
            if not okplace(x,y): continue
            if any((x-a)**2+(y-b)**2<(min(w,dh)*.47+c_*.98)**2 for a,b,c_ in occ): continue
            if any((x-a)**2+(y-b)**2<(.46*(min(w,dh)+m_))**2 for a,b,m_ in ROW_): continue
            ROW_.append((x,y,min(w,dh)));P_.append((x,y,.9));Rr.append(base-math.atan(sl_)*1.+(math.pi if sd<0 else 0)+float(r2.normal(0,.03)));I_.append(k)
P_=np.array(P_);A.scatter('in_town',HS,P_,np.array(Rr),np.random.default_rng(5).uniform(.94,1.08,len(P_)),np.array(I_),cM);log('town',len(P_),'in rows',len(ROW_));TOWN=P_
