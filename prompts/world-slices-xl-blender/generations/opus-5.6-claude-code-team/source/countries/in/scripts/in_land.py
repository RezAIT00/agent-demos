def tx(g,n,v,size,k='diff',box=True): f=f'{TS}{n}/{n}_{k}';f+='.jpg' if os.path.exists(f+'.jpg') else '.png';c=g.img(f,v*(1./size),data=k!='diff',box=box);return c if k=='diff' else c.x
def nt(g,n,v,size,avg,box=True): return tx(g,n,v,size,box=box)*tuple(1/c for c in avg)
# ------------ ground: farmland, dust, river sand, lawn
def ground_mat():
    g=A.mat('in_ground');p=g.obj();x,y=p.x,p.y;nz=nz_(g);w=g.noise(p,1/38.,4,.6);w2=g.noise(p,1/4.5,6,.65);at=g.attr
    d1=nt(g,'dry_ground_01',p,5.5,(.235,.196,.144));d2=nt(g,'brown_mud_dry',p,9.,(.177,.105,.045))
    dust=g.mix((.33,.225,.135),(.42,.31,.20),w.ss(.35,.65))*g.mix((1,1,1),g.mix(d1,d2,w2.ss(.45,.6)),.75)
    # fields: crooked plots with bunds, each its own crop and row direction
    bq=g.xyz(x*(1/230.)+(w-.5)*.10,y*(1/230.)+(w-.5)*.08,0.);big=g.voro(bq,1.,'F1',out='Color',rnd=.85);be=g.voro(bq,1.,'DISTANCE_TO_EDGE',rnd=.85)*230.;b1,b2,b3=g.sep(big)
    th=(b1-.5)*1.5+.3;cs,sn=g.math('COSINE',th),g.math('SINE',th);u=x*cs+y*sn+(w-.5)*13.;v=y*cs-x*sn+(w-.5)*10.
    ri=v*(1/33.);rf=ri.frac();r0=ri-rf;rr=g.voro(g.xyz(r0+.5,b2*40.,.5),1.,'F1',out='Color',rnd=0.).x;ci=u*(1/64.)+rr*7.;cf=ci.frac();c0=ci-cf;cell=g.voro(g.xyz(c0+.5,r0+.5,b2*40.),1.,'F1',out='Color',rnd=0.);c1,c2,c3=g.sep(cell)
    ed=(cf.min(1.-cf)*64.).min(rf.min(1.-rf)*33.).min(be*.6);row=g.mixf(u,v,c2.gt(.45))*(2*math.pi/.8);stripe=(row.sin()*.5+.5)
    crop=g.ramp(c1,[(0,(.075,.115,.028)),(.22,(.11,.16,.035)),(.40,(.42,.30,.03)),(.50,(.47,.35,.045)),(.58,(.24,.155,.09)),(.70,(.10,.135,.04)),(.80,(.33,.25,.11)),(1,(.09,.13,.035))],'CONSTANT')
    crop=crop*g.map(g.noise(p,.55,6,.7),.3,.7,.62,1.32)*g.map(stripe,0,1,.72,1.12);crop=g.mix(crop,g.mix(dust,(.13,.15,.06),w2.ss(.4,.6)),ed.ss(1.7,.6))
    gn_=g.noise(p,1/22.,5,.65);tuft=g.noise(p,1.7,5,.7);past=g.mix((.26,.205,.115),(.115,.135,.048),gn_.ss(.40,.62));past=g.mix(past,(.33,.255,.13),g.noise(p,1/9.,4,.6).ss(.55,.72)*.7)*g.map(tuft,.3,.7,.70,1.22)      # pasture, stubble and bare earth between the modelled plots
    col=g.mix(dust,past,at('field')*.92);stripe=stripe*0.+tuft*.6
    rock=g.mix((.30,.20,.125),(.40,.29,.20),w2)*nt(g,'large_sandstone_blocks_01',p,16.,(.30,.244,.144));col=g.mix(col,rock,nz.ss(.90,.72));scrub=g.voro(p,.28);col=g.mix(col,(.07,.085,.035),g.map(scrub,.10,.24,.85,0.)*at('hill')*g.noise(p,.05,3).ss(.42,.6))
    sand=g.mix((.47,.38,.27),(.36,.27,.18),w2.ss(.35,.65))*g.mix((1,1,1),d1,.4);col=g.mix(col,sand,at('sand'));wet=g.map(p.z+(w2-.5)*.4,-3.9,-4.5);col=g.mix(col,col*(.38,.34,.30),wet)
    lawn=g.mix((.065,.105,.022),(.12,.155,.04),w2.ss(.3,.7))*g.map(g.noise(p,3.,5,.7),.3,.7,.7,1.3);col=g.mix(col,lawn,at('lawn'))
    pav=g.mix((.30,.13,.08),(.40,.20,.125),g.voro(p,1.1,out='Color').x)*nt(g,'large_sandstone_blocks_01',p,4.,(.30,.244,.144));col=g.mix(col,pav,at('pave'))
    return g.out(g.bsdf(col,g.mixf(.95,.45,wet),g.bump(w2*.6+d1.x*.25+stripe*at('field')*.5+scrub*0.,.12,.8),Specular_IOR_Level=.25))
