"""CPU contact sheet of vehicle collections/objects: blender -b --python shared/a4cars_sheet.py -- out.png file.blend[:name,name] ..."""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/lib',R+'/shared']
import bpy,wscommon as ws
a=sys.argv[sys.argv.index('--')+1:];ws.fresh();sc=bpy.context.scene;obs=[]
for f in a[1:]:
    p,_,k=f.partition('::');p=os.path.abspath(p)
    with bpy.data.libraries.load(p) as (s,d): d.objects=[o for o in s.objects if not k or o in k.split(',')]
    obs+=[o for o in d.objects if o and o.type=='MESH' and len(o.data.polygons)]
obs.sort(key=lambda o:o.name);n=len(obs);cols=max(1,math.ceil(math.sqrt(n*1.1)));S=float(os.environ.get('CELL','13'))
for i,o in enumerate(obs):
    for k,(rz,dx) in enumerate(((205,-.23),(-25,.23))):
        q=bpy.data.objects.new('i',o.data);sc.collection.objects.link(q);q.location=((i%cols+dx)*S,-(i//cols)*S*.62,0);q.rotation_euler[2]=math.radians(rz+0)
    print('SHEET',i%cols,i//cols,o.name,[round(x,2) for x in o.dimensions],'tris',len(o.data.loops)-2*len(o.data.polygons))
rows=math.ceil(n/cols);me=bpy.data.meshes.new('fl');me.from_pydata([(-99,-199,0),(299,-199,0),(299,99,0),(-99,99,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o);m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.12,.115,.11,1);me.materials.append(m)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=int(os.environ.get('SPP','14'));sc.cycles.use_denoising=True;sc.render.resolution_x=1700;sc.render.resolution_y=int(1700*rows*.62*.62/cols)+130
ws.look(sc,az=150,el=38,sun=4,sky=.2,clouds=False);cx,cy=(cols-1)*S/2,-(rows-1)*S*.62/2;cam=ws.camera('C',(cx,cy-60,38),(cx,cy,1.2));cam.data.type='ORTHO';cam.data.ortho_scale=cols*S*1.03;cam.data.clip_end=500;sc.camera=cam;sc.render.filepath=os.path.abspath(a[0]);bpy.ops.render.render(write_still=True)
