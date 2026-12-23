d=np.load(CA+'terrain.npz');co=d['co'];ni,nj=co.shape[:2]
M_rock=rock_mat('us_rock');M_face=rock_mat('us_face',True,True);M_wall=rock_mat('us_wall',True)
ix=np.arange(ni*nj).reshape(ni,nj);a_,b_,c_,e_=ix[:-1,:-1].ravel(),ix[:-1,1:].ravel(),ix[1:,1:].ravel(),ix[1:,:-1].ravel();V3=co.reshape(-1,3);nr=lambda i,j,k:np.cross(V3[j]-V3[i],V3[k]-V3[i])
def bend(p,q): return (p*q).sum(1)/np.maximum(np.linalg.norm(p,axis=1)*np.linalg.norm(q,axis=1),1e-9)
ac=bend(nr(a_,c_,b_),nr(a_,e_,c_))>=bend(nr(a_,e_,b_),nr(b_,e_,c_));q=np.r_[np.stack([a_,c_,b_],1)[ac],np.stack([a_,e_,c_],1)[ac],np.stack([a_,e_,b_],1)[~ac],np.stack([b_,e_,c_],1)[~ac]]
up=nr(q[:,0],q[:,1],q[:,2])[:,2].sum();q=q if up>0 else q[:,::-1]
def wood_(x,y,z):      # 0-1: needle litter, bunch grass and meadow instead of bare rimrock. Full on the entry plateau, patches on the narrow rims, none near the drop
    q=np.lib.stride_tricks.sliding_window_view(np.pad(Z[::8,::8],4,mode='edge'),(9,9)).min((2,3));i=np.clip((y/4).astype(int),0,q.shape[0]-1);j=np.clip(((x+520)/4).astype(int),0,q.shape[1]-1)
    m=wd.smooth(-6.,-1.2,q[i,j]+2.2*wd.fbm(x/14,y/14,3,71))*(z>-9);n=wd.fbm(x/90,y/90,3,14);w=np.where(x<-60,np.clip(.62+.9*wd.fbm(x/26,y/26,4,72)+.5*n,0,1),np.clip(1.7*wd.fbm(x/30,y/30,4,73)+.18,0,.8));g=0*x
    for a,b,r in PL.GLADES.values(): g=np.maximum(g,wd.smooth(r*1.5,r*.8,np.hypot(x-a,y-b)+3*wd.fbm(x/7,y/7,3,74)))
    return (m*np.maximum(w,g)).astype('f')