M_ground=ground_mat()
# ------------ cut soil
SOIL=[(3,(.16,.115,.07)),(-.4,(.15,.105,.062)),(-1.6,(.24,.165,.095)),(-3.4,(.37,.275,.17)),(-4.6,(.31,.20,.115)),(-5.0,(.075,.055,.042)),(-5.5,(.27,.17,.10)),(-8.8,(.41,.31,.195)),(-9.4,(.30,.155,.085)),(-12.4,(.33,.18,.10)),(-12.9,(.09,.068,.05)),(-13.4,(.46,.36,.24)),(-17.6,(.40,.29,.17)),(-18.4,(.225,.17,.12)),(-22.8,(.29,.215,.145)),(-23.6,(.47,.37,.25)),(-29.,(.42,.31,.19)),(-30.,(.25,.20,.155)),(-41,(.29,.235,.18)),(-43,(.46,.38,.27)),(-60,(.40,.31,.20)),(-62,(.27,.165,.10)),(-84,(.33,.215,.13)),(-88,(.42,.35,.26)),(-118,(.35,.285,.205)),(-122,(.30,.12,.07)),(-170,(.36,.15,.09)),(-176,(.22,.15,.12)),(-260,(.20,.165,.15)),(-450,(.15,.13,.125))]
def soil_ramp(g,z):
    lo,hi=-450.,3.;f=lambda v:((v-lo)/(hi-lo))**6      # fine near the top
    st=sorted([(f(z_),c) for z_,c in SOIL])[-31:];return g.ramp(g.map(z,lo,hi)**6.,st)
