import a4deep as DP
LY=DP.Layers([(16,(.47,.19,.095),.5,8),(9,(.24,.095,.062),4.6,0),(26,(.52,.38,.31),.2,12),(7,(.29,.125,.085),5.,0),(18,(.42,.175,.09),1.,7),(12,(.49,.42,.32),.4,10),(6,(.19,.145,.125),5.,0),(30,(.082,.070,.070),1.2,5),(10,(.36,.145,.085),3.6,0),(22,(.56,.43,.30),.3,11),(8,(.27,.19,.13),4.6,0),(20,(.43,.22,.125),1.2,8),(14,(.33,.26,.19),3.,0)],5)
# rock colours by local height (albedo). top -> down
STRATA=[(8,(.30,.215,.135)),(1.5,(.36,.27,.17)),(0,(.50,.42,.31)),(-3.4,(.56,.48,.37)),(-3.8,(.40,.32,.22)),(-4.6,(.53,.44,.32)),(-8.8,(.50,.41,.30)),(-9.3,(.36,.24,.15)),(-14.5,(.43,.29,.17)),(-15.2,(.60,.47,.32)),(-23,(.63,.50,.35)),(-30.6,(.56,.41,.26)),(-31.3,(.30,.085,.040)),(-40.5,(.34,.105,.050)),(-41.2,(.42,.17,.085)),(-46.4,(.36,.125,.060)),(-47,(.47,.25,.14)),(-51,(.33,.115,.058)),(-52,(.44,.20,.105)),(-57,(.31,.105,.052)),(-62.6,(.42,.175,.090)),(-73,(.35,.13,.068)),(-74.3,(.40,.150,.078)),(-88,(.44,.185,.098)),(-103.5,(.36,.150,.085)),(-104.4,(.36,.26,.16)),(-111.5,(.31,.235,.145)),(-113,(.235,.215,.125)),(-121.5,(.25,.205,.115)),(-122.4,(.33,.185,.095)),(-127.6,(.27,.145,.078)),(-128.6,(.180,.140,.120)),(-150,(.140,.112,.098))]
def strata_ramps(g,zz):
    """three chained ramps (32 stops max each) -> colour by height"""
    lo,hi=-150.,8.;st=sorted(STRATA,key=lambda s:s[0]);return g.ramp(g.map(zz,lo,hi),[((z-lo)/(hi-lo),c) for z,c in st][:32] if len(st)<=32 else [((z-lo)/(hi-lo),c) for z,c in st[1:]])
AVG=dict(cliff_side=(.211,.091,.033),marble_cliff_01=(.434,.292,.197),marble_cliff_02=(.322,.178,.114),marble_cliff_04=(.54,.384,.275),rock_face_03=(.231,.144,.083),rock_face_04=(.095,.067,.042),dry_ground_rocks=(.306,.178,.08),sandy_gravel=(.421,.366,.304),rocky_trail=(.295,.22,.148),rock_wall_15=(.188,.121,.072))
def tx(g,n,v,size,k=1.,box=True,off=0.,kind='diff'):
    vv=v*(1./size)
    if off: vv=vv+(off,off*.7,off*.3)
    c=g.img(f'{TX}{n}_{kind}.jpg',vv,data=kind!='diff',box=box)
    if kind!='diff': return c.x
    a=AVG[n];return c*tuple(k/x for x in a)      # normalised: mean 1, keeps the local hue shifts
