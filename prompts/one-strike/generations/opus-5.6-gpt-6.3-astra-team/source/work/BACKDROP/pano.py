"""360 degree pictures of the S09 scene (no hanging water) from the camera path -> work/BACKDROP/tex/pano_<frame>.exr ; drops look them up through their own refraction.
q.py gpu -- --python work/BACKDROP/pano.py -- cal | 5,33,70,95,119,148"""
import sys,os; sys.path.insert(0,'core'); import shot; from common import *; import time
a=args(); PANO=os.path.join(ROOT,"work","BACKDROP","tex")
def cam_at(loc):
    c=bpy.data.cameras.new("PANO"); c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; c.clip_start=.05; c.clip_end=900; o=bpy.data.objects.new("PANO",c); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler=(math.pi/2,0,-math.pi/2); o.location=loc; bpy.context.scene.camera=o; return o
def exr(s,p):
    im=s.render.image_settings; im.media_type='IMAGE'; im.file_format='OPEN_EXR'; im.color_mode='RGB'; im.color_depth='16'; s.render.filepath=p; bpy.ops.render.render(write_still=True)
if a[0]=="cal":
    s=reset(); setup_render(s,256,128,4,denoise=False)
    for p,c in(((4,0,0),(1,0,0)),((0,4,0),(0,1,0)),((0,0,4),(0,0,1)),((-3,-3,0),(1,1,0))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.7,location=p); m=bpy.data.materials.new("x"); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*c,1); o=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0],o.inputs[0]); bpy.context.object.data.materials.append(m)
    cam_at((0,0,0)); exr(s,PANO+"/cal.exr"); I=bpy.data.images.load(PANO+"/cal.exr"); import numpy as np
    P_=np.array(I.pixels[:]).reshape(128,256,-1)
    for nm,d in(("+X",(1,0,0)),("+Y",(0,1,0)),("+Z",(0,0,1)),("-X-Y",(-.707,-.707,0))):
        u=(-math.atan2(d[1],d[0])/(2*math.pi)+.5)%1; v=math.atan2(d[2],math.hypot(d[0],d[1]))/math.pi+.5; print("CAL",nm,P_[min(127,int(v*128)),min(255,int(u*256)),:3])
else:
    S=shot.build("S09",dict(nodrops=1)); s=S.scene; shot.settings(S,48,.5,blur=False,dof=False)
    if hasattr(S,"finish"): S.finish()
    main=s.camera; s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=1536,768,100
    for o in s.objects:
        if o.type=='LIGHT' and o.data.type=='AREA' and o.name.startswith("LOOK_"): o.visible_camera=True
    pc=None
    for f in map(int,a[0].split(",")):
        s.camera=main; s.frame_set(f); l=main.matrix_world.translation.copy(); fw=main.matrix_world.to_quaternion()@Vector((0,0,-1)); pc=pc or cam_at(l); pc.location=l+fw*.15; s.camera=pc; t=time.time(); exr(s,PANO+f"/pano_{f:03d}.exr"); print("PANO",f,round(time.time()-t,1),"exposure",s.cycles.film_exposure)
