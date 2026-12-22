"""Builds publish/PLANTS.blend.  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/PLANTS/build.py -- [--publish]
Needs: assets/PLANTS (leafcut.py), work/PLANTS/geo (species.py), Poly Haven ferns, weeds, pots."""
import bpy,sys,math,json,glob,time; sys.path.insert(0,'{{FOLDER}}/work/PLANTS'); from blib import *
from mathutils import Matrix,Vector
T0=time.time(); AV=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.frame_end=L.FRAMES; sc.render.fps=L.FPS
TOP=bpy.data.collections.new('PLANTS'); sc.collection.children.link(TOP); rg=np.random.default_rng(7)
def sub(n): c=bpy.data.collections.new('PLANTS_'+n); TOP.children.link(c); return c
C={k:sub(k) for k in('beds','shrubs','flowers','low','fence','pots','veg','weeds','mulch')}
ED=json.load(open(W+'/edges.json')); gz=lambda x,y:float(ground.z(float(x),float(y))); META={}
def inside(poly,x,y):
    p=np.array(poly); q=np.roll(p,-1,0); r=np.zeros(np.shape(x),bool)
    for (x0,y0),(x1,y1) in zip(p,q): c=((y0>y)!=(y1>y)); r^=c&(x<(x1-x0)*(y-y0)/(y1-y0+1e-12)+x0)
    return r
def edist(poly,x,y,skip=()):
    p=np.array(poly); q=np.roll(p,-1,0); d=np.full(np.shape(x),1e9)
    for i,(a,b) in enumerate(zip(p,q)):
        if i in skip: continue
        ab=b-a; t=np.clip(((x-a[0])*ab[0]+(y-a[1])*ab[1])/(ab@ab+1e-12),0,1); d=np.minimum(d,np.hypot(x-a[0]-t*ab[0],y-a[1]-t*ab[1]))
    return d
KS=rg.normal(0,1,(26,2)); KS/=np.linalg.norm(KS,axis=1)[:,None]; KF=np.geomspace(1.2,42,26); KP=rg.uniform(0,6.28,26)
def fbm(x,y): return sum(np.sin((KS[i,0]*x+KS[i,1]*y)*KF[i]+KP[i]+1.7*np.sin((KS[i,1]*x-KS[i,0]*y)*KF[i]*.6))/KF[i]**.75 for i in range(26))
MOUNDS=[]   # x,y,height,radius around stems
def bedz(x,y,house=False):
    """top of mulch"""
    x=np.asarray(x,float); y=np.asarray(y,float)
    if house: d=np.minimum(edist(ED['house_bed'],x,y,skip=(0,)),.3); b=-.178+.020*np.clip(d/.12,0,1)+.006*fbm(x,y)
    else: d=edist(ED['main_bed'],x,y,skip=(0,len(ED['main_bed'])-2,len(ED['main_bed'])-1)); b=ground.z(x,y)+.004+.038*np.clip(d/.22,0,1)**.7+.010*fbm(x,y)*np.clip(d/.1,.2,1)
    for mx,my,h,r in MOUNDS: b=b+h*np.exp(-((x-mx)**2+(y-my)**2)/r**2)
    return b
# ---------------------------------------------------------------- placement
SH=[ # name proto x y yaw scale  k(lean) f(Hz)   squash: fence the plant grows against
 ('purple0',-7.45,8.35,20,1.0,.30,.9,'L'),('budd0',-7.42,10.15,-15,1.02,.28,.8,'L'),('vibur0',-7.45,12.05,35,1.0,.28,.9,'L'),('lilac0',-7.2,15.55,-20,1.08,.22,.6,'L'),('laurel2',-7.48,13.95,60,.62,.18,.8,'L'),
 ('laurel0',-5.2,16.45,-40,.86,.18,.8,'R'),('hydr0',-4.28,16.40,10,1.06,.26,1.1,'R'),('purple1',-.15,16.45,30,.95,.30,.9,'R'),('laurel1',1.15,16.5,15,1.02,.18,.8,'R'),
 ('hydr2',2.45,16.40,-30,.95,.26,1.1,'R'),('vibur2',3.95,16.45,45,.93,.34,.9,'R'),('lilac1',-7.3,6.6,30,.95,.22,.6,'L'),
 ('hydr1',-7.0,9.2,0,.95,.26,1.1,''),('rose0',-6.98,13.15,20,.9,.36,1.1,''),('rose1',-.95,16.3,-15,.75,.36,1.1,'')]
