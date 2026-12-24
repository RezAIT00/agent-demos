import bpy, armour_kit as K
def glove(suit):
    """soaked smoked deerskin. attributes: rco rest metres, sd seam distance, su along, sk seam mask, strain, cav (+ = valley), contact"""
    nm=f'HANDS_glove_{suit}'; m=bpy.data.materials.get(nm)
    if m: return m
    m=bpy.data.materials.new(nm); k=K.NT(m); co=k.attr('rco',True); sd=k.attr('sd'); su=k.attr('su'); sk=k.attr('sk'); st=k.attr('strain'); cav=k.attr('cav'); ct=k.attr('contact')
    a,b,c=((.0105,.0056,.0033),(.0280,.0148,.0078),(.080,.043,.021)) if suit=='A' else ((.0140,.0065,.0045),(.042,.0170,.0105),(.100,.046,.026))
    n0=k.noise(co,28,4,.6); n1=k.noise(co,110,5,.62,.4); n2=k.noise(co,520,4,.65); n3=k.noise(co,2600,3,.6)
    warp=k.vm('ADD',co,k.vm('SCALE',co)); 
    # pebble grain: two voronoi sizes, stretched smooth where the leather is taut
    dis=k.n('ShaderNodeTexNoise'); k.set(dis.inputs['Vector'],co); dis.inputs['Scale'].default_value=420; dv=k.n('ShaderNodeVectorMath',operation='SCALE'); k.set(dv.inputs[0],dis.outputs[1]); dv.inputs['Scale'].default_value=.0011; cw=k.vm('ADD',co,dv.outputs[0])
    def vor(sc): v=k.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); k.set(v.inputs['Vector'],cw); v.inputs['Scale'].default_value=sc; return v.outputs['Distance']
    g1=k.ss(vor(1500),.0,.22); g2=k.ss(vor(3300),.0,.25); g3=k.ss(vor(520),.0,.07)
    taut=k.ss(st,.03,.22); grain=k.m('SUBTRACT',1.,k.m('MULTIPLY',taut,.72))
    h=k.m('ADD',k.m('MULTIPLY',g1,.55),k.m('MULTIPLY',g2,.30)); h=k.m('MULTIPLY',h,grain); h=k.m('ADD',h,k.m('MULTIPLY',g3,.35)); h=k.m('ADD',h,k.m('MULTIPLY',n2,.55))
    # soft irregular creases
    cr=k.ss(k.m('ABSOLUTE',k.m('SUBTRACT',n1,.5)),.0,.045); h=k.m('ADD',h,k.m('MULTIPLY',cr,.9))
    # seam: raised lips, groove, stitches either side
    ad=k.m('ABSOLUTE',sd); on=k.ss(sk,.4,.7); wob=k.m('MULTIPLY',k.m('SUBTRACT',n1,.5),.0008); ad=k.m('ABSOLUTE',k.m('ADD',sd,wob))
    ridge=k.ss(ad,.0014,.0004); groove=k.ss(ad,.00028,.00006); u=k.m('DIVIDE',su,.0027); fr=k.m('ABSOLUTE',k.m('SUBTRACT',k.m('FRACT',u),.5)); sti=k.m('MULTIPLY',k.ss(fr,.36,.27),k.m('MULTIPLY',k.ss(ad,.0004,.0006),k.ss(ad,.00145,.00125))); hole=k.m('MULTIPLY',k.ss(fr,.36,.44),k.m('MULTIPLY',k.ss(ad,.0009,.0011),k.ss(ad,.0017,.0014)))
    sh=k.m('SUBTRACT',k.m('ADD',ridge,k.m('MULTIPLY',sti,.55)),k.m('ADD',k.m('MULTIPLY',groove,.9),k.m('MULTIPLY',hole,.5))); sh=k.m('MULTIPLY',sh,on); sti=k.m('MULTIPLY',sti,on)
    # colour
    col=k.mix(k.ss(k.m('ADD',k.m('MULTIPLY',n0,.7),k.m('MULTIPLY',n1,.5)),.42,.80),a,b)
    rub=k.m('ADD',k.m('MULTIPLY',k.ss(cav,-.05,-.45),.75),k.m('MULTIPLY',taut,.45)); rub=k.m('MULTIPLY',rub,k.ss(k.m('ADD',n1,k.m('MULTIPLY',n2,.6)),.55,1.0)); col=k.mix(k.m('MULTIPLY',rub,.75,clamp=True),col,c)
    col=k.mix(k.m('MULTIPLY',k.ss(cav,.05,.5),.8),col,tuple(q*.30 for q in a)); col=k.mix(k.m('MULTIPLY',k.m('SUBTRACT',1.,g1),.35),col,tuple(q*.4 for q in a)); col=k.mix(k.m('MULTIPLY',k.m('MULTIPLY',groove,on),.9),col,(.002,.0015,.001))
    th=(.115,.080,.046) if suit=='A' else (.11,.085,.058); col=k.mix(k.m('MULTIPLY',sti,.8),col,th)
    # pressed thumb (only the scabbard hand, S04 keys the PRESS value): water squeezed out, leather pales
    pv=k.n('ShaderNodeValue'); pv.name='PRESS'; pv.outputs[0].default_value=0.; pd=k.n('ShaderNodeVectorMath',operation='DISTANCE'); k.set(pd.inputs[0],co); pd.inputs[1].default_value=(.0790+.71,.0330,-.0965); pr=k.m('MULTIPLY',k.ss(k.m('ADD',pd.outputs['Value'],k.m('MULTIPLY',k.m('SUBTRACT',n1,.5),.006)),.0150,.0065),pv.outputs[0])
    col=k.mix(k.m('MULTIPLY',pr,.62),col,(.150,.105,.072) if suit=='A' else (.16,.10,.07))
    # water: film patches, glossier where taut or worn, in valleys
    wet=k.ss(k.m('ADD',k.m('ADD',k.m('MULTIPLY',n0,.8),k.m('MULTIPLY',n1,.35)),k.m('ADD',k.m('MULTIPLY',taut,.25),k.m('MULTIPLY',k.ss(cav,.05,.5),.35))),.46,.86)
    ro=k.m('ADD',.50,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.35)); ro=k.f(k.m('MULTIPLY',taut,.6),ro,.26); ro=k.f(sti,ro,.6)
    wet=k.m('MULTIPLY',wet,k.m('SUBTRACT',1.,k.m('MULTIPLY',pr,.7))); nb=k.bump(sh,.00120,1.); nb=k.bump(h,.00020,1.,nb); nf=k.bump(h,.00012,1.,k.bump(sh,.00090,1.))
    k.out(Base_Color=col,Roughness=ro,IOR=1.46,Specular_IOR_Level=.24,Specular_Tint=(1.,.74,.52,1.),Normal=nb,Coat_Weight=k.m('ADD',.05,k.m('MULTIPLY',wet,.34)),Coat_Roughness=k.f(wet,.30,.085),Coat_IOR=1.34,Coat_Normal=nf,Sheen_Weight=0.,Sheen_Roughness=.5)
    return m
