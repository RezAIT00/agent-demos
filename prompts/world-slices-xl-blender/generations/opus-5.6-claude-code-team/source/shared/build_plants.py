"""shared/desert_plants.blend: desert shrubs, clumps, junipers, cypresses. blender -b --python shared/build_plants.py -- [sheet.png]"""
import sys,os,math,random
ROOT=r"{{FOLDER}}";sys.path.insert(0,ROOT+r"\lib")
import bpy,numpy as np,wscommon as ws
from mathutils import Matrix,Vector,Euler
ws.fresh();sc=bpy.context.scene;random.seed(4);rng=np.random.default_rng(4)
PH=ROOT+'/countries/us/downloads/polyhaven/models/'
def grab(k,names):
    with bpy.data.libraries.load(f'{PH}{k}/{k}.blend') as (s,d): d.objects=[o for o in s.objects if o in names]
    return {o.name.split('.')[0]:o for o in d.objects if o}
def coll(n): c=bpy.data.collections.new(n);sc.collection.children.link(c);c.asset_mark();return c
def tris(me): return sum(len(p.vertices)-2 for p in me.polygons)
def bake(o,name,M=Matrix()):
    me=o.data.copy();me.transform(M@Matrix.Diagonal((*o.scale,1)));n=bpy.data.objects.new(name,me);n.data.name=name;return n
def ground(o):
    z=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',z);z=z.reshape(-1,3);b=np.percentile(z[:,2],.4);c=z[z[:,2]<b+.12*np.ptp(z[:,2])].mean(0)
    o.data.transform(Matrix.Translation((-c[0],-c[1],-b)));return o
def tint(m,rgb,f,sat=1.,val=1.,rnd=.35):
    """pull the leaf colour towards rgb, with a value change per instance"""
    if m.get('tinted'): return
    m['tinted']=1;nt=m.node_tree;b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not b or not b.inputs['Base Color'].is_linked: return
    s=b.inputs['Base Color'].links[0].from_socket;h=nt.nodes.new('ShaderNodeHueSaturation');h.inputs['Saturation'].default_value=sat;nt.links.new(s,h.inputs['Color'])
    oi=nt.nodes.new('ShaderNodeObjectInfo');mr=nt.nodes.new('ShaderNodeMapRange');mr.inputs[3].default_value=val*(1-rnd);mr.inputs[4].default_value=val*(1+rnd);nt.links.new(oi.outputs['Random'],mr.inputs[0]);nt.links.new(mr.outputs[0],h.inputs['Value'])
    x=nt.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[0].default_value=f;nt.links.new(h.outputs[0],x.inputs[6]);x.inputs[7].default_value=(*rgb,1);nt.links.new(x.outputs[2],b.inputs['Base Color'])
single={}
def add(name,o,h=None,sq=(1,1)):
    ground(o)
    if h: s=h/o.dimensions.z if o.dimensions.z else 1;s=h/(max(v.co.z for v in o.data.vertices));o.data.transform(Matrix.Diagonal((s*sq[0],s*sq[1],s,1)))
    c=coll(name);o.name=o.data.name=name;c.objects.link(o);single[name]=o;print('PLANT',name,'%.2f %.2f %.2f'%tuple(o.dimensions),tris(o.data),flush=True);return o
g=grab('searsia_burchellii',['searsia_burchellii_small_LOD1','searsia_burchellii_medium_LOD2','searsia_burchellii_large_LOD2','searsia_burchellii_small_LOD2'])
for o in g.values():
    for m in o.data.materials: tint(m,(.20,.21,.15),.55,.6,1.15)
for i,(k,h) in enumerate((('searsia_burchellii_small_LOD1',.95),('searsia_burchellii_medium_LOD2',1.25),('searsia_burchellii_large_LOD2',1.6))):
    if k in g: add('shrub_sage_'+'abc'[i],bake(g[k],'x'),h)
