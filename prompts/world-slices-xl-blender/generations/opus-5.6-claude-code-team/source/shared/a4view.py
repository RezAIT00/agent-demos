"""prop sheet: blender -b --python shared/a4view.py -- cc out.jpg name...   each prop: 3/4 view and side view, axes: red +X green +Y"""
import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/lib',R+'/shared']
import bpy,wscommon as ws,a2lib as A
from mathutils import Vector
a=sys.argv[sys.argv.index('--')+1:];cc,out=a[:2];names=a[2:];ws.fresh();sc=bpy.context.scene;n=len(names);cols=6;rows=-(-2*n//cols)
r,g,w=A.flat('r',(.6,.03,.02)),A.flat('g',(.03,.5,.03)),A.flat('w',(.4,.4,.4))
for i,k in enumerate(names):
    c=A.linkcol(f'countries/{cc}/assets/props/{k}.blend',[k])[k];o=c.objects[0];d=max(o.dimensions);s=1.55/d
    for j in(0,1):
        q=i*2+j;x,y=(q%cols)*2.1,-(q//cols)*2.1;e=bpy.data.objects.new(f'{k}{j}',None);e.instance_type='COLLECTION';e.instance_collection=c;sc.collection.objects.link(e);e.scale=(s,)*3;e.location=(x,y,0)
        from mathutils import Matrix
        base=Matrix.Rotation(math.radians(-58 if j==0 else -90),4,'X')@Matrix.Rotation(math.radians(-35 if j==0 else 90),4,'Z');e.matrix_world=Matrix.Translation((x,y-.5,0))@base@Matrix.Scale(s,4)
        B=A.Build();B.box((.5,0,0),(1,.012,.012),0);B.box((0,.5,0),(.012,1,.012),1);ax=B.out('ax',[r,g],sc.collection);ax.matrix_world=Matrix.Translation((x,y-.5,0))@base@Matrix.Scale(1,4)
f=A.mesh('bg',[(-9,-60,-2),(60,-60,-2),(60,9,-2),(-9,9,-2)],quads=[(0,1,2,3)],mats=[w],coll=sc.collection)
W,H=cols*2.1,rows*2.1;cam=ws.camera('c',(W/2-1.05,-H/2+1.05,30),(W/2-1.05,-H/2+1.0501,0),50);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=max(W,H);ws.gpu(sc,24,(1500,int(1500*H/W)));ws.look(sc,az=320,el=50)
sc.render.image_settings.file_format='JPEG';sc.render.filepath=os.path.join(R,out);bpy.ops.render.render(write_still=True)
