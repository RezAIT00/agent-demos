"""bpy side: meshes, materials, wind keys for PLANTS"""
import bpy, numpy as np, os, sys, math
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W=os.path.join(ROOT,'work','PLANTS'); sys.path[:0]=[os.path.join(ROOT,'core'),W]
import layout as L, ground, wind
TEX=os.path.join(ROOT,'assets','PLANTS'); GEO=os.path.join(W,'geo')
def img(p,data=False):
    n='PLANTS_'+os.path.basename(p).replace('PLANTS_',''); i=bpy.data.images.get(n)
    if not i: i=bpy.data.images.load(p); i.name=n; i.colorspace_settings.name='Non-Color' if data else 'sRGB'
    return i
class NT:
    def __init__(s,name):
        s.m=bpy.data.materials.new('PLANTS_'+name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.n=s.t.nodes
    def __call__(s,typ,inp={},**k):
        n=s.n.new('ShaderNode'+typ)
        for a,v in k.items(): setattr(n,a,v)
        for a,v in inp.items():
            i=n.inputs[a]
            if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,i)
            else: i.default_value=v
        return n
    def math(s,op,a,b=0.,c=0.): n=s('Math',{0:a,1:b,2:c},operation=op); return n.outputs[0]
    def vm(s,op,a,b): n=s('VectorMath',{0:a,1:b},operation=op); return n.outputs[0]
    def sc(s,a,f): n=s('VectorMath',{0:a,'Scale':f},operation='SCALE'); return n.outputs[0]
    def mixc(s,f,a,b,bt='MIX'): n=s('Mix',data_type='RGBA',blend_type=bt); [s.t.links.new(v,n.inputs[i]) if isinstance(v,bpy.types.NodeSocket) else setattr(n.inputs[i],'default_value',v) for i,v in((0,f),(6,a),(7,b))]; return n.outputs[2]
    def out(s,sh): o=s('OutputMaterial'); s.t.links.new(sh,o.inputs['Surface']); return s.m