import us_plan as PL
ob=A.mesh('us_terrain',V3,tris=q,attrs=dict({k:d[k] for k in('cl','dr','cav','talus')},wood=wood_(V3[:,0],V3[:,1],V3[:,2])),mats=[M_rock],coll=cols['MAIN']);log('terrain',len(q))
# ---- faces
def keel(x,y):    # extra rock hanging under the river so the canyon floor has ground beneath it
    x,y=np.asarray(x,float),np.asarray(y,float);sh=np.broadcast(x,y).shape;q=np.c_[np.broadcast_to(x,sh).ravel(),np.broadcast_to(y,sh).ravel()];R_=RIV[(np.hypot(*RIV.T)<1200)&(np.hypot(*RIV.T)>760)][::6];d=np.concatenate([np.sqrt(((c[:,None]-R_[None])**2).sum(-1).min(1)) for c in np.array_split(q,max(1,len(q)//4000+1))]).reshape(sh);return 78*np.exp(-(d/120)**2)*wd.smooth(850,1060,np.hypot(x,y))
SK=(702.,-12.5,34.)      # skeleton: r, z, length
def _h(*a):
    v=np.zeros(np.broadcast(*a).shape)
    for i,q in enumerate(a): v=v+np.floor(q)*(12.9898+i*65.137)
    return np.modf(np.abs(np.sin(v)*43758.5453))[0]
def strata_cut(s,z,seed,amp=1.):
    """depth of the cut rock behind the slicing plane: beds of different hardness, joints that split them into blocks, chunks that fell out"""
    zw=z+1.5*wd.fbm(s/70,z/60,3,seed)+.35*wd.fbm(s/9,z/9,3,seed+1);hard=np.interp(-zw,[0,3,9,14,15,31,32,41,42,51,52,62,64,75,76,103,105,113,121,123,128,130,150,400],[.9,.8,.8,1.6,.55,.5,2.7,2.3,.9,1.2,.7,.9,1.7,1.6,.5,.6,1.3,1.6,2.2,.7,.7,1.2,1.2,1.2])
    edges=np.r_[0,np.cumsum(np.random.default_rng(seed).choice([.7,1.1,1.6,2.4,3.6,5.2],400,p=[.16,.2,.22,.2,.14,.08]))];b=np.clip(np.searchsorted(edges,(6-zw).ravel()).reshape(zw.shape)-1,0,398);e0,e1=edges[b],edges[b+1];v=((6-zw)-e0)/(e1-e0);th=e1-e0
    wdt=th*(1.2+1.8*_h(b*1.,b*0+3.));u=(s+wd.fbm(s/14,z/7,3,seed+2)*1.6)/wdt+_h(b*1.,b*0+9.)*50;c=np.floor(u);fu=u-c;h1=_h(c,b*1.);h2=_h(c+500.,b*1.)
    ed=np.minimum(np.minimum(fu,1-fu)*wdt,np.minimum(v,1-v)*th);cr=np.exp(-(ed/.22)**2);bed_=_h(b*1.,b*0+21.)
    cut=.35+hard*(.45+.9*bed_)+(h1-.5)*.8+(h2>.86)*(1.0+1.2*h1)+.55*cr*(1+(h1>.5))+.5*wd.fbm(s/2.0,z/1.2,5,seed+3)+1.3*np.maximum(0,wd.fbm(s/30,z/24,4,seed+4))
    return amp*cut
import a4finds as FD,us_plan as PL
def topz(side,r): 
    if side=='rim': return float(gz(1199.*math.sin(r/1200),1199.*math.cos(r/1200))[0])
    return float(gz((-1 if side=='in' else 1)*r*math.sin(HALF),r*math.cos(HALF))[0])
def fit_finds():
    """no opening may reach below the slab: under the canyon floor the ground is low and the rim thin, so move finds up, or drop them where two would meet"""
    for k,v in PL.FINDS.items():
        out=[]
        for n,r,d,w,h in v:
            if w and n not in('hole',):
                q=r+np.linspace(-1.15*w,1.15*w,9);x,y=(1199.5*np.sin(q/1200),1199.5*np.cos(q/1200)) if k=='rim' else ((-1 if k=='in' else 1)*q*math.sin(HALF),q*math.cos(HALF))
                bot=-((wd.depth(np.full(1,1200.))[0]+keel(x,y)) if k=='rim' else wd.depth(q));t0=topz(k,r);lo=float(np.max(bot))+h*1.15+9;hi=min(topz(k,float(v_)) for v_ in q)-h*1.15-5;z=min(max(t0-d,lo),hi);mv=abs(z-(t0-d))>.5
                bad=lo>hi or mv and any(w2 and abs(r-r2)<1.1*(w+w2)+2 and abs(z-z2)<1.15*(h+h2)+3 for _,r2,z2,w2,h2 in [(a_,b_,topz(k,b_)-c_,e_,f_) for a_,b_,c_,e_,f_ in out])
                if bad: log('find dropped, no room',k,n,r,round(d,1),'floor',round(lo),'roof',round(hi));continue
                if mv: log('find moved',k,n,r,'depth',d,'->',round(t0-z,1));d=t0-z
            out.append((n,r,d,w,h))
        v[:]=out
fit_finds()
import a4deep as DP
PL.BIG[:]=PL.big_();DP.clear_finds(PL.FINDS,PL.BIG,topz,log)
FH_={k:FD.Holes([(r,topz(k,r)-d,w,h) for _,r,d,w,h in v if w],[g for g in PL.BIG if g.side==k]) for k,v in PL.FINDS.items()}
_sg=dict([('in',-1),('out',1)]);_ra=np.arange(-480.,1205.,1.)
def _edge(side,r): r=np.asarray(r,float);return gz((1199.5*np.sin(r/1200)).ravel(),(1199.5*np.cos(r/1200)).ravel()).reshape(r.shape) if side=='rim' else gz((_sg[side]*r*math.sin(HALF)).ravel(),(r*math.cos(HALF)).ravel()).reshape(r.shape)
_TOP={k:_edge(k,_ra if k=='rim' else np.maximum(_ra,60)) for k in('in','out','rim')}
def _bot(side,r):
    r=np.asarray(r,float)
    return wd.depth(np.full(1,1200.))[0]+keel(1199.5*np.sin(r/1200),1199.5*np.cos(r/1200)) if side=='rim' else wd.depth(r)
_SL=dict([('in',lambda r:r),('out',lambda r:r+83.),('rim',lambda r:1200*np.sin(r/1200)+1700.)]);_FT=((462.,.42,10.),(1012.,-.36,-13.),(1395.,.40,9.),(1985.,-.45,-8.))
def strat(sl,z):
    """what lies below the canyon beds: tilted red and cream beds, then schist with granite. Returns bed coordinate, share of tilted beds, share of granite"""
    zz=z.copy()
    for a_,k_,t_ in _FT: zz=zz+np.clip((sl-a_-z*k_)/.6+.5,0,1)*t_
    zu=-129+7*wd.fbm(sl/170,0*sl,3,51)+2.5*wd.fbm(sl/37,0*sl,3,52);zs=(zu-zz)*(1+.30*wd.fbm(sl/260,0*sl+2,3,53))+.17*(sl%1700.)+15*wd.fbm(sl/210,zz/150,4,54)+60.
    zb=-222+44*wd.fbm(sl/250,0*sl+7,3,55)+9*wd.fbm(sl/40,0*sl+1,3,56);dm=np.clip(.5+np.minimum(zu-zz,zz-zb)/5.,0,1);gu=sl+.55*zz;n1=np.abs(wd.fbm(gu/88,zz/120,5,57,gain=.55));n2=np.abs(wd.fbm((sl-.8*zz)/61+5,zz/74,4,62));wd_=.020+.055*np.maximum(0,wd.fbm(sl/130,zz/110,3,63)+.12);pl=wd.fbm(sl/310+2.7,zz/210,4,64)-.27;gr=np.clip(.5+np.maximum(np.maximum((wd_-n1)*17.,(wd_*.6-n2)*15.),pl*14.),0,1)*np.clip(.5+(zb-zz)/5.,0,1);return zs,dm,gr
def cutf_(side):
    """depth of the rock behind the slicing plane at any place of a face"""
    off,sd,am=dict([('in',(0,31,1.)),('out',(3000,31,1.)),('rim',(9000,41,1.5))])[side]
    def C(r,z,SK=SK,LY=LY):
        r,z=np.broadcast_arrays(np.asarray(r,float),np.asarray(z,float));sh=r.shape;r,z=r.ravel(),z.ravel();top=np.interp(r,_ra,_TOP[side]);t=top-z;sl=_SL[side](r);c=np.maximum(strata_cut(r+off,z,sd,am),0.)*(1+.9*wd.smooth(60,76,t));zs,dm,gr=strat(sl,z)
        if side=='in': q=((r-SK[0])/(SK[2]*.60))**2+((z-SK[1])/(SK[2]*.21))**2+.35*wd.fbm(r/5,z/5,4,77);w=wd.smooth(1.18,.92,q);c=c*(1-w)+w*(1.62+.26*wd.fbm(r/1.2,z/.8,5,78)+.62*wd.fbm(r/4.6,z/2.0,3,79)-.45*wd.smooth(.10,.34,wd.fbm(r/3.1+9,z/1.7,3,80)))      # the panel cleared around the skeleton
        i=np.nonzero(z<-105)[0]
        if len(i):
            sc=1.2+2.3*np.abs(wd.fbm(sl[i]/7.5+z[i]/60,z[i]/45,5,58))+1.6*np.maximum(0,wd.fbm(sl[i]/30,z[i]/30,4,59));g=.6+1.9*np.round(1.5+1.5*wd.fbm(sl[i]/15,z[i]/12,3,60))/1.5+.5*wd.fbm(sl[i]/3,z[i]/3,4,61);b=LY.relief(sl[i],np.mod(zs[i],LY.e[-1]),z[i]);k=dm[i]>.5;q=np.where(gr[i]>.5,g,sc);low=np.clip((-128-z[i])/6,0,1);c[i]=np.where(k,b,c[i]*(1-low)+q*low)
        c=DP.lens(PL.LENS,side,r,z,c)[0];c=np.maximum(FH_[side].calm(c,r,z),.02)*np.clip(t/1.,.12,1)
        if side=='rim': c=c*np.clip((1-np.abs(r)/471.24)*25,0,1)
        return c.reshape(sh)
    return C
CUT_={k:cutf_(k) for k in('in','out','rim')}
def _blur(a,n,ax): a=np.moveaxis(a,ax,0);p=np.pad(a,((n+1,n),(0,0)),mode='edge');c=np.cumsum(p,0);return np.moveaxis((c[2*n+1:]-c[:-2*n-1])/(2*n+1),0,ax)
def strip(side,low,rows,step,hero=None):
    H_=FH_[side];lo,hi=(-471.23,471.23) if side=='rim' else (60,1200);fi=H_.fine(.55,-1e9,-55) if low else H_.fine(.5,-70);fi=[(max(a_,lo),min(b_,hi),c_) for a_,b_,c_ in fi];r=np.unique(np.clip(wd.axis(lo,hi,step,([(hero[0],hero[1],.47)] if hero and not low else [])+[q for q in fi if low or not(hero and hero[0]<q[0] and q[1]<hero[1])]),lo,hi))
    top=_edge(side,r);tot=top+_bot(side,r)+3;up=np.minimum(62.,.5*tot);g=np.linspace(0,1,rows);t=(up-2)[:,None]+(tot-up+2)[:,None]*g[None] if low else up[:,None]*g[None]
    fz=top[:,None]-t;fr=np.repeat(r[:,None],rows,1);fr0,fz0=fr,fz;fr,fz=H_.snap(fr,fz);cut=CUT_[side](fr,fz)
    if low: cut[:,0]+=.4
    if side=='rim': R_=1200-cut;an=fr/1200;P_=np.stack([R_*np.sin(an),R_*np.cos(an),fz],-1);qd=H_.keep(fr0,fz0,wd._quads(len(r),rows,True))
    else: sg=_sg[side];n=np.array([sg*math.cos(HALF),-math.sin(HALF)]);P_=np.stack([fr*sg*math.sin(HALF)-n[0]*cut,fr*math.cos(HALF)-n[1]*cut,fz],-1);qd=H_.keep(fr0,fz0,wd._quads(len(r),rows,sg<0))
    zs,dm,gr=strat(_SL[side](fr).ravel(),fz.ravel());o=wd._mesh(('us_rim' if side=='rim' else 'us_face_'+side)+('_low' if low else ''),P_.reshape(-1,3),qd,cols['MAIN'],M_face,np.stack([fr,fz],-1).reshape(-1,2),{'depth':t,'stain':H_.stain(fr0,fz0),'zs':zs,'dm':dm,'gr':gr,'cav':np.clip((cut-_blur(_blur(cut,4,0),3,1))*.42,0,1)});log(o.name,len(r),'x',rows);return o
strip('in',False,138,2.2,(560,840));strip('in',True,134,2.1);strip('out',False,132,2.2,(600,800));strip('out',True,140,2.1);strip('rim',False,120,1.8);strip('rim',True,64,1.7)
tmp=bpy.data.collections.new('tmp');parts=wd.build_wedge('us',lambda x,y:gz(x.ravel(),y.ravel()).reshape(x.shape),r=wd.axis(60,1200,4),u=wd.axis(-1,1,1/140),coll=tmp,face_rows=12)
for k,o in parts.items():
    if k in('underside','tip'):
        ws.link(o,cols['MAIN']);me=o.data
        if k=='underside':
            c=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',c);c=c.reshape(-1,3);c[:,2]-=keel(c[:,0],c[:,1]);me.vertices.foreach_set('co',c.ravel())
    else: bpy.data.objects.remove(o)
for o in list(tmp.objects): bpy.data.objects.remove(o)
bpy.data.collections.remove(tmp);log('underside')
# ---- river
import water as W
P=RIV if RIV[0,1]>RIV[-1,1] else RIV[::-1];P=P[::-1]      # flows outward: tip -> rim
sg=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))];SL=sg[-1];hero=(sg[np.argmin(np.hypot(P[:,0]+70,P[:,1]-620))],sg[np.argmin(np.hypot(P[:,0]-125,P[:,1]-815))])
s_lip=sg[np.argmin(np.abs(np.hypot(P[:,0],P[:,1])-1200.))];S=wd.axis(0,SL,2.0,[(hero[0],hero[1],.34),(s_lip-30,s_lip+9,.55)]);cx,cy=[np.interp(S,sg,wd.smooth(0,1,0)*0+P[:,i]) for i in(0,1)]
from numpy import convolve
ker=np.hanning(41);ker/=ker.sum();gs=lambda a:np.interp(S,Su,convolve(np.pad(np.interp(Su,sg,a),20,mode='edge'),ker,'valid'));Su=np.arange(0,SL,1.);cx,cy=gs(P[:,0]),gs(P[:,1]);dx,dy=np.gradient(cx,S),np.gradient(cy,S);L_=np.hypot(dx,dy);dx/=L_;dy/=L_
v=np.r_[-26:-14:13j,np.linspace(-13.5,13.5,91),14:26:13j];RX=cx[:,None]+dy[:,None]*v[None]*-1*-1;RY=cy[:,None]-dx[:,None]*v[None]
# rapids: tongue, standing waves, holes. centre of the big one just upstream of the side canyon
def rap(s0,L,a): return a*np.exp(-((S-s0)/L)**2)
s_at=lambda x,y:sg[np.argmin(np.hypot(P[:,0]-x,P[:,1]-y))]
RAP=[(s_at(94,756),32,1.0),(s_at(-78,600),22,.7),(s_at(4,682),12,.42),(s_at(60,716),9,.35),(s_at(140,870),30,.9),(s_at(-30,360),30,.8),(s_at(60,960),26,.8)]
R0_=np.hypot(RX,RY);_f=np.minimum(1.,1203.5/np.maximum(R0_,1.));RX=RX*_f;RY=RY*_f;RR=np.hypot(RX,RY);LIP=np.exp(-((RR-1189.)/12.)**2)      # the last rapids, before the river goes over the rim
E=sum(rap(*q) for q in RAP);E=np.maximum(np.clip(E,0,1)[:,None],.62*LIP);SS=S[:,None]+0*v[None];VV=0*S[:,None]+v[None];wd_n=wd.fbm
wt=np.exp(-((VV+1.8*np.sin(SS/17))/6.2)**2);ph=SS*2*np.pi/6.4+1.1*wd_n(SS/21,VV/7,3,61)*2;tr=(np.abs(np.sin(ph/2))**.8*2-1)*-1
hgt=E*(.95*wt*tr+.55*wd_n(SS/2.3,VV/1.9,4,62)+.55*np.abs(wd_n(SS/4.2,VV/3.3,3,63)))+.05*wd_n(SS/3,VV/2,4,64)+.025*wd_n(SS/.9,VV/.8,3,65)
foam=np.clip(E*(1.5*wt*np.clip(.55-tr*.8,0,1)+1.25*np.clip(wd_n(SS/6,VV/2.4,4,66)+.30,0,1))-.12,0,1);_k=np.minimum(1.,1199.4/np.maximum(RR,1.));gb=samp(Z,(RX*_k).ravel(),(RY*_k).ravel()).reshape(RX.shape)
lvl=-146.75;over=np.maximum(RR-1198.6,0.);LV=lvl-.85*np.clip((RR-1172)/28,0,1)**1.7-.5*9.81*(over/5.0)**2;hgt=hgt*np.clip(1.25-over/2.,.25,1);dep=np.clip(LV+hgt-gb,0,5);foam=np.maximum(foam,np.clip(1-dep/.35,0,1)*.55*(.4+E))
foam=np.maximum(foam,np.clip((RR-1174)/24,0,1)**1.3*np.clip(.72+1.1*wd_n(SS/9,VV/1.1,4,67)+.5*wd_n(SS/2.,VV/.6,3,68),0,1));foam=np.maximum(foam,np.clip(over/2.5,0,.96))
WR=W.river('us_river_w',color=(.062,.098,.054),speed=3.2,clear=.9,chop=.75,foam=1.0)
keep=np.where(RR>1178,gb<LV+.12+over*9,gb<lvl+.9)&~((RR>1199.)&(gb>lvl-1.0));qd=wd._quads(len(S),len(v),False);qd=qd[keep.ravel()[qd].any(1)&(R0_.ravel()[qd]<1203.5).any(1)]
def _clipmesh(x,y,z,qd,at,uv,r1=1200.4):   # only faces inside the wedge, no loose vertices
    r=np.hypot(x,y).ravel();a=np.abs(np.arctan2(x,y)).ravel();ok=(r>59.5)&(r<r1)&(a<HALF+.12/np.maximum(r,60));qd=qd[ok[qd].all(1)];u,iv=np.unique(qd,return_inverse=True)
    return np.stack([x,y,z],-1).reshape(-1,3)[u],iv.reshape(qd.shape),{k:np.broadcast_to(v_,x.shape).ravel()[u] for k,v_ in at.items()},uv.reshape(-1,2)[u]
_c,_q,_a,_u=_clipmesh(RX,RY,LV+hgt,qd,{'depth':dep,'foam':foam},np.stack([SS,VV],-1),1203.6);river=wd._mesh('us_river',_c,_q,cols['MAIN'],WR,_u,_a);log('river',len(qd)*2);_e=_c[np.abs(np.hypot(_c[:,0],_c[:,1])-1199.6)<.6];_ar=1200*np.arctan2(_e[:,0],_e[:,1]);LIPA=(float(_ar.min()),float(_ar.max()),float(np.median(_e[:,2])));log('river leaves over the rim, arc and level',LIPA)
w_=np.load(CA+'walls.npz');wl=A.mesh('us_walls',w_['co'],quads=w_['q'],mats=[M_wall],coll=cols['MAIN']);log('walls',2*len(w_['q']))