g=grab('wild_rooibos_bush',['wild_rooibos_bush_a','wild_rooibos_bush_b','wild_rooibos_bush_c'])
for o in g.values():
    for m in o.data.materials: tint(m,(.26,.19,.10),.45,.8,1.2)
for i,k in enumerate(sorted(g)): add('shrub_brush_'+'abc'[i],bake(g[k],'x'),(.75,.6,.5)[i])
g=grab('shrub_02',['shrub_02_a_LOD0','shrub_02_c_LOD0'])
for o in g.values():
    for m in o.data.materials: tint(m,(.30,.25,.14),.3,.9,1.0)
for i,k in enumerate(sorted(g)): add('shrub_thin_'+'ab'[i],bake(g[k],'x'),(1.1,.8)[i])
g=grab('othonna_cerarioides',['othonna_cerarioides_a_LOD2','othonna_cerarioides_b_LOD2','othonna_cerarioides_d_LOD1'])
for o in g.values():
    for m in o.data.materials: tint(m,(.13,.15,.075),.35,.8,.95)
for i,k in enumerate(sorted(g)): add('shrub_green_'+'abc'[i],bake(g[k],'x'),(1.6,1.3,.9)[i])
g=grab('cheiridopsis_succulent',['cheiridopsis_succulent_h_LOD1','cheiridopsis_succulent_g_LOD1'])
for i,k in enumerate(sorted(g)): add('succulent_'+'ab'[i],bake(g[k],'x'))
g=grab('grass_medium_01',['grass_medium_01_tall_a_LOD0','grass_medium_01_tall_b_LOD0','grass_medium_01_small_a_LOD0','grass_medium_01_small_b_LOD0','grass_medium_01_tall_c_LOD0','grass_medium_01_large_a_LOD0','grass_medium_01_large_b_LOD0','grass_medium_01_large_c_LOD0'])
for o in g.values():
    for m in o.data.materials: tint(m,(.50,.38,.19),.90,.5,1.3)
print('GRASS',list(g));G=[g[k] for k in sorted(g)]
def merge(name,items):
    """items: (object, matrix) -> one mesh object"""
    mats=[];cs=[];fs=[];uv=[];mi=[];off=0;ls=[]
    for o,M in items:
        me=o.data;n=len(me.vertices);co=np.empty(n*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)@np.array(M.to_3x3()).T+np.array(M.translation)
        li=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',li);lt=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('loop_total',lt)
        u=np.zeros(len(me.loops)*2,np.float32)
        if me.uv_layers: (me.uv_layers.active or me.uv_layers[0]).data.foreach_get('uv',u)
        ix=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('material_index',ix)
        mp=[]
        for m in me.materials:
            if m not in mats: mats.append(m)
            mp.append(mats.index(m))
        cs.append(co);fs.append(li+off);ls.append(lt);uv.append(u);mi.append(np.array(mp or [0])[np.clip(ix,0,max(0,len(mp)-1))]);off+=n
    co=np.concatenate(cs);li=np.concatenate(fs);lt=np.concatenate(ls);me=bpy.data.meshes.new(name);me.vertices.add(len(co));me.vertices.foreach_set('co',co.astype(np.float32).ravel())
    me.loops.add(len(li));me.loops.foreach_set('vertex_index',li);me.polygons.add(len(lt));me.polygons.foreach_set('loop_start',np.concatenate([[0],np.cumsum(lt)[:-1]]).astype(np.int32));me.polygons.foreach_set('material_index',np.concatenate(mi).astype(np.int32))
    me.uv_layers.new(name='UVMap').data.foreach_set('uv',np.concatenate(uv))
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True);me.validate();me.shade_smooth();return bpy.data.objects.new(name,me)
def T(x,y,s,r): return Matrix.Translation((x,y,0))@Euler((random.uniform(-.08,.08),random.uniform(-.08,.08),r)).to_matrix().to_4x4()@Matrix.Scale(s,4)
if G:
    for i in range(2):
        add('grass_dry_'+'ab'[i],merge('x',[(random.choice(G),T(random.gauss(0,.16),random.gauss(0,.16),random.uniform(1.1,2.1),random.uniform(0,6.3))) for _ in range(9)]))
