import sys; sys.path.insert(0,'core'); from common import *; import armour_kit as K, numpy as np, json
reset(); A_=args()
NT=K.NT
def geo(name,v,f,col,mats,attrs,bone='head'):
    if f.shape[1]==3:      # wind every closed part outwards
        p=v.astype(float); p=p-p.mean(0); f=f if np.einsum('ij,ij->i',p[f[:,0]],np.cross(p[f[:,1]],p[f[:,2]])).sum()>0 else f[:,::-1]
    me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype('f').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.astype('i').ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,f.shape[1],dtype='i')); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    a=me.attributes.new('rco','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',v.astype('f').ravel())
    for k,d in attrs.items(): a=me.attributes.new(k,'FLOAT','POINT'); a.data.foreach_set('value',np.asarray(d,'f').ravel())
    for m in mats: me.materials.append(m)
    o=bpy.data.objects.new(name,me); col.objects.link(o); o['bone']=bone; return o
W2=lambda v: v*np.array([.001,.001,.001])+np.array([0,0,1.6])
def sst(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def relief(k,co,pits=.5):
    """hammer facets, file marks, pitting; returns heights"""
    v=k.n('ShaderNodeTexVoronoi',feature='SMOOTH_F1'); k.set(v.inputs['Vector'],k.vm('ADD',co,k.vm('SCALE',co))); k.set(v.inputs['Scale'],62); k.set(v.inputs['Smoothness'],.35); return v.outputs['Distance']
def mapped(k,co,rot,sc):
    m=k.n('ShaderNodeMapping'); k.set(m.inputs['Vector'],co); m.inputs['Rotation'].default_value=rot; m.inputs['Scale'].default_value=sc; return m.outputs[0]
def iron(name='MASK_iron',teeth=False):
    m=bpy.data.materials.new(name); k=NT(m); co=k.attr('rco',True); cav=k.attr('cav'); hi=k.attr('high'); fine=k.attr('fine')
    big=k.noise(co,22,4,.6); n2=k.noise(co,140,5,.65); n3=k.noise(co,900,4,.65); n4=k.noise(co,2600,2,.6)
    base=k.mix(k.ss(n2,.35,.68),(.040,.028,.023),(.082,.050,.034)); base=k.mix(k.ss(big,.45,.7),base,(.034,.029,.029))
    # rust: creases, plus blooms
    r=k.m('ADD',k.m('MULTIPLY',cav,.95),k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),1.5)); r=k.m('ADD',r,k.m('MULTIPLY',k.m('SUBTRACT',big,.5),1.1)); rust=k.ss(r,.38,.85)
    rc=k.mix(k.ss(n3,.32,.68),(.050,.019,.008),(.165,.066,.024)); c=k.mix(k.m('MULTIPLY',rust,.82),base,rc)
    # soot and old oil at the very bottom of the folds
    c=k.mix(k.m('MULTIPLY',k.ss(cav,.72,1.),.75),c,(.006,.005,.0045))
    # rubbed high spots
    p=k.m('ADD',hi,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.9)); p=k.m('ADD',p,k.m('MULTIPLY',k.m('SUBTRACT',n3,.5),.45)); pol=k.ss(p,.52,1.02,0,.85)
    c=k.mix(pol,c,(.26,.235,.215))
    n5=k.noise(co,7500,2,.6); h=relief(k,co); scr=k.noise(mapped(k,co,(.3,.5,.4),(1,1,.05)),1500,2,.6); scr2=k.noise(mapped(k,co,(1.2,.2,.9),(1,.06,1)),1100,2,.6)
    pit=k.ss(n3,.60,.72); pit2=k.ss(n4,.60,.74)
    b0=k.bump(k.m('ADD',h,k.m('MULTIPLY',k.noise(co,75,3,.6),.55)),.0016,.7); b1=k.bump(k.m('ADD',k.m('MULTIPLY',k.m('ADD',scr,scr2),.35),k.m('MULTIPLY',n2,.8)),.00022,.85,b0)
    pp=k.m('ADD',k.m('MULTIPLY',pit,k.m('SUBTRACT',1.,k.m('MULTIPLY',pol,.7))),k.m('MULTIPLY',pit2,.45)); b2=k.bump(k.m('SUBTRACT',k.m('MULTIPLY',k.m('MULTIPLY',rust,n4),.9),pp),.00030,.95,b1); b2=k.bump(n5,.00006,.8,b2)
    ro=k.f(rust,k.m('ADD',k.m('ADD',.36,k.m('MULTIPLY',n2,.24)),k.m('MULTIPLY',k.m('SUBTRACT',n5,.5),.35)),k.m('ADD',.60,k.m('MULTIPLY',n3,.25))); ro=k.f(pol,ro,k.m('ADD',.20,k.m('MULTIPLY',n3,.16)))
    wet=k.m('MULTIPLY',k.ss(k.m('ADD',k.noise(co,45,4,.65),k.m('MULTIPLY',cav,.10)),.47,.62),.3)
    k.out(Base_Color=c,Metallic=k.f(rust,.72,.12),Roughness=ro,Normal=b2,Coat_Weight=wet,Coat_Roughness=.06,Coat_IOR=1.33,Coat_Normal=b1); return m
