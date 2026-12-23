"""own vehicles + light versions of the cars + traffic modules -> shared/traffic.blend. blender -b --python shared/build_traffic.py"""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/lib',R+'/shared']
import bpy,numpy as np,wscommon as ws,a2lib as A,a4veh as V,random
ws.fresh();sc=bpy.context.scene;OB={}
for k in V.KINDS:
    for q in(0,1): OB[k,q]=V.make(k,q,sc.collection,'_L%d'%q)
CARS=['bronco','compact','defender','hatch','oldsedan','sedan','pickup','van','rv']
tk=R+'/countries/in/assets/props/tuktuk.blend'
def dec(o,n,name):
    me=o.data.copy()
    import bmesh
    if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.004);bm.to_mesh(me);bm.free();c=bpy.data.objects.new(name,me);sc.collection.objects.link(c);t=len(me.loops)-2*len(me.polygons)
    if t>n:
        m=c.modifiers.new('d','DECIMATE');m.ratio=n/t;dg=bpy.context.evaluated_depsgraph_get();dg.update();new=bpy.data.meshes.new_from_object(c.evaluated_get(dg));c.modifiers.clear();c.data=new;bpy.data.meshes.remove(me);new.name=name
        if 'custom_normal' in new.attributes: new.attributes.remove(new.attributes['custom_normal'])
        new.shade_smooth();bpy.context.view_layer.objects.active=c;c.select_set(True);bpy.ops.object.shade_smooth_by_angle(angle=.7);c.select_set(False)
        for m in list(c.modifiers): c.modifiers.remove(m)
    return c
for n in CARS:
    with bpy.data.libraries.load(R+f'/countries/us/assets/cars/{n}.blend') as (a,b): b.objects=['car_'+n]
    o=b.objects[0];OB['car_'+n,0]=o;o.name='car_'+n+'_L0';sc.collection.objects.link(o);OB['car_'+n,1]=dec(o,dict(compact=9000,oldsedan=30000,defender=14000,bronco=40000,rv=3600).get(n,3200),'car_'+n+'_L1')
with bpy.data.libraries.load(tk) as (a,b): b.collections=['tuktuk']
T=b.collections[0];o=[o for o in T.objects if o.type=='MESH'];print('tuktuk',[(x.name,len(x.data.polygons)) for x in o])
for x in o: sc.collection.objects.link(x)
bpy.ops.object.select_all(action='DESELECT')
for x in o: x.select_set(True)
o=max(o,key=lambda x:len(x.data.polygons));bpy.context.view_layer.objects.active=o;bpy.ops.object.join();o.name='rickshaw_L0';OB['rickshaw',0]=o;OB['rickshaw',1]=dec(o,22000,'rickshaw_L1');bpy.data.collections.remove(T)
for (n,q),o in OB.items(): print('VEH',n,q,len(o.data.loops)-2*len(o.data.polygons),[round(v,2) for v in o.dimensions])
for q in(0,1):
    for (n,qq),o in OB.items():
        if qq==q:
            for c in list(o.users_collection): c.objects.unlink(o)
C={q:bpy.data.collections.new('VEHICLES_L%d'%q) for q in(0,1)}
for (n,q),o in OB.items(): C[q].objects.link(o);o.name=f'{n}_L{q}';o.data.name=f'{n}_L{q}'
for c in C.values(): c.asset_mark()
for m in bpy.data.materials:      # colour variation also when the vehicles are joined into one mesh: attribute vr is added to the object random
    if not m.use_nodes: continue
    t=m.node_tree
    for nd in [x for x in t.nodes if x.type=='OBJECT_INFO']:
        ls=[l for l in t.links if l.from_node==nd and l.from_socket.name=='Random']
        if not ls: continue
        a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='vr';d=t.nodes.new('ShaderNodeMath');d.operation='ADD';f=t.nodes.new('ShaderNodeMath');f.operation='FRACT';t.links.new(a.outputs['Fac'],d.inputs[1]);t.links.new(d.outputs[0],f.inputs[0]);tg=[l.to_socket for l in ls]
        for q in tg: t.links.new(f.outputs[0],q)
        t.links.new(nd.outputs['Random'],d.inputs[0])
# ---- modules: 120 m of straight road along Y with moving traffic, chain them end to end
import a4traffic as TR
g=A.mat('trf_asphalt');uv=g.uv();p=g.obj();n=g.noise(p,.8,7,.65);c=g.mix((.070,.067,.064),(.115,.108,.10),n.ss(.35,.65));ax=uv.x.abs();c=g.mix(c,(.045,.043,.041),(ax-1.75).abs().ss(.95,.55)*.0+((ax-1.75).abs()-.75).abs().ss(.35,.0)*.45);wear=g.noise(p,3.,4).gt(.40)*.85
c=g.mix(c,(.60,.58,.52),(ax-3.55).abs().lt(.055)*wear);c=g.mix(c,(.60,.58,.52),ax.lt(.06)*((uv.y/9.).frac()).lt(.42)*wear);M=g.out(g.bsdf(c,.86,g.bump(g.noise(p,40.,3),.006,.6)));K=A.flat('trf_kerb',(.30,.29,.27),.9)
for kind in('US','IN','CITY','AFRICA'):
    for q in(0,1):
        nm=f'TRAFFIC_{kind}_120'+('_LITE' if q else '');co=bpy.data.collections.new(nm);sc.collection.children.link(co);co.asset_mark();y=np.linspace(-60,60,25 if q else 121)
        X=np.array([-4.1,-3.9,-3.9,-2,0,2,3.9,3.9,4.1]);Z_=np.array([.0,.12,.03,.05,.08,.05,.03,.12,.0]);P=np.stack([np.stack([X,0*X+v,Z_],-1) for v in y]);ob=A.mesh(nm+'_road',P.reshape(-1,3),quads=(lambda i:np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4))(np.arange(P.shape[0]*9).reshape(P.shape[0],9)),uv=P.reshape(-1,3)[:,:2],mats=[M],coll=co)
        TR.road(np.c_[0*y[::4 if q else 12],y[::4 if q else 12],0*y[::4 if q else 12]+.07],co,kind,name=nm+'_t',n=14,speed=12.,lod=q,left=kind!='US',seed=3,local={o.name:o for c in C.values() for o in c.objects},laps=6,joined=bool(q))
bpy.data.orphans_purge(do_recursive=True);ws.save('shared/traffic.blend');print('SAVED')
