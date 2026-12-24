import sys; sys.path.insert(0,'core'); from common import *
import numpy as np
R=np.random.default_rng(7); T=P("work","BACKDROP","tex")
reset(); ROOTC=coll("BACKDROP")
CS={k:coll("BACKDROP_"+k,ROOTC) for k in("SKY","TREES","HILLS","ROOFS","FOG","NEARMIST","LAMPS")}
SRC=bpy.data.collections.new("BACKDROP_SRC")   # instance sources, not linked to scene
MOON=np.array([.09,.90,.43]); MOON/=np.linalg.norm(MOON)
# ---------- nodes ----------
class NT:
    def __init__(s,t): s.t=t
    def n(s,typ,**k):
        q=s.t.nodes.new(typ)
        for a,b in k.items():
            if a=="inp":
                for i,v in b.items():
                    if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,q.inputs[i])
                    else: q.inputs[i].default_value=v
            else: setattr(q,a,b)
        return q
    def m(s,op,a,b=0.,c=0.,clamp=False): return s.n('ShaderNodeMath',operation=op,use_clamp=clamp,inp={0:a,1:b,2:c}).outputs[0]
    def v(s,op,a,b=(0,0,0),out=0):
        i={0:a}
        if op=='SCALE': i[3]=b
        else: i[1]=b
        return s.n('ShaderNodeVectorMath',operation=op,inp=i).outputs[out]
def grp(name,ins,outs):
    g=bpy.data.node_groups.new(name,'ShaderNodeTree')
    for n,t,d in ins:
        k=g.interface.new_socket(n,in_out='INPUT',socket_type=t); k.default_value=d
    for n,t in outs: g.interface.new_socket(n,in_out='OUTPUT',socket_type=t)
    q=NT(g); return g,q,q.n('NodeGroupInput'),q.n('NodeGroupOutput')
F,VV,CC='NodeSocketFloat','NodeSocketVector','NodeSocketColor'
g,q,i,o=grp("BD_LEVEL",[],[("Level",F),("Fog",F),("Time",F)])   # MASTER: Level = overall brightness, Fog = density, Time = drift clock (s)
for k,(n,v) in enumerate((("Level",1.),("Fog",1.),("Time",0.))):
    x=q.n('ShaderNodeValue',name=n,label=n); x.outputs[0].default_value=v; g.links.new(x.outputs[0],o.inputs[k])
    if n=="Time":
        x.outputs[0].keyframe_insert('default_value',frame=0); x.outputs[0].default_value=100/24; x.outputs[0].keyframe_insert('default_value',frame=100)
        act=g.animation_data.action
        for fc in act.layers[0].strips[0].channelbags[0].fcurves:
            fc.extrapolation='LINEAR'
            for kp in fc.keyframe_points: kp.interpolation='LINEAR'
g,q,i,o=grp("BD_HAZECOL",[("Dir",VV,(0,1,0))],[("Color",CC)])
d=q.m('MAXIMUM',q.v('DOT_PRODUCT',q.v('NORMALIZE',i.outputs[0]),tuple(MOON),out=1),0)
b=q.v('SCALE',(.020,.031,.047),q.m('POWER',d,5)); c=q.v('SCALE',(.055,.078,.105),q.m('POWER',d,32))
sx=q.n('ShaderNodeSeparateXYZ',inp={0:i.outputs[0]}); az=q.m('ARCTAN2',sx.outputs[1],sx.outputs[0])
pool=q.m('MULTIPLY_ADD',q.m('MULTIPLY',q.m('SINE',q.m('MULTIPLY_ADD',az,5,.7)),q.m('SINE',q.m('MULTIPLY_ADD',az,3,2.0))),.75,1.)
for c0,wd,am in((136,10,2.4),(42,10,1.7),(-22,12,1.1),(-158,11,1.2),(180,8,1.0)):      # openings where moonlit mist shows between the trunks
    df=q.m('WRAP',q.m('SUBTRACT',az,math.radians(c0)),math.pi,-math.pi); pool=q.m('ADD',pool,q.m('MULTIPLY',q.m('EXPONENT',q.m('MULTIPLY',q.m('MULTIPLY',df,df),-1/math.radians(wd)**2)),am))