def oni(name='MASK_oni',cut=False):
    m=bpy.data.materials.new(name); k=NT(m); co=k.attr('rco',True); cav=k.attr('cav'); hi=k.attr('high'); inn=k.attr('inner')
    big=k.noise(co,24,4,.6); n2=k.noise(co,150,5,.65); n3=k.noise(co,850,4,.65); n4=k.noise(co,2400,2,.6)
    base=k.mix(k.ss(big,.35,.68),(.175,.0092,.0052),(.092,.0058,.0042)); base=k.mix(k.m('MULTIPLY',k.ss(n2,.45,.75),.35),base,(.215,.018,.009))
    # black rubbed into the wrinkles
    bl=k.ss(k.m('ADD',cav,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.55)),.30,.80); base=k.mix(k.m('MULTIPLY',bl,.96),base,(.0045,.0035,.0035))
    # rubbed-through: thin lacquer shows the black undercoat before it shows iron
    e=k.m('ADD',hi,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),1.15)); e=k.m('ADD',e,k.m('MULTIPLY',k.m('SUBTRACT',big,.5),1.0)); e=k.m('ADD',e,k.m('MULTIPLY',k.m('SUBTRACT',n3,.5),.35))
    if cut: ct=k.attr('cut'); e=k.m('ADD',e,k.m('MULTIPLY',k.ss(ct,.0045,.0004),.75))
    thin=k.ss(e,.62,.92,0,.55); chip=k.ss(e,.98,1.03); bare=k.ss(e,1.12,1.22)
    base=k.mix(thin,base,(.035,.007,.005))
    # crackle: fine network, only in patches, curled edges
    v=k.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); warp=k.n('ShaderNodeTexNoise'); k.set(warp.inputs['Vector'],co); k.set(warp.inputs['Scale'],160); k.set(v.inputs['Vector'],k.vm('ADD',co,k.vm('MULTIPLY',warp.outputs[1],(.004,.004,.004)))); k.set(v.inputs['Scale'],330)
    v2=k.n('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); k.set(v2.inputs['Vector'],k.vm('ADD',co,k.vm('MULTIPLY',warp.outputs[1],(.007,.007,.007)))); k.set(v2.inputs['Scale'],120)
    area_=k.ss(k.m('ADD',big,k.m('MULTIPLY',hi,.10)),.47,.60); ck=k.m('MAXIMUM',k.m('MULTIPLY',k.ss(v.outputs['Distance'],.0,.055,1.,0.),area_),k.m('MULTIPLY',k.ss(v2.outputs['Distance'],.0,.022,1.,0.),k.ss(big,.40,.52)))
    base=k.mix(k.m('MULTIPLY',ck,.8),base,(.010,.005,.004))
    prim=k.mix(k.ss(n3,.35,.65),(.020,.012,.010),(.055,.030,.020)); met=k.mix(k.ss(n3,.42,.6),(.085,.036,.016),(.20,.17,.15)); c=k.mix(bare,k.mix(chip,base,prim),met)
    c=k.mix(k.m('MULTIPLY',inn,.93),c,(.012,.008,.007))
    lac=k.m('SUBTRACT',1.,chip); br=k.noise(mapped(k,co,(.2,.1,.5),(1,1,.12)),520,3,.6)
    nb=k.bump(k.m('ADD',relief(k,co),k.m('ADD',k.m('MULTIPLY',n2,.12),k.m('MULTIPLY',br,.05))),.0011,.5)
    st=k.m('ADD',k.m('MULTIPLY',lac,.6),k.m('MULTIPLY',k.m('SUBTRACT',1.,bare),.4)); st=k.m('SUBTRACT',st,k.m('MULTIPLY',ck,.30)); st=k.m('ADD',st,k.m('MULTIPLY',k.m('MULTIPLY',chip,n3),.5)); nc=k.bump(st,.00038,1.,nb)
    ro=k.m('ADD',.22,k.m('MULTIPLY',n2,.22)); ro=k.f(chip,ro,k.m('ADD',.45,k.m('MULTIPLY',n3,.25))); me=k.m('MULTIPLY',bare,.85)
    if cut:
        fc=k.ss(ct,.00042,.00028); st2=k.noise(mapped(k,co,(0,0,.33),(1,.03,1)),2600,2,.6); c=k.mix(fc,c,k.mix(st2,(.42,.41,.40),(.66,.65,.64))); ro=k.f(fc,ro,k.m('ADD',.16,k.m('MULTIPLY',st2,.2))); me=k.f(fc,me,1.); lac=k.m('MULTIPLY',lac,k.m('SUBTRACT',1.,fc))
    k.out(Base_Color=c,Metallic=me,Roughness=ro,IOR=1.54,Normal=nc,Coat_Weight=k.m('MULTIPLY',lac,k.m('SUBTRACT',1.,k.m('MULTIPLY',bl,.4))),Coat_Roughness=k.m('ADD',.045,k.m('MULTIPLY',k.ss(n2,.35,.75),.13)),Coat_IOR=1.5,Coat_Normal=nc); return m
def gold(name='MASK_gold'):
    m=bpy.data.materials.new(name); k=NT(m); co=k.attr('rco',True); rn=k.attr('rnd'); t=k.attr('root'); n2=k.noise(co,260,5,.65); n3=k.noise(co,1100,4,.65); big=k.noise(co,70,3)
    g=k.mix(k.ss(n2,.3,.7),(.60,.375,.135),(.43,.25,.08)); g=k.mix(k.m('MULTIPLY',rn,.35),g,(.30,.16,.05))
    w=k.m('ADD',k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),1.6),k.m('MULTIPLY',k.m('SUBTRACT',big,.5),1.3)); worn=k.ss(w,.22,.34); bole=k.mix(k.ss(n3,.4,.6),(.075,.016,.010),(.018,.010,.008))
    gr=k.ss(k.m('ADD',t,k.m('MULTIPLY',k.m('SUBTRACT',n2,.5),.5)),.35,.85); c=k.mix(worn,g,bole); c=k.mix(k.m('MULTIPLY',gr,.88),c,(.010,.007,.005))
    b=k.bump(k.m('ADD',k.m('SUBTRACT',k.m('MULTIPLY',n2,.5),k.m('MULTIPLY',worn,.35)),k.m('MULTIPLY',n3,.15)),.00035,.8)
    k.out(Base_Color=c,Metallic=k.m('MULTIPLY',k.m('SUBTRACT',1.,worn),k.m('SUBTRACT',1.,k.m('MULTIPLY',gr,.8))),Roughness=k.m('ADD',.26,k.m('MULTIPLY',n3,.28)),Normal=b,Coat_Weight=.6,Coat_Roughness=.07,Coat_IOR=1.35); return m
