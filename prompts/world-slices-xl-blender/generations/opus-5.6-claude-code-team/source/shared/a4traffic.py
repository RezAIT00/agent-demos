"""Traffic for every country (agent 4). Vehicles come from shared/traffic.blend: VEHICLES_L0 (full, near the camera), VEHICLES_L1 (1-4k triangles, for MAIN, further than about 120 m).

  import a4traffic as TR
  TR.road(line, cols['MAIN'], 'CITY', n=20, speed=12, lod=1, left=True, night='jp')
     line   (n,3) points of the road's middle, any bends, at the height of the road surface
     kind   'US' 'IN' 'CITY' 'AFRICA', or {vehicle: weight} with names from NAMES
     n      vehicles, both directions together. lanes per direction with lanes=2, first lane `off` metres from the middle, next one `gap` further out
     left   True = they drive on the left (jp au in ke, the UK rule)
     ends   'fade' vehicles appear and vanish 3 m before the ends (put the ends out of sight: tunnel, trees, houses, the wedge edge)
            'loop' they turn round in a small circle of radius `turn` at both ends, so nothing ever pops
     joined True = all vehicles of a direction are ONE mesh and one object for Cycles (light models, about 25k triangles). Use this in MAIN and FAR; several short roads are fine
     night  country code: adds head and tail lights and a pool of light on the road, driven by <cc>_NIGHT
  TR.run(name, coll, objects, line, s0, v, off, idx)      the raw mover: metres along the line, speed in m/s (sign = direction)
  TR.shuttle(name, coll, objects, line, s0, idx, amp, mid)   trains, ferries: all parts swing together along the line, s = s0 + amp*sin(2 pi (f-mid)/1800), fastest at scene frame `mid`
Ready collections in traffic.blend, link and instance them: TRAFFIC_US_120, TRAFFIC_IN_120, TRAFFIC_CITY_120, TRAFFIC_AFRICA_120 = 120 x 8 m of straight road along Y with 14 moving vehicles
(+ _LITE for MAIN and FAR: 3 objects each). Put them end to end: what leaves one module enters the next, so a chain runs without a jump.
Everything is smooth at fractional frames. Without joined=True one vehicle costs one object for Cycles. Give every vehicle room: speed 12 needs about 15 m per vehicle and lane."""
import bpy,os,math,random,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));BLEND=os.path.join(HERE,'traffic.blend')
MIX=dict(US=dict(car_sedan=3,car_bronco=2,car_pickup=4,car_compact=2,car_oldsedan=1,car_van=1,car_rv=2,truck_semi=1.5,truck_box=1,bus_coach=.7,bus_school=.5,truck_tanker=.6),
 IN=dict(in_truck_a=1.6,in_truck_b=1.6,in_truck_c=1.4,in_bus=1.6,rickshaw=3,moto_a=3,moto_b=2.5,tractor=1,car_minivan=2,car_hatch=1.2,car_oldsedan=1.5,truck_box=.6,bicycle=1.2),
 CITY=dict(car_compact=4,car_sedan=2,car_hatch=3,car_van=2,car_minivan=1.5,car_pickup=.8,bus_city=1.5,bus_coach=.7,truck_box=1.5,moto_a=1.2,truck_tanker=.3),
 AFRICA=dict(car_minivan=4,car_defender=3,car_pickup=2.5,car_oldsedan=1.5,truck_box=2,in_bus=1.2,moto_a=2,moto_b=2,truck_tanker=.7,bicycle=1.5))
JOIN=dict(car_bronco='lt_suv',car_defender='lt_suv',car_oldsedan='lt_estate',car_compact='lt_estate',car_hatch='lt_estate',rickshaw='lt_rick')
LEN=dict(truck_semi=20,bus_city=12,bus_coach=12.4,bus_school=10,in_bus=10.7,truck_tanker=9,in_truck_a=8.3,in_truck_b=8.3,in_truck_c=8.3,truck_box=7.3,car_rv=9.2,tractor=6.5,car_van=5.9,car_pickup=5.4,moto_a=2,moto_b=2,bicycle=1.8,rickshaw=2.8,car_minivan=3.4)
NAMES=sorted(set(k for m in MIX.values() for k in m))
def vehicles(names,lod=1,local=None):
    """linked objects by name"""
    w=[f'{n}_L{lod}' for n in names]
    if local: return [local[k] for k in w]
    have={o.name:o for o in bpy.data.objects if o.library and os.path.basename(o.library.filepath)=='traffic.blend'};miss=[k for k in dict.fromkeys(w) if k not in have]
    if miss:
        with bpy.data.libraries.load(BLEND,link=True,relative=False) as (a,b): b.objects=miss
        have.update({o.name:o for o in b.objects})
    return [have[k] for k in w]