GORGE=.19
def rock_mat(name,face=False,cutf=False):
    g=A.mat(name);p=g.obj();x,y,z=p.x,p.y,p.z
    att=(lambda n:g.attr(n)) ;cl=att('cl') if not face else 1.
    w1=g.noise(p,1/55.,3,.5);w2=g.noise(p,1/8.,4,.6)
    zz=z+(w1-.5)*6.+(w2-.5)*1.7
    if cutf:      # the sawn faces: two faults that shift the beds, black basalt dykes with baked margins
        r_=(x*x+y*y)**.5;sl=g.mixf(r_+x.gt(0.)*83.,x+1700.,r_.gt(1185.));wv=(w1-.5)*14.+(w2-.5)*3.;wd9=(g.noise(g.xyz(sl*.004,3.,z*.011),1.,4,.62)-.5)*96.;F=[]
        for a,k,th in((462.,.42,10.),(1012.,-.36,-13.),(1395.,.40,9.),(1985.,-.45,-8.)): e=sl-a-z*k-wv*.35;F.append(e);zz=zz+g.map(e,-.25,.25)*th
    base=strata_ramps(g,zz)
    # bedding: thin beds that pinch out sideways
    b1=g.noise(g.xyz(x*.016,y*.016,zz*.62),1.,7,.72);b2=g.noise(g.xyz(x*.05,y*.05,zz*3.1),1.,4,.7)
    bed=g.map(b1,.30,.70,.58,1.38)*g.map(b2,.3,.7,.82,1.18)
    q=p+g.xyz((w1-.5)*9.,(w1-.5)*-7.,(w2-.5)*1.2)
    cream=zz.ss(-33.,-29.);dark=zz.ss(-126.,-130.)
    tA=tx(g,'cliff_side',q,13.);tA2=tx(g,'cliff_side',q,43.,off=.37)
    tB=tx(g,'cliff_side',q,18.,off=.61);tB=g.mix(g.xyz(*[tB.x*.35+tB.y*.5+tB.z*.15]*3)*(1.03,1.,.95),tB,.22);tC=tx(g,'marble_cliff_02',q,11.,off=.53)
    t=g.mix(tA,tC,g.map(g.noise(p,1/27.,2),.42,.60)*.85);t=g.mix(t,tB,cream*.85);t=g.mix(t,g.mix(tC,tA,.3),dark)
    t=g.mix((1,1,1),t,.80);t=t*g.mix((1,1,1),tA2,.42)
    col=base*t*bed
    if cutf:      # below the canyon: tilted beds, schist, granite (attributes from us_land.strat)
        zs_=((g.attr('zs')+(w2-.5)*1.1)/LY.e[-1]).frac()*LY.e[-1];th_=g.noise(g.xyz(x*.02,y*.02,zs_*1.3),1.,6,.7);dc=LY.ramp(g,zs_)*g.map(th_,.3,.7,.46,1.0);jv_=g.voro(g.xyz(sl*.115+(w2-.5)*.10+(w1-.5)*.9,2.,zs_*.021),1.,'DISTANCE_TO_EDGE',rnd=.8);dc=dc*g.map(jv_,.006,.030,.50,1.)*g.map(g.noise(p,1/31.,4,.6),.3,.7,.74,1.24)
        fo_=sl+z*.32+(g.noise(p,1/78.,3,.55)-.5)*150.+(g.noise(p,1/17.,3,.6)-.5)*17.;sq_=g.noise(g.xyz(fo_*.34,3.,z*.010),1.,6,.68);sq2=g.noise(g.xyz(fo_*.085+7.,1.,z*.004),1.,3,.5);sch=g.mix(g.mix((.050,.046,.048),(.155,.128,.112),sq_.ss(.36,.66)),(.36,.27,.22),(sq2.ss(.60,.66)*sq_.ss(.42,.52))*.8);gc_=g.mix((.44,.25,.19),(.60,.42,.33),g.noise(p,1/3.,5,.7))
        k_=(g.attr('gr')+(w2-.5)*.35).ss(.44,.56);low_=g.mix(sch,gc_,k_);dv_=g.noise(g.xyz(x*.05,y*.05,z*.02),1.,4,.6);col=g.mix(col,low_*g.mix((1,1,1),t,.75),zz.ss(-127.,-131.));col=g.mix(col,dc*g.mix((1,1,1),t,.7),(g.attr('dm')+(w2-.5)*.3).ss(.45,.55))
        cv_=g.attr('cav');col=g.mix(col,col*(.34,.27,.25),cv_*.9)
    # desert varnish and pale water streaks
    s1=g.noise(g.xyz(x*.33,y*.33,z*.017),1.,6,.62);s2=g.noise(g.xyz(x*.7+31.,y*.7,z*.03),1.,5,.6)
    var=s1.ss(.50,.66)*g.map(g.noise(p,1/38.,2),.40,.62)*cl
    col=g.mix(col,col*(.30,.25,.25),var*.78);col=g.mix(col,col*(1.35,1.25,1.12),s2.ss(.60,.75)*cl*.6)
    # granite dikes in the schist
    vq=g.xyz(x+(w2-.5)*8.,y+(w1-.5)*20.,z*.42+(w2-.5)*5.);ve=g.voro(vq,.062,'DISTANCE_TO_EDGE')
    vein=ve.lt(.035)*g.noise(p,1/14.,3).ss(.45,.58)*dark*(1.-g.attr('dm') if cutf else 1.);col=g.mix(col,(.40,.215,.16)*1 if False else g.mix((.38,.20,.15),(.46,.30,.24),w2)*tB,vein*.85)
    if cutf:
        for e in F: col=g.mix(col,(.10,.055,.04),g.map(e.abs(),.75,.30)*.85)
        for a,k,wd0 in((548.,-.22,2.5),(566.,.12,.7),(1118.,.30,1.9),(1560.,-.28,2.6),(2050.,.2,1.6)):
            n9=g.noise(p,.55,5,.7);e=(sl-a-z*k-wv*.6-wd9).abs();w0=wd0*(.45+w1*.9+(n9-.5)*.9)*g.map(g.noise(g.xyz(a*.1,5.,z*.021),1.,3,.6),.30,.62,.12,1.7);col=g.mix(col,col*(1.5,.95,.62),g.map(e,w0+2.6,w0+.2)*.6);col=g.mix(col,g.mix((.040,.034,.034),(.150,.128,.112),n9.ss(.32,.68))*g.map(g.voro(g.xyz((sl-z*k)*.55,2.,z*.75),1.,'DISTANCE_TO_EDGE'),0.,.10,.35,1.15)*g.map(b2,.3,.7,.7,1.4),g.map(e,w0+.12,w0-.12))
    if cutf: st_=g.attr('stain');col=g.mix(col,col*(.40,.36,.34),st_*.85);col=g.mix(col,(.52,.44,.34),(st_*g.noise(g.xyz(x*1.3,y*1.3,z*.05),1.,4,.6).ss(.55,.70))*.5)
    ho=[g.img(f'{TX}{n}_disp.jpg',q*(1./s)+(o,o*.7,o*.3),data=True,box=True).x for n,s,o in(('cliff_side',13.,0.),('cliff_side',18.,.61))]
    h=g.mixf(ho[0],ho[1],cream*.8+.15)
    if not face:
        nz=g.sep(g.vt(g.nrm()))[2];flat=(1.-cl)*nz.ss(.60,.86);ta=att('talus')
        gr=tx(g,'dry_ground_rocks',q,6.5,off=.2);gr2=tx(g,'rocky_trail',q,15.,off=.6)
        # slopes: rubble of the bed above, dusty, with washes
        slope=g.mix(strata_ramps(g,zz+5.),(.33,.205,.125),.38)*g.mix((1,1,1),g.mix(gr,gr2,g.noise(p,1/19.,3).ss(.42,.6)),.75)
        slope=slope*g.map(g.noise(p,1/3.2,6,.65),.3,.7,.72,1.25);top=z.ss(-5.,-1.)
        soil=g.mix((.335,.225,.13),(.43,.34,.235),g.noise(p,1/22.,5,.6).ss(.40,.62))*g.mix((1,1,1),gr,.8)
        slab=g.voro(p+g.xyz(w2*4.,w1*6.,0.),.22,'DISTANCE_TO_EDGE').ss(.01,.05);soil=g.mix(soil,g.mix((.25,.18,.11),(.55,.47,.36),slab)*tB,g.noise(p,1/31.,4).ss(.55,.66)*.8)
        wo=att('wood');gn_=g.noise(p,1/9.,4,.6);gm_=g.noise(p,1/41.,3,.55);gf_=g.noise(p,2.1,5,.75)
        turf=g.mix(g.mix((.185,.105,.055),(.30,.235,.115),gn_.ss(.36,.60)),g.mix((.145,.165,.055),(.085,.125,.032),gn_.ss(.45,.68)),gm_.ss(.42,.58))*g.map(gf_,.25,.75,.55,1.40)      # litter, straw, green
        soil=g.mix(soil,turf,(wo+(gn_-.5)*.7+(gf_-.5)*.5).ss(.34,.56))
        fl=g.mix(slope,soil,top)
        # far scrub: dots of blackbrush and bunch grass that carry on where instances stop
        for sc_,r,c,den in((.42,.20,(.085,.085,.045),.50),(.95,.17,(.16,.135,.07),.46)):
            v=g.voro(p+g.xyz(w2*2.,w2*-2.,0.),sc_);dn=g.noise(p,1/17.,4,.6).ss(den-.10,den+.14);fl=g.mix(fl,c,g.map(v,r*.6,r,1.,0.)*dn*z.ss(-131.,-124.)*.85)
        col=g.mix(col,fl,flat)
        # river: sand bars and the wet dark band
        dv=att('dr');sand=g.map(z,-143.6,-145.4)*(dv+(w2-.5)*8.).gt(.2)*nz.ss(.72,.9);col=g.mix(col,g.mix((.43,.31,.20),(.52,.40,.275),g.noise(p,1/5.,5))*g.mix((1,1,1),gr,.3),sand)
        wet=g.map(z+(w2-.5)*.7,-145.5,-146.5);col=g.mix(col,col*(.42,.38,.35),wet);ro=g.mixf(.93,.38,wet)
        h=g.mixf(h,g.img(f'{TX}dry_ground_rocks_disp.jpg',q*(1/6.5)+(.2,.14,.06),data=True,box=True).x,flat);cv=att('cav');col=col*g.map(cv,-1.4,1.4,1.16,.66)
    else:
        nz=g.sep(g.vt(g.nrm()))[2];du=nz.ss(.55,.85);col=g.mix(col,g.mix(strata_ramps(g,zz+4.),(.36,.25,.16),g.mixf(.4,.9,z.ss(-4.,-1.5)))*g.map(g.noise(p,1.5,6,.7),.3,.7,.6,1.25)*g.mix((1,1,1),tx(g,'dry_ground_rocks',q,5.),.8),du*.92)
        wet=g.map(z+(w2-.5)*.7,-145.5,-146.5);inn=z.gt(-146.9);col=g.mix(col,col*(.42,.38,.35),wet*inn);ro=.92
    crk=1.
    if not cutf:
        zj=zz*.082+(w2-.5)*.22;w9=g.white(g.xyz(g.math('FLOOR',zj),7.,1.));zk=zz*.41+(w2-.5)*.5;w8=g.white(g.xyz(g.math('FLOOR',zk),3.,5.));wq=g.noise(p,1/5.,3,.6)-.5
        j1=g.voro(g.xyz(x*.13+w9*37.+wq*.30,y*.13+w9*19.+(w2-.5)*.5,0.),1.,'DISTANCE_TO_EDGE',rnd=1.);j2=g.voro(g.xyz(x*.45+w8*23.+wq*.5,y*.45+w8*41.,0.),1.,'DISTANCE_TO_EDGE',rnd=1.);sd_=g.noise(p,1/23.,3,.6).ss(.44,.62);sd1=g.noise(p,1/41.,4,.6).ss(.38,.60)
        fr_=zj.frac();bl_=fr_.min(1.-fr_);bp=g.noise(g.xyz(x*.012,y*.012,zz*1.35),1.,5,.75);crk=g.mixf(1.,g.map(j1,.002,.016,0.,1.),sd1*.65+.20).min(g.mixf(1.,g.map(j2,.004,.026,0.,1.),sd_*.6)).min(g.mixf(1.,g.map(bl_,.0,.016,0.,1.),sd1*.4+.35)).min(g.mixf(1.,g.map((bp-.5).abs(),.0,.010,0.,1.),sd_*.35+.1));crk=crk if face else g.mixf(crk,1.,flat);col=col*g.map(crk,0.,1.,.50,1.)
    hh=h*.55+g.noise(p,1/1.6,7,.62)*.35+b2*.10
    if not cutf: hh=hh+crk*.24
    if not face: hh=hh+b1*.5*cl
    nor=g.bump(hh,.62,.85);sh_=g.bsdf(col,ro,nor,Specular_IOR_Level=.25)
    if not cutf: dp_=g.map(z,-14.,-100.,0.,1.);sh_=g.adds(sh_,g.shader('Emission',Color=col*(1.,.63,.42),Strength=dp_*(1.-NIT.val(g,'us'))*GORGE))      # warm light between the walls
    return g.out(sh_)
def _vt(g,v):
    nd=g.n('ShaderNodeVectorTransform',vector_type='NORMAL',convert_from='WORLD',convert_to='OBJECT');g.put(nd.inputs[0],v);return A.S(g,nd.outputs[0],True)
A.G.vt=_vt
