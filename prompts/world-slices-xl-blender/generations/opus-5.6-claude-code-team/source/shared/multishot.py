"""Many test stills from one .blend load (agent 4). blender -b X.blend --python shared/multishot.py -- outdir RES SPP AZ EL EXP camjson item item ...
item: a frame number from the cam json (f820), or name=x,y,z:x,y,z:lens   Writes outdir/<name>.jpg and outdir/sheet.jpg is made by shared/sheet.py"""
import sys,os,json,time
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,R+'/lib')
import bpy,wscommon as ws
a=sys.argv[sys.argv.index('--')+1:];out,res,spp,az,el,ex,cj=a[:7];ws.low_priority();sc=bpy.context.scene
ws.gpu(sc,int(spp),tuple(int(v) for v in res.split('x')));SK=float(os.environ.get('SKY','.07'))
if os.environ.get('ENV'):
    sys.path.insert(0,R+'/world');import envlib;envlib.use(sc,az=float(az),el=float(el),sun=5.5,sky=SK,exposure=float(ex))
else: ws.look(sc,az=float(az),el=float(el),sky=SK,exposure=float(ex))
if os.environ.get('NIGHT'):      # inside the fold: sun gone, blue twilight, a soft warm core light from the tip side
    from mathutils import Vector as V3
    v=float(os.environ['NIGHT']);o=next(q for q in bpy.data.objects if q.name.endswith('_NIGHT') and len(q.name)==8);o['night']=v;o.update_tag();s=bpy.data.objects['WS_SUN'];s.data.energy=.35;s.data.color=(1.,.62,.30);s.rotation_quaternion=V3((0,-.75,.66)).to_track_quat('Z','Y');w=bpy.data.worlds.new('NIGHTW');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.045,.085,.20,1);w.node_tree.nodes['Background'].inputs[1].default_value=.22;sc.world=w
sc.render.use_persistent_data=True;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=93
C=json.load(open(cj)) if os.path.exists(cj) else [];C=C['camera'] if isinstance(C,dict) else C
from mathutils import Vector
import math
def interp(f):
    i=max(0,min(len(C)-2,next((k for k,c in enumerate(C) if c['f']>f),len(C))-1));p,q=C[i],C[i+1];t=(f-p['f'])/(q['f']-p['f']);t=min(1,max(0,t));m=lambda k:[x+(y-x)*t for x,y in zip(p[k],q[k])]
    return m('pos'),m('look'),p['lens'],p['roll']+(q['roll']-p['roll'])*t
for it in a[7:]:
    t=time.time()
    nf=it.split('=')[-1]
    if nf[0]=='f' and nf[1:].replace('.','',1).isdigit():
        ff=float(nf[1:]);pos,look,lens,roll=interp(ff);n=it.split('=')[0]
        if os.environ.get('MB'):      # motion blur as in the film: the camera is keyed round this moment, everything else moves by itself
            sc.render.use_motion_blur=True;sc.render.motion_blur_shutter=float(os.environ['MB']);K_=[(math.floor(ff)-1+q,interp(math.floor(ff)-1+q)) for q in range(4)]
        sc.frame_set(int(ff),subframe=ff%1)
    else:
        n,v=it.split('=');p=v.split(':');pos,look=[[float(x) for x in s.split(',')] for s in p[:2]];lens=float(p[2]) if len(p)>2 else 24;roll=0
    cam=ws.camera('MS_'+n,pos,look,lens);cam.rotation_mode='XYZ' if False else cam.rotation_mode
    if roll:
        from mathutils import Matrix
        cam.matrix_world=cam.matrix_world@Matrix.Rotation(math.radians(-roll),4,'Z')
    if os.environ.get('MB') and nf[0]=='f' and nf[1:].replace('.','',1).isdigit():
        from mathutils import Matrix
        for fr,(p_,l_,le_,ro_) in K_:
            q_=(Vector(l_)-Vector(p_)).to_track_quat('-Z','Y')@Matrix.Rotation(math.radians(-ro_),3,'Z').to_quaternion();cam.rotation_mode='QUATERNION';cam.location=p_;cam.rotation_quaternion=q_;cam.keyframe_insert('location',frame=fr);cam.keyframe_insert('rotation_quaternion',frame=fr)
        sc.frame_set(int(ff),subframe=ff%1)
    sc.camera=cam;sc.render.filepath=os.path.abspath(os.path.join(out,n+'.jpg'));bpy.ops.render.render(write_still=True);print('SHOT',n,'%.1fs'%(time.time()-t),flush=True)