SM=[ # flowers and grasses, animated prototypes, small yaw so the wind direction stays right
 ('misc0',-7.0,11.15,10,1.0,.55,.75),('misc1',-6.35,15.75,-20,.98,.55,.8),('misc2',1.95,16.25,25,.95,.55,.85),('misc2',-7.15,7.3,-15,1.05,.55,.85),
 ('lav4',-6.92,10.2,0,.95,.42,1.3),('lav0',-6.95,8.05,20,1.0,.42,1.4),('strap0',.45,16.2,0,1.,.25,1.0),('strap1',-6.9,12.15,15,1.,.25,1.1),
 ('box0',-6.95,5.55,0,1.0,.05,1.),('box2',3.15,16.42,0,.95,.05,1.),
 ('gera0',-6.86,9.72,0,1.,.25,1.5),('gera1',-6.84,12.62,30,1.05,.25,1.5),('gera2',-6.9,14.35,-20,1.,.25,1.5),('gera0',-3.85,16.2,-30,1.1,.25,1.5),('gera2',.95,16.12,25,.95,.25,1.5),('gera1',-1.75,16.17,-25,.9,.25,1.5),
 ('sedge0',-6.84,11.62,0,1.,.3,1.4),('sedge1',-6.88,7.7,20,1.1,.3,1.4),('sedge1',2.95,16.12,-10,.9,.3,1.4),('sedge0',-5.15,16.12,30,.9,.3,1.4),
 ('hosta3',-6.93,14.0,0,1.05,.10,.9),('hosta1',-6.45,14.95,30,1.0,.10,.9),('hosta2',-5.3,16.2,-30,1.05,.10,.9),('hosta0',-3.45,16.42,10,1.1,.10,.9),('hosta2',-2.75,16.17,35,.95,.10,.9),('hosta1',3.55,16.17,-20,.95,.10,.9),('hosta0',-6.88,13.45,-35,.9,.10,.9)]
HB=[('miscH',-2.34,.18,10,.88,.5,.85),('lav1',-3.62,.29,-12,.98,.36,1.4),('lav3',-2.62,.31,15,1.0,.36,1.4),('lav2',-2.12,.27,-25,.92,.36,1.4),('geraH',-1.62,.30,0,.95,.2,1.5),('box1',-3.98+.0,.36,40,.0,.05,1.)]
FERN=[(-2.95,16.7,30,.8),(-2.35,16.55,150,1.05),(-1.55,16.6,260,.85),(-6.7,16.2,80,.95),(.55,16.65,200,.8),(-7.55,14.55,10,.85),(4.35,16.35,120,.7)]
TOM=[('tom0',6.12,8.05,10),('tom2',6.52,8.42,-20),('tom1',6.18,8.93,30),('tom3',6.55,9.27,-10)]
for n,x,y,yaw,s,*_ in SH: MOUNDS.append((x,y,.045,.22))
for n,x,y,yaw,s,*_ in SM: MOUNDS.append((x,y,.018,.14))
PROTO={}
def squash(side,x,y,yaw,s):
    c,sn=math.cos(math.radians(yaw)),math.sin(math.radians(yaw))
    def w(V):
        wx=(V[:,0]*c-V[:,1]*sn)*s; wy=(V[:,0]*sn+V[:,1]*c)*s; d=(x+wx+8.0) if side=='L' else (17.0-y-wy) if side=='R' else (y+wy); lim=.25 if side!='H' else .16
        d2=np.where(d<lim,.03+(lim-.03)*np.exp((d-lim)/(lim*2)),d); f=np.clip((V[:,2]*s-1.75)/.25,0,1) if side!='H' else 0.; dd=(d2-d)*(1-f)
        if side=='L': wx=wx+dd
        elif side=='R': wy=wy-dd
        else: wy=wy+dd
        q=V.copy(); q[:,0]=(wx*c+wy*sn)/s; q[:,1]=(-wx*sn+wy*c)/s; return q
    return w
def plant(col,n,x,y,z,yaw,s,k,f,side='',anim=True,rx=0.,ry=0.):
    key=n+side+(f'{x:.2f}' if side else '')
    if key not in PROTO:
        g=load(n); me,V,g=make(key,g,squash(side,x,y,yaw,s) if side else None); o=bpy.data.objects.new('PLANTS_'+key,me)
        if anim: add_keys(o,V,g,math.radians(yaw),n[:3] in('vib','bud','hyd','lil','pel','tom','pur','ros','iv')); animate(o,x,y,k,f,seed=len(PROTO))
        PROTO[key]=(me,yaw); META[n]=g
    me=PROTO[key][0]; o=bpy.data.objects.new(f'PLANTS_{n}_{len(bpy.data.objects)}',me); o.location=(x,y,z); o.rotation_euler=(rx,ry,math.radians(yaw)); o.scale=(s,s,s); C[col].objects.link(o); return o
FL=[]
def flowers(n,o,label):
    g=load(n)
    if 'meta_flowers' in g:
        bpy.context.view_layer.update(); M=o.matrix_world
        for q in g['meta_flowers'][:6]: p=M@Vector(q[:3].tolist()); a=(M.to_3x3()@Vector(q[3:].tolist())).normalized(); FL.append((label,[round(v,3) for v in p],[round(v,2) for v in a]))
for n,x,y,yaw,s,k,f,side in SH: plant('shrubs',n,x,y,float(bedz(x,y))-.05*0-.03,yaw,s,k,f,side)
for n,x,y,yaw,s,k,f in SM: o=plant('flowers' if n[:3] in('lav','mis') else 'low',n,x,y,float(bedz(x,y))-.012,yaw,s,k,f); flowers(n,o,'lavender '+n)
for n,x,y,yaw,s,k,f in HB:
    if s: o=plant('flowers',n,x,y,float(bedz(x,y,True))-.012,yaw,s,k,f,'H' if n!='geraH' else ''); flowers(n,o,'lavender '+n+' house bed')
