import bpy,os
from ntree import NT
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LT=False
def img(n):
    if LT: n=n.replace('.png','_lite.png')
    i=bpy.data.images.load(os.path.join(ROOT,'publish','tex','KATANA',n),check_existing=True); i.colorspace_settings.name='Non-Color'; i.name='KATANA_'+n; return i
def steel(sw):
    """v5: black mirror flat, calm misty temper line, cold hardened band, bright hairline edge. LITE has no fine texture at all (it aliases into dots)."""
    t=NT(f'KATANA_{sw}_STEEL'); uv=t.n('ShaderNodeUVMap').outputs[0]; mm=t.vmul(uv,(720.,64.,1.))
    ham=t.n('ShaderNodeTexImage',dict(image=img(f'{sw}_hamon.png'),interpolation='Cubic'),Vector=uv).outputs[0]
    fac=t.math('MINIMUM',t.attr('facet'),1.); kis=t.attr('kis'); ji=t.math('SUBTRACT',1.,fac,clamp=True); ha=t.mul(ham,ji)
    v=t.n('ShaderNodeSeparateXYZ',Vector=uv).outputs[1]; d=t.mul(t.math('MODULO',v,.5),64.); edge=t.mul(t.ramp(d,.34,.06),ji)
    col=t.mix(ha,(.50,.535,.58),(.70,.735,.78)); col=t.mix(fac,col,(.46,.49,.53))
    rough=t.mixf(ha,.024,.10); rough=t.mixf(fac,rough,.03); rough=t.add(rough,t.mul(kis,.03))
    milk=t.add(.022,t.mul(ha,.46)); milk=t.add(milk,t.mul(kis,.05)); milk=t.mul(milk,t.math('SUBTRACT',1.,t.mul(fac,.6))); milk=t.math('MAXIMUM',milk,t.mul(edge,.85)); wide=t.mixf(ha,.30,.38)
    n=None
    if not LT:
        hada=t.n('ShaderNodeTexImage',dict(image=img(f'{sw}_hada.png'),interpolation='Cubic'),Vector=uv).outputs[0]
        gr=t.mul(t.math('SUBTRACT',hada,.36),t.mul(ji,t.math('SUBTRACT',1.,ha))); milk=t.math('MAXIMUM',t.add(milk,t.mul(gr,.025)),0.)
        rot=t.n('ShaderNodeMapping',Vector=mm,Rotation=(0,0,.10),Scale=(.05,5.,1.)); sc=t.ramp(t.noise(rot.outputs[0],1.,1.,.4),.79,.84); milk=t.math('MAXIMUM',milk,t.mul(sc,.10))
        n=t.bump(t.noise(t.vmul(mm,(.04,.09,1.)),1.,1.,.4),1.1e-5)
    kw=dict(Normal=n) if n else {}
    b1=t.bsdf(Base_Color=col,Metallic=1.,Roughness=rough,**kw); b2=t.bsdf(Base_Color=col,Metallic=1.,Roughness=wide,**kw)
    b=t.n('ShaderNodeMixShader',i0=t.math('MINIMUM',milk,1.),i1=b1.outputs[0],i2=b2.outputs[0])
    if LT: return t.done(b.outputs[0])
    # a few nie crystals on the line, macro only
    cell=t.n('ShaderNodeTexVoronoi',dict(feature='F1'),Vector=mm,Scale=12.); rnd=t.n('ShaderNodeSeparateColor',Color=cell.outputs['Color'])
    line=t.mul(t.ramp(ham,.25,.45),t.ramp(ham,.75,.55)); dot=t.mul(t.ramp(cell.outputs['Distance'],.34,.12),t.ramp(rnd.outputs[0],.965,.975)); nie=t.mul(t.mul(dot,line),ji)
    geo=t.n('ShaderNodeNewGeometry'); off=t.n('ShaderNodeVectorMath',dict(operation='SUBTRACT'),i0=cell.outputs['Color'],i1=(.5,.5,.5)); off=t.vmul(off.outputs[0],(.6,.6,.6))
    nn=t.n('ShaderNodeVectorMath',dict(operation='ADD'),i0=geo.outputs['Normal'],i1=off); nn=t.n('ShaderNodeVectorMath',dict(operation='NORMALIZE'),i0=nn.outputs[0]).outputs[0]
    g=t.n('ShaderNodeBsdfAnisotropic',Color=(.8,.82,.85),Roughness=.2,Normal=nn); mx=t.n('ShaderNodeMixShader',i0=t.mul(nie,.6),i1=b.outputs[0],i2=g.outputs[0]); return t.done(mx.outputs[0])
