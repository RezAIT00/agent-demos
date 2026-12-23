"""One vehicle: import, clean, normalise (origin on the ground under the middle, front = +Y, true metres), repaint, decimate, save."""
import sys,os,math
ROOT=r"{{FOLDER}}";sys.path.insert(0,ROOT+r"\lib")
import bpy,bmesh,numpy as np,wscommon as ws
from mathutils import Matrix,Vector
# name: file, real length, flip (front wrong way), paint materials, palette, glass, drop materials, drop objs test, tris
PAL=dict(modern=[(.55,.55,.54),(.62,.63,.64),(.018,.018,.02),(.10,.11,.12),(.22,.012,.012),(.03,.07,.16),(.30,.29,.26),(.045,.06,.045)],
 old=[(.42,.38,.29),(.30,.05,.035),(.50,.50,.47),(.06,.12,.20),(.14,.20,.15),(.40,.27,.08),(.55,.54,.50)],
 off=[(.10,.12,.08),(.42,.36,.24),(.50,.50,.47),(.05,.09,.12),(.28,.05,.03),(.02,.02,.022)],white=[(.60,.60,.58),(.56,.55,.52),(.44,.45,.46),(.50,.42,.28)])
CARS=dict(
 bronco=dict(f='cars/531f120',L=4.42,drop=['blinn18'],pre={'jeep_wrangler_aiStandardSurface4':.022,'blinn12':.16,'aiStandardSurface5':.10,'aiStandardSurface11':.15},paint=['aiCarPaint1'],pal='off',glass=['jeep_wrangler_aiStandardSurface2'],tris=90000),
 defender=dict(f='5773ec0',L=4.75,paint=['Material.005'],pal='off',glass=['glass','material_0','Material.008'],tris=60000,keep=lambda c,d:c.x>0.02*d),
 minivan=dict(f='5c0007c',L=3.32,paint=['S_Boya'],pal='white',glass=['Material_326'],drop=['Zemin'],tris=50000),
 sedan=dict(f='6669766',L=4.79,paint=['main_body','body2'],pal='old',glass=['glass'],tris=45000,keep=lambda c,d:c.x<0),
 hatch=dict(f='757bc6c',L=4.24,paint=[],pal=None,glass=['Vitre'],tris=46000),
 rv=dict(f='85ea720',L=9.2,paint=[],pal=None,glass=[],tris=36000),
 compact=dict(f='cars2/cfaabde',L=4.76,paint=['grey_car_paint'],pal='modern',glass=['Main_Glass','Glass_Black_Edge'],tris=60000),
 oldsedan=dict(f='c4d66d2',L=4.15,paint=['Material_83'],pal='old',glass=['Material_53'],tris=50000,tint=True),
 van=dict(f='f69de13',L=5.91,paint=[],pal=None,glass=['Vitre'],tris=37000),
 pickup=dict(f='cars2/501c2fa',L=5.33,paint=['blinn2SG'],pal='modern',glass=['lambert30SG','lambert21SG','lambert27SG'],tris=60000))
n=sys.argv[-1];C=CARS[n];ws.fresh();sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=f"{ROOT}/countries/us/downloads/{C['f'] if '/' in C['f'] else 'cars/'+C['f']}.glb");bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
obs=[o for o in bpy.data.objects if o.type=='MESH' and not o.name.startswith('Icosphere') and len(o.data.polygons)]
def ctr(o): return sum((o.matrix_world@Vector(v) for v in o.bound_box),Vector())/8
allp=[ctr(o) for o in obs];mid=(Vector([min(p[k] for p in allp) for k in range(3)])+Vector([max(p[k] for p in allp) for k in range(3)]))/2
span=max(max(p[k] for p in allp)-min(p[k] for p in allp) for k in range(2))
if 'keep' in C: obs=[o for o in obs if C['keep'](ctr(o)-mid,span)]
obs=[o for o in obs if not any(m and any(m.name==x for x in C.get('drop',[])) for m in o.data.materials)]
# merge to one mesh by numpy-free path: transform copies + join
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    if o.data.users>1: o.data=o.data.copy()
    pr=next((v for k,v in C.get('pre',{}).items() if o.data.materials and o.data.materials[0].name==k),None)
    if pr:
        import bmesh as _b;b_=_b.new();b_.from_mesh(o.data);_b.ops.remove_doubles(b_,verts=b_.verts,dist=1e-6);b_.to_mesh(o.data);b_.free();o.modifiers.clear();bpy.context.view_layer.objects.active=o;d_=o.modifiers.new('p','DECIMATE');d_.ratio=pr;bpy.ops.object.modifier_apply(modifier='p')
    m=o.matrix_world.copy();o.parent=None;o.data.transform(m);o.matrix_world=Matrix()
    if m.determinant()<0: o.data.flip_normals()
    if o.data.shape_keys: o.shape_key_clear()
    o.modifiers.clear()
    o.select_set(True)
