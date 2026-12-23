"""look at GLBs on the CPU, no GPU queue: blender -b --python shared/a4peek.py -- out.png file.glb ...   each model from 3 sides, prints materials with face counts and box"""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,numpy as np,wscommon as ws
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:];out,fs=a[0],a[1:];ws.fresh();sc=bpy.context.scene
for i,f in enumerate(fs):
    b=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f);new=[o for o in bpy.data.objects if o not in b];bpy.context.view_layer.update()
    ms=[o for o in new if o.type=='MESH' and not o.name.startswith('Icosphere')];st={};al=[]
    for o in ms:
        n=len(o.data.vertices);v=np.empty(n*3,'f');o.data.vertices.foreach_get('co',v);v=v.reshape(-1,3)@np.array(o.matrix_world)[:3,:3].T+np.array(o.matrix_world)[:3,3];al.append(v)
        mi=np.empty(len(o.data.polygons),int);o.data.polygons.foreach_get('material_index',mi)
        for k,m in enumerate(o.data.materials): st.setdefault(m.name if m else '-',[0,m])[0]+=int((mi==k).sum())
    al=np.concatenate(al);lo,hi=al.min(0),al.max(0);print('PEEK',os.path.basename(f),'dim',np.round(hi-lo,2),'objs',len(ms))
    for k,(c,m) in sorted(st.items(),key=lambda x:-x[1][0]):
        p=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None) if m else None;print('PEEK   ',c,k,'col',[round(x,2) for x in p.inputs[0].default_value[:3]] if p else '','img' if p and p.inputs[0].is_linked else '')
    s=4.4/max(hi-lo);c=(lo+hi)/2;src=bpy.data.collections.new('S%d'%i)
    for o in new:
        for q in list(o.users_collection): q.objects.unlink(o)
        src.objects.link(o)
    for k,rz in enumerate((35,145,-90)):
        e=bpy.data.objects.new('e',None);e.instance_type='COLLECTION';e.instance_collection=src;sc.collection.objects.link(e);e.matrix_world=Matrix.Translation((i*5.2,-k*5.,0))@Matrix.Rotation(math.radians(rz),4,'Z')@Matrix.Scale(s,4)@Matrix.Translation((-c[0],-c[1],-lo[2]))
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.use_denoising=True;n=len(fs);sc.render.resolution_x,sc.render.resolution_y=360*n,900
me=bpy.data.meshes.new('fl');me.from_pydata([(-9,-30,0),(90,-30,0),(90,9,0),(-9,9,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o)
ws.look(sc,az=200,el=40,sun=4,sky=.2,clouds=False);cx=(n-1)*2.6;cam=ws.camera('C',(cx,-24,14),(cx,-5,.4));cam.data.type='ORTHO';cam.data.ortho_scale=max(5.2*n,14);sc.camera=cam;sc.render.filepath=out;bpy.ops.render.render(write_still=True)