g.links.new(q.v('ADD',q.v('ADD',b,c),q.v('SCALE',(.0085,.0128,.0195),pool)),o.inputs[0])
g,q,i,o=grp("BD_SHADE",[("Albedo",CC,(.1,.1,.1,1)),("Normal",VV,(0,0,1)),("Rim",F,1.),("Haze scale",F,1.)],[("Shader",'NodeSocketShader')])
geo=q.n('ShaderNodeNewGeometry'); pos=geo.outputs['Position']; lv=q.n('ShaderNodeGroup'); lv.node_tree=bpy.data.node_groups["BD_LEVEL"]
hz=q.n('ShaderNodeGroup',node_tree=bpy.data.node_groups["BD_HAZECOL"],inp={0:pos}).outputs[0]
nm=i.outputs['Normal']; sky=q.m('MULTIPLY_ADD',q.n('ShaderNodeSeparateXYZ',inp={0:nm}).outputs[2],.5,.5)
moon=q.m('POWER',q.m('MAXIMUM',q.m('MULTIPLY_ADD',q.v('DOT_PRODUCT',nm,tuple(MOON),out=1),.75,.25),0),1.6)
L=q.v('ADD',q.v('SCALE',(.010,.016,.026),sky),q.v('SCALE',(.30,.42,.58),q.m('MULTIPLY',moon,i.outputs['Rim'])))
col=q.v('MULTIPLY',L,i.outputs['Albedo'])
sp=q.n('ShaderNodeSeparateXYZ',inp={0:pos}); r=q.v('LENGTH',q.n('ShaderNodeCombineXYZ',inp={0:sp.outputs[0],1:sp.outputs[1]}).outputs[0],out=1)
dist=q.m('MAXIMUM',q.m('SUBTRACT',r,42),0)
hf=q.m('MULTIPLY_ADD',q.m('EXPONENT',q.m('DIVIDE',sp.outputs[2],-14)),1.1,.55)      # thicker near the ground
fac=q.m('SUBTRACT',1,q.m('EXPONENT',q.m('MULTIPLY',q.m('MULTIPLY',dist,-1/95),q.m('MULTIPLY',hf,q.m('MULTIPLY',lv.outputs['Fog'],i.outputs['Haze scale'])))))
mix=q.n('ShaderNodeMix',data_type='RGBA'); g.links.new(fac,mix.inputs[0]); g.links.new(col,mix.inputs[6]); g.links.new(hz,mix.inputs[7])
em=q.n('ShaderNodeEmission',inp={0:mix.outputs[2],1:lv.outputs['Level']}); g.links.new(em.outputs[0],o.inputs[0])
def mat(name):
    m=bpy.data.materials.new("BD_"+name); m.use_nodes=True; m.node_tree.nodes.clear(); q=NT(m.node_tree); m.cycles.emission_sampling='NONE'
    return m,q,q.n('ShaderNodeOutputMaterial')
def shade(q,out,alb,nrm=None,rim=1.,hs=1.):
    G=q.n('ShaderNodeGroup'); G.node_tree=bpy.data.node_groups["BD_SHADE"]
    for k,v in(("Albedo",alb),("Normal",nrm or q.n('ShaderNodeNewGeometry').outputs['Normal']),("Rim",rim),("Haze scale",hs)):
        if isinstance(v,bpy.types.NodeSocket): q.t.links.new(v,G.inputs[k])
        else: G.inputs[k].default_value=v
    q.t.links.new(G.outputs[0],out.inputs[0])
def img(path,nc=True):
    I=bpy.data.images.load(path,check_existing=True)
    if nc: I.colorspace_settings.name='Non-Color'
    return I
BK=P("assets","ph","japanese_cedar_bark","textures")
m,q,out=mat("BARK"); uv=q.n('ShaderNodeUVMap').outputs[0]
al=q.n('ShaderNodeTexImage',image=img(BK+"/japanese_cedar_bark_diff_2k.jpg",False),inp={0:uv}); dp=q.n('ShaderNodeTexImage',image=img(BK+"/japanese_cedar_bark_disp_2k.png"),inp={0:uv})
bu=q.n('ShaderNodeBump',inp={'Strength':1.,'Distance':.05,'Height':dp.outputs[0]})
hv=q.n('ShaderNodeMix',data_type='RGBA'); hv.blend_type='MULTIPLY'; hv.inputs[0].default_value=1; q.t.links.new(al.outputs[0],hv.inputs[6]); hv.inputs[7].default_value=(.45,.5,.55,1)
shade(q,out,hv.outputs[2],bu.outputs[0],.8); MB=m
m,q,out=mat("LEAF"); rnd=q.n('ShaderNodeObjectInfo').outputs['Random']
rp=q.n('ShaderNodeValToRGB',inp={0:q.n('ShaderNodeNewGeometry').outputs['Random Per Island']}); rp.color_ramp.elements[0].color=(.014,.022,.018,1); rp.color_ramp.elements[1].color=(.05,.075,.055,1)
shade(q,out,rp.outputs[0],None,.55); ML=m
m,q,out=mat("GROUND"); nz=q.n('ShaderNodeTexNoise',inp={'Scale':.7,'Detail':8,'Vector':q.n('ShaderNodeNewGeometry').outputs['Position']})
rp=q.n('ShaderNodeValToRGB',inp={0:nz.outputs[0]}); rp.color_ramp.elements[0].position=.35; rp.color_ramp.elements[1].position=.7; rp.color_ramp.elements[0].color=(.01,.013,.012,1); rp.color_ramp.elements[1].color=(.05,.06,.055,1)
shade(q,out,rp.outputs[0],q.n('ShaderNodeBump',inp={'Strength':1.,'Distance':1.,'Height':nz.outputs[0]}).outputs[0],.35); MG=m
m,q,out=mat("ROOF"); wv=q.n('ShaderNodeTexWave',bands_direction='X',inp={'Scale':1.05,'Distortion':.6,'Vector':q.n('ShaderNodeUVMap').outputs[0]})
nz=q.n('ShaderNodeTexNoise',inp={'Scale':3,'Detail':6,'Vector':q.n('ShaderNodeUVMap').outputs[0]}); rp=q.n('ShaderNodeValToRGB',inp={0:nz.outputs[0]}); rp.color_ramp.elements[0].color=(.03,.034,.036,1); rp.color_ramp.elements[1].color=(.13,.14,.14,1)
shade(q,out,rp.outputs[0],q.n('ShaderNodeBump',inp={'Strength':1.,'Distance':.12,'Height':wv.outputs['Fac']}).outputs[0],1.5,.23); MR=m
m,q,out=mat("WOOD"); shade(q,out,(.03,.022,.017,1),None,.6,.23); MW=m
m,q,out=mat("LAMP"); lv=q.n('ShaderNodeGroup'); lv.node_tree=bpy.data.node_groups["BD_LEVEL"]
e=q.n('ShaderNodeEmission',inp={0:(1,.42,.13,1),1:q.m('MULTIPLY',lv.outputs[0],q.m('MULTIPLY_ADD',q.n('ShaderNodeObjectInfo').outputs['Random'],1.6,.8))}); q.t.links.new(e.outputs[0],out.inputs[0]); MLa=m
MWin=m.copy(); MWin.name="BD_WINDOW"; MWin.cycles.emission_sampling="NONE"
for n_ in MWin.node_tree.nodes:
    if n_.type=="MATH" and n_.operation=="MULTIPLY_ADD": n_.inputs[1].default_value=.55; n_.inputs[2].default_value=.05