import a4deep as DP
LY=DP.Layers([(14,(.40,.255,.115),.5,9),(3.5,(.030,.027,.026),3.6,0),(9,(.175,.155,.135),2.6,0),(20,(.43,.325,.195),.3,12),(4.5,(.028,.025,.025),4.2,0),(12,(.205,.19,.125),1.6,6),(24,(.33,.125,.075),.2,11),(7,(.155,.065,.048),4.6,0),(16,(.46,.38,.27),.4,10),(10,(.27,.18,.125),1.,4),(26,(.40,.18,.12),.3,13),(6,(.11,.095,.085),4.8,0),(18,(.36,.265,.155),.8,8),(8,(.24,.085,.055),3.6,0)],9)
FLT=((395.,.5,7.),(1118.,-.42,-9.),(1350.,.46,6.),(1890.,-.5,8.))
def soil_mat():
    g=A.mat('in_soil');p=g.obj();x,y,z=p.x,p.y,p.z;w1=g.noise(p,1/40.,3,.5);w2=g.noise(p,1/6.,5,.6);zz=z+(w1-.5)*3.6+(w2-.5)*.9;r_=(x*x+y*y)**.5;sl=g.mixf(r_+x.gt(0.)*137.,x+1700.,r_.gt(1185.));wv=(w1-.5)*16.+(w2-.5)*3.;F=[]
    for a,k_,th in((395.,.5,7.),(1118.,-.42,-9.),(1350.,.46,6.),(1890.,-.5,8.)): e=sl-a-z*k_;F.append(e);zz=zz+g.map(e,-.3,.3)*th*g.map(z,-4.,-14.)
    c=soil_ramp(g,zz)
    # below 40 m everything follows the attributes of strat(): lava flow, tilted beds (coal, sandstone, shale), then gneiss with pale veins
    A_=g.attr;dm_,bs_,gn_=A_('dm'),A_('bas'),A_('gn');zs_=((A_('zs')+(w2-.5)*1.1)/LY.e[-1]).frac()*LY.e[-1];th_=g.noise(g.xyz(x*.02,y*.02,zs_*1.3),1.,6,.7);jv_=g.voro(g.xyz(sl*.105+(w2-.5)*.10+(w1-.5)*.9,2.,zs_*.021),1.,'DISTANCE_TO_EDGE',rnd=.8)
    dc=LY.ramp(g,zs_)*g.map(th_,.3,.7,.62,1.32)*g.map(jv_,.006,.030,.50,1.)*g.map(g.noise(p,1/31.,4,.6),.3,.7,.74,1.24)
    fo_=sl-z*.5+(g.noise(p,1/62.,3,.55)-.5)*190.+(g.noise(p,1/14.,3,.6)-.5)*20.;sq_=g.noise(g.xyz(fo_*.30,3.,z*.012),1.,6,.68);sq2=g.noise(g.xyz(fo_*.11+7.,1.,z*.005),1.,4,.6);gne=g.mix(g.mix((.060,.066,.058),(.185,.175,.145),sq_.ss(.36,.66)),(.43,.35,.27),(sq2.ss(.56,.63)*sq_.ss(.40,.52))*.9);peg=g.mix((.50,.37,.28),(.66,.56,.45),g.noise(p,.5,5,.7));gne=g.mix(gne,peg,(A_('gr')+(w2-.5)*.35).ss(.44,.56))
    cq=g.voro(g.xyz(sl*.40+(w2-.5),3.1,z*.30),1.,'DISTANCE_TO_EDGE');cc_=g.voro(g.xyz(sl*.40+(w2-.5),3.1,z*.30),1.,out='Color');bas=g.mix((.040,.038,.040),(.105,.096,.090),cc_.x)*g.map(cq,.0,.09,.35,1.)
    dp_=dm_.max(bs_).max(gn_).ss(.35,.6);c=g.mix(c,c*(1.6,.72,.45),bs_.ss(.02,.35)*(1.-bs_.ss(.45,.55))*(1.-dm_.ss(.02,.2)));c=g.mix(c,dc,(dm_+(w2-.5)*.3).ss(.45,.55));c=g.mix(c,gne,(gn_+(w2-.5)*.3).ss(.45,.55));c=g.mix(c,bas,bs_.ss(.44,.56));dk=dp_*0.
    chn=g.noise(g.xyz(sl*.011,0.,0.),1.,2);cd=g.map(chn,.52,.72,0.,11.);inch=g.map(z+20.+cd,-.3,.3)*g.map(z+20.,.4,-.2)*chn.gt(.53);gv=g.voro(p*(1.,1.,1.7),1.25);gc=g.voro(p*(1.,1.,1.7),1.25,out='Color');c=g.mix(c,g.mix((.20,.16,.125),(.52,.43,.33),gc.x)*g.map(gv,.15,.55,1.15,.45),inch*.9)
    for e in F: c=g.mix(c,(.09,.06,.04),g.map(e.abs(),.55,.2)*g.map(z,-4.,-12.)*.8)
    lam=g.noise(g.xyz(x*.05,y*.05,zz*2.6),1.,6,.7);e=nt(g,'excavated_soil_wall',p,5.2,(.153,.073,.02));e2=nt(g,'brown_mud_dry',p,2.7,(.177,.105,.045));t=g.mix(g.mix((1,1,1),e*(1.,1.05,1.3),.55),e2,.30);t=g.mix(t,(1,1,1),dp_*.55);lam=g.mixf(lam,.5,dp_*.75)
    iso=g.noise(p,.85,7,.72);c=c*t*g.map(lam,.3,.7,.80,1.13)*g.map(iso,.32,.68,.72,1.24)*g.map(g.noise(g.xyz(x*.012,y*.012,zz*.42),1.,4,.6),.35,.65,.62,1.12);pb=g.voro(p*(1.,1.,1.5),1.9);pc=g.voro(p*(1.,1.,1.5),1.9,out='Color');band=g.noise(g.xyz(x*.02,y*.02,zz*.30),1.,2).ss(.52,.62);peb=pb.lt(.20)*band;c=g.mix(c,g.mix((.20,.16,.13),(.55,.47,.38),pc.x),peb*.85)
    sx_,sy_,sz_=g.sep(c);lu=sx_*.35+sy_*.5+sz_*.15;c=g.mix(c,g.xyz(lu*1.16,lu*1.0,lu*.80),dk*.62);s=g.noise(g.xyz(x*.5,y*.5,z*.03),1.,5,.6).ss(.60,.80);c=g.mix(c,c*(.55,.50,.46),s*.45)
    c=g.mix(c,c*(.36,.30,.27),A_('cav')*.9);st=g.attr('stain');c=g.mix(c,c*(.42,.38,.35),st*.8);c=g.mix(c,(.50,.42,.32),(st*g.noise(g.xyz(x*1.4,y*1.4,z*.05),1.,4,.6).ss(.56,.70))*.45)
    return g.out(g.bsdf(c,g.mixf(.95,.5,st),g.bump(iso*.55+lam*.35+e.x*.25+(pb.lt(.20)*band)*.5+g.noise(p,1.4,7,.7)*.8,.22,.9),Specular_IOR_Level=.2))
