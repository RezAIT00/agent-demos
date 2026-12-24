import bpy, armour_kit as K
def straw(suit):
    m,old=K._new(f'LEGS_straw_{suit}')
    if old: return m
    k=K.NT(m); co=k.attr('rco',True); rn=k.attr('rnd'); w=k.attr('wear'); uv=k.n('ShaderNodeSeparateXYZ'); k.set(uv.inputs[0],k.attr('cuv',True)); u,v=uv.outputs[0],uv.outputs[1]
    z=k.n('ShaderNodeSeparateXYZ'); k.set(z.inputs[0],co); zz=z.outputs[2]
    n1=k.noise(co,55,4,.65); n2=k.noise(co,420,4,.65)
    # fibres run along each straw: noise in (u*, v small)
    cb=k.n('ShaderNodeCombineXYZ'); k.set(cb.inputs[0],k.m('MULTIPLY',u,26)); k.set(cb.inputs[1],k.m('MULTIPLY',v,120)); k.set(cb.inputs[2],k.m('MULTIPLY',rn,91)); fb=k.noise(cb.outputs[0],1.,3,.7)
    pale,mid,green,dark=((.27,.200,.105),(.155,.105,.048),(.130,.118,.055),(.055,.035,.018)) if suit=='A' else ((.24,.175,.092),(.135,.088,.040),(.11,.095,.045),(.048,.029,.014))
    c=k.mix(k.ss(rn,.25,.95),mid,pale); c=k.mix(k.m('MULTIPLY',k.ss(k.m('FRACT',k.m('MULTIPLY',rn,7.3)),.72,.85),.7),c,green); c=k.mix(k.ss(k.m('FRACT',k.m('MULTIPLY',rn,13.7)),.80,.95,0,.8),c,dark)
    c=k.mix(k.ss(fb,.42,.7,0,.55),c,dark); c=k.mix(k.ss(n1,.45,.75,0,.55),c,dark)
    mud=k.m('ADD',k.ss(zz,.055,-.004),k.m('MULTIPLY',k.m('SUBTRACT',n1,.5),1.5)); mud=k.m('MULTIPLY',k.ss(k.m('ADD',mud,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.9)),.35,.95),.80); c=k.mix(mud,c,(.026,.019,.012))
    ro=k.m('ADD',.48,k.m('MULTIPLY',fb,.28)); ro=k.f(mud,ro,.6)
    k.out(Base_Color=c,Roughness=ro,Normal=k.bump(k.m('ADD',fb,k.m('MULTIPLY',n2,.5)),.0005,1.),Coat_Weight=k.ss(n1,.45,.7,.05,.40),Coat_Roughness=.27,Coat_IOR=1.33,Subsurface_Weight=.0)
    return m