ROUGH=dict(laur=.46,ivy=.54,box=.54,lilac=.56,hosta=.52,ivyy=.56,dead=.75,oakd=.75,purp=.68,yell=.7,plume=.85)
TRANS=dict(laur=.5,ivy=.5,box=.6,dead=.5,oakd=.4,yell=1.,hosta=1.1,purp=1.,plume=.9,budd=.7)   # transmitted / reflected light
BUMP=dict(hosta=.5,hydr=.45,gera=.35,ivyy=.3,ivy=.25)
MC={}
def mat(k):
    if k in MC: return MC[k]
    n=NT(k); at=n('Attribute',attribute_name='tint'); col=at.outputs['Color']; geo=n('NewGeometry'); oi=n('ObjectInfo'); rnd=oi.outputs['Random']
    if os.path.exists(os.path.join(TEX,f'PLANTS_{k}_col.jpg')):
        tx=n('TexImage',image=img(os.path.join(TEX,f'PLANTS_{k}_col.jpg'))); c=n.vm('MULTIPLY',tx.outputs[0],col); v=n.math('MULTIPLY_ADD',rnd,.26,.87); h=n.math('MULTIPLY_ADD',n.math('FRACT',n.math('MULTIPLY',rnd,7.31)),.022,.489)
        c=n('HueSaturation',{'Hue':h,'Saturation':.93,'Value':v,'Color':c}).outputs[0]; under=n('HueSaturation',{'Saturation':.72,'Value':1.35,'Color':c}).outputs[0]; bf=geo.outputs['Backfacing']; cc=n.mixc(bf,c,under)
        r=ROUGH.get(k,.58); rg=n.math('MULTIPLY_ADD',bf,.2,r); nrm_={}
        if k in BUMP: b=n('Bump',{'Strength':BUMP[k],'Distance':.0016,'Height':n('RGBToBW',{0:tx.outputs[0]}).outputs[0]}); nrm_={'Normal':b.outputs[0]}
        f=.5; ta=TRANS.get(k,1.2); p=n('BsdfPrincipled',{'Base Color':n.sc(cc,1.8),'Roughness':rg,'Specular IOR Level':.15 if k=='purp' else .38,**nrm_}); tr=n('BsdfTranslucent',{'Color':n('HueSaturation',{'Hue':.485,'Saturation':1.15,'Value':ta/f,'Color':c}).outputs[0]})   # both lobes scaled up, the mix halves them
        m=n.out(n('MixShader',{0:f,1:p.outputs[0],2:tr.outputs[0]}).outputs[0])
    elif k in('petal','blade'):
        uv=n('UVMap'); v=n.math('MULTIPLY_ADD',rnd,.2,.9)
        if k=='blade': sx=n('SeparateXYZ',{0:uv.outputs[0]}); s=n.math('SINE',n.math('MULTIPLY',sx.outputs[0],38.)); v=n.math('MULTIPLY',v,n.math('MULTIPLY_ADD',s,.10,.95))
        c=n.vm('SCALE',col,(0,0,0)); s=c.node; n.t.links.new(v,s.inputs['Scale']); bl=k=='blade'; f=.45 if bl else .33; p=n('BsdfPrincipled',{'Base Color':n.sc(c,(.9 if bl else .85)/(1-f)),'Roughness':.58 if bl else .68,'Specular IOR Level':.33 if bl else .2}); tr=n('BsdfTranslucent',{'Color':n('HueSaturation',{'Hue':.49 if bl else .5,'Saturation':1.1,'Value':(.85 if bl else .55)/f,'Color':c}).outputs[0]}); m=n.out(n('MixShader',{0:f,1:p.outputs[0],2:tr.outputs[0]}).outputs[0])
    else:
        R=dict(bark=.85,stem=.5,berry=.22,fruit=.2,cane=.55,twine=.95,chip=.85)[k]; tc=n('TexCoord'); sc=dict(bark=160.,chip=130.,cane=60.,fruit=20.).get(k,90.); ns=n('TexNoise',{'Vector':tc.outputs['Object'],'Scale':sc,'Detail':2.}); a=dict(bark=.9,chip=1.0,berry=.2,fruit=.15,stem=.35,cane=.6,twine=.8)[k]; f=n.math('MULTIPLY_ADD',ns.outputs[0],a*1.6,1-a*.8); c=n.vm('SCALE',col,(0,0,0)); n.t.links.new(f,c.node.inputs['Scale'])
        p=n('BsdfPrincipled',{'Base Color':c,'Roughness':R,'Specular IOR Level':.5 if k in('berry','fruit') else .3}); m=n.out(p.outputs[0])
    m.use_backface_culling=False; MC[k]=m; return m