M_soil=soil_mat()
# ------------ terrain
r=wd.axis(60,1200,2.3,[(585,940,1.7)]);u=wd.axis(-1,1,1/230,[(-1,-.45,1/520)]);rr,uu=np.meshgrid(r,u,indexing='ij');X,Yy=rr*np.sin(uu*HALF),rr*np.cos(uu*HALF);Zt=Y.height(X,Yy,wd.fbm)
s_,q_=Y.sq(X,Yy);d_=Y.rdist(X,Yy);t_,n_=Y.st(X,Yy);wi,wl=Y.well(X,Yy);ed_=Y.edge(X,Yy)
pal=1-wd.smooth(0,6,np.maximum(np.maximum(-44-s_,s_-300),np.abs(q_)-150));town=(1-wd.smooth(0,14,s_+Y.math.fabs(0)-0*s_+38))*(1-wd.smooth(0,30,rr-925))*wd.smooth(575,600,rr);town=np.maximum(town,(1-wd.smooth(-5,8,q_+142))*(1-wd.smooth(0,20,rr-880))*(s_>-60));hill=np.clip((Zt-4)/4,0,1)*(rr<440)
sand=1-wd.smooth(Y.RHW+12,Y.RHW+34,d_+8*wd.fbm(X/30,Yy/30,4,21));field=np.clip(1-pal-town-sand-hill,0,1)*wd.smooth(100,130,rr);lawn=pal*(s_>16)*(s_<176)*(np.abs(q_)<131);pave=pal*(1-lawn)
qd=wd._quads(len(r),len(u),True);cx,cy=X.ravel()[qd].mean(1),Yy.ravel()[qd].mean(1);wi_,wl_=Y.well(cx,cy);k=(wi_<Y.WD+.4)&(np.abs(wl_)<Y.WW+.4);ps,pq=Y.sq(cx,cy);k|=(ps>27)&(ps<168)&(np.abs(pq)<8.2)|(np.abs(ps-98)<15.5)&(np.abs(pq)<14.)
wd._mesh('in_terrain',np.stack([X,Yy,Zt],-1).reshape(-1,3),qd[~k],cM,M_ground,None,dict(field=field,lawn=lawn,pave=pave,sand=sand,hill=hill,town=town))
# ------------ faces
def soil_cut(s,z,seed):
    zw=z+2.2*wd.fbm(s/60,z/50,3,seed);b=.5+.5*wd.fbm(s/90,zw*.55,4,seed+1,gain=.65);slump=np.clip(wd.fbm(s/13,z/9,4,seed+2)-.05,0,1);f=np.abs(wd.fbm(s/5.5,z/24,4,seed+3))
    return .35+.9*b+1.5*slump+.55*np.clip(.22-f,0,.22)/.22+.40*wd.fbm(s/1.7,z/1.2,5,seed+4)+.16*wd.fbm(s/.6,z/.5,3,seed+5)