plant('shrubs','hydrH',-3.12,.27,float(bedz(-3.12,.27,True))-.02,25,1.02,.2,1.1,'H')
# climbers
plant('shrubs','climbH',-3.47,.012,float(bedz(-3.47,.1,True))-.01,90,1.0,.12,1.0)
def onfence(n,wall,u,h0,s,k,f):
    yaw={'L':0,'R':-90,'E':180}[wall]; x,y={'L':(-8.0,u),'R':(u,17.0),'E':(8.0,u)}[wall]; return plant('fence',n,x+(.005 if wall=='L' else -.10 if wall=='E' else 0),y-(.005 if wall=='R' else 0),h0+gz(max(-7.9,min(7.9,x)),min(16.9,y)),yaw,s,k,f)
onfence('climb0','L',13.35,.03,1.0,.12,1.0); onfence('climb1','L',9.3,.03,.92,.12,1.0); onfence('ivy0','R',-2.05,.02,1.03,.3,1.6); onfence('ivy2','E',12.95,.02,1.0,.3,1.6); onfence('ivy1','E',5.95,.02,.86,.3,1.6)
# ---------------------------------------------------------------- bed surfaces
def pbr(name,base,scale,soil=False):
    n=NT(name); tc=n('NewGeometry'); mp=n('Mapping',{'Vector':tc.outputs['Position'],'Scale':(1/scale,)*3,'Rotation':(0,0,.6)}); P=os.path.join(ROOT,'assets','ph',base); f=lambda w:sorted(glob.glob(P+'/*'+w+'*'))[0]
    c=n('TexImage',{'Vector':mp.outputs[0]},image=img(f('iffuse' if glob.glob(P+'/*iffuse*') else 'diff'))).outputs[0]; r=n('TexImage',{'Vector':mp.outputs[0]},image=img(f('ough'),True)).outputs[0]; h=n('TexImage',{'Vector':mp.outputs[0]},image=img(f('isplacement'),True)).outputs[0]; return n,c,r,h,mp
def bedmat():
    n,c,r,h,mp=pbr('mulch','yellow_flower_mulch',1.05); P=os.path.join(ROOT,'assets','ph','farm_soil'); f=lambda w:sorted(glob.glob(P+'/*'+w+'*'))[0]; s=n('TexImage',{'Vector':mp.outputs[0]},image=img(f('iff'))).outputs[0]; sh=n('TexImage',{'Vector':mp.outputs[0]},image=img(f('isp'),True)).outputs[0]
    a=n('Attribute',attribute_name='soil').outputs['Fac']; ns=n('TexNoise',{'Vector':n('NewGeometry').outputs['Position'],'Scale':1.3,'Detail':3.}).outputs[0]; col=n.mixc(a,n('HueSaturation',{'Saturation':.75,'Value':.95,'Color':c}).outputs[0],n('HueSaturation',{'Saturation':.8,'Value':.9,'Color':s}).outputs[0]); col=n.vm('SCALE',col,(0,0,0)); n.t.links.new(n.math('MULTIPLY_ADD',ns,.9,.5),col.node.inputs['Scale'])
    b=n('Bump',{'Strength':.8,'Distance':.012,'Height':n.mixc(a,h,sh)}); return n.out(n('BsdfPrincipled',{'Base Color':col,'Roughness':.92,'Specular IOR Level':.25,'Normal':b.outputs[0]}).outputs[0])
BM=bedmat()
def surface(name,poly,step,house):
    p=np.array(poly); xs=np.arange(p[:,0].min()-.06,p[:,0].max()+.061,step); ys=np.arange(p[:,1].min()-.06,p[:,1].max()+.061,step); X,Y=np.meshgrid(xs,ys); ins=inside(poly,X,Y); d=edist(poly,X,Y); sd=np.where(ins,d,-d); rag=fbm(X*1.7+3,Y*1.7)*.022
    keep=(sd+rag*(0 if house else 1)>-.012) if not house else sd>-.012; Z=bedz(X,Y,house); edge=np.clip((sd+rag)/.05,0,1) if not house else 1.; Z=Z-(1-edge)*.022
    N=X.size; i=np.arange(N).reshape(X.shape); a,b,c,e=i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]; k=keep[:-1,:-1]&keep[:-1,1:]&keep[1:,1:]&keep[1:,:-1]; q=np.stack([a[k],b[k],c[k],e[k]],1); u=np.unique(q); m=np.full(N,-1); m[u]=np.arange(len(u)); V=np.stack([X.ravel(),Y.ravel(),Z.ravel()],1)[u]
    me=bpy.data.meshes.new('PLANTS_'+name); me.from_pydata(V.tolist(),[],m[q].tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(q),bool)); so=np.clip(.5+.9*fbm(V[:,0]*.45+9,V[:,1]*.45)*.7-.15+np.clip(.10-np.where(True,d.ravel()[u],0),0,.1)*6,0,1)
    if house: so=np.clip(so+.35,0,1)
    at=me.attributes.new('soil','FLOAT','POINT'); at.data.foreach_set('value',so.astype(np.float32)); me.materials.append(BM); o=bpy.data.objects.new('PLANTS_'+name,me); C['beds'].objects.link(o); return V,so
