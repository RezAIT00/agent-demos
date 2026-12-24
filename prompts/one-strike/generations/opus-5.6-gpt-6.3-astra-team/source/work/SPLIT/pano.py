"""Bakes what the drop sees: work/SPLIT/pano.exr (360) and plate.exr (narrow, sharp; blurred afterwards). q.py gpu -- --python work/SPLIT/pano.py -- [w]"""
import sys; sys.path.insert(0,'core'); import shot; from common import *
YP=7.5; w=int((args() or ["3072"])[0]); reset(); S=shot.Shot("S06")
S.env(); b=S.samurai('B','STANCE'); piv=Vector((1.9,0,0)); th=math.radians(68)
m=Matrix.Translation((.10,YP+1.65,0))@Matrix.Rotation(th,4,'Z')@Matrix.Translation(-piv); e=S.place(b,m.translation,m.to_quaternion())
S.camera(); S.look(over=dict(c=(0,YP+1.4,1.2),r=.75,warm=1.5,kick_l=1.3,kick_r=1.3,warm_kick=.5)); S.rain()
c=bpy.data.cameras.new("PANO"); o=bpy.data.objects.new("PANO",c); S.scene.collection.objects.link(o); o.location=(0,YP,1.38); o.rotation_euler=(math.pi/2,0,0); S.scene.camera=o
c.type='PANO'; c.panorama_type='EQUIRECTANGULAR'; c.clip_start=.01; c.clip_end=1000
s=S.scene; s.frame_set(30); shot.settings(S,96,.5,blur=False,dof=False); r=s.render; r.resolution_percentage=100
im=r.image_settings; im.file_format='OPEN_EXR'; im.color_depth='16'
def go(p,W,H): r.resolution_x=W; r.resolution_y=H; r.filepath=P(p); bpy.ops.render.render(write_still=True); print("STILL",p)
go("work/SPLIT/pano.exr",w,w//2)
R=math.radians; c.longitude_min,c.longitude_max,c.latitude_min,c.latitude_max=R(-45),R(45),R(-28.125),R(28.125); s.cycles.samples=64; go("work/SPLIT/plate.exr",1600,1000)
# B alone, as a mask for the grade in prep.py
keep=set(e.children_recursive)|{o}
for x in S.scene.objects:
    if x not in keep: x.hide_render=True
for x in keep: x.hide_render=x.hide_render
s.world=None; r.film_transparent=True; im.color_mode='RGBA'; s.cycles.samples=8; c.longitude_min,c.longitude_max,c.latitude_min,c.latitude_max=R(-180),R(180),R(-90),R(90); go("work/SPLIT/bmask.exr",w,w//2)