import a4finds as FD,in_plan as PL
def topz(side,r): 
    if side=='rim': return float(gz(1199.*math.sin(r/1200),1199.*math.cos(r/1200))[0])
    return float(gz((-1 if side=='in' else 1)*r*math.sin(HALF),r*math.cos(HALF))[0])
PL.BIG[:]=PL.big_();DP.clear_finds(PL.FINDS,PL.BIG,topz,log);FH_={k:FD.Holes([(r,topz(k,r)-d,w,h) for _,r,d,w,h in v if w],[g_ for g_ in PL.BIG if g_.side==k]) for k,v in PL.FINDS.items()}
_sg=dict([('in',-1),('out',1)]);_ra=np.arange(-480.,1205.,1.)
def _edge(side,r): r=np.asarray(r,float);return gz((1199.5*np.sin(r/1200)).ravel(),(1199.5*np.cos(r/1200)).ravel()).reshape(r.shape) if side=='rim' else gz((_sg[side]*r*math.sin(HALF)).ravel(),(r*math.cos(HALF)).ravel()).reshape(r.shape)
_TOP={k:_edge(k,_ra if k=='rim' else np.maximum(_ra,60)) for k in('in','out','rim')}
def _bot(side,r): r=np.asarray(r,float);return 0*r+wd.depth(np.full(1,1200.))[0] if side=='rim' else wd.depth(r)
_SL=dict([('in',lambda r:r),('out',lambda r:r+137.),('rim',lambda r:1200*np.sin(r/1200)+1700.)])
def flow_(sl): bt=-43+6*wd.fbm(sl/150,0*sl,4,71)+1.2*wd.fbm(sl/19,0*sl,3,72);return bt,bt-26-15*wd.fbm(sl/190,0*sl+3,3,73)-1.5*wd.fbm(sl/24,0*sl,3,74)      # top and bottom of the lava flow
def shift_(sl,z): return sum(np.clip((sl-a_-z*k_)/.6+.5,0,1)*t_ for a_,k_,t_ in FLT)*np.clip((-4-z)/10,0,1)
def strat(sl,z):
    zz=z+shift_(sl,z);bt,bb=flow_(sl);bas=np.clip(.5+np.minimum(bt-zz,zz-bb)/1.2,0,1);zs=(bb-zz)*(1+.30*wd.fbm(sl/240,0*sl+2,3,75))+.15*(sl%1700.)+18*wd.fbm(sl/220,zz/150,4,76)+80.
    zb=-206+46*wd.fbm(sl/260,0*sl+7,3,77)+9*wd.fbm(sl/40,0*sl+1,3,78);dm=np.clip(.5+np.minimum(bb-zz,zz-zb)/4.,0,1);gn=np.clip(.5+(np.minimum(bb,zb)-zz)/4.,0,1);gu=sl-.7*zz
    n1=np.abs(wd.fbm(gu/74,zz/105,5,79,gain=.55));n2=np.abs(wd.fbm((sl+.6*zz)/52+5,zz/66,4,80));w=.018+.05*np.maximum(0,wd.fbm(sl/120,zz/100,3,81)+.12);gr=np.clip(.5+np.maximum((w-n1)*18.,(w*.6-n2)*16.),0,1)*gn;return zz,zs,dm,gr,bas,gn,bt,bb