def tabi(suit):
    """soaked cotton: real thread relief from a box-projected plain weave, worn pale on ridges, black in the folds, mud and tide line"""
    m,old=K._new(f'LEGS_tabi_{suit}')
    if old: return m
    k=K.NT(m); co=k.attr('rco',True); cav=k.attr('cav'); cd=k.attr('cord'); z=k.n('ShaderNodeSeparateXYZ'); k.set(z.inputs[0],co); X,Y,Z=z.outputs
    g=k.n('ShaderNodeNewGeometry'); nn=k.n('ShaderNodeSeparateXYZ'); k.set(nn.inputs[0],k.attr('rno',True)); ax=[k.m('ABSOLUTE',o) for o in nn.outputs]
    n1=k.noise(co,40,5,.65); n2=k.noise(co,330,4,.65); wob=k.m('MULTIPLY',k.m('SUBTRACT',k.noise(co,130,2),.5),.0022); f=3.14159/.00078
    def weave(a,b):
        a=k.m('MULTIPLY',k.m('ADD',a,wob),f); b=k.m('MULTIPLY',k.m('ADD',b,wob),f)
        sa,sb=k.m('SINE',a),k.m('SINE',b); ca=k.m('ABSOLUTE',k.m('COSINE',a)); cb=k.m('ABSOLUTE',k.m('COSINE',b)); s=k.ss(k.m('MULTIPLY',sa,sb),-.12,.12)      # which thread is on top
        A=k.m('MULTIPLY',k.m('ABSOLUTE',sa),k.m('ADD',.35,k.m('MULTIPLY',.65,k.m('ABSOLUTE',sb)))); return A
    # sides use (y,z), front/top use (x', y/z)
    t=k.m('ADD',Y,Z); wx=weave(t,k.m('SUBTRACT',Y,Z)); wz=weave(k.m('ADD',X,Y),k.m('SUBTRACT',X,Y)); wy=weave(k.m('ADD',X,Z),k.m('SUBTRACT',X,Z))
    pw=[k.m('POWER',a,6) for a in ax]; tot=k.m('ADD',k.m('ADD',pw[0],pw[1]),pw[2]); wv=k.m('DIVIDE',k.m('ADD',k.m('ADD',k.m('MULTIPLY',wx,pw[0]),k.m('MULTIPLY',wy,pw[1])),k.m('MULTIPLY',wz,pw[2])),tot)
    a,b,hi=((.007,.0085,.0135),(.0035,.0045,.009),(.018,.020,.025)) if suit=='A' else ((.017,.010,.009),(.007,.0045,.0045),(.042,.029,.024))
    c=k.mix(k.ss(n1,.3,.7),a,b); c=k.mix(k.m('MULTIPLY',k.ss(k.m('ADD',cav,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),1.2)),.10,-.9),.55),c,hi) if False else c
    ridge=k.ss(k.m('ADD',cav,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.5)),.10,.45); c=k.mix(k.m('MULTIPLY',ridge,.38),c,hi); c=k.mix(k.ss(cav,-.05,-.4,0,.6),c,tuple(q*.3 for q in b))
    fade=k.m('MULTIPLY',k.ss(k.m('ADD',n1,k.m('MULTIPLY',n2,.4)),.62,.95),.6); c=k.mix(fade,c,hi); c=k.mix(k.ss(wv,.45,.05,0,.75),c,tuple(q*.25 for q in b))
    mud=k.m('ADD',k.ss(Z,.075,.0),k.m('MULTIPLY',k.m('SUBTRACT',n1,.5),1.6)); mud=k.m('MULTIPLY',k.ss(k.m('ADD',mud,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.9)),.45,1.05),.72); c=k.mix(mud,c,(.030,.022,.014))
    sp=k.ss(k.noise(co,520,1),.70,.73,0,.8); c=k.mix(k.m('MULTIPLY',sp,k.ss(Z,.26,.03)),c,(.045,.033,.021))
    c=k.mix(k.ss(cd,.0065,.0035,0,.7),c,tuple(q*.3 for q in b))
    wet=k.ss(k.m('ADD',n1,k.m('MULTIPLY',k.ss(Z,.10,.0),.25)),.52,.80)
    k.out(Base_Color=c,Roughness=k.m('ADD',.70,k.m('MULTIPLY',n2,.2)),Normal=k.bump(k.m('ADD',wv,k.m('MULTIPLY',n2,.8)),.00065,1.),Coat_Weight=k.m('ADD',.03,k.m('MULTIPLY',wet,.35)),Coat_Roughness=.34,Coat_IOR=1.33,Sheen_Weight=.05,Sheen_Roughness=.4)
    return m
def thread(suit):
    m,old=K._new(f'LEGS_thread_{suit}')
    if old: return m
    k=K.NT(m); rn=k.attr('rnd'); c=(.16,.15,.13) if suit=='A' else (.20,.17,.13); k.out(Base_Color=k.mix(rn,c,tuple(q*.4 for q in c)),Roughness=.6,Coat_Weight=.2,Coat_Roughness=.25,Coat_IOR=1.33,Specular_IOR_Level=.22); return m
