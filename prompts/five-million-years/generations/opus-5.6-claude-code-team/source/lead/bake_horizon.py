"""Bakes the horizon ring of the sky for a range of sun heights into lead/cache/horizon.npz (CPU, about 20 s). Only needed
again when the sky settings in skymodel.py change, not when the sun's path does.
python shared/run_blender.py --who lead --cpu -- lead/bake_horizon.py"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common as C, skymodel as K, bpy, math, numpy as np
T=C.T; C.low_priority()
s=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=1; s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False
s.render.threads_mode='FIXED'; s.render.threads=6; s.render.use_persistent_data=True
cam=bpy.data.cameras.new('c'); cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'
o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o; o.rotation_euler=(math.pi/2,0,0)
s.render.resolution_x=360; s.render.resolution_y=180; s.render.resolution_percentage=100
w=bpy.data.worlds.new('w'); s.world=w; nt=w.node_tree; nt.nodes.clear()
sky=nt.nodes.new('ShaderNodeTexSky'); bg=nt.nodes.new('ShaderNodeBackground'); out=nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(sky.outputs[0],bg.inputs[0]); nt.links.new(bg.outputs[0],out.inputs[0])
sky.sky_type='MULTIPLE_SCATTERING'; sky.sun_disc=False; sky.altitude=K.ALT; sky.air_density=K.AIR; sky.aerosol_density=K.AER; sky.ozone_density=K.OZO
s.render.image_settings.file_format='OPEN_EXR'; p=os.path.join(C.HERE,'cache','_h.exr'); s.render.filepath=p
EL=np.array([-12,-10,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,8,10,12,15,18,22,27,33,40,48,57,68.]); H=[]; I=[]
el=np.radians(np.arange(180)-89.5); up=el>0
sky.sun_rotation=math.radians(90)                       # sun at maths azimuth 0
for e in EL:
    sky.sun_elevation=math.radians(float(e)); bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(p,check_existing=False); a=np.empty(180*360*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(180,360,4)[...,:3]; bpy.data.images.remove(im)
    ring=a[91:94].mean(0)                     # 1.5 .. 3.5 deg above the horizon
    az=(90-(np.arange(360)+0.5-180))%360       # maths azimuth of each column (centre looks at +Y)
    H.append(ring[np.argsort(az)]); I.append((a[up]*(np.sin(el[up])*np.cos(el[up]))[:,None,None]).sum((0,1))*np.radians(1)**2)
np.savez(K.LUT,el=EL,h=np.array(H,np.float32),irr=np.array(I,np.float32))
os.remove(p); print('BAKED')