def cutf_(side):
    off,sd,am=dict([('in',(0,51,1.)),('out',(2000,51,1.)),('rim',(5000,61,1.5))])[side]
    def C(r,z,LY=LY):
        r,z=np.broadcast_arrays(np.asarray(r,float),np.asarray(z,float));sh=r.shape;r,z=r.ravel(),z.ravel();t=np.interp(r,_ra,_TOP[side])-z;sl=_SL[side](r);c=np.maximum(soil_cut(r+off,z,sd),.03);c=c*am if side!='rim' else (.22*c+.95*np.minimum(c,1.6)*wd.smooth(.02,.34,wd.fbm(r/64,z/17,4,91))+.55*np.abs(wd.fbm(r/31+z/60,z/5.5,4,92))+1.6*np.maximum(0,.16-np.abs(wd.fbm(r/47,z/120,3,93)))/.16*wd.smooth(2,14,t));      # rim: quiet beds, a few gullies, lumps only in patches
        i=np.nonzero(z<-26)[0]
        if len(i):
            s_,z_=sl[i],z[i];zz,zs,dm,gr,bas,gn,bt,bb=strat(s_,z_);v=(zz-bb)/np.maximum(bt-bb,1);ent=.9+1.7*np.round(1.6+1.6*wd.fbm(s_/7,z_/5.,3,82))/1.6+.5*np.abs(wd.fbm(s_/2.2,z_/2.,3,83));col=3.9+.25*wd.fbm(s_/3,z_/3,3,84);b=np.where(v<.60+.10*wd.fbm(s_/45,0*s_,3,85),col,ent)
            g_=.7+2.2*np.abs(wd.fbm((s_-.6*z_)/11,z_/40,5,86))+1.7*np.maximum(0,wd.fbm(s_/28,z_/30,4,87))+.45*np.round(2*wd.fbm(s_/9,z_/7,3,88))-gr*.5;d=LY.relief(s_,np.mod(zs,LY.e[-1]),z_);k=np.where(bas>.5,b,np.where(dm>.5,d,np.where(gn>.5,g_,c[i])));c[i]=k
        c=DP.lens(PL.LENS,side,r,z,c)[0];c=np.maximum(FH_[side].calm(c,r,z),.02)*np.clip(t/1.,.1,1)
        if side=='rim': c=c*np.clip((1-np.abs(r)/471.24)*25,0,1)
        return c.reshape(sh)
    return C
CUT_={k:cutf_(k) for k in('in','out','rim')}
def _blur(a,n,ax): a=np.moveaxis(a,ax,0);p=np.pad(a,((n+1,n),(0,0)),mode='edge');c=np.cumsum(p,0);return np.moveaxis((c[2*n+1:]-c[:-2*n-1])/(2*n+1),0,ax)
def strip(side,low,rows,step,hero=None,hole=None):
    H_=FH_[side];lo,hi=(-471.23,471.23) if side=='rim' else (60,1200);fi=H_.fine(.55,-1e9,-55) if low else H_.fine(.5,-70);fi=[(max(a_,lo),min(b_,hi),c_) for a_,b_,c_ in fi];r=np.unique(np.clip(wd.axis(lo,hi,step,([(hero[0],hero[1],.42)] if hero and not low else [])+[q for q in fi if low or not(hero and hero[0]<q[0] and q[1]<hero[1])]),lo,hi))
    top=_edge(side,r);tot=top+_bot(side,r)+3;up=np.minimum(62.,.5*tot);g=np.linspace(0,1,rows);t=(up-2)[:,None]+(tot-up+2)[:,None]*g[None] if low else up[:,None]*g[None]**1.12
    fz=top[:,None]-t;fr=np.repeat(r[:,None],rows,1);fr0,fz0=fr,fz;fr,fz=H_.snap(fr,fz);cut=CUT_[side](fr,fz)
    if low: cut[:,0]+=.4
    if side=='rim': R_=1200-cut;an=fr/1200;P_=np.stack([R_*np.sin(an),R_*np.cos(an),fz],-1);qd=wd._quads(len(r),rows,True)
    else: sg=_sg[side];n=np.array([sg*math.cos(HALF),-math.sin(HALF)]);P_=np.stack([fr*sg*math.sin(HALF)-n[0]*cut,fr*math.cos(HALF)-n[1]*cut,fz],-1);qd=wd._quads(len(r),rows,sg<0)
    if hole is not None and not low: qd=qd[~hole(fr0.ravel()[qd].mean(1),fz0.ravel()[qd].mean(1))]
    qd=H_.keep(fr0,fz0,qd);zz,zs,dm,gr,bas,gn,bt,bb=strat(_SL[side](fr).ravel(),fz.ravel());o=wd._mesh(('in_rim' if side=='rim' else 'in_face_'+side)+('_low' if low else ''),P_.reshape(-1,3),qd,cM,M_soil,np.stack([fr,fz],-1).reshape(-1,2),{'depth':t,'stain':H_.stain(fr0,fz0),'zs':zs,'dm':dm,'gr':gr,'bas':bas,'gn':gn,'cav':np.clip((cut-_blur(_blur(cut,4,0),3,1))*.40,0,1)});log(o.name,len(r),'x',rows);return o
