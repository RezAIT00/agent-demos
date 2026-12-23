"""Local still checks only. Use gpu-turns for every invocation."""
import os,sys
if sys.platform == 'win32':
    import ctypes
    k=ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(),0x4000)
else: os.nice(10)
import argparse
from pathlib import Path
import bpy
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path[:0]=[str(ROOT.parent/'common'),str(ROOT.parent/'seat05')]
import refuge_common as rc
p=argparse.ArgumentParser()
p.add_argument('--dry-run',action='store_true')
p.add_argument('--real',action=argparse.BooleanOptionalAction,default=True)
p.add_argument('--camera',choices=['beat','main'],default='main')
p.add_argument('--source',default='out/world.blend')
p.add_argument('--prefix',default='look')
p.add_argument('--scale',type=int,default=40)
p.add_argument('--samples',type=int,default=32)
p.add_argument('--aperture',type=float,default=1.8)
p.add_argument('--study',choices=['standin','soil','terrain','branch','contact'],default='standin')
p.add_argument('--sky',choices=['solo','s5','both'],default='both')
p.add_argument('frames',type=int,nargs='+')
opts=p.parse_args(sys.argv[sys.argv.index('--')+1:])
assert len(opts.frames)<=4
bpy.ops.wm.open_mainfile(filepath=str(ROOT/opts.source))
s=bpy.context.scene
if opts.real:
    with bpy.data.libraries.load(str(ROOT.parent/'seat07'/'out'/'materials.blend'),link=False) as (src,dst):
        dst.materials=[m for m in src.materials if m.startswith('M_')]
    rc.fix_duplicates()
    rc.append_collection(str(ROOT.parent/'seat06'/'out'/'robot.blend'),'ROBOT')
    rc.append_collection(str(ROOT.parent/'seat02'/'out'/'cavity.blend'),'CAVITY')
elif opts.study not in ('terrain','branch'):
    rc.standins(parts=('robot','hoses','nest'))
    bpy.data.objects.remove(bpy.data.objects['SI_soilheap'],do_unlink=True)
rc.preview_setup(s,32 if opts.real else opts.samples,opts.scale)
s.cycles.denoising_use_gpu=True
s.cycles.max_bounces=4; s.cycles.diffuse_bounces=1; s.cycles.glossy_bounces=2
s.cycles.transmission_bounces=4; s.cycles.transparent_max_bounces=4
s.cycles.seed=42; s.cycles.adaptive_min_samples=4
s.render.use_motion_blur=True; s.render.motion_blur_shutter=.42
s.render.use_persistent_data=True
s.view_settings.look='AgX - Medium High Contrast'
if opts.sky in ('s5','both'):
    import light
    light.build_light(s)
    light.grade(s,comp=False)
else:
    rc.test_light(s)
if opts.sky in ('solo','both'):
    t=s.world.node_tree
    out=next(n for n in t.nodes if n.type=='OUTPUT_WORLD')
    sky=t.nodes.new('ShaderNodeGroup'); sky.node_tree=bpy.data.node_groups['S8_sky']
    sky.inputs['time'].driver_add('default_value').driver.expression='frame'
    rc.drive(sky.inputs['tod'],'default_value','tod')
    bg=t.nodes.new('ShaderNodeBackground')
    t.links.new(sky.outputs['Color'],bg.inputs[0])
    bg.inputs[1].default_value=.39 if opts.sky=='both' else .65
    if opts.sky=='both':
        mix=t.nodes.new('ShaderNodeMixShader')
        t.links.new(t.nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray'],mix.inputs[0])
        t.links.new(out.inputs[0].links[0].from_socket,mix.inputs[1])
        t.links.new(bg.outputs[0],mix.inputs[2])
        t.links.new(mix.outputs[0],out.inputs[0])
    else:
        t.links.new(bg.outputs[0],out.inputs[0])
if opts.camera=='main':
    rc.append_collection(str(ROOT.parent/'seat01'/'out'/'camera.blend'),'CAMERA')
    s.camera=bpy.data.objects['CAM_main']
for fr in opts.frames:
    s.frame_set(fr)
    if bpy.data.objects.get('SI_nest'): bpy.data.objects['SI_nest'].hide_render=fr<289
    cam=rc.beat_camera(s,fr) if opts.camera=='beat' else s.camera
    focus=Vector((-.27,0,1.01)) if fr<464 else Vector((0,0,.72))
    if opts.study=='soil':
        focus=Vector((.382,.004,.477))
        cam=rc.look_at_camera(s,focus,.65,13.,17.,58.)
    if opts.study=='contact':
        focus=Vector((-.13,-.10,.238))
        cam=rc.look_at_camera(s,focus,2.88,-3.,14.,55.)
    if opts.study=='branch':
        focus=Vector((-.27,-5.02,1.21))
    if opts.camera=='beat':
        cam.data.dof.use_dof=opts.aperture>0
        cam.data.dof.aperture_fstop=max(.15,opts.aperture)
        cam.data.dof.focus_distance=(cam.location-focus).length
    bpy.context.view_layer.update()
    print('Check',fr,'cam',list(cam.matrix_world.translation),cam.data.dof.focus_distance)
    if not opts.dry_run: rc.render_still(s,str(ROOT/'tests'/(opts.prefix+str(fr)+'.png')))