def flat(name,c,ro,coat=0.):
    m=bpy.data.materials.new(name); k=NT(m); co=k.attr('rco',True); n=k.noise(co,300,4,.65); n3=k.noise(co,1800,3,.6)
    k.out(Base_Color=k.mix(k.ss(n,.3,.7),c,tuple(x*.45 for x in c)),Roughness=k.m('ADD',ro,k.m('MULTIPLY',n,.2)),Normal=k.bump(n3,.0002,.7),Coat_Weight=coat,Coat_Roughness=.12); return m
def eyemat(name,iris):
    m=bpy.data.materials.new(name); k=NT(m); lc=k.attr('ang',False); co=k.attr('lco',True); az=k.attr('az',False)
    fib=k.n('ShaderNodeCombineXYZ'); k.set(fib.inputs[0],k.m('MULTIPLY',az,9.)); k.set(fib.inputs[1],k.m('MULTIPLY',lc,2.)); f=k.noise(fib.outputs[0],3.,4,.7)
    ir=k.mix(k.ss(f,.3,.7),iris,tuple(x*3.2 for x in iris)); ir=k.mix(k.ss(lc,.40,.50),ir,(.004,.003,.003)); ir=k.mix(k.ss(lc,.21,.245),(.0008,.0008,.0008),ir)
    vein=k.ss(k.m('ABSOLUTE',k.m('SUBTRACT',k.noise(co,260,4,.62,.9),.5)),.0,.030,1.,0.); scl=k.mix(k.m('MULTIPLY',vein,k.ss(lc,.5,1.3)),(.20,.150,.108),(.17,.026,.016)); scl=k.mix(k.ss(lc,.75,1.45),scl,(.06,.022,.016))
    c=k.mix(k.ss(lc,.485,.535),ir,scl); k.out(Base_Color=c,Roughness=.35,Specular_IOR_Level=0.,Coat_Weight=1.,Coat_Roughness=.012,Coat_IOR=1.45,Subsurface_Weight=.0); return m