def asa(suit,plain=0):
    """indigo-printed hemp under the shin guards and the apron: weave, faded resist pattern, damp"""
    m,old=K._new(f'LEGS_asa_{suit}'+('_plain' if plain else ''))
    if old: return m
    k=K.NT(m); co=k.attr('rco',True); uv=k.n('ShaderNodeSeparateXYZ'); k.set(uv.inputs[0],k.attr('cuv',True)); u,v=uv.outputs[0],uv.outputs[1]; f=5200.
    n1=k.noise(co,30,5,.65); n2=k.noise(co,500,4,.6); w=k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.0009); x=k.m('SINE',k.m('MULTIPLY',k.m('ADD',u,w),f)); y=k.m('SINE',k.m('MULTIPLY',k.m('ADD',v,w),f)); wv=k.m('MULTIPLY',x,y)
    a,b,pr=((.008,.010,.016),(.004,.005,.008),(.0135,.0145,.0175)) if suit=='A' else ((.026,.009,.007),(.010,.005,.004),(.075,.052,.036))
    # small resist-dyed key pattern
    P=3.14159/.011; px=k.m('MULTIPLY',k.m('SINE',k.m('MULTIPLY',k.m('ADD',u,v),P)),k.m('SINE',k.m('MULTIPLY',k.m('SUBTRACT',u,v),P))); pt=k.m('MULTIPLY',k.ss(k.m('ABSOLUTE',k.m('SUBTRACT',k.m('ABSOLUTE',px),.38)),.12,.04),k.ss(n1,.62,.35))
    c=k.mix(k.ss(n1,.3,.7),a,b); c=k.mix(k.m('MULTIPLY',pt,0. if plain else .55),c,pr); c=k.mix(k.ss(wv,.3,-.8,0,.55),c,tuple(q*.4 for q in b))
    z=k.n('ShaderNodeSeparateXYZ'); k.set(z.inputs[0],co); mu=k.m('MULTIPLY',k.ss(k.m('ADD',k.ss(z.outputs[2],.55,.10),k.m('MULTIPLY',k.m('SUBTRACT',n1,.5),1.6)),.5,1.1),.6); c=k.mix(mu,c,(.026,.019,.012))
    k.out(Base_Color=c,Roughness=k.m('ADD',.5,k.m('MULTIPLY',n2,.3)),Normal=k.bump(k.m('ADD',wv,k.m('MULTIPLY',n2,1.2)),.0003,.8),Coat_Weight=k.ss(n1,.35,.7,.05,.20),Coat_Roughness=.26,Coat_IOR=1.33,Specular_IOR_Level=.22,Sheen_Weight=.05); return m
def kikko(suit):
    m,old=K._new(f'LEGS_kikko_{suit}')
    if old: return m
    k=K.NT(m); co=k.attr('rco',True); wr=k.attr('wear'); uv=k.n('ShaderNodeSeparateXYZ'); k.set(uv.inputs[0],k.attr('cuv',True)); u,v=uv.outputs[0],uv.outputs[1]; n1=k.noise(co,45,5,.65); n2=k.noise(co,480,4,.6)
    f=6200.; wv=k.m('MULTIPLY',k.m('SINE',k.m('MULTIPLY',k.m('ADD',u,v),f)),k.m('SINE',k.m('MULTIPLY',v,f*.6)))
    a,b,hi=((.009,.011,.018),(.005,.006,.009),(.017,.019,.024)) if suit=='A' else ((.034,.010,.007),(.014,.006,.005),(.072,.036,.023))
    c=k.mix(k.ss(n1,.3,.7),a,b); c=k.mix(k.m('MULTIPLY',k.ss(k.m('ADD',wr,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),1.4)),.35,.85),.6),c,hi); c=k.mix(k.ss(wr,.12,.0,0,.6),c,(.010,.008,.006))
    k.out(Base_Color=c,Roughness=k.m('ADD',.48,k.m('MULTIPLY',n2,.28)),Normal=k.bump(k.m('ADD',wv,k.m('MULTIPLY',n2,1.4)),.0003,.8),Coat_Weight=k.ss(n1,.35,.7,.05,.20),Coat_Roughness=.24,Coat_IOR=1.33,Specular_IOR_Level=.22); return m
def mail(suit):
    m,old=K._new(f'LEGS_mail_{suit}')
    if old: return m
    k=K.NT(m); co=k.attr('rco',True); rn=k.attr('rnd'); n2=k.noise(co,600,4,.65); n1=k.noise(co,70,3); r=k.ss(k.m('ADD',n1,k.m('MULTIPLY',n2,.6)),.62,.95)
    c=k.mix(rn,(.030,.026,.024),(.075,.065,.058)); c=k.mix(r,c,(.060,.024,.010)); k.out(Base_Color=c,Metallic=k.f(r,.9,.15),Roughness=k.f(r,k.m('ADD',.28,k.m('MULTIPLY',n2,.2)),.7),Normal=k.bump(n2,.0002,.6),Coat_Weight=.4,Coat_Roughness=.12,Coat_IOR=1.33); return m
