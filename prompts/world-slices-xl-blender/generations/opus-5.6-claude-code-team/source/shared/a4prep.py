"""Agent 4: clean a downloaded GLB/FBX prop: join, weld, normalise (origin on ground centre, metres), decimate, 1K textures packed. blender -b --python shared/a4prep.py -- cc name [name...]
countries/<cc>/scripts/props.json: name -> {f, size (metres of the largest xy side, or "h": height), rot [x,y,z] degrees, tris, drop [material or object substrings], tex, keep_anim_frame}"""
import sys,os,math,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,bmesh,numpy as np,wscommon as ws
from mathutils import Matrix,Vector,Euler
a=sys.argv[sys.argv.index('--')+1:];cc=a[0];C=json.load(open(f'{R}/countries/{cc}/scripts/props.json'))
for n in a[1:]:
    c=C[n];ws.fresh();sc=bpy.context.scene;f=f"{R}/countries/{cc}/downloads/{c['f']}"
    if f.endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f,use_anim=False)
    else: bpy.ops.import_scene.gltf(filepath=f)
    sc.frame_set(int(c.get('frame',1)));dg=bpy.context.evaluated_depsgraph_get();dg.update()
    drop=c.get('drop',[]);parts=[]
    for o in list(bpy.data.objects):
        if o.type!='MESH' or o.name.startswith('Icosphere') or any(d in o.name for d in drop): continue
        ms=[m.name if m else '' for m in o.data.materials]
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);me.transform(o.matrix_world)
        if o.matrix_world.determinant()<0: me.flip_normals()
        bad=[i for i,m in enumerate(ms) if any(d in m for d in drop)]
        if bad and len(ms):
            bm=bmesh.new();bm.from_mesh(me);bmesh.ops.delete(bm,geom=[x for x in bm.faces if x.material_index in bad],context='FACES');bm.to_mesh(me);bm.free()
        if len(me.polygons): parts.append(me)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    obs=[]
    for me in parts: o=bpy.data.objects.new('p',me);sc.collection.objects.link(o);o.select_set(True);obs.append(o)
    bpy.context.view_layer.objects.active=obs[0]
    if len(obs)>1: bpy.ops.object.join()
    ob=bpy.context.view_layer.objects.active;me=ob.data
    me.transform(Euler([math.radians(v) for v in c.get('rot',(0,0,0))]).to_matrix().to_4x4())
    co=np.empty(len(me.vertices)*3,np.float32)
    def rd(): me.vertices.foreach_get('co',co);return co.reshape(-1,3)
    p=rd();lo,hi=p.min(0),p.max(0)
    if 'clip' in c:                      # keep only the part inside [x0,x1,y0,y1,z0,z1] as fractions of the bounds
        k=c['clip'];bm=bmesh.new();bm.from_mesh(me);L=[lo[i]+(hi[i]-lo[i])*k[2*i] for i in range(3)];H=[lo[i]+(hi[i]-lo[i])*k[2*i+1] for i in range(3)]
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if not all(L[i]<=v.co[i]<=H[i] for i in range(3))],context='VERTS');bm.to_mesh(me);bm.free();co=np.empty(len(me.vertices)*3,np.float32);p=rd();lo,hi=p.min(0),p.max(0)
    s=c['h']/(hi[2]-lo[2]) if 'h' in c else c['size']/max(hi[0]-lo[0],hi[1]-lo[1])
    zc=(lo[2]+hi[2])/2 if c.get('center') else lo[2];me.transform(Matrix.Scale(s,4)@Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-zc)))
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=float(c.get('weld',.0005)));bm.to_mesh(me);bm.free()
    if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
    t0=sum(len(q.vertices)-2 for q in me.polygons);T=c.get('tris',30000)
    if t0>T:
        d=ob.modifiers.new('d','DECIMATE');d.ratio=T/t0;d.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
    if c.get('flat'): me.shade_flat()
    else:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(c.get('angle',40)))
        for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    q=c.get('tex',1024);used=set()
    for i,m in enumerate(me.materials):
        if not m: continue
        m.name=f'{cc}_p_{n}_{i}'
        b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if b:
            if not b.inputs['Roughness'].is_linked: b.inputs['Roughness'].default_value=max(.3,b.inputs['Roughness'].default_value)
            if c.get('norough'):
                for l in list(m.node_tree.links):
                    if l.to_node==b and l.to_socket.name in('Roughness','Metallic','Specular IOR Level','Specular Tint'): m.node_tree.links.remove(l)
                b.inputs['Roughness'].default_value=.8;b.inputs['Metallic'].default_value=0
        if not b:                         # unlit scan: give it a real surface
            nt=m.node_tree;t=next((x for x in nt.nodes if x.type=='TEX_IMAGE'),None);im=t.image if t else None;nt.nodes.clear();N=nt.nodes.new;o=N('ShaderNodeOutputMaterial');b=N('ShaderNodeBsdfPrincipled');nt.links.new(b.outputs[0],o.inputs[0]);b.inputs['Roughness'].default_value=.75
            if im: t=N('ShaderNodeTexImage');t.image=im;nt.links.new(t.outputs[0],b.inputs['Base Color'])
        if c.get('tga'):                 # Rocketbox: wire the colour map ourselves
            im=bpy.data.images.load(f"{R}/countries/{cc}/downloads/{c['tga']}");nt=m.node_tree;nt.nodes.clear();N=nt.nodes.new;o=N('ShaderNodeOutputMaterial');b=N('ShaderNodeBsdfPrincipled');t=N('ShaderNodeTexImage');t.image=im;nt.links.new(t.outputs[0],b.inputs['Base Color']);nt.links.new(b.outputs[0],o.inputs[0]);b.inputs['Roughness'].default_value=.75
    for im in bpy.data.images:
        if im.size[0]>q or im.size[1]>q: k=q/max(im.size);im.scale(max(1,int(im.size[0]*k)),max(1,int(im.size[1]*k)))
    ob.name=me.name=n;col=bpy.data.collections.new(n);sc.collection.children.link(col);ws.link(ob,col)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    for im in bpy.data.images:
        if im.users: im.name=f'{cc}_{n}_{im.name}'[:60];im.file_format='JPEG' if im.channels<4 or im.depth<32 else 'PNG';im.pack()
    print('PROP',n,'dim %.2f %.2f %.2f'%tuple(ob.dimensions),'tris',t0,'->',sum(len(q.vertices)-2 for q in me.polygons),[m.name for m in me.materials if m][:12],flush=True);ws.save(f'countries/{cc}/assets/props/{n}.blend')