m,q,out=mat("SKY"); tc=q.n('ShaderNodeNewGeometry').outputs['Position']
lv=q.n('ShaderNodeGroup'); lv.node_tree=bpy.data.node_groups["BD_LEVEL"]
sx=q.n('ShaderNodeSeparateXYZ',inp={0:q.v('NORMALIZE',tc)})
u=q.m('ADD',q.m('MULTIPLY_ADD',q.m('ARCTAN2',sx.outputs[1],sx.outputs[0]),1/(2*math.pi),.5),q.m('MULTIPLY',lv.outputs['Time'],.00012)); v=q.m('DIVIDE',q.m('ARCSINE',q.m('MAXIMUM',sx.outputs[2],0.002)),math.pi/2)
sk=q.n('ShaderNodeTexImage',image=img(T+"/sky.hdr"),inp={0:q.n('ShaderNodeCombineXYZ',inp={0:u,1:v}).outputs[0]}); sk.extension='REPEAT'
e=q.n('ShaderNodeEmission',inp={0:sk.outputs[0],1:lv.outputs[0]}); q.t.links.new(e.outputs[0],out.inputs[0]); MS=m
def fogmat(name,tex,rep,z0,h,dens,speed,near=False):
    m,q,out=mat(name); lv=q.n('ShaderNodeGroup'); lv.node_tree=bpy.data.node_groups["BD_LEVEL"]
    pos=q.n('ShaderNodeNewGeometry').outputs['Position']; s=q.n('ShaderNodeSeparateXYZ',inp={0:pos})
    a=q.m('MULTIPLY_ADD',q.m('ARCTAN2',s.outputs[1],s.outputs[0]),rep/(2*math.pi),.5); v=q.m('DIVIDE',q.m('SUBTRACT',s.outputs[2],z0),h)
    def tx(k,sp,off,sc):
        t=q.n('ShaderNodeTexImage',image=img(T+f"/fog{k%3}.png"),inp={0:q.n('ShaderNodeCombineXYZ',inp={0:q.m('ADD',a,q.m('MULTIPLY_ADD',lv.outputs['Time'],sp,off)),1:q.m('MULTIPLY_ADD',v,sc,off)}).outputs[0]}); return t.outputs[0]
    n=q.m('MULTIPLY',tx(tex,speed,.13*tex,.8),q.m('MULTIPLY_ADD',tx(tex+1,-speed*.6,.37*tex,.6),1.3,.25))
    up=q.n('ShaderNodeMapRange',interpolation_type='SMOOTHERSTEP',inp={0:v,1:1.,2:.12,3:0.,4:1.}).outputs[0]; dn=q.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP',inp={0:v,1:0.,2:.10,3:0.,4:1.}).outputs[0]
    al=q.m('MULTIPLY',q.m('MULTIPLY',q.m('MULTIPLY',up,dn),n),q.m('MULTIPLY',lv.outputs['Fog'],dens),clamp=True)
    hz=q.n('ShaderNodeGroup',inp={}); hz.node_tree=bpy.data.node_groups["BD_HAZECOL"]; q.t.links.new(pos,hz.inputs[0])
    e=q.n('ShaderNodeEmission',inp={0:hz.outputs[0],1:q.m('MULTIPLY',lv.outputs[0],q.m('MULTIPLY_ADD',q.m('EXPONENT',q.m('MULTIPLY',v,-3.2)),1.25,.85))}); mx=q.n('ShaderNodeMixShader',inp={0:al,1:q.n('ShaderNodeBsdfTransparent').outputs[0],2:e.outputs[0]})
    q.t.links.new(mx.outputs[0],out.inputs[0]); return m