# clumps, about 9 m across, 14-24 plants
mix=[('shrub_sage_a',3),('shrub_brush_a',4),('shrub_brush_b',4),('shrub_brush_c',4),('shrub_thin_a',3),('shrub_thin_b',3),('grass_dry_a',7),('grass_dry_b',7),('succulent_a',.6),('shrub_green_c',.8)]
mix=[m for m in mix if m[0] in single]
for i in range(6):
    it=[];P=[]
    for _ in range(random.randint(14,22)):
        for _t in range(30):
            r=4.8*math.sqrt(random.random());a=random.uniform(0,6.3);p=(r*math.cos(a),r*math.sin(a))
            if all((p[0]-q[0])**2+(p[1]-q[1])**2>.8 for q in P): break
        P.append(p);k=random.choices([m[0] for m in mix],[m[1] for m in mix])[0];it.append((single[k],T(*p,random.uniform(.65,1.35),random.uniform(0,6.3))))
    o=merge('x',it);c=coll('desert_clump_'+'abcdef'[i]);o.name=o.data.name=c.name;c.objects.link(o);print('CLUMP',c.name,tris(o.data),flush=True)
# trees from Objaverse
def direct(m):
    b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not b or not b.inputs['Base Color'].is_linked: return
    todo=[b.inputs['Base Color'].links[0].from_node];im=None
    while todo:
        n=todo.pop(0)
        if n.type=='TEX_IMAGE': im=n;break
        todo+=[l.from_node for i in n.inputs for l in i.links]
    if im: m.node_tree.links.new(im.outputs['Color'],b.inputs['Base Color'])
def tree(f):
    b=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=ROOT+'/countries/us/downloads/plants/'+f);bpy.context.view_layer.update()
    n=[o for o in bpy.data.objects if o not in b];ms=[o for o in n if o.type=='MESH' and not o.name.startswith('Icos')]
    for m in {m for o in ms for m in o.data.materials if m}: direct(m)
    r=merge('x',[(o,o.matrix_world.copy()) for o in ms])
    for o in n: bpy.data.objects.remove(o)
    return r
def thin(o,mat,keep,grow):
    """drop leaf-card islands of material `mat`, grow the rest so the crown keeps its density"""
    me=o.data;n=len(me.vertices);e=np.empty(len(me.edges)*2,np.int64);me.edges.foreach_get('vertices',e);e=e.reshape(-1,2);l=np.arange(n)
    for _ in range(200):
        m=np.minimum(l[e[:,0]],l[e[:,1]]);k=l.copy();np.minimum.at(k,e[:,0],m);np.minimum.at(k,e[:,1],m);k=k[k]
        if (k==l).all(): break
        l=k
    ix=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('material_index',ix);li=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',li);st=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('loop_start',st)
    leaf=np.isin(ix,[i for i,m in enumerate(me.materials) if mat in m.name]);lv=np.unique(l[li[st[leaf]]]);kp=np.random.default_rng(1).random(n)<keep;isleaf=np.zeros(n,bool);isleaf[lv]=1
    co=np.empty(n*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);cnt=np.bincount(l,minlength=n);ce=np.stack([np.bincount(l,co[:,i],n) for i in range(3)],1)/np.maximum(cnt,1)[:,None]
    L=isleaf[l];co[L]=ce[l[L]]+(co[L]-ce[l[L]])*grow;me.vertices.foreach_set('co',co.astype(np.float32).ravel())
    import bmesh;bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();bmesh.ops.delete(bm,geom=[v for v in bm.verts if isleaf[l[v.index]] and not kp[l[v.index]]],context='VERTS');bm.to_mesh(me);bm.free();print('  islands',len(lv),'leaf polys',int(leaf.sum()));return o