def smooth_line(line,step=1.5,k=5,closed=False):
    P=np.asarray(line,float);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];m=max(4,int(d[-1]/step));q=np.linspace(0,d[-1],m+1);P=np.stack([np.interp(q,d,P[:,i]) for i in range(3)],1)
    for _ in range(k):
        if closed: Q=P[:-1];Q=(np.roll(Q,1,0)+2*Q+np.roll(Q,-1,0))/4;P=np.r_[Q,Q[:1]]
        else: P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    return P
def _group():
    g=bpy.data.node_groups.get('A4_Traffic')
    if g and not g.library: return g
    from a3lib import N
    g=bpy.data.node_groups.new('A4_Traffic','GeometryNodeTree');I=g.interface
    I.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
    for n,t in(('Line','Object'),('Source','Collection'),('Length','Float'),('Amp','Float'),('Mid','Float'),('Fade','Float'),('Join','Bool')): I.new_socket(n,in_out='INPUT',socket_type='NodeSocket'+t)
    I.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    n=N(g);gi,go=n('NodeGroupInput'),n('NodeGroupOutput');L=gi.outputs['Length']
    def at(nm,t='FLOAT'): nd=n('GeometryNodeInputNamedAttribute',{'data_type':t},Name=nm);return next(o for o in nd.outputs if o.enabled and o.name=='Attribute')
    fr=n('GeometryNodeInputSceneTime').outputs['Frame'];v=at('v');s=n.m('ADD',at('s0'),n.m('MULTIPLY',v,n.m('DIVIDE',fr,30.)));s=n.m('ADD',s,n.m('MULTIPLY',gi.outputs['Amp'],n.m('SINE',n.m('MULTIPLY',n.m('SUBTRACT',fr,gi.outputs['Mid']),2*math.pi/1800))))
    s=n.m('MULTIPLY',n.m('FRACT',n.m('ADD',n.m('DIVIDE',s,L),1000.)),L)
    oi=n('GeometryNodeObjectInfo',{'transform_space':'ORIGINAL'},Object=gi.outputs['Line']);sc=n('GeometryNodeSampleCurve',{'mode':'LENGTH','use_all_curves':True},Curves=oi.outputs['Geometry']);g.links.new(s,next(i for i in sc.inputs if i.enabled and i.name=='Length'))
    P=next(o for o in sc.outputs if o.enabled and o.name=='Position');Tn=next(o for o in sc.outputs if o.enabled and o.name=='Tangent')
    d=n('VectorMath',{'operation':'SCALE'},i0=Tn);n.put(d,'Scale',at('dir'));q=n('SeparateXYZ',Vector=Tn);rt=n('VectorMath',{'operation':'SCALE'},i0=n('VectorMath',{'operation':'NORMALIZE'},i0=n('CombineXYZ',X=q.outputs[1],Y=n.m('MULTIPLY',q.outputs[0],-1.),Z=0.).outputs[0]).outputs[0]);n.put(rt,'Scale',at('off'))
    p=n('VectorMath',{'operation':'ADD'},i0=P,i1=rt.outputs[0]).outputs[0]
    a1=n('FunctionNodeAlignRotationToVector',{'axis':'Y','pivot_axis':'AUTO'},Vector=d.outputs[0]);a2=n('FunctionNodeAlignRotationToVector',{'axis':'Z','pivot_axis':'Y'},Rotation=a1.outputs[0],Vector=(0,0,1))
    mv=n('GeometryNodeSetPosition',Geometry=gi.outputs[0],Position=p);ci=n('GeometryNodeCollectionInfo',{'transform_space':'ORIGINAL'},Collection=gi.outputs['Source'],Separate_Children=True,Reset_Children=True)
    F=gi.outputs['Fade'];on=n.m('MULTIPLY',n.m('GREATER_THAN',s,F),n.m('LESS_THAN',s,n.m('SUBTRACT',L,F)));k=n.m('MULTIPLY',at('scl'),on);sv=n('CombineXYZ',X=k,Y=k,Z=k)
    ip=n('GeometryNodeInstanceOnPoints',Points=mv.outputs[0],Instance=ci.outputs[0],Pick_Instance=True,Instance_Index=at('i_idx','INT'),Rotation=a2.outputs[0],Scale=sv.outputs[0])
    rv=n('FunctionNodeRandomValue',{'data_type':'FLOAT'});st=n('GeometryNodeStoreNamedAttribute',{'data_type':'FLOAT','domain':'INSTANCE'},Geometry=ip.outputs[0],Name='vr');g.links.new(next(o for o in rv.outputs if o.enabled),next(i for i in st.inputs if i.enabled and i.name=='Value'))
    ri=n('GeometryNodeRealizeInstances',Geometry=st.outputs[0]);sw=n('GeometryNodeSwitch',{'input_type':'GEOMETRY'});g.links.new(gi.outputs['Join'],sw.inputs[0]);F_=[i for i in sw.inputs if i.enabled and i.name in('False','True')];g.links.new(ip.outputs[0],F_[0]);g.links.new(ri.outputs[0],F_[1]);g.links.new(sw.outputs[0],go.inputs[0]);return g