def metal(name,col,col2,r=.3,scale=900,bump=2e-5,patina=(.05,.03,.02),pat=.35,big=90):
    t=NT(name); o=t.obj(); n1=t.noise(o,big,5.,.62); n2=t.noise(o,scale,3.,.6); wear=t.ramp(t.add(n1,t.mul(t.math('SUBTRACT',n2,.5),.35)),.38,.68)
    c=t.mix(wear,col,col2); cav=t.n('ShaderNodeNewGeometry').outputs['Pointiness']; dark=t.ramp(cav,.50,.44,0.,1.); c=t.mix(t.mul(dark,pat*2 if pat<.5 else 1.),c,patina); hi=t.ramp(cav,.52,.60); c=t.mix(t.mul(hi,.6),c,col2)
    ro=t.add(r,t.mul(t.math('SUBTRACT',n1,.5),.35)); ro=t.math('SUBTRACT',ro,t.mul(hi,.12)); ro=t.math('MAXIMUM',ro,.08)
    return t.done(t.bsdf(Base_Color=c,Metallic=t.math('SUBTRACT',1.,t.mul(dark,.5)),Roughness=ro,Normal=t.bump(n2,bump)))
def iron(name,tint=(.055,.042,.036)):
    t=NT(name); o=t.obj(); big=t.noise(o,70,5.,.65); fine=t.noise(o,650,5.,.7); pit=t.vor(o,900.); cav=t.n('ShaderNodeNewGeometry').outputs['Pointiness']
    c=t.mix(t.ramp(big,.35,.65),tint,(.10,.075,.062)); c=t.mix(t.ramp(t.add(big,t.mul(t.math('SUBTRACT',fine,.5),.6)),.60,.74),c,(.17,.075,.032))
    hi=t.ramp(cav,.53,.62); c=t.mix(t.mul(hi,.6),c,(.24,.22,.205))
    met=t.add(.80,t.mul(hi,.2)); ro=t.add(.56,t.mul(t.math('SUBTRACT',fine,.5),.5)); ro=t.math('SUBTRACT',ro,t.mul(hi,.16))
    h=t.add(t.mul(fine,.8),t.mul(t.ramp(pit,0.,.35),.3)); n=t.bump(t.noise(o,190,2.,.5),9e-5); n=t.bump(h,7e-5,1.,n)
    return t.done(t.bsdf(Base_Color=c,Metallic=met,Roughness=ro,Specular_IOR_Level=.30,Normal=n))
def silk(name,c1,c2):
    """uv: x = across (0..1), y = along in metres"""
    t=NT(name); uv=t.n('ShaderNodeSeparateXYZ',Vector=t.n('ShaderNodeUVMap').outputs[0]); u,v=uv.outputs[0],uv.outputs[1]; o=t.obj()
    col=t.mul(u,14.); ci=t.math('FLOOR',col); fr=t.math('SUBTRACT',t.math('FRACT',col),.5); sgn=t.math('SUBTRACT',t.mul(t.math('MODULO',ci,2.),2.),1.)
    st=t.math('SINE',t.mul(t.add(t.mul(v,1.),t.mul(t.mul(fr,sgn),.00075)),6.2832/.00115)); ridge=t.math('SUBTRACT',1.,t.mul(t.mul(fr,fr),4.))
    h=t.add(t.mul(ridge,.7),t.mul(st,.35)); fz=t.noise(o,2600,3.,.7); gr=t.noise(o,55,4.,.6); h2=t.add(h,t.mul(fz,.45))
    c=t.mix(t.ramp(t.add(gr,t.mul(fz,.12)),.36,.72),c1,c2); c=t.mix(t.ramp(h,.55,-.2),c,tuple(x*.25 for x in c1))
    return t.done(t.bsdf(Base_Color=c,Roughness=t.add(.52,t.mul(gr,.2)),Sheen_Weight=.25,Sheen_Roughness=.4,Specular_IOR_Level=.4,Normal=t.bump(h2,2.6e-4)))