# ---------- mesh helpers ----------
def mesh(name,V,Fc,mats,mi=None,uv=None,smooth=True):
    me=bpy.data.meshes.new("BD_"+name); V=np.asarray(V,np.float32); me.vertices.add(len(V)); me.vertices.foreach_set("co",V.ravel())
    Fc=[np.asarray(f,np.int32) for f in(Fc if isinstance(Fc,list) else [Fc]) if len(f)]; idx=np.concatenate([f.ravel() for f in Fc]); tot=np.concatenate([np.full(len(f),f.shape[1]) for f in Fc])
    me.loops.add(len(idx)); me.loops.foreach_set("vertex_index",idx); me.polygons.add(len(tot)); me.polygons.foreach_set("loop_start",np.concatenate([[0],np.cumsum(tot)[:-1]])); 
    for x in mats: me.materials.append(x)
    if mi is not None: me.polygons.foreach_set("material_index",np.asarray(mi,np.int32))
    if uv is not None: l=me.uv_layers.new(name="UVMap"); l.data.foreach_set("uv",np.asarray(uv,np.float32)[idx].ravel())
    me.polygons.foreach_set("use_smooth",np.full(len(tot),smooth)); me.update(); me.validate(); return me
def obj(name,me,c,loc=(0,0,0),rz=0.,s=1.,cam_only=False):
    o=bpy.data.objects.new("BD_"+name,me); c.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rz); o.scale=(s,)*3 if np.isscalar(s) else s
    o.visible_diffuse=False; o.visible_shadow=False; return o
def grid(nu,nv,wrap=True):
    a=np.arange(nu if wrap else nu-1); b=np.arange(nv-1); A,B=np.meshgrid(a,b,indexing='ij'); A2=(A+1)%nu
    return np.stack([A*nv+B,A2*nv+B,A2*nv+B+1,A*nv+B+1],-1).reshape(-1,4)
def branch(rg,L,simple=False):
    """a drooping cedar branch along +X: stick + many hanging tufts of tapering 'ropes'"""
    V=[];Fq=[];n=0; k=14 if not simple else 4; t=np.linspace(0,1,8); ax=np.stack([L*t,.12*L*np.sin(t*2.5+rg.random()*6)*t,L*(.10*t-.42*t**2+.12*t**4*rg.uniform(0,2))],-1)
    for i in range(7):
        w=.055*(1-t[i])*L/4+.008; w2=.055*(1-t[i+1])*L/4+.008
        V+= [ax[i]+(0,w,0),ax[i]-(0,w,0),ax[i+1]-(0,w2,0),ax[i+1]+(0,w2,0)]; Fq.append((n,n+1,n+2,n+3)); n+=4
    Ft=[]
    for j in range(k):
        s=.18+.82*(j+rg.random())/k; p=np.array([np.interp(s,t,ax[:,c]) for c in range(3)]); side=1 if j%2 else -1; ln=L*.33*(1.15-s*.75)*rg.uniform(.6,1.25)
        dr=np.array([.65,side*rg.uniform(.35,.95),-.25-.3*rg.random()]); dr/=np.linalg.norm(dr)
        for r in range(13 if not simple else 5):
            u=(r+.5)/(13 if not simple else 5); b=p+dr*ln*u+(0,0,-.18*ln*u*u); e=dr*.5+rg.normal(0,.55,3)+(0,0,-.35); e/=np.linalg.norm(e); l=ln*rg.uniform(.28,.62)*(1.1-.5*u); w=np.cross(e,rg.normal(0,1,3)); w/=np.linalg.norm(w)+1e-6; w*=l*(.085 if not simple else .2)
            V+=[b-w,b+w,b+e*l*.6+w*.8-(0,0,l*.08),b+e*l-(0,0,l*.22)]; Fq.append((n,n+1,n+2,n+3)); n+=4
    return np.array(V),np.array(Fq)