SKIN=flat('MASK_skin',(.055,.028,.019),.42,.5); CLOTH=flat('MASK_cloth',(.006,.006,.007),.85)
# --- skin round the eyes, from the body itself
c0=append_collection("publish/BODY.blend","BODY"); body=next(o for o in c0.all_objects if o.name.startswith('BODY_mesh')); eyes=[o for o in c0.all_objects if 'eye' in o.name]
bv=np.array([v.co for v in body.data.vertices]); keepv=(abs(bv[:,0])<.072)&(bv[:,2]>1.604)&(bv[:,2]<1.672)&(bv[:,1]<-.095)
bf=[tuple(p.vertices) for p in body.data.polygons if all(keepv[i] for i in p.vertices)]; idx=sorted({i for f in bf for i in f}); mp={i:j for j,i in enumerate(idx)}; sv=bv[idx]; sf=[tuple(mp[i] for i in f) for f in bf]
print('skin',len(sv)); EC=np.array([.034,-.1265,1.6355])
def skin(name,col,mat):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in sv],[],sf); me.update(); me.polygons.foreach_set('use_smooth',np.ones(len(sf),bool)); me.materials.append(mat); o=bpy.data.objects.new(name,me); col.objects.link(o); o['bone']='head'
    a=me.attributes.new('rco','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',sv.astype('f').ravel())
    ec={}
    for f in sf:
        for a_,b_ in zip(f,f[1:]+f[:1]): e=(min(a_,b_),max(a_,b_)); ec[e]=ec.get(e,0)+1
    E=np.array(list(ec)); bd=np.array(list(ec.values()))==1; onb=np.zeros(len(sv),bool); onb[E[bd].ravel()]=True; use=bd|~(onb[E[:,0]]|onb[E[:,1]])|(onb[E[:,0]]^onb[E[:,1]])
    A0=np.r_[E[:,0],E[:,1]]; A1=np.r_[E[:,1],E[:,0]]; ok=np.r_[use,use]&(~onb[A0]|np.r_[bd,bd]); A0,A1=A0[ok],A1[ok]; cnt=np.maximum(np.bincount(A0,minlength=len(sv)),1)
    def clear(q):      # push off the ball, relax the lid edge along itself, repeat: a smooth lid line
        q=push(q)
        for _ in range(14):
            av=np.stack([np.bincount(A0,q[A1,j],len(sv)) for j in range(3)],1)/cnt[:,None]
            w=np.zeros(len(sv))
            for sd in (1,-1): L=np.linalg.norm(q-EC*np.array([sd,1,1]),axis=1); w=np.maximum(w,np.clip((.0205-L)/.004,0,1)*(q[:,1]<-.120))
            q=push(q+(av-q)*(.5*w)[:,None])
        return q
    def push(q):       # lids lie ON the eyeball: nothing may dip under the cornea
        q=q.copy()
        for sd in (1,-1):
            c=EC*np.array([sd,1,1]); d=q-c; L=np.linalg.norm(d,axis=1); k=(L<.0156)&(d[:,1]<.002); q[k]=c+d[k]/L[k][:,None]*.0156
        return q
    kb=o.shape_key_add(name='Basis'); kb.data.foreach_set('co',clear(sv).astype('f').ravel())
    for sd,nm in ((1,'narrow.L'),(-1,'narrow.R')):
        k=o.shape_key_add(name=nm); q=sv.copy(); d=q-EC*np.array([sd,1,1]); near=np.exp(-(d[:,0]/.013)**2)*(q[:,1]<-.118); up=near*np.exp(-((d[:,2]-.004)/.0075)**2)*(d[:,2]>-.0005); dn=near*np.exp(-((d[:,2]+.005)/.006)**2)*(d[:,2]<=-.0005)
        q[:,2]+=-.0042*up+.0020*dn; q[:,1]-=.0012*(up+dn); k.data.foreach_set('co',clear(q).astype('f').ravel())
    s=o.modifiers.new('S','SUBSURF'); s.levels=1; s.render_levels=2; return o