VB,so=surface('bed_main',ED['main_bed'],.028,False); surface('bed_house',ED['house_bed'],.022,True)
# loose bark, dead leaves
def inst(col,n,x,y,z,yaw,s,tilt=(0,0)):
    if n not in PROTO: me,_,_=make(n,load(n)); PROTO[n]=(me,0)
    o=bpy.data.objects.new(f'PLANTS_{n}_{len(bpy.data.objects)}',PROTO[n][0]); o.location=(x,y,z); o.rotation_euler=(tilt[0],tilt[1],yaw); o.scale=(s,)*3; C[col].objects.link(o); return o
def slope(x,y,h): e=.12; return (float(bedz(x,y+e,h)-bedz(x,y-e,h))/(2*e),-float(bedz(x+e,y,h)-bedz(x-e,y,h))/(2*e))
q=VB[rg.choice(len(VB),5000)]; got=[]
for p in q:
    if len(got)>=150: break
    if got and min((p[0]-g[0])**2+(p[1]-g[1])**2 for g in got)<.30**2: continue
    got.append(p); inst('mulch',f'chips{rg.integers(0,4)}',p[0],p[1],float(bedz(p[0],p[1]))-.001,rg.uniform(0,6.28),rg.uniform(.85,1.15),slope(p[0],p[1],False))
for i in range(14): x=rg.uniform(-3.85,-1.5); y=rg.uniform(.1,.36); inst('mulch',f'chips{rg.integers(3,6)}',x,y,float(bedz(x,y,True))-.001,rg.uniform(0,6.28),.62)
E_=np.array(ED['main_bed'])[2:-3]
for a in range(58): i=rg.integers(0,len(E_)-1); t=rg.random(); p=E_[i]*(1-t)+E_[i+1]*t; o_=rg.normal(-.02,.07,2); inst('mulch',f'chips{rg.integers(4,6)}',p[0]+o_[0],p[1]+o_[1],gz(*p)+.012,rg.uniform(0,6.28),rg.uniform(.35,.7))
def fallen():
    f=os.path.join(ROOT,'publish','TREES_leaves.blend'); r={}
    if not os.path.exists(f): return r
    with bpy.data.libraries.load(f,link=False) as (s,d): d.objects=[n for n in s.objects if n.startswith('TREES_fallen')]
    for o in d.objects:
        o.data.name=o.data.name.replace('TREES_','PLANTS_T_'); r[o.name]=(o.data,np.array(o.scale))
        for m in o.data.materials:
            if m and not m.name.startswith('PLANTS_'): m.name='PLANTS_'+m.name
    for i in bpy.data.images:
        if not i.name.startswith('PLANTS_'): i.name='PLANTS_'+i.name
    return r
FA=fallen(); mp_=[v for k,v in sorted(FA.items()) if 'birch' not in k and 'twig' not in k]; bi_=[v for k,v in sorted(FA.items()) if 'birch' in k]; tw_=[v for k,v in sorted(FA.items()) if 'twig' in k]
def putleaf(col,x,y,z,tilt,s=1.,near_birch=0.):
    r=rg.random(); l=tw_ if r<.10 else (bi_ if r<.10+near_birch else mp_); m=l[rg.integers(len(l))]; o=bpy.data.objects.new(f'PLANTS_leaf_{len(bpy.data.objects)}',m[0]); o.location=(x,y,z); o.rotation_euler=(tilt[0]+rg.normal(0,.22),tilt[1]+rg.normal(0,.22),rg.uniform(0,6.28)); s*=rg.uniform(.7,1.05); o.scale=tuple(float(v)*s for v in m[1]); C[col].objects.link(o); return o
def vtx(me): V=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',V); return V.reshape(-1,3)
def settle(o,zf):   # lower / lift a loose leaf until its lowest point rests on the surface
    M=np.array(Matrix.LocRotScale(o.location,o.rotation_euler,o.scale)); w=vtx(o.data)@M[:3,:3].T+M[:3,3]; o.location.z-=float((w[:,2]-zf(w[:,0],w[:,1])).min())+.0015
