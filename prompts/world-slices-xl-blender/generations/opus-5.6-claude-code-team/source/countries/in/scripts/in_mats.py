TI=ROOT+'/countries/in/assets/tex/';TS=ROOT+'/shared/tex/'
def nz_(g): return g.sep(g.vt(g.nrm()))[2]
def _vt(g,v):
    nd=g.n('ShaderNodeVectorTransform',vector_type='NORMAL',convert_from='WORLD',convert_to='OBJECT');g.put(nd.inputs[0],v);return A.S(g,nd.outputs[0],True)
A.G.vt=_vt
def slabs(g,uv,h,w):
    """offset slab pattern in metres: returns joint mask 0..1 and a random value per slab"""
    v=uv.y*(1/h);r=g.math('FLOOR',v);u=uv.x*(1/w)+g.white(g.xyz(r*1.31,3.,7.))*3.;c=g.math('FLOOR',u);fu,fv=u.frac(),v.frac();e=((fu.min(1.-fu))*w).min((fv.min(1.-fv))*h);return e,g.white(g.xyz(c*1.7,r*2.3,1.))
def marble(name,kind='wall',dark=False):
    g=A.mat(name);p=g.obj();uv=g.uv();w=g.noise(p,.16,5,.6,color=True);v1=g.noise(p+w*3.2,.42,8,.62);v2=g.noise(p*(1.,1.,2.2)+w*2.,1.7,7,.7)
    base=g.mix((.80,.745,.665),(.70,.645,.575),v1.ss(.46,.72));base=g.mix(base,(.50,.47,.44),v2.ss(.585,.70)*.38);e,r=slabs(g,uv,.92,1.75)
    base=base*g.map(r,0,1,.90,1.05);j=e.lt(.012 if not dark else .020);base=g.mix(base,(.40,.36,.31) if not dark else (.20,.175,.15),j*(.75 if not dark else .8))
    # weather: rain streaks and dust on ledges
    st=g.noise(g.xyz(p.x*1.6,p.y*1.6,p.z*.07),1.,6,.62).ss(.52,.74);base=g.mix(base,(.44,.37,.29),st*.30);n=g.noise(p,7.,6,.6);rough=g.map(n,.3,.7,.26,.46);kw=dict(Subsurface_Weight=.28,Subsurface_Radius=(1.,.55,.32),Subsurface_Scale=.09,Specular_IOR_Level=.5)
    h=n*.15-j*.5
    if kind=='arabesque' or kind=='callig' or kind=='border':
        k,sz={'arabesque':('arabesque.png',(1/3.4,1/3.4,1.)),'callig':('callig.png',(1/8.,1.,1.)),'border':('border.png',(1/4.,1.,1.))}[kind];im=g.img(TI+k,uv*sz);d=(im-(.84,.80,.72)).k;L=g.math('LENGTH',im-(.836,.791,.716)) if 0 else None
        s=g.n('ShaderNodeVectorMath',operation='DISTANCE');g.put(s.inputs[0],im);g.put(s.inputs[1],(.84,.79,.717));dm=A.S(g,s.outputs['Value']);m=dm.ss(.10,.26);base=g.mix(base,im*1.15,m*.94);rough=g.mixf(rough,.22,m);kw['Subsurface_Weight']=g.map(m,0,1,.28,.02);h=h-m*.12
    if kind=='jali':
        q=g.xyz(uv.x*3.2,uv.y*3.2,0.);v=g.voro(q,1.6,'DISTANCE_TO_EDGE',rnd=0.);hole=v.gt(.16);base=g.mix(base,(.020,.016,.013),hole*.97);rough=g.mixf(rough,.9,hole);kw['Subsurface_Weight']=g.map(hole,0,1,.2,0.);h=h-hole*2.
    if kind=='chevron':
        z_=uv.y*1.15+(((uv.x*1.35).frac()-.5).abs()*1.3);s=(z_.frac()).gt(.5);c=g.mix((.055,.05,.048),(.50,.30,.10),g.math('FLOOR',z_*.5).__mod__(1) if 0 else (z_*.5).frac().gt(.5));base=g.mix(base,c,s*.88)
    if kind=='dado': im=g.img(TI+'dado.png',uv*(1/1.3,1/1.0,1.),data=True).x;h=h+im*3.;base=base*g.map(im,.2,.9,.82,1.05)
    if kind=='net':
        a,b=(uv.x*.55+uv.y*.36).frac(),(uv.x*.55-uv.y*.36).frac();l=((a-.5).abs()).min((b-.5).abs());hi=uv.y.gt(4.);base=g.mix(base,(.47,.42,.36),(l.lt(.035))*hi*.55);h=h+g.map(l,0,.25,0,1.)*hi*2.5
    if kind=='pave': q=(p*(1/1.6));f1=((q.x+q.y).frac()-.5).abs();f2=((q.x-q.y).frac()-.5).abs();s=f1.lt(.22)*f2.lt(.22);base=g.mix(base*.92,(.30,.13,.085),s*.75)
    return g.out(g.bsdf(base,rough,g.bump(h,.03,.6),**kw))