bpy.context.view_layer.objects.active=obs[0]
if len(obs)>1: bpy.ops.object.join()
ob=bpy.context.view_layer.objects.active;me=ob.data
for o in list(bpy.data.objects):
    if o is not ob: bpy.data.objects.remove(o)
co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
from mathutils.geometry import convex_hull_2d
h=co[:,:2][np.array(convex_hull_2d([tuple(p) for p in co[:,:2]]))];best=None
for i in range(len(h)):
    e=h[(i+1)%len(h)]-h[i]
    if np.hypot(*e)<1e-9: continue
    a=math.atan2(e[1],e[0]);c,s=math.cos(-a),math.sin(-a);q=np.stack([h[:,0]*c-h[:,1]*s,h[:,0]*s+h[:,1]*c],1);w=np.ptp(q,axis=0)
    if best is None or w[0]*w[1]<best[0]: best=(w[0]*w[1],a,w)
a=best[1]
if n not in('minivan',) and n!='sedan' : a=0 if np.ptp(co[:,1])>np.ptp(co[:,0]) else math.pi/2;  # already axis aligned
R=Matrix.Rotation(-a,4,'Z');me.transform(R)
me.vertices.foreach_get('co',co.reshape(-1));co=co.reshape(-1,3)
if np.ptp(co[:,0])>np.ptp(co[:,1]): me.transform(Matrix.Rotation(math.pi/2,4,'Z'));me.vertices.foreach_get('co',co.reshape(-1))
lo,hi=co.min(0),co.max(0);s=C['L']/(hi[1]-lo[1])
me.transform(Matrix.Rotation(math.pi if n in ('bronco','defender','hatch','minivan','rv','sedan','van') else 0,4,'Z')@Matrix.Scale(s,4)@Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
# weld + decimate
bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.0006);bm.to_mesh(me);bm.free()
try: me.free_normals_split()
except Exception: pass
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
t0=sum(len(p.vertices)-2 for p in me.polygons)
if t0>C['tris']:
    d=ob.modifiers.new('d','DECIMATE');d.ratio=C['tris']/t0;d.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