def ray(name):
    t=NT(name); o=t.obj(); a=t.noise(o,60,4.,.6); b=t.noise(o,900,3.,.6); c=t.mix(t.ramp(a,.35,.7),(.40,.37,.29),(.25,.20,.13)); cav=t.attr('hgt'); c=t.mix(t.ramp(cav,.55,.05),c,(.07,.05,.033))
    return t.done(t.bsdf(Base_Color=c,Roughness=t.add(.28,t.mul(b,.2)),Subsurface_Weight=.15,Subsurface_Radius=(.002,.0012,.0007),Subsurface_Scale=.5,Coat_Weight=.3,Coat_Roughness=.15,Normal=t.bump(b,2e-5)))
def lacquer(name,c1,c2,under,wear=.5):
    t=NT(name); o=t.obj(); a=t.noise(o,25,5.,.6); f=t.noise(o,420,4.,.65); wv=t.noise(o,45,2.,.5); cav=t.n('ShaderNodeNewGeometry').outputs['Pointiness']
    rot=t.vmul(o,(900.,900.,22.)); scr=t.ramp(t.noise(rot,1.,2.,.5),.66,.74); rot2=t.vmul(o,(160.,160.,900.)); scr=t.math('MAXIMUM',scr,t.ramp(t.noise(rot2,1.,1.,.5),.75,.8))
    c=t.mix(t.ramp(a,.3,.75),c1,c2); chip=t.mul(t.ramp(t.add(a,t.mul(t.math('SUBTRACT',f,.5),.9)),.80-.1*wear,.84-.1*wear),1.); hi=t.mul(t.ramp(cav,.53,.62),t.ramp(f,.45,.6)); chip=t.math('MAXIMUM',chip,t.mul(hi,wear))
    c=t.mix(chip,c,under); ro=t.add(.10,t.mul(scr,.16)); ro=t.add(ro,t.mul(chip,.35)); ro=t.add(ro,t.ramp(a,.5,.8,0.,.10))
    n=t.bump(wv,1.1e-4); n=t.bump(t.math('SUBTRACT',t.mul(scr,-.25),t.mul(chip,1.)),5e-5,1.,n)
    return t.done(t.bsdf(Base_Color=c,Roughness=ro,Specular_IOR_Level=.55,Coat_Weight=t.math('SUBTRACT',.6,t.mul(chip,.6)),Coat_Roughness=.05,Normal=n))
def horn(name):
    t=NT(name); o=t.obj(); a=t.noise(t.vmul(o,(300.,300.,40.)),1.,5.,.6,.6); f=t.noise(o,1500,3.,.6)
    c=t.mix(t.ramp(a,.3,.75),(.010,.008,.007),(.085,.05,.028)); return t.done(t.bsdf(Base_Color=c,Roughness=t.add(.16,t.mul(f,.16)),Subsurface_Weight=.1,Subsurface_Radius=(.003,.0015,.0008),Subsurface_Scale=.5,Normal=t.bump(f,1.5e-5)))
def wood(name):
    t=NT(name); o=t.obj(); a=t.noise(t.vmul(o,(500.,500.,14.)),1.,4.,.6); return t.done(t.bsdf(Base_Color=t.mix(a,(.20,.13,.075),(.42,.31,.19)),Roughness=.7,Normal=t.bump(a,5e-5)))