def tree(name,seed,H,r0,crown,nb,far=False):
    rg=np.random.default_rng(seed); nu,nv=(40,60) if not far else (6,8); a=np.arange(nu)/nu*2*np.pi; z=np.linspace(0,1,nv)**1.5*H
    A,Z=np.meshgrid(a,z,indexing='ij'); ph=rg.random(6)*6.28
    r=r0*((1-Z/H)**.8*.92+.02)+r0*.75*np.exp(-Z/1.3)*(1+.35*np.cos(5*A+ph[0])+.25*np.cos(8*A+ph[1]))
    r*=1+.05*np.cos(7*A+ph[2]+Z*.05)+.035*np.cos(13*A+ph[3]-Z*.07)+.02*np.cos(3*A+ph[4]+Z*.4)
    bx=.35*np.sin(Z/H*3+ph[4])*Z/H*2; by=.35*np.sin(Z/H*2.3+ph[5])*Z/H*2
    V=np.stack([r*np.cos(A)+bx,r*np.sin(A)+by,Z-.4],-1).reshape(-1,3); Fq=grid(nu,nv); uv=np.stack([A/(2*np.pi)*max(1,round(2*np.pi*r0/1.6)),Z/1.6],-1).reshape(-1,2)
    # last column wraps in uv: fine in this blur
    VV_=[V];FF=[Fq];n=len(V)
    lib=[branch(rg,1.,far) for _ in range(6)]
    for j in range(nb):
        u=((j+rg.random())/nb)**.85; zb=H*(crown+(1-crown)*u*.985); L=(H*.145*(1-u)**.75+.7)*rg.uniform(.6,1.3)*(min(1,.45+u*6)); bv,bf=lib[rg.integers(6)]
        an=j*2.4+rg.normal(0,.5); tilt=rg.normal(.02,.16)+.5*u**3; ca,sa,ct,st=np.cos(an),np.sin(an),np.cos(tilt),np.sin(tilt); v=bv*L
        v=np.stack([v[:,0]*ct-v[:,2]*st,v[:,1],v[:,0]*st+v[:,2]*ct],-1); v=np.stack([v[:,0]*ca-v[:,1]*sa,v[:,0]*sa+v[:,1]*ca,v[:,2]+zb],-1)
        v[:,0]+=np.interp(zb,z,bx[0]); v[:,1]+=np.interp(zb,z,by[0]); VV_.append(v); FF.append(bf+n); n+=len(v)
    V=np.concatenate(VV_); mi=np.concatenate([np.zeros(len(Fq)),np.ones(sum(len(f) for f in FF[1:]))]); UV=np.zeros((len(V),2)); UV[:len(uv)]=uv
    return mesh(name,V,np.concatenate(FF),[MB,ML],mi,UV)