me.shade_smooth();bpy.ops.object.shade_smooth_by_angle(angle=math.radians(32))
for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def paint(m,pal,tex=None):
    nt=m.node_tree;keep=None
    if tex: keep=next((l.from_node for l in nt.links if l.to_socket.name=='Base Color' and l.from_node.type=='TEX_IMAGE'),None)
    for x in list(nt.nodes):
        if x is not keep: nt.nodes.remove(x)
    N=nt.nodes.new;L=nt.links.new;o=N('ShaderNodeOutputMaterial');b=N('ShaderNodeBsdfPrincipled');L(b.outputs[0],o.inputs[0])
    oi=N('ShaderNodeObjectInfo');r=N('ShaderNodeValToRGB');r.color_ramp.interpolation='CONSTANT';P=PAL[pal];e=r.color_ramp.elements
    while len(e)<len(P): e.new(0.5)
    for i,c in enumerate(P): e[i].position=i/len(P)
    for i,c in enumerate(P): e[i].color=(*c,1)
    L(oi.outputs['Random'],r.inputs[0]);col=r.outputs[0]
    g=N('ShaderNodeNewGeometry');tc=N('ShaderNodeTexCoord');sp=N('ShaderNodeSeparateXYZ');L(tc.outputs['Object'],sp.inputs[0])
    nz=N('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=2.6;nz.inputs['Detail'].default_value=9;nz.inputs['Roughness'].default_value=.68;L(tc.outputs['Object'],nz.inputs['Vector'])
    ma=N('ShaderNodeMath');ma.operation='MULTIPLY_ADD';L(sp.outputs[2],ma.inputs[0]);ma.inputs[1].default_value=-.55;ma.inputs[2].default_value=.42
    mb=N('ShaderNodeMath');mb.operation='MULTIPLY_ADD';L(nz.outputs[0],mb.inputs[0]);mb.inputs[1].default_value=.9;L(ma.outputs[0],mb.inputs[2])
    mr=N('ShaderNodeMapRange');mr.inputs[1].default_value=.42;mr.inputs[2].default_value=1.0;mr.inputs[3].default_value=.05;mr.inputs[4].default_value=.75;L(mb.outputs[0],mr.inputs[0])
    mx=N('ShaderNodeMix');mx.data_type='RGBA';L(mr.outputs[0],mx.inputs[0]);mx.inputs[7].default_value=(.23,.17,.12,1)
    if keep:
        ml=N('ShaderNodeMix');ml.data_type='RGBA';ml.blend_type='MULTIPLY';ml.inputs[0].default_value=0;L(col,ml.inputs[6]);col=ml.outputs[2]
    L(col,mx.inputs[6]);L(mx.outputs[2],b.inputs['Base Color'])
    b.inputs['Metallic'].default_value=.15;b.inputs['Coat Weight'].default_value=.9;b.inputs['Coat Roughness'].default_value=.05
    rr=N('ShaderNodeMapRange');rr.inputs[3].default_value=.28;rr.inputs[4].default_value=.8;L(mr.outputs[0],rr.inputs[0]);L(rr.outputs[0],b.inputs['Roughness'])
for i,m in enumerate(list(me.materials)):
    if m is None: continue
    base=m.name;b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
    if any(base==p or base.startswith(p+'.') and p!='Material' for p in C['paint']): paint(m,C['pal'])
    elif b and any(g in base for g in C['glass']):
        for l in list(m.node_tree.links):
            if l.to_node == b: m.node_tree.links.remove(l)
        b.inputs['Base Color'].default_value=(.012,.016,.016,1);b.inputs['Roughness'].default_value=.03;b.inputs['Metallic'].default_value=0;b.inputs['Alpha'].default_value=.72;b.inputs['Transmission Weight'].default_value=0;b.inputs['IOR'].default_value=1.7
    elif b:
        if b.inputs['Roughness'].default_value<.12 and not b.inputs['Roughness'].is_linked: b.inputs['Roughness'].default_value=.12
        k=b.inputs['Base Color'].default_value
        if max(k[:3])<.01 and not b.inputs['Base Color'].is_linked: b.inputs['Base Color'].default_value=(.014,.014,.015,1)
        if n=='rv' and base in('MainBody','SidePannelDetail','RoofBoxes') and b.inputs['Base Color'].is_linked:
            nt=m.node_tree;src=b.inputs['Base Color'].links[0].from_socket;x=nt.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.inputs[0].default_value=.45;x.inputs[7].default_value=(.60,.56,.47,1);nt.links.new(src,x.inputs[6]);nt.links.new(x.outputs[2],b.inputs['Base Color'])
        if 'arros' in base: b.inputs['Coat Weight'].default_value=.7;b.inputs['Coat Roughness'].default_value=.06
    m.name=f'car_{n}_{i}'
for im in bpy.data.images:
    if im.size[0]>1024 or im.size[1]>1024:
        k=1024/max(im.size);im.scale(max(1,int(im.size[0]*k)),max(1,int(im.size[1]*k)))
ob.name=me.name='car_'+n
c=bpy.data.collections.new('car_'+n);sc.collection.children.link(c);ws.link(ob,c)
for im in list(bpy.data.images):
    if im.users: im.name=f'car_{n}_{im.name}'[:60];im.file_format='JPEG' if im.channels<4 or im.depth<32 else 'PNG';im.pack()
bpy.ops.outliner.orphans_purge(do_recursive=True)
d=ob.dimensions;print('CAR',n,'dim %.2f %.2f %.2f'%tuple(d),'tris',t0,'->',sum(len(p.vertices)-2 for p in me.polygons),flush=True)
ws.save(f'countries/us/assets/cars/{n}.blend')