def eye(name,col,mat,sd):
    n,mm=48,64; th=np.r_[np.linspace(0,.62,26),np.linspace(.66,2.2,22)]; ph=np.arange(mm)/mm*2*np.pi; T,Pp=np.meshgrid(th,ph,indexing='ij'); r=.0121+.0009*np.exp(-(T/.40)**4)
    x=r*np.sin(T)*np.cos(Pp); z=r*np.sin(T)*np.sin(Pp); y=-r*np.cos(T); g=.03*-sd; x,y=x*np.cos(g)-y*np.sin(g),x*np.sin(g)+y*np.cos(g)
    L=np.stack([x,y,z],-1).reshape(-1,3); i=np.arange(n*mm).reshape(n,mm); i=np.concatenate([i,i[:,:1]],1); F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    c=EC*np.array([sd,1,1]); o=geo(name,L+c,F,col,[mat],dict(ang=T.ravel(),az=np.abs(Pp-np.pi).ravel())); a=o.data.attributes.new('lco','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',L.astype('f').ravel()); o['pivot']=[float(v) for v in c]
    o.data.flip_normals(); return o
def yodare(w,col):
    M=K.mats(w); L=[]; rr=np.random.default_rng(5 if w=='A' else 9); mb=[K.MB() for _ in range(4)]
    for i in range(4):
        a=np.radians(np.linspace(-78,78,17)); rx=.066+.0125*i; ry=.093+.0115*i; H=.037 if i<3 else .040; z0=1.508-.0262*i; rows=[]
        for q in (0,.5,1):
            f=1+.10*q; rise=.020*np.abs(np.sin(a))**2.4*(1-.12*i); jig=rr.normal(0,.0006,17)
            rows.append(np.stack([rx*f*np.sin(a),-.066-ry*f*np.cos(a)*(1+.0*q)+jig,z0-H*q+rise+rr.normal(0,.0005)-.004*np.cos(a)*q],1))
        l=K.Lame(np.stack(rows,1),pitch=.0085 if w=='B' else None,top='kozane' if w=='B' else None,seed=40+i+(7 if w=='B' else 0),thick=.0018); l.add(mb[i],M['lacquer']); L.append(l)
    for i in range(3):
        if w=='A': K.lace_sugake(mb[i+1],M['lace'],L[i],L[i+1],[.05,.28,.5,.72,.95],seed=60+i,w=.0058,broken=.08)
        else: K.lace_kebiki(mb[i+1],M['lace'],L[i],L[i+1],step=.0078,seed=60+i)
    K.stitches(mb[3],M['lace'],L[3],t=.030,seed=3)
    for i in range(4): o=mb[i].object(f'MASK_{w}_yodare{i+1}',col,bone='head',pivot=(0,-.09,1.508-.0262*i)); print(o.name,len(o.data.polygons),L[i].N[:,8,1].mean())