def scatter(name,pts,c,srcs):
    """pts rows: x y z rot scale idx ; geometry-nodes instancer"""
    me=bpy.data.meshes.new("BD_pts_"+name); me.vertices.add(len(pts)); me.vertices.foreach_set("co",np.asarray(pts[:,:3],np.float32).ravel())
    for k,nm in((3,"rz"),(4,"sc")): me.attributes.new(nm,'FLOAT','POINT').data.foreach_set("value",pts[:,k].astype(np.float32))
    me.attributes.new("ix",'INT','POINT').data.foreach_set("value",pts[:,5].astype(np.int32))
    sc=bpy.data.collections.new("BD_src_"+name)
    for s in srcs: sc.objects.link(s)
    o=obj("scatter_"+name,me,c); g=bpy.data.node_groups.new("BD_gn_"+name,'GeometryNodeTree'); g.interface.new_socket("G",in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket("G",in_out='OUTPUT',socket_type='NodeSocketGeometry'); q=NT(g)
    A=lambda n,t='FLOAT': q.n('GeometryNodeInputNamedAttribute',data_type=t,inp={'Name':n}).outputs[0]
    ci=q.n('GeometryNodeCollectionInfo',inp={0:sc,1:True,2:True}); i=q.n('NodeGroupInput'); ou=q.n('NodeGroupOutput'); e=q.n('ShaderNodeCombineXYZ',inp={2:A("rz")})
    ip=q.n('GeometryNodeInstanceOnPoints'); g.links.new(i.outputs[0],ip.inputs['Points']); g.links.new(ci.outputs[0],ip.inputs['Instance']); ip.inputs['Pick Instance'].default_value=True
    g.links.new(A("ix",'INT'),ip.inputs['Instance Index']); er=q.n('FunctionNodeEulerToRotation'); g.links.new(e.outputs[0],er.inputs[0]); g.links.new(er.outputs[0],ip.inputs['Rotation']); g.links.new(A("sc"),ip.inputs['Scale']); g.links.new(ip.outputs[0],ou.inputs[0])
    md=o.modifiers.new("GN",'NODES'); md.node_group=g; return o
def src(name,me): o=bpy.data.objects.new("BDS_"+name,me); o.visible_diffuse=False; o.visible_shadow=False; return o
# ---------- terrain ----------
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
P1=R.random(12)*6.28
def height(x,y):
    r=np.hypot(x,y); a=np.arctan2(y,x); w=lambda k,p:np.cos(k*a+P1[p])
    dA=lambda c,s:np.exp(-((np.angle(np.exp(1j*(a-np.radians(c))))/np.radians(s))**2))
    ridge=26+70*dA(48,24)+52*dA(134,20)+60*dA(-20,38)+48*dA(-118,42)+44*dA(178,24)-14*dA(90,16)+7*w(5,0)+5*w(9,1)+3*w(17,2)+2.2*w(31,3)
    h=-.05+1.9*sm(33,70,r)+ridge*sm(110,300,r)+1.2*np.sin(x*.11+1)*np.sin(y*.13)*sm(50,80,r)+5*np.sin(x*.035)*np.sin(y*.031+2)*sm(110,170,r); return h
nu,nv=256,44; a=np.arange(nu)/nu*2*np.pi; rr=31+(330-31)*np.linspace(0,1,nv)**1.6; Ag,Rg=np.meshgrid(a,rr,indexing='ij'); x,y=Rg*np.cos(Ag),Rg*np.sin(Ag); z=height(x,y); z[:,:2]=-.15
obj("terrain",mesh("terrain",np.stack([x,y,z],-1).reshape(-1,3),grid(nu,nv)[:,::-1] if False else grid(nu,nv),[MG]),CS["HILLS"])
# ---------- trees ----------
big=[src(f"cedar{i}",tree(f"cedar{i}",100+i,H,r,c,n)) for i,(H,r,c,n) in enumerate([(44,1.05,.34,80),(38,.82,.28,80),(47,1.30,.42,70),(33,.60,.22,85),(41,.9,.5,55)])]
far=[src(f"far{i}",tree(f"far{i}",200+i,H,.5,.12,38,True)) for i,H in enumerate((30,26,34))]
PG=(-55,51); HE=(56,50)
def corr(x,y,ax,ay,bx,by,w):   # keep a line of sight open
    d=np.array([bx-ax,by-ay]); L=np.hypot(*d); d=d/L; t=(x-ax)*d[0]+(y-ay)*d[1]; return 0<t<L and abs(-(x-ax)*d[1]+(y-ay)*d[0])<w*(.45+.55*t/L)
def free(x,y): return max(abs(x),abs(y))>24.5 and not(abs(x)<13 and 0<y<27) and not(-18<x<4 and -27<y<0) and np.hypot(x-PG[0],y-PG[1])>12.5 and not corr(x,y,2,-2,*PG,9) and not corr(x,y,-2,-2,*HE,9) and not(abs(x)<7 and y>0 and y<90) and np.hypot(x-HE[0],y-HE[1])>14 and np.hypot(x+38,y+62)>13   # path behind gate, pagoda, halls
pts=[]
def add(r0,r1,n,mind,s=(.85,1.15)):
    k=0;tr=0
    while k<n and tr<n*60:
        tr+=1; r=math.sqrt(R.uniform(r0*r0,r1*r1)); a=R.uniform(0,2*np.pi); x,y=r*math.cos(a),r*math.sin(a)
        if r>44 and .5+.5*math.sin(3*a+1)*math.sin(7*a+2.2)<R.random()*.9 or not free(x,y): continue
        if any((p[0]-x)**2+(p[1]-y)**2<mind**2 for p in pts): continue
        pts.append((x,y,float(height(x,y)),R.uniform(0,6.28),R.uniform(*s),R.integers(5))); k+=1
add(27,44,34,4.6,(.85,1.2)); add(46,62,46,3.4,(.85,1.2)); add(62,95,120,4.2); add(95,150,260,5,(.8,1.1))
# framing giants: chosen, not random
for x,y,s,i in((-17,46,1.25,2),(15.5,47.5,1.12,0),(23,50,1.3,2),(-27,45.5,1.0,1),(46.5,14,1.3,2),(47.5,-9,1.1,0),(-46.5,10,1.3,2),(-48,-6,1.1,4),(-29,9,1.2,2),(-27.5,-4.5,1.05,0),(-33,-13,1.15,4),(28.5,6,1.25,2),(27.8,-7,1.0,1),(32,15,1.1,0),(30,-17,1.2,2),(12,-28,1.2,2),(22,-29,1.05,0),(-24,-29,1.15,2)): pts.append((x,y,float(height(x,y)),R.uniform(0,6.28),s,i))
scatter("trees",np.array(pts,float),CS["TREES"],big); print("big trees",len(pts))
n=3600; r=np.sqrt(R.uniform(140**2,325**2,n)); a=R.uniform(0,2*np.pi,n); x,y=r*np.cos(a),r*np.sin(a)
scatter("hill",np.stack([x,y,height(x,y)-1,R.uniform(0,6.28,n),R.uniform(.55,1.15,n)*np.where(R.random(n)<.08,1.3,1),R.integers(0,3,n)],-1),CS["HILLS"],far)
# undergrowth: low drooping sprays at the forest edge
bs=[]
for i in range(4):
    rg=np.random.default_rng(300+i); V=[];Fq=[];n=0
    for j in range(16):
        v,f=branch(rg,rg.uniform(.7,1.6)); t=rg.uniform(.3,1.2); an=rg.uniform(0,6.28); v=np.stack([v[:,0]*np.cos(t)-v[:,2]*np.sin(t),v[:,1],v[:,0]*np.sin(t)+v[:,2]*np.cos(t)],-1); v=np.stack([v[:,0]*np.cos(an)-v[:,1]*np.sin(an),v[:,0]*np.sin(an)+v[:,1]*np.cos(an),v[:,2]],-1); V.append(v);Fq.append(f+n);n+=len(v)
    bs.append(src(f"bush{i}",mesh(f"bush{i}",np.concatenate(V),np.concatenate(Fq),[ML])))
n=700; r=np.sqrt(R.uniform(28**2,66**2,n)); a=R.uniform(0,2*np.pi,n); x,y=r*np.cos(a),r*np.sin(a); k=[free(p,q_) for p,q_ in zip(x,y)]
scatter("bush",np.stack([x,y,height(x,y)-.1,R.uniform(0,6.28,n),R.uniform(.7,1.9,n),R.integers(0,4,n)],-1)[k],CS["TREES"],bs)
# ---------- roofs ----------
def roof(w,d,h,ov,up,thick=.35,ridge=0.):
    """hipped roof with a concave sweep and lifted corners. w,d half sizes incl. overhang; ridge = half ridge length"""
    V=[];UV=[];Fq=[];n=0; N,M=21,9
    for s in range(4):
        hw,hd=(w,d) if s%2==0 else (d,w); rl=(ridge if s%2==0 else 0)
        for i in range(N):
            u=i/(N-1)*2-1
            for j in range(M):
                t=j/(M-1); ex=hw*u; X=ex*(1-t)+rl*u*t; Y=-hd*(1-t) + (0 if s%2==0 else -ridge*t); zz=h*(t**1.55)+up*abs(u)**3.2*(1-t)**2.2
                V.append((X,Y,zz)); UV.append((X/.5,t*8))
        for i in range(N-1):
            for j in range(M-1): Fq.append((n+i*M+j,n+(i+1)*M+j,n+(i+1)*M+j+1,n+i*M+j+1))
        b=len(V)
        for i in range(N): x_,y_,z_=V[n+i*M]; V.append((x_*.985,y_*.985,z_-thick)); UV.append((0,0)); V.append((x_*.72,y_*.72,-thick*1.3)); UV.append((0,0))
        for i in range(N-1): Fq+= [(n+(i+1)*M,n+i*M,b+2*i,b+2*i+2),(b+2*i+2,b+2*i,b+2*i+1,b+2*i+3)]
        a=s*np.pi/2; ca,sa=round(np.cos(a)),round(np.sin(a))
        for i in range(n,len(V)): x_,y_,z_=V[i]; V[i]=(x_*ca-y_*sa,x_*sa+y_*ca,z_)
        n=len(V)
    return np.array(V,float),np.array(Fq),np.array(UV,float)
def box(x0,x1,y0,y1,z0,z1):
    V=np.array([(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float); return V,np.array([(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
class B:
    def __init__(s): s.V=[];s.F=[];s.U=[];s.M=[];s.n=0
    def a(s,V,Fq,m,U=None): s.V.append(V); s.F.append(Fq+s.n); s.n+=len(V); s.M+=[m]*len(Fq); s.U.append(U if U is not None else np.zeros((len(V),2)))
    def me(s,name): return mesh(name,np.concatenate(s.V),np.concatenate(s.F),[MR,MW],s.M,np.concatenate(s.U),False)
b=B(); z=1.; w=4.6
b.a(*box(-6.2,6.2,-6.2,6.2,-1,1),1)
for k in range(5):
    bh=3.0 if k==0 else 1.75; b.a(*box(-w*.72,w*.72,-w*.72,w*.72,z,z+bh+.6),1)
    for c in np.linspace(-w*.76,w*.76,4):
        for s in(-1,1): b.a(*box(c-.15,c+.15,s*w*.78-.15,s*w*.78+.15,z,z+bh),1); b.a(*box(s*w*.78-.15,s*w*.78+.15,c-.15,c+.15,z,z+bh),1)
    if k: 
        for s in(-1,1): b.a(*box(-w*.98,w*.98,s*w*.98-.05,s*w*.98+.05,z+.55,z+.66),1); b.a(*box(s*w*.98-.05,s*w*.98+.05,-w*.98,w*.98,z+.55,z+.66),1)
    for j,e in enumerate((.86,1.02,1.18)): b.a(*box(-w*e,w*e,-w*e,w*e,z+bh+.0+j*.18,z+bh+.14+j*.18),1)     # bracket steps
    V,Fq,U=roof(w*1.62,w*1.62,1.9 if k<4 else 3.0,0,.75); V[:,2]+=z+bh+.55; b.a(V,Fq,0,U); z+=bh+2.05; w*=.915
z+=.9; b.a(*box(-.13,.13,-.13,.13,z,z+7.5),1); b.a(*box(-.6,.6,-.6,.6,z,z+.6),1)
for j in range(9): e=.72-.04*j; b.a(*box(-e,e,-e,e,z+1.2+j*.55,z+1.34+j*.55),1)
obj("pagoda",b.me("pagoda"),CS["ROOFS"],(*PG,float(height(*PG))),.5); print("pagoda top",z+7.5)
def hall(name,x,y,rz,w,d,hw):
    b=B(); b.a(*box(-w*.7,w*.7,-d*.62,d*.62,0,hw+.6),1); b.a(*box(-w*.85,w*.85,-d*.8,d*.8,-1,.7),1)
    for c in np.linspace(-w*.8,w*.8,7):
        for s in(-1,1): b.a(*box(c-.18,c+.18,s*d*.74-.18,s*d*.74+.18,0,hw),1)
    V,Fq,U=roof(w*1.12,d*1.25,d*.95,0,.8,.45,w*.62); V[:,2]+=hw; b.a(V,Fq,0,U); b.a(*box(-w*.66,w*.66,-.3,.3,hw+d*.9,hw+d*.95+.45),0); obj(name,b.me(name),CS["ROOFS"],(x,y,float(height(x,y))),rz)
hall("hallE",*HE,-.72,11,7,4.6); hall("hallS",-38,-62,-.55,9,6,4.)
# ---------- distant lamps (soft warm bokeh points) ----------
a_=np.linspace(0,2*np.pi,13)[:-1]; pr=[(0,-.17),(.10,-.16),(.145,-.06),(.145,.06),(.10,.16),(0,.17)]; me=mesh("lamp",np.array([(r_*np.cos(t),r_*np.sin(t),z_) for t in a_ for r_,z_ in pr]),grid(12,6),[MLa])
mew=me.copy(); mew.materials[0]=MWin
for z_,n_ in((2.6,4),(7.2,3)):                       # a few lit windows low in the pagoda
    for i in range(n_):
        for f_ in(0,1): 
            if R.random()<.3: continue
            t=.5; u=(i-(n_-1)/2)*1.7+R.normal(0,.12); p=(u,-3.45+(z_>5)*.3,z_) if f_==0 else (3.45-(z_>5)*.3,u,z_); ca,sa=np.cos(t),np.sin(t); obj(f"window{z_}{i}{f_}",mew,CS["LAMPS"],(PG[0]+p[0]*ca-p[1]*sa,PG[1]+p[0]*sa+p[1]*ca,float(height(*PG))+p[2]),0,(1.6,1.6,2.4)); L=[(4,52),(-4,60),(4.4,70),(-4,82),(-27,27),(-35,35),(-44,43),(-31,24),(33,31),(40,35),(46,43),(49,41),(47,30),(47,-20),(49.5,-31),(-46,-27),(-33,-51),(-29,-55),(-46.5,26),(-49,33),(20,-49),(-6,-53),(36,-40)]
for i,(x,y) in enumerate(L): obj(f"lamp{i}",me,CS["LAMPS"],(x+R.normal(0,.6),y+R.normal(0,.6),float(height(x,y))+R.uniform(1.3,2.1)),R.random()*3,R.uniform(.8,1.3))
# ---------- sky, fog ----------
nu,nv=96,24; A_,E_=np.meshgrid(np.arange(nu)/nu*2*np.pi,np.linspace(-.12,np.pi/2-.001,nv),indexing='ij'); S=430.
obj("sky",mesh("sky",np.stack([S*np.cos(E_)*np.cos(A_),S*np.cos(E_)*np.sin(A_),S*np.sin(E_)],-1).reshape(-1,3),grid(nu,nv),[MS]),CS["SKY"])
def ring(name,r,z0,h,tex,rep,dens,sp,c):
    nu=128; a=np.arange(nu)/nu*2*np.pi; A,Z=np.meshgrid(a,[z0,z0+h],indexing='ij'); rr=r*(1+.05*np.sin(3*A+tex)); obj(name,mesh(name,np.stack([rr*np.cos(A),rr*np.sin(A),Z],-1).reshape(-1,3),grid(nu,2),[fogmat(name,tex,rep,z0,h,dens,sp)]),c)
for k,(r,z0,h,rep,dn,sp) in enumerate([(45.6,-.2,9,3,.85,.0010),(57,0,17,3,1.0,.0007),(74,0,27,3,1.1,.0006),(104,0,42,2,1.2,.0004),(150,4,60,2,1.3,.0003)]): ring(f"fog{k}",r,z0,h,k,rep,dn,sp,CS["FOG"])
for k,(r,h,rep,dn,sp) in enumerate([(27,2.6,4,.40,.0016),(35,4.2,3,.55,.0013)]): ring(f"mist{k}",r,-.05,h,k+1,rep,dn,sp,CS["NEARMIST"])
bpy.ops.file.pack_all() if False else None
publish("BACKDROP")
dg=bpy.context.evaluated_depsgraph_get(); print("instances",sum(1 for _ in dg.object_instances)); print("faces",{m.name:len(m.polygons) for m in bpy.data.meshes if len(m.polygons)>8000})