c=tree('249d8cb.glb')
for m in c.data.materials:
    if '2_sided' in m.name: tint(m,(.045,.07,.028),.3,.9,.9,.2)
c2=bpy.data.objects.new('x',c.data.copy());add('cypress_a',c,7.5,(.82,.82));add('cypress_b',c2,5.2,(1.05,1.0))
# junipers: leaning cypress crowns grown together, olive, wide and low like the ones on a canyon rim
jm=[m.copy() for m in single['cypress_a'].data.materials]
for m in jm:
    for n in m.node_tree.nodes:
        if n.type=='MIX' and n.data_type=='RGBA': n.inputs[0].default_value=.55;n.inputs[7].default_value=(.095,.095,.042,1)
        if n.type=='HUE_SAT': n.inputs['Hue'].default_value=.485
def jun(name,n,h,seed):
    R=random.Random(seed);it=[]
    for i in range(n):
        a=i/n*6.283+R.uniform(-.4,.4);r=(0 if i==0 else R.uniform(.25,.75))*h/4;t=0 if i==0 else R.uniform(.16,.42);z=h/7.7*(1.0 if i==0 else R.uniform(.55,.95))
        it.append((single['cypress_a'],Matrix.Translation((r*math.cos(a),r*math.sin(a),-.12*h*(i>0)))@Euler((-t*math.sin(a),t*math.cos(a),R.uniform(0,6)),'XYZ').to_matrix().to_4x4()@Matrix.Diagonal((z*1.75,z*1.6,z*.92,1))))
    o=merge('x',it)
    for i in range(len(o.data.materials)): o.data.materials[i]=jm[[m.name for m in single['cypress_a'].data.materials].index(o.data.materials[i].name)]
    me=o.data;co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);co[:,2]=np.where(co[:,2]<0,co[:,2]*.2,co[:,2]);me.vertices.foreach_set('co',co.ravel())
    c=coll(name);o.name=me.name=name;c.objects.link(o);single[name]=o;print('PLANT',name,'%.2f %.2f %.2f'%tuple(o.dimensions),tris(me),flush=True)
jun('juniper_a',5,4.6,1);jun('juniper_b',4,3.4,2);jun('juniper_c',3,5.4,3)
for im in list(bpy.data.images):
    if im.users and im.size[0]:
        if max(im.size)>1024: k=1024/max(im.size);im.scale(int(im.size[0]*k),int(im.size[1]*k))
        im.pack()
bpy.ops.outliner.orphans_purge(do_recursive=True);ws.save('shared/desert_plants.blend')
if len(sys.argv)>sys.argv.index('--')+1:
    cs=[c for c in bpy.data.collections if c.asset_data];cs.sort(key=lambda c:c.name)
    for c in cs: sc.collection.children.unlink(c)
    x=0
    for c in cs:
        big=c.name.startswith(('jun','cyp','desert'));e=bpy.data.objects.new('i',None);e.instance_type='COLLECTION';e.instance_collection=c;sc.collection.objects.link(e)
    cl=[e for e in sc.collection.objects if e.instance_collection];a=[e for e in cl if e.instance_collection.name.startswith(('jun','cyp'))];b=[e for e in cl if e.instance_collection.name.startswith('desert')];d=[e for e in cl if e not in a and e not in b]
    for i,e in enumerate(a): e.location=(i*6-14,9,0)
    for i,e in enumerate(b): e.location=(i*7-17.5,-1,0)
    for i,e in enumerate(d): e.location=(i*1.35-9.5,-10.5+(i%2)*.8,0)
    me=bpy.data.meshes.new('fl');me.from_pydata([(-90,-90,0),(90,-90,0),(90,90,0),(-90,90,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o)
    m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.38,.27,.18,1);me.materials.append(m)
    ws.gpu(sc,48,(1920,1000));ws.look(sc,az=240,el=24,clouds=False);sc.camera=ws.camera('C',(0,-27,8),(0,-3,0),36);sc.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)