def attrs(g,edge=1.):
    so=g['solid']; out=sst(-1.4,-.5,so); c3=g['c3']; c1=g['c1']; c8=g['c8']
    cav=sst(.15,2.0,-(c3+.35*c8*.5)-.0)*out; high=np.clip(.62*sst(.9,2.6,c3)+.55*sst(.25,.62,c1),0,1)*out*edge; rim=(1-out)*(so>-2.2)
    return dict(cav=cav,high=np.clip(high+.55*rim,0,1.1),fine=c1,inner=1-sst(-2.35,-1.6,so))
def panel(name,col):
    # dark cloth behind the mouth
    X,Z=np.meshgrid(np.linspace(-.058,.058,30),np.linspace(1.525,1.602,24),indexing='ij'); Y=-.157+.35*np.abs(X)**1.6*4+.0015*np.sin(X*180+Z*90); i=np.arange(X.size).reshape(X.shape); F=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
    return geo(name,np.stack([X,Y,Z],-1).reshape(-1,3),F,col,[CLOTH],{})
IRON=iron(); ONI=oni(); GOLD=gold(); ONIC=oni('MASK_oni_cut',True)
HERO='hero' in A_
for w,mat in ((('A',IRON),) if HERO else (('A',IRON),('B',ONI))):
    col=coll('MASK_'+w); g=np.load('work/MASK/geo_AH.npz' if HERO else f'work/MASK/geo_{w}.npz')
    geo(f'MASK_{w}_shell',W2(g['v']),g['f'],col,[mat],attrs(g))
    t=g['tt']; up=(g['tv'][:,2]>-42); root=np.where(t==.5,.0,np.where(up,sst(.45,.85,t),1-sst(.15,.55,t)))
    geo(f'MASK_{w}_teeth',W2(g['tv']),g['tf'],col,[IRON if w=='A' else GOLD],dict(rnd=g['ti']%1,root=root,cav=root*.8,high=(1-root)*.55,fine=root*0,inner=root*0))
    skin(f'MASK_{w}_skin',col,SKIN); em=eyemat(f'MASK_eye_{w}',(.060,.032,.015) if w=='A' else (.052,.022,.006))
    for sd,s in ((1,'L'),(-1,'R')): eye(f'MASK_{w}_eye.{s}',col,em,sd)
    panel(f'MASK_{w}_cloth',col); yodare(w,col)
if not HERO:
    for i in (1,2):
        col=coll(f'MASK_B_HALF{i}'); g=np.load(f'work/MASK/geo_H{i}.npz'); at=attrs(g); at['cut']=g['cut']*.001
        geo(f'MASK_B_half{i}',W2(g['v']),g['f'],col,[ONIC],at); tv=g['tv']; t=g['tt']; up=tv[:,2]>-42; root=np.where(t==.5,.0,np.where(up,sst(.45,.85,t),1-sst(.15,.55,t)))
        geo(f'MASK_B_half{i}_teeth',W2(tv),g['tf'],col,[GOLD],dict(rnd=g['ti']%1,root=root))
    # LEGS: the falling half (character's right side), origin at its centre of mass
    hc=coll('MASK_B_HALF'); g=np.load('work/MASK/geo_H1.npz'); com=W2(g['v']).mean(0); print('HALF com',com.round(4))
    for o in list(bpy.data.collections['MASK_B_HALF1'].objects):
        n=o.copy(); n.data=o.data.copy(); n.name=o.name.replace('half1','half'); n.data.transform(Matrix.Translation(-Vector(com))); hc.objects.link(n)
bpy.data.collections.remove(c0)
for o in list(bpy.data.objects):
    if not o.users_collection: bpy.data.objects.remove(o)
for o in bpy.data.objects: print(o.name,len(o.data.polygons))
bpy.ops.outliner.orphans_purge(do_recursive=True) if hasattr(bpy.ops.outliner,'orphans_purge') else 0
publish('MASK_HERO' if HERO else 'MASK')
