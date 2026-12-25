"""One module: blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P check.py -- racer 1 132
Omit frames for a dry run. Comma separate modules for an integrated test. --eye or --rear optional."""
import sys, os, bpy as b, ctypes, importlib, math, time
from pathlib import Path
from mathutils import Vector
ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(),0x4000)
ROOT=Path(__file__).resolve().parent
os.chdir(ROOT)
sys.path[:0]=[str(ROOT),str(ROOT/'modules')]
import course as C
ORDER=['racer','cockpit','skyline','canyon','deck','transit','arena','effects','light','camera']
def start():
 b.ops.wm.read_factory_settings(use_empty=True)
 s=b.context.scene
 s.render.engine='CYCLES';s.cycles.device='GPU'
 s.render.resolution_percentage=100
 s.render.resolution_x=1920;s.render.resolution_y=804
 s.render.fps=24;s.render.fps_base=1.
 s.frame_start=1;s.frame_end=960
 s.render.use_motion_blur=True;s.render.motion_blur_shutter=.35
 s.render.image_settings.file_format='PNG'
 s.render.image_settings.color_mode='RGB'
 s.render.dither_intensity=0
 s.cycles.use_denoising=True
 s.cycles.denoiser='OPENIMAGEDENOISE'
 s.cycles.denoising_use_gpu=True
 s.cycles.denoising_prefilter='ACCURATE'
 s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
 s.cycles.samples=32;s.cycles.adaptive_min_samples=12;s.cycles.adaptive_threshold=.025
 s.cycles.max_bounces=4;s.cycles.diffuse_bounces=1;s.cycles.glossy_bounces=2;s.cycles.transmission_bounces=4;s.cycles.transparent_max_bounces=10;s.cycles.volume_bounces=0
 s.cycles.sample_clamp_indirect=6
 s.world=b.data.worlds.new('Environment')
 s.world.color=(.48,.54,.68)
 roots=[]
 for i,name in enumerate(('07 Tangerine','21 Ultramarine')):
  o=b.data.objects.new(name,None)
  o['racer']=i
  s.collection.objects.link(o); roots.append(o)
  for frame in range(-1,963):C.rigkey(o,C.sec(frame))
 s.frame_set(1)
 return {'scene':s,'root':ROOT,'racers':roots}
def build(ctx,names):
 s=ctx['scene']
 for n in names:
  t=time.time();print('Begin',n,flush=True)
  col=b.data.collections.new(n.upper())
  s.collection.children.link(col)
  v=b.context.view_layer
  v.active_layer_collection=v.layer_collection.children[col.name]
  ctx['col']=col
  s.frame_set(1)
  importlib.import_module('modules.'+n).build(ctx)
  print('Built',n,len(col.all_objects),'objects',round(time.time()-t,2),'sec',flush=True)
  os.chdir(ROOT)
  s.frame_set(1)
 return ctx
def optix(s):
 pref=b.context.preferences.addons['cycles'].preferences;pref.compute_device_type='OPTIX';pref.refresh_devices()
 for d in pref.devices:d.use=d.type=='OPTIX'
 assert any(d.use for d in pref.devices)
 s.cycles.device='GPU'
def run():
 args=sys.argv[sys.argv.index('--')+1:]
 names=args[0].split(',')
 if names==['all']:names=ORDER
 frames=[int(k) for a in args[1:] if not a.startswith('--') for k in a.split(',')]
 ctx=build(start(),names)
 s=ctx['scene']
 if 'light' not in names:
  l=b.data.lights.new('Test sun','SUN');l.energy=3.4;l.angle=.052
  a=b.data.objects.new('Test sun',l);s.collection.objects.link(a)
  a.rotation_euler=Vector((.62,.52,-.85)).to_track_quat('-Z','Y').to_euler()
 if 'camera' not in names:
  cam=b.data.objects.new('Test eye',b.data.cameras.new('Test lens'));s.collection.objects.link(cam)
  s.camera=cam;cam.data.lens=23;cam.data.clip_start=.018;cam.data.clip_end=3000
 if not frames:return
 output=ROOT/'reviews'/names[0]
 output.mkdir(parents=True,exist_ok=True)
 optix(s)
 s.render.resolution_x=720;s.render.resolution_y=302;s.cycles.samples=2;s.cycles.adaptive_min_samples=1
 s.render.use_motion_blur=False;s.render.use_persistent_data=True
 for f in frames:
  s.frame_set(f);t=C.sec(f)
  if 'camera' not in names:
   if '--eye' in args or (names[0]=='cockpit' and '--external' not in args):
    cam.location=C.mount(0,t,(0,-.086,.924))
    target=C.mount(0,t,(0,10,-.65));cam.data.lens=15
   elif '--rear' in args or not any(z in names for z in ('racer','cockpit')):
    cam.location=C.pos(t-.15,0,1.7)
    target=C.pos(t+.35,-2,0)
   else:
    cam.location=C.mount(0,t,(5.8,7,2.4))
    target=C.loc(0,t);cam.data.lens=33
   cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
  s.render.filepath=str(output/f'check-{f:04d}.png')
  b.ops.render.render(write_still=True)
if __name__=='__main__':run()