if mp_:
    n=0
    while n<240:
        p=VB[rg.integers(len(VB))]; d=math.hypot(p[0]+4.2,p[1]-10.5)
        if rg.random()>.35+.65*math.exp(-(d/4.5)**2): continue
        for _ in range(rg.choice([1,1,2,4])): u,v=rg.normal(0,.07,2); xx,yy=max(-7.95,p[0]+u),min(16.95,p[1]+v); settle(putleaf('mulch',xx,yy,float(bedz(xx,yy))+.007,slope(xx,yy,False),1.,.5 if xx>0 else .08),bedz); n+=1
    for a in range(12): x=rg.uniform(-3.9,-1.45); y=rg.uniform(.05,.42); settle(putleaf('mulch',x,y,float(bedz(x,y,True))+.006,(0,0),.8),lambda a,b:bedz(a,b,True))
    for o in list(C['shrubs'].objects):   # caught in the branches
        V=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',V); V=V.reshape(-1,3); w=V[(V[:,2]>.25*V[:,2].max())&(V[:,2]<.55*V[:,2].max())]; M=Matrix.LocRotScale(o.location,o.rotation_euler,o.scale)
        MA=np.array(M); wV=V@MA[:3,:3].T+MA[:3,3]
        for q in w[rg.choice(len(w),5)]:
            p=M@Vector(q.tolist()); lf=putleaf('mulch',p.x,p.y,p.z,(rg.normal(0,.5),rg.normal(0,.5)),.75,.0); Q=np.array(Matrix.LocRotScale(lf.location,lf.rotation_euler,lf.scale)); lv=vtx(lf.data)@Q[:3,:3].T+Q[:3,3]; near=wV[((wV-lv.mean(0))**2).sum(1)<.12**2]
            if len(near): near=near[::max(1,len(near)//1500)]; D=((lv[:,None]-near[None])**2).sum(-1); a,b=np.unravel_index(D.argmin(),D.shape); lf.location+=Vector((near[b]-lv[a]).tolist())   # really touches a twig
# ---------------------------------------------------------------- Poly Haven plants
MATT=set()
def ph(id_,want):
    f=os.path.join(ROOT,'assets','ph',id_,id_+'_1k.blend')
    with bpy.data.libraries.load(f,link=False) as (s,d): d.objects=[n for n in s.objects if n in want]
    r={}
    for o in d.objects:
        me=o.data; 
        for i in bpy.data.images:
            if not i.name.startswith('PLANTS_') and i.users: i.name='PLANTS_'+i.name
        for m in me.materials:
            if m and not m.name.startswith('PLANTS_'): m.name='PLANTS_'+m.name
            if m and m.node_tree and m.name not in MATT and any(q in id_ for q in('fern','nettle','dandelion','weed','shrub')):   # scans are too glossy against the low sun
                MATT.add(m.name); m.displacement_method='BUMP'
                for b in [q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']:
                    b.inputs['Specular IOR Level'].default_value=.28; rs=b.inputs['Roughness']
                    if rs.is_linked:
                        x=m.node_tree.nodes.new('ShaderNodeMath'); x.operation='MULTIPLY_ADD'; x.inputs[1].default_value=.45; x.inputs[2].default_value=.38; src=rs.links[0].from_socket; m.node_tree.links.new(src,x.inputs[0]); m.node_tree.links.new(x.outputs[0],rs)
                    else: rs.default_value=max(.6,rs.default_value)
        me.name='PLANTS_'+o.name; r[o.name]=(me,np.array(o.scale))
    return r
def putph(col,m,x,y,z,yaw,s,tilt=0.):
    o=bpy.data.objects.new(f'PLANTS_ph_{len(bpy.data.objects)}',m[0]); o.location=(x,y,z); o.rotation_euler=(tilt,0,yaw); o.scale=tuple(float(v)*s for v in m[1]); C[col].objects.link(o); return o
F=ph('fern_02',['fern_02_a','fern_02_b','fern_02_c','fern_02_d']); fk=sorted(F)
for i,(x,y,a,s) in enumerate(FERN): putph('low',F[fk[(i*2+1)%4 if s>.8 else (i%2)*3]],x,y,float(bedz(x,y))-.015,math.radians(a),s)
NE=ph('nettle_plant',[f'nettle_plant_{k}_LOD1' for k in('tall_a','tall_b','medium_a','medium_b')]); DA=ph('dandelion_01',[f'dandelion_01_{k}_LOD1' for k in 'abcde']); WE=ph('weed_plant_02',[]) ; SO=ph('shrub_01',[f'shrub_01_{k}_LOD1' for k in 'abcde'])
with bpy.data.libraries.load(os.path.join(ROOT,'assets','ph','weed_plant_02','weed_plant_02_1k.blend')) as (s,d): wn=[n for n in s.objects if 'LOD1' in n or 'LOD' not in n]
WE=ph('weed_plant_02',wn); WE={k:v for k,v in WE.items() if v[0] is not None and hasattr(v[0],'polygons')}
ne,da,we,so_=[[v for k,v in sorted(q.items())] for q in(NE,DA,WE,SO)]
def weeds(x0,y0,x1,y1,n,w=.10,big=1.):
    """straggly line of weeds along a base line"""
    t=np.sort(rg.random(n)); cl=np.clip(np.sin(t*23+rg.uniform(0,6))+.9,0.05,2)
    for ti,c in zip(t,cl):
        if rg.random()>c*.8: continue
        x=x0+(x1-x0)*ti+rg.normal(0,w); y=y0+(y1-y0)*ti+rg.normal(0,w)
        if abs(x)>7.95 or y>16.95 or math.hypot(x-4.8,y-14.18)<.33: continue
        z=gz(x,y)-.004; r=rg.random(); a=rg.uniform(0,6.28)
        if r<.62: inst('weeds',f'tuft{rg.integers(0,6)}',x,y,z,a,rg.uniform(.7,1.35)*big)
        elif r<.72: 
            for _ in range(rg.integers(2,6)): u,v=rg.normal(0,.07,2); xx=min(7.93,x+u); putph('weeds',ne[rg.integers(len(ne))],xx,min(16.9,y+v),gz(xx,min(16.9,y+v))-.005,rg.uniform(0,6.28),rg.uniform(1.5,2.7),rg.normal(0,.1))
        elif r<.84: putph('weeds',da[rg.integers(len(da))],x,y,z,a,rg.uniform(.9,1.3))
        elif r<.94 and we: putph('weeds',we[rg.integers(len(we))],x,y,z,a,rg.uniform(.8,1.3))
        else: putph('weeds',so_[rg.integers(len(so_))],x,y,z,a,rg.uniform(1.,1.6))
weeds(7.9,3.9,7.9,16.6,105,.05); weeds(-7.9,.2,-7.9,4.8,40,.06); weeds(4.85,16.9,7.9,16.9,26,.05); weeds(5.03,14.0,5.03,16.0,30,.05); weeds(5.2,13.88,7.4,13.88,18,.04,.8); weeds(4.15,-.0+.09,7.2,.09,34,.04,.8); weeds(-4.08,.6,-4.08,3.55,20,.03,.8); weeds(-5.95,.1,-5.6,4.,10,.1)
for a in range(26): p=VB[rg.integers(len(VB))]; (putph('weeds',da[rg.integers(len(da))],p[0],p[1],float(bedz(p[0],p[1]))-.003,rg.uniform(0,6.28),rg.uniform(.6,1.1)) if rg.random()<.4 else inst('weeds',f'tuft{rg.integers(0,4)}',p[0],p[1],float(bedz(p[0],p[1]))-.003,rg.uniform(0,6.28),rg.uniform(.4,.8)))
# ---------------------------------------------------------------- pots
P1=ph('planter_pot_clay',['planter_pot_clay']); pc=list(P1.values())[0]; pv=np.array([v.co for v in pc[0].vertices])*pc[1]; pH=pv[:,2].max()-pv[:,2].min(); pR=np.hypot(pv[:,0]-pv[:,0].mean(),pv[:,1]-pv[:,1].mean()).max(); pz0=pv[:,2].min(); print('clay pot h',pH,'r',pR)
def lathe(name,prof,m,seg=56,squ=.0):
    pr=np.array(prof); th=np.arange(seg)/seg*6.2832; rr=pr[:,0][:,None]*(1+squ*np.sin(2*th+.5)[None]); V=np.stack([rr*np.cos(th),rr*np.sin(th),np.repeat(pr[:,1][:,None],seg,1)],-1).reshape(-1,3); i=np.arange(len(pr)*seg).reshape(len(pr),seg); a=i[:-1].ravel();b=np.roll(i[:-1],-1,1).ravel();c=np.roll(i[1:],-1,1).ravel();d=i[1:].ravel(); me=bpy.data.meshes.new('PLANTS_'+name); me.from_pydata(V.tolist(),[],np.stack([a,b,c,d],1).tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(a),bool)); me.materials.append(m); return me
def glaze():
    n=NT('glaze'); g=n('TexCoord'); z=n('SeparateXYZ',{0:g.outputs['Object']}).outputs[2]; ns=n('TexNoise',{'Vector':g.outputs['Object'],'Scale':9.,'Detail':5.}).outputs[0]; n2=n('TexNoise',{'Vector':g.outputs['Object'],'Scale':42.,'Detail':4.}).outputs[0]; c=n.mixc(ns,(.035,.085,.10,1),(.09,.17,.17,1)); dirt=n.math('MULTIPLY',n.math('SMOOTH_MIN',n.math('MULTIPLY_ADD',z,-6.,1.),1.,.1),n2); dirt=n('Clamp',{0:dirt}).outputs[0]; c=n.mixc(dirt,c,(.16,.13,.095,1)); return n.out(n('BsdfPrincipled',{'Base Color':c,'Roughness':n.math('MULTIPLY_ADD',dirt,.5,.24)}).outputs[0])
def plast():
    n=NT('nursery'); g=n('TexCoord'); n2=n('TexNoise',{'Vector':g.outputs['Object'],'Scale':14.,'Detail':6.}).outputs[0]; return n.out(n('BsdfPrincipled',{'Base Color':n.mixc(n2,(.012,.012,.013,1),(.085,.075,.06,1)),'Roughness':.55}).outputs[0])
GL=lathe('glazepot',[(.0,.0),(.115,.0),(.122,.006),(.150,.10),(.172,.22),(.178,.275),(.186,.285),(.188,.305),(.180,.312),(.168,.308),(.164,.27),(.158,.25),(.0,.25)],glaze()); PL=lathe('nurserypot',[(.0,.0),(.085,.0),(.088,.004),(.108,.17),(.116,.172),(.117,.19),(.110,.191),(.107,.165),(.0,.16)],plast(),squ=.012)
def soildisc(r,z,x,y,zz):
    s=lathe('potsoil',[(0,.006),(r*.35,.010),(r*.7,.004),(r*.93,-.004),(r,-.012)],BM); at=s.attributes.new('soil','FLOAT','POINT'); at.data.foreach_set('value',np.ones(len(s.vertices),np.float32)); o=bpy.data.objects.new('PLANTS_potsoil',s); o.location=(x,y,zz+z); C['pots'].objects.link(o)
Zp=L.PATIO['z']
def claypot(x,y,dia,yaw,pl,tilt=0.,side=''):
    s=dia/2/pR; o=bpy.data.objects.new(f'PLANTS_pot_{len(bpy.data.objects)}',pc[0]); o.scale=tuple(float(v)*s for v in pc[1]); o.location=(x,y,Zp-pz0*s); o.rotation_euler=(tilt,0,yaw); C['pots'].objects.link(o); zs=pH*s*.86; soildisc(pR*s*.86,zs,x,y,Zp); n,k,f,sc_=pl; return plant('pots',n,x,y,Zp+zs,rg.uniform(-25,25),sc_,k,f,side)
claypot(-.95,.27,.29,.4,('pel0',.18,1.4,1.0),side='H'); claypot(-1.18,.62,.20,2.1,('basil1',.18,1.8,1.0)); claypot(-2.52,3.33,.23,4.0,('rosm0',.15,1.3,.95)); claypot(-3.32,3.02,.25,1.2,('deadpot0',.05,1.,1.0))
o=bpy.data.objects.new('PLANTS_pot_glaze',GL); o.location=(-2.95,3.2,Zp); C['pots'].objects.link(o); soildisc(.160,.262,-2.95,3.2,Zp); plant('pots','strap1',-2.95,3.2,Zp+.262,-10,1.05,.22,1.1)
o=bpy.data.objects.new('PLANTS_pot_nursery',PL); o.location=(-3.02,2.83,Zp); o.rotation_euler=(0,0,1.); C['pots'].objects.link(o); soildisc(.106,.168,-3.02,2.83,Zp); plant('pots','basil0',-3.02,2.83,Zp+.168,12,.9,.2,1.7)
# ---------------------------------------------------------------- vegetable box
PB=ph('planter_box_02',['planter_box_02']); pm,ps=list(PB.values())[0]; v=np.array([q.co for q in pm.vertices])*ps; lo,hi=v.min(0),v.max(0); vb=np.array(ED['veg_box']); cen=vb.mean(0); ang=math.atan2(vb[2,1]-vb[1,1],vb[2,0]-vb[1,0]); zb=min(gz(*p) for p in vb); lx=np.linalg.norm(vb[2]-vb[1]); ly=np.linalg.norm(vb[1]-vb[0])
o=bpy.data.objects.new('PLANTS_vegbox',pm); sx,sy,sz=lx/(hi[0]-lo[0]),ly/(hi[1]-lo[1]),.40/(hi[2]-lo[2]); o.scale=(ps[0]*sx,ps[1]*sy,ps[2]*sz); o.rotation_euler=(.006,-.008,ang); c_=(lo+hi)/2*[sx,sy,0]; o.location=(cen[0]-(c_[0]*math.cos(ang)-c_[1]*math.sin(ang)),cen[1]-(c_[0]*math.sin(ang)+c_[1]*math.cos(ang)),zb-.05-lo[2]*sz); C['veg'].objects.link(o)
ztop=zb-.05+.40; zs=ztop-.075; g_=np.linspace(-.5,.5,46); X,Y=np.meshgrid(g_*(lx-.12),g_*(ly-.10)); Z=zs+.016*fbm(X*1.4+20,Y*1.4)+.0; Xw=cen[0]+X*math.cos(ang)-Y*math.sin(ang); Yw=cen[1]+X*math.sin(ang)+Y*math.cos(ang); i=np.arange(X.size).reshape(X.shape); s=bpy.data.meshes.new('PLANTS_vegsoil'); s.from_pydata(np.stack([Xw,Yw,Z],-1).reshape(-1,3).tolist(),[],np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4).tolist()); s.polygons.foreach_set('use_smooth',np.ones(len(s.polygons),bool)); at=s.attributes.new('soil','FLOAT','POINT'); at.data.foreach_set('value',np.ones(X.size,np.float32)); s.materials.append(BM); C['veg'].objects.link(bpy.data.objects.new('PLANTS_vegsoil',s))
for n,x,y,a in TOM: plant('veg',n,x,y,zs,a,1.0,.16,.9)
plant('veg','basil0',6.05,8.45,zs,8,.95,.2,1.7); plant('veg','basil1',6.62,8.85,zs,0,1.2,.2,1.8); plant('veg','basil0',6.40,9.38,zs,-18,.8,.2,1.7)
for i in range(4): inst('veg',f'tuft{rg.integers(0,3)}',rg.uniform(6.0,6.6),rg.uniform(7.9,9.3),zs,rg.uniform(0,6),.4)
TR=ph('trowel_01',['trowel_01']); tm,ts=list(TR.values())[0]; v=np.array([q.co for q in tm.vertices])*ts; ax=int(np.argmax(np.ptp(v,0))); print('trowel dims',np.ptp(v,0),v.min(0),v.max(0)); TRW=(tm,ts,v)
o=bpy.data.objects.new('PLANTS_trowel',tm); o.scale=tuple(map(float,ts)); blade_low=np.abs(v[v[:,ax]<v[:,ax].min()+.08][:,(ax+1)%3]).max()>np.abs(v[v[:,ax]>v[:,ax].max()-.08][:,(ax+1)%3]).max(); up=Vector((.28,-.22,1)).normalized(); d=Vector([1. if q==ax else 0. for q in range(3)])*(1 if blade_low else -1); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.rotation_difference(up); tip=v[np.argmin(v[:,ax])] if blade_low else v[np.argmax(v[:,ax])]; o.location=Vector((5.98,7.92,zs-.09))-o.rotation_quaternion@Vector(tip.tolist()); C['veg'].objects.link(o)
# plant labels
def label(x,y,z,yaw,tilt,wht):
    n=NT(f'label{wht}'); g=n('TexCoord'); w=n('TexWave',{'Vector':g.outputs['Object'],'Scale':32.,'Distortion':18.,'Detail':3.,'Detail Scale':3.}); xx=n('SeparateXYZ',{0:g.outputs['Object']}); band=n.math('MULTIPLY',n.math('GREATER_THAN',xx.outputs[2],.078),n.math('LESS_THAN',n.math('ABSOLUTE',n.math('ADD',xx.outputs[2],-.098)),.013)); pen=n.math('MULTIPLY',n.math('GREATER_THAN',w.outputs[1],.80),band); base=(.55,.53,.44,1) if wht else (.30,.20,.11,1); dirt=n('TexNoise',{'Vector':g.outputs['Object'],'Scale':60.,'Detail':4.}).outputs[0]; c=n.mixc(pen,n.mixc(dirt,base,tuple(q*.6 for q in base[:3])+(1,)),(.05,.05,.07,1)); m=n.out(n('BsdfPrincipled',{'Base Color':c,'Roughness':.5}).outputs[0])
    w_=.0095; me=bpy.data.meshes.new('PLANTS_label'); t=.0007; pr=[(-.001,-.02),(.001,-.02),(w_*.9,.03),(w_,.122),(w_*.8,.128),(-w_*.8,.128),(-w_,.122),(-w_*.9,.03)]; V=[(a,s_*t,b) for s_ in(-1,1) for a,b in pr]; k=len(pr); me.from_pydata(V,[],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]); me.materials.append(m); o=bpy.data.objects.new('PLANTS_label',me); o.location=(x,y,z); o.rotation_euler=(tilt,.06,yaw); C['veg'].objects.link(o)
