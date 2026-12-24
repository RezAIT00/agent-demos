import bpy, numpy as np, math
class NT:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.c={}
        s.out=s.t.nodes.new('ShaderNodeOutputMaterial'); s.p=s.t.nodes.new('ShaderNodeBsdfPrincipled'); s.t.links.new(s.p.outputs[0],s.out.inputs[0])
    def n(s,ty,**k):
        x=s.t.nodes.new(ty)
        for a,b in k.items(): setattr(x,a,b)
        return x
    def set(s,sock,v):
        if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,sock)
        elif v is not None:
            if hasattr(sock.default_value,'__len__') and not hasattr(v,'__len__'): v=(v,)*len(sock.default_value)
            if hasattr(v,'__len__') and len(v)==3 and len(sock.default_value)==4: v=(*v,1)
            sock.default_value=v
    def attr(s,name,vec=False):
        if name not in s.c: s.c[name]=s.n('ShaderNodeAttribute',attribute_name=name)
        return s.c[name].outputs['Vector' if vec else 'Fac']
    def M(s,op,a,b=None,c=None,clamp=False):
        x=s.n('ShaderNodeMath',operation=op,use_clamp=clamp)
        for i,v in enumerate((a,b,c)):
            if v is not None: s.set(x.inputs[i],v)
        return x.outputs[0]
    def add(s,*a):
        r=a[0]
        for b in a[1:]: r=s.M('ADD',r,b)
        return r
    def mul(s,*a):
        r=a[0]
        for b in a[1:]: r=s.M('MULTIPLY',r,b)
        return r
    def sm(s,x,a,b,lo=0.,hi=1.):
        m=s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP')
        for i,v in enumerate((x,a,b,lo,hi)): s.set(m.inputs[i],v)
        return m.outputs[0]
    def vscale(s,v,sc,rot=(0,0,0),loc=(0,0,0)):
        m=s.n('ShaderNodeMapping'); s.set(m.inputs[0],v); m.inputs['Scale'].default_value=sc if hasattr(sc,'__len__') else (sc,)*3; m.inputs['Rotation'].default_value=rot; m.inputs['Location'].default_value=loc; return m.outputs[0]
    def noise(s,v,scale,detail=4,rough=.55,dist=0.):
        x=s.n('ShaderNodeTexNoise'); s.set(x.inputs['Vector'],v)
        for k,b in (('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dist)): s.set(x.inputs[k],b)
        return x.outputs[0]
    def voro(s,v,scale,feature='F1',out=0):
        x=s.n('ShaderNodeTexVoronoi',feature=feature); s.set(x.inputs['Vector'],v); s.set(x.inputs['Scale'],scale); return x.outputs[out]
    def mix(s,f,a,b,blend='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=blend); I=[i for i in x.inputs if i.enabled]
        s.set(I[0],f); s.set(I[1],a); s.set(I[2],b); return [o for o in x.outputs if o.enabled][0]
    def fmix(s,f,a,b): return s.add(s.mul(a,s.M('SUBTRACT',1.,f)),s.mul(b,f))
    def bump(s,h,normal=None,strength=1.):
        x=s.n('ShaderNodeBump'); s.set(x.inputs['Strength'],strength); s.set(x.inputs['Distance'],1.); s.set(x.inputs['Height'],h)
        if normal is not None: s.set(x.inputs['Normal'],normal)
        return x.outputs[0]
    def P(s,**k):
        for a,v in k.items(): s.set(s.p.inputs[a.replace('_',' ')],v)
    def scratches(s,rp,seed=0,thr=.006):
        """thin random hairlines, 0..1"""
        r=[]
        for i,(sc,rot) in enumerate((((55,900,900),(.3,.5,.9+seed)),((900,60,900),(1.1,.2,.4+seed)),((700,700,45),(.35,.4,seed)))):
            n=s.noise(s.vscale(s.vscale(rp,1,rot,(seed*.7+i,0,0)),sc),1.,2,.5)
            band=s.sm(s.M('ABSOLUTE',s.M('SUBTRACT',n,.5)),0.,thr*1.6,1.,0.)
            r.append(s.mul(band,s.sm(s.noise(rp,70+20*i,2),.52,.66)))
        return s.M('MAXIMUM',s.M('MAXIMUM',r[0],r[1]),r[2])
def img(name,arr,cs='Non-Color'):
    h,w=arr.shape[:2]; im=bpy.data.images.new(name,w,h,alpha=False,float_buffer=False); im.colorspace_settings.name=cs
    A=np.ones((h,w,4),'f'); A[...,:3]=arr if arr.ndim==3 else arr[...,None]; im.pixels.foreach_set(A[::-1].ravel()); im.pack(); return im
def lacquer(name,c1,c2,primer,iron,th=.62,th2=.80,flat=.70,crackle=0.,coat_r=.07,rust=(.075,.026,.010),dirt=(.050,.040,.030),amp=1.,seed=0.,grime=.5):
    s=NT(name); rp0=s.attr('rp',True); rp=s.vscale(rp0,1,(0,0,0),(seed,seed*.37,0)); e=s.attr('edge'); ao=s.attr('ao'); rn=s.attr('rnd')
    n1=s.noise(rp,45,5,.6); n2=s.noise(rp,330,6,.68); n3=s.noise(rp,1900,3,.6); n4=s.noise(rp,14,3)
    w=s.add(e,s.mul(s.M('SUBTRACT',n1,.5),1.1*amp),s.mul(s.M('SUBTRACT',n2,.5),.9*amp),s.mul(s.M('SUBTRACT',rn,.5),.10))
    chip=s.sm(w,th-.02,th+.02); deep=s.sm(w,th2-.05,th2+.05)
    fl=s.add(s.mul(n2,.6),s.mul(n1,.55)); fc=s.sm(fl,flat,flat+.012); chip=s.M('MAXIMUM',chip,fc); deep=s.M('MAXIMUM',deep,s.sm(fl,flat+.045,flat+.075))
    scr=s.scratches(rp,seed)
    br=s.noise(s.vscale(rp,(260,260,14)),1.,4,.6)       # brush drag in the urushi
    lac=s.mix(s.sm(s.add(s.mul(br,.5),s.mul(n1,.6)),.35,.75),c1,c2)
    if crackle:
        wv=s.n('ShaderNodeTexNoise'); s.set(wv.inputs['Vector'],rp); wv.inputs['Scale'].default_value=260; wv.inputs['Detail'].default_value=4; va=s.n('ShaderNodeVectorMath',operation='MULTIPLY_ADD'); s.set(va.inputs[0],wv.outputs['Color']); va.inputs[1].default_value=(.0075,)*3; s.set(va.inputs[2],s.vscale(rp,1)); cr=s.voro(va.outputs[0],330,'DISTANCE_TO_EDGE'); ck=s.mul(s.sm(cr,0.,.045,1.,0.),s.sm(s.add(s.mul(n4,.6),s.mul(n1,.4)),.47,.60),crackle); lac=s.mix(ck,lac,primer)
    else: ck=0.
    col=s.mix(chip,lac,primer); ir=s.mix(s.sm(n2,.42,.66),iron,rust); col=s.mix(deep,col,ir); col=s.mix(s.mul(scr,.35),col,s.mix(.5,primer,(.12,.10,.085)))
    d=s.mul(s.sm(ao,.05,.72,1.,0.),s.sm(n1,.25,.7,.45,1.)); dust=s.mul(d,.62); col=s.mix(dust,col,dirt)
    # old urushi: dull hazy patches, dirty run marks, a film of grime; only part of it still shines
    run=s.noise(s.vscale(rp,(150,150,16)),1.,5,.62); haze=s.sm(s.add(s.mul(n4,.50),s.mul(n1,.30),s.mul(run,.25)),.44,.62); gr=s.mul(s.sm(s.add(s.mul(run,.6),s.mul(n4,.4),s.mul(n2,.12)),.50,.70),grime)
    col=s.mix(s.mul(gr,.34),col,dirt); polish=s.sm(n2,.3,.7)
    s.P(Base_Color=col,Metallic=s.mul(deep,.9,s.sm(n2,.40,.62,1.,.25)),Roughness=s.add(s.fmix(chip,s.add(.24,s.mul(n1,.16)),.56),s.mul(deep,s.mul(polish,-.08)),s.mul(d,.25)),
        Specular_IOR_Level=s.fmix(chip,.12,.40),Coat_Weight=s.mul(s.fmix(gr,1.,.45),s.M('SUBTRACT',1.,chip),s.M('SUBTRACT',1.,s.mul(d,.8)),s.fmix(ck,1.,.4)) if crackle else s.mul(s.fmix(gr,1.,.45),s.M('SUBTRACT',1.,chip),s.M('SUBTRACT',1.,s.mul(d,.8))),
        Coat_Roughness=s.add(coat_r,s.mul(s.sm(n1,.35,.75),.13),s.mul(scr,.25),s.mul(haze,.17),s.mul(gr,.16)),Coat_IOR=1.50)
    peel=s.add(s.mul(n2,.00004),s.mul(n1,.00034),s.mul(br,.00004))
    cn=s.bump(s.add(peel,s.mul(scr,-.00001)))
    pit=s.add(s.mul(n3,.00009),s.mul(n2,.0001))
    h=s.add(peel,s.mul(chip,-.00010),s.mul(deep,s.add(-.00006,s.mul(pit,1.))),s.mul(ck,-.00004)) if crackle else s.add(peel,s.mul(chip,-.00010),s.mul(deep,s.add(-.00006,pit)))
    s.P(Normal=s.bump(h),Coat_Normal=cn); return s.m
def gold(name,leaf=(.60,.37,.125),bole=(.085,.026,.012),wear=.56,rough=.27,hammer=1.,seed=0.,metalunder=False):
    s=NT(name); rp=s.vscale(s.attr('rp',True),1,(0,0,0),(seed,0,seed)); e=s.attr('edge'); ao=s.attr('ao')
    n1=s.noise(rp,32,5,.6); n2=s.noise(rp,260,6,.7); n3=s.noise(rp,1500,3); scr=s.mul(s.scratches(rp,seed+.4,.004),.45)
    w=s.add(s.mul(e,.32),s.mul(n1,.62),s.mul(n2,.38)); g=s.sm(w,wear+.10,wear+.16); part=s.sm(w,wear-.02,wear+.12)
    tone=s.mix(s.sm(n1,.35,.68),leaf,(leaf[0]*.62,leaf[1]*.52,leaf[2]*.42)); tone=s.mix(s.mul(s.sm(n2,.50,.72),.55),tone,(.16,.085,.03))
    under=s.mix(s.sm(n2,.42,.6),bole,(.035,.020,.012)); col=s.mix(g,tone,under)
    d=s.mul(s.sm(ao,.05,.75,1.,0.),s.sm(n1,.25,.65,.5,1.)); col=s.mix(s.mul(d,.8),col,(.022,.015,.010)); col=s.mix(s.mul(scr,.5),col,under)
    met=s.mul(s.M('SUBTRACT',1.,s.mul(g,1. if not metalunder else .4)),s.M('SUBTRACT',1.,s.mul(d,.75)))
    ham=s.voro(rp,95*1.0,'SMOOTH_F1'); ln=s.n('ShaderNodeTexBrick'); 
    s.P(Base_Color=col,Metallic=met,Roughness=s.add(rough,s.mul(n1,.16),s.mul(part,.14),s.mul(g,.2),s.mul(d,.25),s.mul(s.M('SUBTRACT',n3,.5),.15)),Coat_Weight=.0)
    s.t.nodes.remove(ln)
    s.P(Normal=s.bump(s.add(s.mul(ham,.0009*hammer),s.mul(n2,.00007),s.mul(n1,.0005),s.mul(g,-.00007),s.mul(scr,-.00005),s.mul(n3,.00001)))); return s.m
def silk(name,im,c1,c2,dirt=(.030,.022,.014),repeat_w=1.,rep_v=1/.0055,bumpd=.00028,sheen=.35,trans=0.):
    s=NT(name); uv=s.n('ShaderNodeUVMap',uv_map='UVMap').outputs[0]; rp=s.attr('rp',True); rn=s.attr('rnd'); ao=s.attr('ao'); e=s.attr('edge')
    cmb=s.n('ShaderNodeCombineXYZ'); s.set(cmb.inputs[1],s.mul(rn,7.3)); s.set(cmb.inputs[0],0.)
    vm=s.n('ShaderNodeVectorMath',operation='ADD'); s.set(vm.inputs[0],s.vscale(uv,(repeat_w,rep_v,1))); s.set(vm.inputs[1],cmb.outputs[0])
    tx=s.n('ShaderNodeTexImage',image=im,interpolation='Cubic'); s.set(tx.inputs[0],vm.outputs[0]); sep=s.n('ShaderNodeSeparateColor'); s.set(sep.inputs[0],tx.outputs[0]); H,F,I=sep.outputs[:3]
    n1=s.noise(rp,60,5,.6); n2=s.noise(rp,700,4,.65)
    col=s.mix(s.add(s.mul(rn,.55),s.mul(n1,.6),-.1),c1,c2); col=s.mix(s.mul(s.sm(F,.2,.85),.45),col,s.mix(.6,col,(c2[0]*1.8,c2[1]*1.8,c2[2]*1.8)))
    col=s.mix(s.mul(s.sm(H,.0,.55,.72,0.),s.sm(e,.70,.78,1.,0.)),col,(dirt[0]*.35,dirt[1]*.35,dirt[2]*.35))
    mt=s.attr('along'); nl=s.noise(rp,17,4,.6); d=s.M('MAXIMUM',s.mul(s.sm(ao,.10,.92,1.,0.),.85),s.mul(s.sm(s.add(s.mul(n1,.5),s.mul(nl,.45),s.mul(n2,.2)),.50,.72),.78)); col=s.mix(s.mul(mt,.55),col,tuple(c*.45 for c in c1)); col=s.mix(d,col,dirt)
    s.P(Base_Color=col,Roughness=s.fmix(mt,s.fmix(F,.66,.46),.36),Specular_IOR_Level=.22,Sheen_Weight=sheen,Sheen_Roughness=.45,Sheen_Tint=(c2[0]**.5,c2[1]**.5,c2[2]**.5,1),Anisotropic=.0)
    s.P(Normal=s.bump(s.add(s.mul(H,bumpd),s.mul(F,.00004),s.mul(n2,.00005)))); return s.m
def leather(name,im,base,ink,gilt=(.35,.21,.08)):
    s=NT(name); uv=s.n('ShaderNodeUVMap',uv_map='UVMap').outputs[0]; rp=s.attr('rp',True); e=s.attr('edge'); ao=s.attr('ao')
    tx=s.n('ShaderNodeTexImage',image=im); s.set(tx.inputs[0],uv); sep=s.n('ShaderNodeSeparateColor'); s.set(sep.inputs[0],tx.outputs[0]); pt=sep.outputs[0]
    n1=s.noise(rp,55,5,.6); n2=s.noise(rp,420,6,.7); cr=s.voro(rp,1300,'DISTANCE_TO_EDGE')
    wear=s.sm(s.add(s.mul(e,.5),s.mul(n1,.5),s.mul(n2,.45)),.50,.72)
    b=s.mix(s.sm(n1,.3,.7),base,tuple(x*.5 for x in base)); col=s.mix(s.mul(pt,s.sm(n2,.62,.40,.25,.92)),b,ink); col=s.mix(s.mul(wear,.7),col,(.055,.034,.020))
    d=s.mul(s.sm(ao,.05,.75,1.,0.),.8); col=s.mix(d,col,(.018,.013,.009))
    s.P(Base_Color=col,Roughness=s.add(.48,s.mul(n2,.25)),Specular_IOR_Level=.45,Coat_Weight=.15,Coat_Roughness=.3)
    s.P(Normal=s.bump(s.add(s.mul(s.sm(cr,0.,.12),.00005),s.mul(pt,.00012),s.mul(n1,.0007),s.mul(n2,.00012)))); return s.m
def horn(name):
    s=NT(name); uv=s.n('ShaderNodeUVMap',uv_map='UVMap').outputs[0]; rp=s.attr('rp',True); L=s.attr('along'); ao=s.attr('ao'); e=s.attr('edge')
    q=s.n('ShaderNodeSeparateXYZ'); s.set(q.inputs[0],uv); th=s.mul(q.outputs[0],6.28318); cx=s.n('ShaderNodeCombineXYZ'); s.set(cx.inputs[0],s.M('COSINE',th)); s.set(cx.inputs[1],s.M('SINE',th)); s.set(cx.inputs[2],s.mul(L,1.6)); c=cx.outputs[0]
    st=s.noise(c,9,5,.65); fine=s.noise(s.vscale(c,(1,1,.35)),55,4,.7); n1=s.noise(rp,28,5); n2=s.noise(rp,500,5,.7)
    base=s.mix(s.sm(st,.38,.70),(.0065,.0045,.0038),(.050,.030,.017)); base=s.mix(s.mul(s.sm(fine,.52,.74),.6),base,(.105,.068,.038))
    base=s.mix(s.mul(s.sm(e,.55,.95),.55),base,(.10,.074,.050)); tip=s.sm(s.add(L,s.mul(s.M('SUBTRACT',st,.5),.30)),.74,.98); amber=s.mix(s.sm(fine,.35,.7),(.105,.066,.036),(.27,.19,.115)); col=s.mix(s.mul(tip,.9),base,amber)
    rough_zone=s.sm(s.add(L,s.mul(s.M('SUBTRACT',n1,.5),.3)),.18,.42,1.,0.); col=s.mix(s.mul(rough_zone,s.sm(n2,.45,.65),.55),col,(.085,.066,.048))
    col=s.mix(s.mul(s.sm(ao,.05,.8,1.,0.),.8),col,(.02,.014,.01)); scr=s.scratches(rp,.8,.008); col=s.mix(s.mul(scr,.4),col,(.13,.10,.07))
    s.P(Base_Color=col,Roughness=s.add(.24,s.mul(rough_zone,.28),s.mul(fine,.12),s.mul(scr,.15)),Specular_IOR_Level=.55,Coat_Weight=s.fmix(rough_zone,.45,.05),Coat_Roughness=.16,
        Subsurface_Weight=s.mul(tip,.40),Subsurface_Radius=(.009,.0055,.003),Subsurface_Scale=.8)
    s.P(Normal=s.bump(s.add(s.mul(fine,s.fmix(rough_zone,.00012,.00055)),s.mul(st,s.fmix(rough_zone,.00030,.0011)),s.mul(n1,.0009),s.mul(s.mul(n2,rough_zone),.00040),s.mul(scr,-.00004)))); return s.m
def plain(name,col,rough=.7,metal=0.):
    s=NT(name); n=s.noise(s.attr('rp',True),150,5); s.P(Base_Color=s.mix(n,tuple(c*.5 for c in col),col),Roughness=rough,Metallic=metal,Specular_IOR_Level=.15); return s.m
def braid_img():
    """tileable flat-braid height / fibre / strand id. u: cord width, v: one repeat"""
    N=512; y,x=np.mgrid[0:N,0:N]/N; rng=np.random.default_rng(3); k=6
    a=(x+y)*k/1.; b=(x-y)*k/1.; i=np.floor(a).astype(int); j=np.floor(b).astype(int); over=((i+j)%2==0)
    f=np.where(over,a-i,b-j); al=np.where(over,b-j,a-i); sid=np.where(over,i%k,(j%k)+k)
    H=np.sqrt(np.clip(1-(2*f-1)**2,0,1))*(.45+.55*np.sin(np.pi*np.clip(al,0,1))**.7)
    ph=rng.random(40)*9; fib=np.zeros_like(x)
    for q in range(4): fib+=np.sin(2*np.pi*f*(5+3*q)+ph[sid]*(q+1)+1.2*np.sin(al*3.1+q))*(.5**q)
    fib=(fib-fib.min())/np.ptp(fib); return np.stack([H,fib,rng.random(40)[sid]],-1).astype('f')
def leather_img(seed=1,N=1024):
    from math import cos,sin,pi
    rng=np.random.default_rng(seed); A=np.zeros((N,N),'f'); Y,X=np.mgrid[0:N,0:N]
    def dot(x,y,r):
        x0,x1,y0,y1=[int(v) for v in (x-r-2,x+r+3,y-r-2,y+r+3)]; x0=max(x0,0);y0=max(y0,0)
        if x1<=0 or y1<=0 or x0>=N or y0>=N: return
        s=A[y0:y1,x0:x1]; d=np.hypot(X[y0:y1,x0:x1]-x,Y[y0:y1,x0:x1]-y); np.maximum(s,np.clip(r-d+.5,0,1),out=s)
    pts=[]
    for _ in range(900):
        p=rng.random(2)*N
        if all(np.hypot(*(p-q))>150 for q in pts): pts.append(p)
    for q,(cx,cy) in enumerate(pts):
        if q%3==0:
            for ring,rr,n in ((0,14,1),(26,13,8),(50,11,14)):
                for m in range(n): a=2*pi*m/n+ring; dot(cx+ring*cos(a),cy+ring*sin(a),rr)
        else:
            sg=rng.choice([-1,1]); a0=rng.random()*7
            for t in np.linspace(0,1,260):
                a=a0+sg*t*3.4*pi; r=8+66*t; dot(cx+r*cos(a),cy+r*sin(a),3.2+2.2*t)
                if int(t*260)%22==0 and t>.25:
                    for w in np.linspace(0,1,14): dot(cx+(r+4+20*w)*cos(a+.16*w*sg),cy+(r+4+20*w)*sin(a+.16*w*sg),7.5*sin(pi*(.15+.8*w)))
    return A