WD=np.array([wind.DIR[0],wind.DIR[1]])/math.hypot(wind.DIR[0],wind.DIR[1])
def load(name): return dict(np.load(os.path.join(GEO,name+'.npz'),allow_pickle=False))
def make(name,g,warp=None,yaw=0.,keys=False):
    """g = dict from species.py -> mesh datablock. warp(V)->V in proto space, yaw: world yaw of the (single or main) instance, needed for wind direction"""
    V=g['V'].astype(np.float64); V0=V
    if warp is not None: V=warp(V)
    T=g['T'].astype(np.int32); me=bpy.data.meshes.new('PLANTS_'+name); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.astype(np.float32).ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index',T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start',np.arange(0,T.size,3,dtype=np.int32)); me.polygons.foreach_set('material_index',g['M'].astype(np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',g['S'])
    a=me.attributes.new('tint','FLOAT_COLOR','POINT'); c=np.ones((len(V),4),np.float32); c[:,:3]=g['C']; a.data.foreach_set('color',c.ravel()); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',g['U'].astype(np.float32)[T.ravel()].ravel())
    for m in g['mats']: me.materials.append(mat(str(m)))
    me['wind']=keys
    if keys: me['_g']=0
    return me,V,g
def add_keys(ob,V,g,yaw,leaf=True):
    """shape keys: LEAN downwind, BS/BC = each branch swings with its own phase, LS/LC = each leaf flutters with its own phase"""
    c,s=math.cos(-yaw),math.sin(-yaw); d=np.array([WD[0]*c-WD[1]*s,WD[0]*s+WD[1]*c,0.]); x=np.array([-d[1],d[0],0.]); fx=g['flex'].astype(float)[:,None]; ph=g['ph'].astype(float); lp=g['lp'].astype(float); fl=g['fl'].astype(float); drop=np.array([0,0,-1.])*np.minimum(fx,.6)**2*.5
    sw=(d*(.75+.25*np.sin(ph*5))[:,None]+x*(.55*np.sin(ph*3+1))[:,None])*fx
    D=dict(LEAN=d*fx+drop,BS=sw*np.cos(ph)[:,None],BC=sw*np.sin(ph)[:,None],LS=fl*np.cos(lp)[:,None],LC=fl*np.sin(lp)[:,None]); ob.shape_key_add(name='Basis',from_mix=False)
    for k,v in D.items():
        if np.abs(v).max()<1e-5 or (k[0]=='L' and k!='LEAN' and not leaf): continue
        b=ob.shape_key_add(name=k,from_mix=False); b.slider_min=-10; b.slider_max=10; b.data.foreach_set('co',(V+v).astype(np.float32).ravel()); b.value=0.
def fcurve(idb,path,fr,val,interp='LINEAR'):
    ad=idb.animation_data or idb.animation_data_create()
    if ad.action is None: ad.action=bpy.data.actions.new('PLANTS_wind_'+idb.name)
    fc=ad.action.fcurve_ensure_for_datablock(idb,path); fc.keyframe_points.add(len(fr)); co=np.empty(2*len(fr),np.float32); co[::2]=fr; co[1::2]=val; fc.keyframe_points.foreach_set('co',co); fc.keyframe_points.foreach_set('interpolation',np.full(len(fr),{'LINEAR':1,'BEZIER':2}[interp],np.int32) if False else np.full(len(fr),1,np.int32)); fc.update(); return fc
def animate(ob,x,y,k=.5,f=1.2,seed=0,kb=.09,kl=1.0,lf=4.0):
    """bake wind.py at (x,y) into the shape key values. k lean strength, f branch frequency Hz"""
    key=ob.data.shape_keys; key.name='PLANTS_key_'+ob.data.name[7:]; r=np.random.default_rng(seed+5); f*=r.uniform(.85,1.15); lf*=r.uniform(.85,1.15); p=r.uniform(0,6.28); A=lambda t:np.array([wind.at(float(q),x,y) for q in t])
    f3=np.unique(np.r_[np.arange(1,L.FRAMES+1,3),L.FRAMES]); t3=(f3-1)/30.; a3=A(t3); f1=np.arange(1,L.FRAMES+1); t1=(f1-1)/30.; a1=np.interp(t1,t3,a3); f2=np.unique(np.r_[f1[::2],L.FRAMES]); 
    amp=kb*(.25+.75*np.interp(t1,t3,a3))*np.interp(t1,t3,a3)*2.2*(1+.35*np.sin(.9*t1+p)); wl=np.clip(a1-.13,0,None)*kl*1.6*(1+.4*np.sin(2.1*t1+2*p)); om=6.2832
    C=dict(LEAN=(f3,k*a3**1.6),BS=(f3,(amp*np.sin(om*f*t1+p))[f3-1]),BC=(f3,(amp*np.cos(om*f*t1+p))[f3-1]),LS=(f2,(wl*np.sin(om*lf*t1))[f2-1]),LC=(f2,(wl*np.cos(om*lf*t1))[f2-1]))
    for n,(fr,v) in C.items():
        if n in key.key_blocks: fcurve(key,f'key_blocks["{n}"].value',fr,v)