label(-2.38,.44,float(bedz(-2.38,.44,True)),3.0,.22,True); label(6.0,8.75,zs,1.5,.18,True); label(6.3,9.42,zs,1.2,-.25,False); label(-6.93,10.62,float(bedz(-6.93,10.62)),-1.2,.2,True)
# ---------------------------------------------------------------- finish
for o in TOP.all_objects:
    if o.type!='MESH': continue
    near=o.name.startswith(('PLANTS_pel','PLANTS_misc','PLANTS_basil','PLANTS_strap1','PLANTS_lav')); o.cycles.use_deform_motion=bool(near)
sc.view_layers[0].update()
bpy.ops.outliner.orphans_purge(do_local_ids=True,do_linked_ids=True,do_recursive=True)
for i in bpy.data.images:
    if i.filepath: print('IMG',i.name,i.size[:],i.colorspace_settings.name) if '--v' in AV else None
json.dump(FL,open(W+'/flowers.json','w'),indent=0)
um=sum(len(m.polygons) for m in bpy.data.meshes); it=sum(len(o.data.polygons) for o in TOP.all_objects if o.type=='MESH'); print(f'PLANTS unique {um/1e6:.2f} M faces, instanced {it/1e6:.2f} M, objects {len(TOP.all_objects)}, images {len(bpy.data.images)}, {time.time()-T0:.0f}s')
for g in bpy.data.node_groups:
    if not g.name.startswith('PLANTS_'): g.name='PLANTS_'+g.name
