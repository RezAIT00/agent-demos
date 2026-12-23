"""blender -b --python inspect_glb.py -- out.png file.glb ...   grid of models normalised to 1, prints true dims + tris"""
import sys,os,math
sys.path.insert(0,r"{{FOLDER}}\lib")
import bpy,wscommon as ws
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:];out,fs=a[0],a[1:]
ws.fresh();sc=bpy.context.scene
bpy.context.preferences.filepaths.use_scripts_auto_execute=False
n=len(fs);c=math.ceil(math.sqrt(n*1.6))
for i,f in enumerate(fs):
    b=set(bpy.data.objects)
    try: bpy.ops.import_scene.gltf(filepath=f)
    except Exception as e: print('FAIL',f,e);continue
    new=[o for o in bpy.data.objects if o not in b];bpy.context.view_layer.update()
    ms=[o for o in new if o.type=='MESH' and not o.name.startswith('Icosphere')]
    for o in new:
        if o.type=='MESH' and o.name.startswith('Icosphere'): o.hide_render=True
    if not ms: print('NOMESH',f);continue
    P=[o.matrix_world@Vector(v) for o in ms for v in o.bound_box]
    lo=Vector([min(p[k] for p in P) for k in range(3)]);hi=Vector([max(p[k] for p in P) for k in range(3)]);d=hi-lo
    t=sum(len(p.vertices)-2 for o in ms for p in o.data.polygons)
    print('INFO',os.path.basename(f),'dim %.2f %.2f %.2f'%tuple(d),'tris',t,'objs',len(ms),'mats',len({m.name for o in ms for m in o.data.materials if m}),'arm',[len(o.data.bones) for o in new if o.type=='ARMATURE'],'acts',[x.name for x in bpy.data.actions][-3:],flush=True)
    s=1/max(d);e=bpy.data.objects.new('E',None);sc.collection.objects.link(e)
    for o in new:
        if o.parent is None and o is not e: o.parent=e
    e.matrix_world=Matrix.Translation((i%c*1.25,-(i//c)*1.35,0))@Matrix.Scale(s,4)@Matrix.Translation((-(lo.x+hi.x)/2,-(lo.y+hi.y)/2,-lo.z))
ws.gpu(sc,24,(1600,int(1600*0.72*math.ceil(n/c)/c)+140));ws.look(sc,az=200,el=35,sun=4,sky=.12,clouds=False)
me=bpy.data.meshes.new('fl');me.from_pydata([(-3,-20,0),(30,-20,0),(30,5,0),(-3,5,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o)
cx=(c-1)*1.25/2;cy=-(math.ceil(n/c)-1)*1.35/2
cam=ws.camera('C',(cx+2,cy-9,8),(cx,cy+.1,.2));cam.data.type='ORTHO';cam.data.ortho_scale=c*1.3;sc.camera=cam
sc.render.filepath=out;bpy.ops.render.render(write_still=True)