def sandstone(name,kind='wall',tint=(.30,.098,.055)):
    g=A.mat(name);p=g.obj();uv=g.uv();e,r=slabs(g,uv,.62,1.35);w=g.noise(p,.5,6,.6);t=g.img(TS+'old_sandstone_02/old_sandstone_02_diff.jpg',p*(1/2.6),box=True);lum=(t.x*.45+t.y*.35+t.z*.2)*(1/.16)
    base=g.mix(tint,tuple(c*k for c,k in zip(tint,(1.35,1.65,1.75))),w.ss(.38,.66))*g.map(r,0,1,.74,1.18)*g.map(lum,.3,1.8,.62,1.28);j=e.lt(.014);base=g.mix(base,(.15,.10,.075),j*.8)
    st=g.noise(g.xyz(p.x*1.2,p.y*1.2,p.z*.06),1.,6,.62).ss(.52,.72);base=g.mix(base,(.085,.050,.038),st*.5);h=t.x*.6-j*.8+g.noise(p,9.,6,.6)*.3;rough=.88;kw={}
    if kind in('arabesque','callig','border'):
        k,sz={'arabesque':('arabesque.png',(1/3.4,1/3.4,1.)),'callig':('callig.png',(1/8.,1.,1.)),'border':('border.png',(1/4.,1.,1.))}[kind];im=g.img(TI+k,uv*sz);s=g.n('ShaderNodeVectorMath',operation='DISTANCE');g.put(s.inputs[0],im);g.put(s.inputs[1],(.84,.79,.717));m=A.S(g,s.outputs['Value']).ss(.10,.26);wh=(.66,.60,.51)
        if kind=='arabesque': base=g.mix(base,wh,m*.9)
        else: base=g.mix(wh,im,m*.94);rough=.5
    if kind=='jali': v=g.voro(g.xyz(uv.x*3.2,uv.y*3.2,0.),1.4,'DISTANCE_TO_EDGE',rnd=0.);hole=v.gt(.15);base=g.mix(base,(.012,.009,.008),hole*.97);h=h-hole*2.
    if kind=='trim': base=g.mix(base,(.60,.52,.42),g.white(g.xyz(g.attr('rnd')*91.,2.,3.)).gt(.62)*.0+.0)
    if kind=='chevron': z_=uv.y*.9+(((uv.x*1.1).frac()-.5).abs()*1.3);base=g.mix(base,(.64,.58,.49),z_.frac().gt(.5)*.9)
    if kind=='net':
        a,b=(uv.x*.55+uv.y*.36).frac(),(uv.x*.55-uv.y*.36).frac();l=((a-.5).abs()).min((b-.5).abs());hi=uv.y.gt(4.);base=g.mix(base,(.62,.55,.45),(l.lt(.04))*hi*.8);h=h+g.map(l,0,.25,0,1.)*hi*2.
    return g.out(g.bsdf(base,rough,g.bump(h,.05,.7),**kw))
g=A.mat('in_gold');n=g.noise(g.obj(),3.,5);M_gold=g.out(g.bsdf(g.mix((.75,.46,.13),(.42,.25,.08),n.ss(.45,.7)),g.map(n,.3,.7,.2,.42),Metallic=1.))
M_black=A.flat('in_dark',(.012,.010,.009),.8)
def dimroom(name,s,frac,day=.0):      # dark opening that is lit from inside at night
    g=A.mat(name);on=((g.rand()*13.3+g.attr('rnd')*7.1).frac()).lt(frac);n=g.noise(g.obj(),1.6,4,.6);return g.out(g.adds(g.bsdf((.012,.010,.009),.8),g.shader('Emission',Color=(1.,.46,.15,1.),Strength=on*g.map(n,.3,.7,.35,1.3)*(NIT.val(g,'in')*s+day))))
M_glow=dimroom('in_inner_glow',2.6,1.1)
def kit(pre,f): return [f(pre+'_wall'),f(pre+'_inlay','arabesque'),f(pre+'_callig','callig'),f(pre+'_border','border'),f(pre+'_jali','jali'),M_gold]
MAR=kit('in_marble',marble)+[marble('in_marble_dome','dome'),marble('in_marble_seam','wall',True),marble('in_marble_trim','trim'),marble('in_marble_pave','pave'),marble('in_marble_dado','dado'),marble('in_marble_net','net'),M_glow,marble('in_marble_chev','chevron')]
SAN=kit('in_sand',sandstone)+[MAR[6],MAR[7],sandstone('in_sand_trim','trim',(.40,.15,.085)),sandstone('in_sand_pave','pave',(.33,.17,.11)),sandstone('in_sand_dado'),sandstone('in_sand_net','net'),M_glow,sandstone('in_sand_chev','chevron')]