def run(name,coll,objs,line,s0,v,off,idx,scale=None,amp=0.,mid=0.,fade=0.,direc=None,joined=False):
    """objs: list of objects, idx picks them"""
    line=np.asarray(line,float);cu=bpy.data.curves.new(name+'_line','CURVE');cu.dimensions='3D';sp=cu.splines.new('POLY');sp.points.add(len(line)-1);sp.points.foreach_set('co',np.c_[line,np.ones(len(line))].astype('f').ravel());co=bpy.data.objects.new(name+'_line',cu);coll.objects.link(co);co.hide_render=True
    L=float(np.linalg.norm(np.diff(line,axis=0),axis=1).sum());k=len(s0);src=bpy.data.collections.new(name+'_src');order=[]
    for i,o in enumerate(objs):           # own empties keep the order, whatever the linked names are
        e=bpy.data.objects.new(f'{name}_s{i:03d}',o.data) if o.type=='MESH' and not o.modifiers else None
        if e is None: e=o.copy();e.name=f'{name}_s{i:03d}'
        src.objects.link(e)
    me=bpy.data.meshes.new(name);me.vertices.add(k);me.vertices.foreach_set('co',np.repeat(line[:1],k,0).astype('f').ravel());v=np.broadcast_to(np.asarray(v,float),(k,));dr=np.sign(v) if direc is None else np.broadcast_to(np.asarray(direc,float),(k,))
    for nm,a in(('s0',s0),('v',v),('off',np.broadcast_to(off,(k,))),('dir',dr),('scl',np.ones(k) if scale is None else np.broadcast_to(scale,(k,)))): me.attributes.new(nm,'FLOAT','POINT').data.foreach_set('value',np.ascontiguousarray(a,'f'))
    me.attributes.new('i_idx','INT','POINT').data.foreach_set('value',np.asarray(idx,'i'));ob=bpy.data.objects.new(name,me);coll.objects.link(ob);md=ob.modifiers.new('traffic','NODES');md.node_group=_group()
    vals=dict(Line=co,Source=src,Length=L,Amp=float(amp),Mid=float(mid),Fade=float(fade),Join=bool(joined))
    for it in md.node_group.interface.items_tree:
        if it.in_out=='INPUT' and it.name in vals: getattr(md.properties.inputs,it.identifier).value=vals[it.name]
    return ob
def shuttle(name,coll,objs,line,s0,idx,amp=150.,mid=975.,off=0.,direc=1.,joined=False): return run(name,coll,objs,smooth_line(line),s0,0.,off,idx,None,amp,mid,0.,direc,joined)
def loop_line(line,off,turn,left):
    """there on one side, round, and back on the other side: a closed line"""
    P=np.asarray(line,float);T=np.gradient(P,axis=0);T/=np.maximum(np.linalg.norm(T[:,:2],axis=1,keepdims=True),1e-6);N=np.c_[T[:,1],-T[:,0],0*T[:,0]]*(-1 if left else 1);a=P+N*off;b=(P-N*off)[::-1]
    def cap(p,q,t):
        m=(p+q)/2;u=(p-m);n=t/np.linalg.norm(t);o=[]
        for k in np.linspace(0,math.pi,11)[1:-1]: o.append(m+u*math.cos(k)*(1+(turn/off-1)*math.sin(k)**.7)+n*np.array([1,1,1])*turn*1.15*math.sin(k))
        return np.array(o)
    c1=cap(a[-1],b[0],T[-1]*[1,1,0]);c2=cap(b[-1],a[0],-T[0]*[1,1,0]);return np.r_[a,c1,b,c2,a[:1]]