tmp=os.path.join(W,'test_tmp.blend'); dst=os.path.join(W,'test.blend'); bpy.context.preferences.filepaths.save_version=0; bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True,relative_remap=False); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True); os.replace(tmp,dst); print('saved',os.path.getsize(dst)/1e6,'MB')
# dump for the CPU preview (work/PLANTS/view.py)
D={}; IN=[]; U=set()
for o in TOP.all_objects:
    if o.type!='MESH': continue
    me=o.data
    if me.name not in U:
        U.add(me.name); k=f'm{len(U)}'; me.calc_loop_triangles(); n=len(me.loop_triangles); T=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3); mi=np.empty(n,np.int32); me.loop_triangles.foreach_get('material_index',mi); lo=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('loops',lo); V=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',V); uv=np.zeros((n,2),np.float32)
        if me.uv_layers: q=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',q); uv=q.reshape(-1,2)[lo.reshape(-1,3)].mean(1)
        c=np.full((n,3),.06,np.float32)
        if 'tint' in me.attributes: q=np.empty(len(me.vertices)*4,np.float32); me.attributes['tint'].data.foreach_get('color',q); c=q.reshape(-1,4)[:,:3][T].mean(1)
        me['_k']=k; D[k+'_V']=V.reshape(-1,3); D[k+'_T']=T; D[k+'_M']=mi.astype(np.int16); D[k+'_U']=uv; D[k+'_C']=c; D[k+'_N']=np.array([m.name if m else '' for m in me.materials])
    IN.append((o.name,me['_k'],[list(r) for r in Matrix.LocRotScale(o.location,o.rotation_quaternion if o.rotation_mode=='QUATERNION' else o.rotation_euler,o.scale)]))
np.savez(W+'/dump.npz',**D); json.dump(IN,open(W+'/dump.json','w')); print('dumped')
