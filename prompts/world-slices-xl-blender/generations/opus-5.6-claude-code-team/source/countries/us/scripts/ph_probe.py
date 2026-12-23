import sys,os,glob,math
ROOT=r"{{FOLDER}}";sys.path.insert(0,ROOT+r"\lib")
import bpy,wscommon as ws
from mathutils import Matrix,Vector
a=sys.argv[sys.argv.index('--')+1:];ws.fresh();sc=bpy.context.scene;x=y=0;h=0
for k in a[1:]:
    f=f'{ROOT}/countries/us/downloads/polyhaven/models/{k}/{k}.blend'
    with bpy.data.libraries.load(f) as (s,d): d.objects=s.objects
    obs=[o for o in d.objects if o and o.type=='MESH']
    print('PH',k,[(o.name,'%.2f %.2f %.2f'%tuple(o.dimensions),sum(len(p.vertices)-2 for p in o.data.polygons)) for o in obs if '_LOD' not in o.name or 'LOD0' in o.name][:12],len(obs),flush=True)
    obs=[o for o in obs if not any(z in o.name for z in('LOD1','LOD2','LOD3'))]
    for o in obs:
        w=max(o.dimensions.x,o.dimensions.y,.05);s=1/max(o.dimensions)
        if x>13: x=0;y-=1.3
        sc.collection.objects.link(o);o.parent=None;o.matrix_world=Matrix.Translation((x,y,0))@Matrix.Scale(s,4)@Matrix.Translation(-sum((Vector(v) for v in o.bound_box),Vector())/8*1.0)
        x+=1.15
me=bpy.data.meshes.new('fl');me.from_pydata([(-30,-60,-.5),(40,-60,-.5),(40,30,-.5),(-30,30,-.5)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o)
n=-y/1.3+1;ws.gpu(sc,32,(1900,int(150*n)+60));ws.look(sc,az=200,el=35,sun=4,sky=.12,clouds=False)
cam=ws.camera('C',(6.7,y/2-8,7),(6.7,y/2,0),50);cam.data.type='ORTHO';cam.data.ortho_scale=15.5;sc.camera=cam
sc.render.filepath=a[0];bpy.ops.render.render(write_still=True)