def _lights(name,cc,half,w):
    """head lights, tail lights and the pool on the road for a vehicle of this size"""
    import a2lib as A,a4night as NT;B=A.Build()
    for x in(-w,w): B.box((x,half+.03,.75),(.24,.03,.16),0);B.box((x,-half-.05,.95),(.16,.03,.16),1)
    u,v=np.meshgrid(np.linspace(-1,1,7),np.linspace(0,1,8),indexing='ij');B.grid(np.stack([u*(.9+1.9*v),half+.6+v*11,0*u+.05],-1),2,uv=np.stack([u,v],-1))
    m=bpy.data.materials.get(cc+'_trf_pool')
    if not m:
        g=A.mat(cc+'_trf_pool');uv=g.uv();s=(1.-uv.x*uv.x)*((uv.y.max(0.)**.55)*math.pi).sin().max(0.)*NT.val(g,cc)*.45;m=g.out(g.adds(g.shader('BsdfTransparent'),g.shader('Emission',Color=(1,.86,.62,1),Strength=s)))
        m.cycles.emission_sampling='NONE'
    H=bpy.data.materials.get(cc+'_trf_head') or NT.emit(cc+'_trf_head',cc,(1,.88,.66),40.,.0);Tl=bpy.data.materials.get(cc+'_trf_tail') or NT.emit(cc+'_trf_tail',cc,(1,.03,.01),16.,.0)
    for q in(H,Tl): q.cycles.emission_sampling='NONE'
    o=B.out(name,[H,Tl,m]);o.visible_shadow=False;return o
def road(line,coll,kind='CITY',name='trf',n=14,speed=12.,lanes=1,off=1.8,gap=3.3,left=True,lod=1,ends='fade',turn=5.,night=None,seed=1,local=None,laps=None,z=0.,joined=False):
    r=random.Random(seed);w=MIX[kind] if isinstance(kind,str) else kind;names=list(w);line=smooth_line(line);L=float(np.linalg.norm(np.diff(line,axis=0),axis=1).sum());out=[]
    if z: line[:,2]+=z
    pick=[];last=None
    for i in range(n):
        k=r.choices(names,list(w.values()))[0]
        if k==last or (LEN.get(k,4.6)>9 and any(LEN.get(p,4.6)>9 for p in pick[-2:])): k=r.choices(names,list(w.values()))[0]
        pick.append(k);last=k
    lib=vehicles([JOIN.get(k,k) for k in names] if joined else names,1 if joined else lod,local);jobs=[]
    if ends=='loop':
        for l in range(lanes):
            C=smooth_line(loop_line(line,off+l*gap,turn+l*gap,left),1.5,4,True);jobs.append((C,1,0.,speed*(1-.18*l),pick[l::lanes],0.))
    else:
        for l in range(lanes*2): d=1 if l%2==0 else -1;jobs.append((line,d,(off+(l//2)*gap)*d*(-1 if left else 1),(laps*L/60. if laps else speed*(1-.18*(l//2)))*d,pick[l::lanes*2],3.))
    for j,(C,d,o,v,pk,fade) in enumerate(jobs):
        LL=float(np.linalg.norm(np.diff(C,axis=0),axis=1).sum());m=len(pk)
        if not m: continue
        ln=[LEN.get(k,4.6)+4 for k in pk];free=max(0.,LL-sum(ln));g=[r.random()**1.5+.15 for _ in pk];g=[x*free/sum(g) for x in g];s0=[];p=0.
        for a,b in zip(ln,g): s0.append(p+a/2);p+=a+b
        s0=[(s+r.random()*0+j*17.)%LL for s in s0];idx=[names.index(k) for k in pk];out.append(run(f'{name}_{j}',coll,lib,C,s0,v,o,idx,None,0,0,fade,None,joined))
        if night:
            q=sorted(set(pk));lo=[_lights(f'{name}_{j}_l{i}',night,LEN.get(k,4.6)/2,.18 if k.startswith(('moto','bic')) else .62 if LEN.get(k,4.6)<7 else .95) for i,k in enumerate(q)];out.append(run(f'{name}_{j}_lamps',coll,lo,C,s0,v,o,[q.index(k) for k in pk],None,0,0,fade,None,True))
    return out