NL=13;LH=Y.WH/NL;SBK=1.32
def well_hole(r,z): k=np.clip(np.ceil((Y.RIM-z)/LH),0,NL+2);return (z>Y.RIM-Y.WH-2.6)&(np.abs(r-700)<Y.WW-SBK*np.minimum(k-1,NL-1)*(k>0)+1.0)
strip('in',False,150,2.4,(610,800),well_hole);strip('in',True,130,2.2);strip('out',False,130,2.3);strip('out',True,130,2.2);strip('rim',False,110,1.9);strip('rim',True,56,1.8)
# ---- the lava flow: six-sided columns, leaning in fans, front row broken off
def columns_(side,seed):
    q=np.random.default_rng(seed);B=A.Build();lo,hi=(-462,462) if side=='rim' else (80,1192);sg=_sg.get(side,0);n=np.array([sg*math.cos(HALF),-math.sin(HALF)]) if sg else None;hx=np.linspace(0,2*np.pi,7)[:-1]+.5;V=[];Q=[];T=[];RN=[];k0=0
    for row,(y0,p) in enumerate(((2.9,1.95),(1.35,2.05))):
        r=np.arange(lo,hi,p)+q.uniform(-.22,.22,int(np.ceil((hi-lo)/p)));sl=_SL[side](r);bt,bb=flow_(sl);sh=shift_(sl,0*sl-60);bt,bb=bt-sh,bb-sh;cv=.60+.10*wd.fbm(sl/45,0*sl,3,85);ct=bb+(bt-bb)*cv+q.uniform(-.5,.9,len(r));sf=.42*wd.fbm(sl/70,0*sl,3,89)
        if row: k=np.clip(.55+1.5*wd.fbm(sl/21,0*sl+4,4,90),0,1);ct=bb+(ct-bb)*np.where(k<.12,0,k)*q.uniform(.8,1.05,len(r))
        for a,z0,z1,le in zip(r,bb-.8,ct,sf):
            if z1-z0<2.2: continue
            zs_=np.arange(z0,z1,1.3);op=FH_[side].open(a+le*(zs_-z0),zs_);y=y0+q.uniform(-.45,.45);R=p*.55*q.uniform(.92,1.06);cr=q.random();run=[]
            for z_,o_ in zip(zs_,op):
                if not o_: run.append(z_)
                if (o_ or z_==zs_[-1]) and len(run)>1:
                    w0,w1=run[0],min(run[-1]+1.3,z1);run=[];cuts=[w0]
                    while cuts[-1]<w1-3.4: cuts.append(cuts[-1]+q.uniform(2.6,6.5))
                    cuts=[c_ for c_ in cuts if c_<w1-.8]+[w1]
                    for a_,b_ in zip(cuts[:-1],cuts[1:]):
                        dy=y+q.normal(0,.10);v=np.array([[(a+le*(zz_-z0)+R*math.cos(h)*s_,max(dy-R*math.sin(h)*s_*.9,.05),zz_+(.12*math.cos(h+cr*6) if zz_==b_ else 0)) for h in hx] for zz_,s_ in((a_+.05,1.),(b_-.05,1.))]).reshape(-1,3);V.append(v);i=np.arange(6);Q.append(np.stack([i,(i+1)%6,(i+1)%6+6,i+6],1)+k0);T.append(np.array([[6,7,8],[6,8,9],[6,9,10],[6,10,11]])+k0);RN.append(np.full(12,(cr+q.random()*.25)%1));k0+=12
                if o_: run=[]
    if not V: return
    v=np.vstack(V);r_,y_,z_=v.T
    if sg: P=np.c_[r_*sg*math.sin(HALF)-n[0]*y_,r_*math.cos(HALF)-n[1]*y_,z_]
    else: an=r_/1200;P=np.c_[(1200-y_)*np.sin(an),(1200-y_)*np.cos(an),z_]
    fl=side!='in';Q=np.vstack(Q);T=np.vstack(T);B.add(P,tris=T if fl else T[:,::-1],quads=Q if fl else Q[:,::-1],mat=0,rnd=np.concatenate(RN));B.out('in_columns_'+side,[M_bas],cM);log('columns',side,len(V))
g=A.mat('in_basalt');p=g.obj();q_=g.noise(p,1.3,6,.7);c=g.mix(g.mix((.045,.043,.046),(.125,.115,.108),g.attr('rnd')),(.20,.115,.065),q_.ss(.60,.76)*.7)*g.map(g.noise(p,1/9.,4),.3,.7,.7,1.3);M_bas=g.out(g.bsdf(c,.8,g.bump(q_,.06,.9)))
for k_,s_ in(('in',1),('out',2),('rim',3)): columns_(k_,s_)
tmp=bpy.data.collections.new('tmp');parts=wd.build_wedge('in',lambda x,y:gz(x.ravel(),y.ravel()).reshape(x.shape),r=wd.axis(60,1200,4),u=wd.axis(-1,1,1/140),coll=tmp,face_rows=12)
for k_,o in parts.items():
    if k_ in('underside','tip'): ws.link(o,cM)
    else: bpy.data.objects.remove(o)
for o in list(tmp.objects): bpy.data.objects.remove(o)
bpy.data.collections.remove(tmp)
# ------------ river Yamuna
import water as W
R=Y.RP;S0=np.r_[0,np.cumsum(np.hypot(*np.diff(R,axis=0).T))];S=np.arange(0,S0[-1],2.2);cx,cy=np.interp(S,S0,R[:,0]),np.interp(S,S0,R[:,1]);dx,dy=np.gradient(cx),np.gradient(cy);L=np.hypot(dx,dy);dx,dy=dx/L,dy/L;v=np.linspace(-(Y.RHW+24),Y.RHW+24,75);RX,RY=cx[:,None]+dy[:,None]*v[None],cy[:,None]-dx[:,None]*v[None];lv=Y.RL+.0
bd=gz(RX.ravel(),RY.ravel()).reshape(RX.shape);dep=np.clip(lv-bd,0,6);gd_=PL.near([(8,1018),(-2,1028),(-20,1070),(-44,1114),(-52,1126)],RX,RY,26)[0];foam=np.clip(np.clip(1-dep/.45,0,1)*.34*np.clip(.6+1.5*wd.fbm(RX/7,RY/7,3,8),0,1)+.62*np.exp(-np.maximum(gd_-3.,0)/3.2)*np.clip(.35+1.5*wd.fbm(RX/3,RY/3,3,9),0,1),0,.8);wl_n=wd.fbm(np.repeat(S[:,None],len(v),1)/85.,(v[None]+7*wd.fbm(S[:,None]/60,0*S[:,None],2,24))/5.2,3,25);foam=np.maximum(foam,.30*np.exp(-(wl_n/.035)**2)*np.clip(1.6*wd.fbm(RX/50,RY/50,3,26)+.35,0,1)*(dep>.5));ok=(bd<lv+.4)&(np.hypot(RX,RY)<1199)&(Y.edge(RX,RY)>.4);qd=wd._quads(len(S),len(v),False);qd=qd[ok.ravel()[qd].all(1)]
WR=W.river('in_yamuna_w',color=(.050,.098,.112),shallow=(.150,.165,.110),speed=.45,clear=.85,chop=.26,foam=.8);
def _clipmesh(x,y,z,qd,at,uv,r1=1200.4):   # only faces inside the wedge, no loose vertices
    r=np.hypot(x,y).ravel();a=np.abs(np.arctan2(x,y)).ravel();ok=(r>59.5)&(r<r1)&(a<HALF+.12/np.maximum(r,60));qd=qd[ok[qd].all(1)];u,iv=np.unique(qd,return_inverse=True)
    return np.stack([x,y,z],-1).reshape(-1,3)[u],iv.reshape(qd.shape),{k:np.broadcast_to(v_,x.shape).ravel()[u] for k,v_ in at.items()},uv.reshape(-1,2)[u]
_c,_q,_a,_u=_clipmesh(RX,RY,0*RX+lv+.03*wd.fbm(RX/6,RY/6,3,5),qd,{'depth':dep,'foam':foam},np.stack([np.repeat(S[:,None],len(v),1),np.repeat(v[None],len(S),0)],-1));wd._mesh('in_yamuna',_c,_q,cM,WR,_u,_a)
